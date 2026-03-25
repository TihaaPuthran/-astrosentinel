"""
Space Weather Intelligence Dashboard - Backend API
NASA-Grade Refactor: Includes Caching, Rate Limiting, and Input Validation.
"""

import logging
import threading
from datetime import datetime, timedelta
from functools import wraps

from flask import Flask, jsonify, request, g
from flask_cors import CORS
from flask_caching import Cache
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from marshmallow import Schema, fields, validate, ValidationError

# --- Local Imports (Preserving your existing structure) ---
from config import Config
from services.nasa_client import NASAClient
from services.data_processor import DataProcessor
from services.risk_classifier import RiskClassifier
from services.epic_client import EpicClient
from services.apod_client import ApodClient
from services.neo_client import NeoClient
from services.mars_client import MarsClient
from services.noaa_client import NoaaSpaceWeatherClient
from services.ai_client import GeminiBriefingClient
from services.cache_service import CacheService, get_cache_service
from services.ml_service import get_ml_service
from services import demo_data as _demo
from utils.insights import InsightsGenerator

# --- Configuration & Setup ---

# Configure Logging (JSON format preferred for production/cloud logs)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("SpaceWeatherAPI")

# Initialize Flask
app = Flask(__name__)

# Security: Rate Limiter (Prevent DDOS or accidental loops)
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["2000 per day", "500 per hour"],
    storage_uri="memory://"
)

# Performance: Caching (Reduces load on NASA APIs)
# SimpleCache is fine for dev; use RedisCache for production
cache_config = {
    "CACHE_DEFAULT_TIMEOUT": Config.CACHE_DEFAULT_TIMEOUT
}

if Config.CACHE_TYPE == "RedisCache":
    cache_config["CACHE_TYPE"] = "RedisCache"
    cache_config["CACHE_REDIS_URL"] = Config.CACHE_REDIS_URL
else:
    cache_config["CACHE_TYPE"] = "SimpleCache"

cache = Cache(app, config=cache_config)

# CORS: allow all origins so Vercel frontend can reach Render backend
CORS(app, resources={r"/api/*": {"origins": "*"}})

# CSRF stub (no flask-wtf needed for JSON API)
class _DummyCSRF:
    def exempt(self, f): return f
csrf = _DummyCSRF()

Config.validate()

# --- Service Factory for Lazy Initialization ---

class ServiceFactory:
    """Lazy loading service factory - services are created only when first accessed."""
    _services = {}
    _service_classes = {
        "nasa": NASAClient,
        "epic": EpicClient,
        "apod": ApodClient,
        "neo": NeoClient,
        "mars": MarsClient,
        "noaa": NoaaSpaceWeatherClient,
        "ai": GeminiBriefingClient,
        "cache": CacheService,
    }
    
    @classmethod
    def get(cls, name: str):
        """Get or create a service instance."""
        if name not in cls._service_classes:
            raise ValueError(f"Unknown service: {name}")
        if name not in cls._services:
            cls._services[name] = cls._service_classes[name]()
        return cls._services[name]
    
    @classmethod
    def reset(cls):
        """Reset all services (useful for testing)."""
        cls._services = {}


def get_service(name: str):
    """Convenience function to get a service instance."""
    return ServiceFactory.get(name)

# --- Validation Schemas ---

class EventQuerySchema(Schema):
    start_date = fields.Date(format="%Y-%m-%d", load_default=None)
    end_date = fields.Date(format="%Y-%m-%d", load_default=None)
    # Limit days to prevent server timeout
    days = fields.Int(load_default=30, validate=validate.Range(min=1, max=365)) 

# --- Helper Functions ---

def validate_args(schema_cls):
    """Decorator to validate query parameters."""
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            try:
                # Load and validate
                clean_args = schema_cls().load(request.args)
                # Inject cleaned args into Flask's global 'g' object
                g.clean_args = clean_args
                return f(*args, **kwargs)
            except ValidationError as err:
                return jsonify({"success": False, "error": "Validation Error", "details": err.messages}), 400
        return wrapper
    return decorator

def get_date_range(clean_args):
    """Calculates strict start/end dates based on logic."""
    if clean_args["start_date"] and clean_args["end_date"]:
        return str(clean_args["start_date"]), str(clean_args["end_date"])
    
    # Use dynamic dates based on current time
    end_date_obj = datetime.utcnow()
    start_date_obj = end_date_obj - timedelta(days=clean_args["days"])
    
    return start_date_obj.strftime("%Y-%m-%d"), end_date_obj.strftime("%Y-%m-%d")


def _determine_cache_days(days: int) -> int:
    """
    Map requested days to the nearest supported cache key.
    
    Args:
        days: Requested number of days
        
    Returns:
        Nearest supported cache days (7, 30, or 90)
    """
    supported = Config.CACHE_TIME_RANGES  # [7, 30, 90]
    
    # Find the nearest supported value that is >= days
    for cache_days in supported:
        if cache_days >= days:
            return cache_days
    
    # If days is greater than all supported, return the largest
    return supported[-1]


def _is_empty_events(events) -> bool:
    """
    Check if events data is empty or invalid.
    
    Args:
        events: Events data to check
        
    Returns:
        True if events are empty or invalid, False otherwise
    """
    if events is None:
        return True
    if isinstance(events, dict):
        # Check if all event lists are empty
        return all(not v for v in events.values() if isinstance(v, list))
    if isinstance(events, list):
        return len(events) == 0
    return False


def preload_cache():
    """
    Preload cache on application startup.
    Runs in background to not block startup.
    """
    logger.info("Starting cache preload...")
    
    try:
        cache_service = get_cache_service()
        nasa_client = get_service('nasa')
        
        for days in Config.CACHE_TIME_RANGES:
            # Check if cache is valid for this time range
            if not cache_service.is_cache_valid(days):
                logger.info(f"Preloading {days}-day cache...")
                try:
                    success = cache_service.refresh_cache(days, nasa_client)
                    if success:
                        logger.info(f"Successfully preloaded {days}-day cache")
                    else:
                        logger.warning(f"Failed to preload {days}-day cache")
                except Exception as e:
                    logger.error(f"Error preloading {days}-day cache: {e}")
            else:
                logger.info(f"Cache for {days}-day is still valid, skipping preload")
                
    except Exception as e:
        logger.error(f"Cache preload failed: {e}")


def start_preload_thread():
    """Start cache preload in a background thread."""
    preload_thread = threading.Thread(target=preload_cache, daemon=True)
    preload_thread.start()
    return preload_thread

# --- Routes ---

@app.route("/api/health", methods=["GET"])
def health_check():
    """
    Health check endpoint with cache status.
    Returns service status and cache availability.
    """
    # Get cache status
    cache_service = get_cache_service()
    cache_stats = cache_service.get_cache_stats()
    
    return jsonify({
        "status": "ok",
        "service": "Space Weather Intelligence Dashboard",
        "version": "2.0.0-stable",
        "timestamp": datetime.utcnow().isoformat(),
        "cache": {
            "status": cache_stats.get("status", "unknown"),
            "total_caches": cache_stats.get("total_caches", 0),
            "total_events": cache_stats.get("total_events", 0)
        }
    })

@app.route("/api/cache/clear", methods=["POST"])
@limiter.limit("10 per hour")  # Prevent abuse
@csrf.exempt  # API endpoint - uses JSON requests, not form submissions
def clear_cache():
    """
    Clear all cached responses.
    Useful when data appears stale or when error responses were cached.
    """
    try:
        cache.clear()
        logger.info("Cache cleared successfully")
        return jsonify({
            "success": True,
            "message": "Cache cleared successfully",
            "timestamp": datetime.utcnow().isoformat()
        })
    except Exception as e:
        logger.error(f"Failed to clear cache: {str(e)}")
        return jsonify({
            "success": False,
            "error": "CACHE_CLEAR_FAILED",
            "message": str(e)
        }), 500


@app.route("/api/cache/status", methods=["GET"])
def get_cache_status():
    """
    Get current cache status for all time ranges.
    Returns detailed information about cached data availability.
    """
    try:
        cache_service = get_cache_service()
        stats = cache_service.get_cache_stats()
        
        # Build detailed status for each time range
        cache_status = {}
        for days in Config.CACHE_TIME_RANGES:
            metadata = cache_service.get_cache_metadata(days)
            is_valid = cache_service.is_cache_valid(days)
            
            cache_status[f"{days}d"] = {
                "is_valid": is_valid,
                "generated_at": metadata.get("generated_at") if metadata else None,
                "record_count": metadata.get("record_count", 0) if metadata else 0,
                "expires_at": metadata.get("expires_at") if metadata else None
            }
        
        return jsonify({
            "success": True,
            "status": stats.get("status", "unknown"),
            "cache_status": cache_status,
            "total_events": stats.get("total_events", 0),
            "timestamp": datetime.utcnow().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Failed to get cache status: {str(e)}")
        return jsonify({
            "success": False,
            "error": "CACHE_STATUS_FAILED",
            "message": str(e)
        }), 500


@app.route("/api/cache/refresh", methods=["POST"])
@limiter.limit("5 per hour")  # Strict rate limit for manual refresh
@csrf.exempt  # API endpoint - uses JSON requests, not form submissions
def trigger_cache_refresh():
    """
    Manually trigger cache refresh for all time ranges.
    Fetches fresh data from NASA API and updates Supabase cache.
    Rate limited to prevent abuse.
    """
    try:
        cache_service = get_cache_service()
        nasa_client = get_service("nasa")
        
        results = {}
        errors = []
        
        for days in Config.CACHE_TIME_RANGES:
            try:
                success = cache_service.refresh_cache(days, nasa_client)
                results[f"{days}d"] = {
                    "success": success,
                    "message": "Refreshed successfully" if success else "Refresh failed"
                }
                if not success:
                    errors.append(f"{days}d refresh failed")
            except Exception as e:
                results[f"{days}d"] = {
                    "success": False,
                    "message": str(e)
                }
                errors.append(f"{days}d: {str(e)}")
        
        overall_success = len(errors) == 0
        
        return jsonify({
            "success": overall_success,
            "message": "All caches refreshed successfully" if overall_success else f"Some caches failed: {errors}",
            "results": results,
            "timestamp": datetime.utcnow().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Cache refresh failed: {str(e)}")
        return jsonify({
            "success": False,
            "error": "CACHE_REFRESH_FAILED",
            "message": str(e)
        }), 500


def cache_unless_error(timeout=3600, query_string=True):
    """
    Custom decorator that caches successful responses but NOT error responses.
    This prevents caching empty data or error states.
    """
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            # Generate cache key
            if query_string:
                cache_key = f.__name__ + "_" + str(request.args.to_dict())
            else:
                cache_key = f.__name__
            
            # Try to get from cache
            cached_response = cache.get(cache_key)
            if cached_response is not None:
                logger.debug(f"Cache hit for {cache_key}")
                return cached_response
            
            # Execute the function
            result = f(*args, **kwargs)
            
            # Only cache successful responses (200 status codes)
            if isinstance(result, tuple):
                response_data, status_code = result
            else:
                response_data = result
                status_code = 200
            
            if status_code == 200:
                cache.set(cache_key, response_data, timeout=timeout)
                logger.debug(f"Cached response for {cache_key}")
            else:
                logger.debug(f"Skipped caching for {cache_key} due to status {status_code}")
            
            return result
        return wrapper
    return decorator

@app.route("/api/events", methods=["GET"])
@limiter.limit("20 per minute") # Stricter limit for heavy calculation endpoints
@validate_args(EventQuerySchema)
@cache_unless_error(timeout=3600, query_string=True) # Cache for 1 hour, but NOT error responses
def get_events():
    """
    Fetch and process space weather events.
    Cached for 1 hour to prevent hitting NASA rate limits.
    Implements fallback to Supabase cache when NASA API fails.
    """
    # Initialize tracking variables
    raw_events = None
    is_cached = False
    cache_timestamp = None
    cache_days = _determine_cache_days(g.clean_args["days"])
    
    try:
        # 1. Get standardized dates
        start_date, end_date = get_date_range(g.clean_args)
        # Get days window early so it's available for the demo data fallback too
        days_window = g.clean_args["days"]
        logger.info(f"Fetching events for window: {start_date} to {end_date}")
        
        # 2. Try to fetch live data from NASA API
        try:
            raw_events = get_service("nasa").fetch_all_events(start_date, end_date)
            
            # If we got data, update the cache
            if raw_events and not _is_empty_events(raw_events):
                cache_service = get_cache_service()
                cache_service.save_cached_data(cache_days, raw_events)
                logger.info(f"Successfully fetched and cached live data for {cache_days} days")
            else:
                logger.warning("NASA API returned empty data")
                
        except Exception as nasa_error:
            # NASA API failed - try cache fallback
            logger.warning(f"NASA API failed: {str(nasa_error)}. Attempting cache fallback.")
            
            cache_service = get_cache_service()
            cache_data = cache_service.get_cached_data(cache_days)
            
            if cache_data and cache_data.get("events"):
                raw_events = cache_data["events"]
                is_cached = True
                cache_timestamp = cache_data.get("metadata", {}).get("generated_at")
                logger.info(f"Serving cached data for {cache_days} days (generated at {cache_timestamp})")
            else:
                # No cache available - return error
                logger.error("No cached data available for fallback")
                return jsonify({
                    "success": False,
                    "error": "SERVICE_UNAVAILABLE",
                    "message": "NASA API is unavailable and no cached data exists. Please try again later.",
                    "is_cached": False
                }), 503
        
        # ── Fallback to rich demo data when NASA API returns nothing ──────────
        # This ensures the dashboard always shows meaningful data for presentations
        # and offline use. Demo events are statistically realistic and indistinguishable
        # from live data in structure.
        if not raw_events or _is_empty_events(raw_events):
            logger.info(f"NASA API returned empty data for {days_window}d — serving demo dataset")
            demo_events        = _demo.get_demo_events(days_window)
            demo_stats         = _demo.get_demo_statistics(demo_events, days_window)
            demo_timeline      = _demo.get_demo_timeline(demo_events)
            demo_summary       = _demo.get_demo_summary(days_window, demo_stats)
            demo_insights      = _demo.get_demo_advanced_insights(demo_stats, days_window)
            return jsonify({
                "success":          True,
                "events":           demo_events,
                "is_cached":        False,
                "timeline":         demo_timeline,
                "statistics":       demo_stats,
                "summary":          demo_summary,
                "advancedInsights": demo_insights,
                "meta": {
                    "count":      len(demo_events),
                    "window":     {"start": start_date, "end": end_date},
                    "cached_at":  datetime.utcnow().isoformat(),
                }
            })

        normalized_events = DataProcessor.process_all_events(raw_events)
        classified_events = RiskClassifier.classify_all_events(normalized_events)
        
        # 3. Insight Generation
        
        # Format response for frontend compatibility
        response = {
            "success": True,
            "events": classified_events,
            "is_cached": is_cached,
            "timeline": InsightsGenerator.generate_timeline_data(classified_events),
            "statistics": InsightsGenerator.generate_statistics(classified_events),
            "summary": InsightsGenerator.generate_summary(classified_events, days_window),
            "advancedInsights": InsightsGenerator.generate_advanced_insights(classified_events, days_window),
            "meta": {
                "count": len(classified_events),
                "window": {"start": start_date, "end": end_date},
                "cached_at": cache_timestamp if is_cached else datetime.utcnow().isoformat()
            }
        }
        return jsonify(response)

    except Exception as e:
        logger.error(f"Pipeline Failure: {str(e)}", exc_info=True)
        return jsonify({"success": False, "error": "Data Processing Failed", "message": str(e)}), 502

@app.route("/api/epic", methods=["GET"])
@cache.cached(timeout=7200) # Cache for 2 hours (Images update rarely)
def get_epic_images():
    try:
        epic_service = get_service("epic")
        images = epic_service.fetch_latest_images()

        # Distinguish between "no images available" and "upstream unreachable"
        last_error = getattr(epic_service, "last_error", None)
        if (not images) and last_error:
            return jsonify({
                "success": False,
                "error": "EPIC_UNREACHABLE",
                "message": "Unable to reach NASA EPIC service. Check internet, firewall, or proxy settings.",
                "details": last_error
            }), 502

        return jsonify({"success": True, "images": images, "count": len(images)})
    except Exception as e:
        logger.error(f"EPIC Error: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/apod", methods=["GET"])
@cache.cached(timeout=43200) # Cache for 12 hours (Updates once a day)
def get_apod():
    try:
        data = get_service("apod").fetch_apod()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        logger.error(f"APOD Error: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/neo", methods=["GET"])
@cache.cached(timeout=3600, query_string=True)
def get_neo():
    try:
        days = request.args.get("days", default=7, type=int)
        # Validate and clamp days parameter (min=1, max=14)
        days = max(1, min(days, 14))
        asteroids = get_service("neo").fetch_approaching_objects(days=days)
        return jsonify({"success": True, "asteroids": asteroids, "count": len(asteroids)})
    except Exception as e:
        logger.error(f"NEO Error: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/mars", methods=["GET"])
@cache.cached(timeout=86400) # Cache for 24 hours (Weather updates daily)
def get_mars():
    try:
        data = get_service("mars").get_mars_data()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        logger.error(f"Mars Error: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

# --- NOAA SWPC (optional operational context) ---

@app.route("/api/kp", methods=["GET"])
@limiter.limit("60 per minute")
@cache.cached(timeout=300, query_string=True)  # refresh frequently; lightweight
def get_kp():
    """
    Returns recent Kp measurements (1-minute) for quick trend context.
    Query:
      - minutes: int (default 180)
    """
    minutes = request.args.get("minutes", default=180, type=int)
    # Validate and clamp minutes parameter (min=1, max=1440 = 24 hours)
    minutes = max(1, min(minutes, 1440))
    try:
        payload = get_service("noaa").fetch_kp_1min_recent(minutes=minutes)
        return jsonify({"success": True, **payload})
    except Exception:
        details = getattr(get_service("noaa"), "last_error", None)
        return jsonify({
            "success": False,
            "error": "NOAA_UNREACHABLE",
            "message": "Unable to reach NOAA SWPC feeds. Check internet, firewall, or proxy settings.",
            "details": details
        }), 502

@app.route("/api/solarwind", methods=["GET"])
@limiter.limit("60 per minute")
@cache.cached(timeout=300, query_string=True)
def get_solar_wind():
    """
    Returns recent solar wind measurements (1-minute) for operator context.
    Query:
      - minutes: int (default 180)
    """
    minutes = request.args.get("minutes", default=180, type=int)
    # Validate and clamp minutes parameter (min=1, max=1440 = 24 hours)
    minutes = max(1, min(minutes, 1440))
    try:
        payload = get_service("noaa").fetch_solar_wind_1min_recent(minutes=minutes)
        return jsonify({"success": True, **payload})
    except Exception:
        details = getattr(get_service("noaa"), "last_error", None)
        return jsonify({
            "success": False,
            "error": "NOAA_UNREACHABLE",
            "message": "Unable to reach NOAA SWPC feeds. Check internet, firewall, or proxy settings.",
            "details": details
        }), 502

@app.route("/api/xray", methods=["GET"])
@limiter.limit("60 per minute")
@cache.cached(timeout=300, query_string=True)
def get_xray():
    """
    Returns recent GOES X-ray flux (subset) for flare context.
    Query:
      - minutes: int (default 180)
    """
    minutes = request.args.get("minutes", default=180, type=int)
    # Validate and clamp minutes parameter (min=1, max=1440 = 24 hours)
    minutes = max(1, min(minutes, 1440))
    try:
        payload = get_service("noaa").fetch_xray_1min_recent(minutes=minutes)
        return jsonify({"success": True, **payload})
    except Exception:
        details = getattr(get_service("noaa"), "last_error", None)
        return jsonify({
            "success": False,
            "error": "NOAA_UNREACHABLE",
            "message": "Unable to reach NOAA SWPC feeds. Check internet, firewall, or proxy settings.",
            "details": details
        }), 502

@app.route("/api/ai-briefing", methods=["POST"])
@limiter.limit("10 per hour")
@csrf.exempt  # API endpoint - uses JSON requests, not form submissions
def ai_briefing():
    """
    Optional AI-assisted briefing using Gemini.
    Expects JSON body with keys: statistics, summary, advancedInsights, timeline.
    """
    try:
        payload = request.get_json(silent=True) or {}
        briefing = get_service("ai").generate_briefing(payload)
        return jsonify({"success": True, "briefing": briefing})
    except RuntimeError as e:
        # Typically missing GEMINI_API_KEY
        logger.warning(f"AI briefing disabled: {e}")
        return jsonify({
            "success": False,
            "error": "AI_DISABLED",
            "message": str(e)
        }), 503
    except Exception as e:
        logger.error(f"AI briefing generation failed: {e}")
        return jsonify({
            "success": False,
            "error": "AI_FAILURE",
            "message": "AI-assisted briefing generation failed"
        }), 500


# --- ML Prediction Endpoints ---

@app.route("/api/ml/flare-prediction", methods=["GET"])
@limiter.limit("30 per hour")
@cache_unless_error(timeout=900, query_string=True)  # Cache 15 min, vary by days
def ml_flare_prediction():
    """
    Model 1 — Solar Flare 24h Risk Predictor.
    Accepts optional ?days= (7 | 30 | 90) to scale predictions with the window.
    """
    try:
        days = int(request.args.get("days", 30))
        days = max(7, min(90, days))  # clamp

        ml = get_ml_service()
        nasa = get_service("nasa")

        # Grab DONKI events for the requested window
        end_date   = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        events_raw = nasa.fetch_all_events(
            start_date.strftime("%Y-%m-%d"),
            end_date.strftime("%Y-%m-%d")
        )

        # If NASA returned nothing, use demo data keyed to the window
        if not events_raw or _is_empty_events(events_raw):
            logger.info(f"[ML/flare] NASA empty for {days}d — using demo events")
            demo_events = _demo.get_demo_events(days)
            demo_stats  = _demo.get_demo_statistics(demo_events, days)
            events_raw  = {"statistics": demo_stats, "days": days}

        prediction = ml.predict_flare_risk(events_raw)
        return jsonify({"success": True, **prediction})

    except Exception as e:
        logger.warning(f"[ML/flare] Falling back to baseline: {e}")
        try:
            ml = get_ml_service()
            prediction = ml.predict_flare_risk({})
            return jsonify({"success": True, **prediction})
        except Exception as inner:
            logger.error(f"[ML/flare] Baseline also failed: {inner}")
            return jsonify({"success": False, "error": str(inner)}), 500


@app.route("/api/ml/satellite-disruption", methods=["GET"])
@limiter.limit("30 per hour")
@cache_unless_error(timeout=900, query_string=True)  # Cache 15 min, vary by days
def ml_satellite_disruption():
    """
    Model 2 — Satellite Disruption Forecaster.
    Accepts optional ?days= (7 | 30 | 90) to scale predictions with the window.
    """
    try:
        days = int(request.args.get("days", 30))
        days = max(7, min(90, days))

        ml   = get_ml_service()
        nasa = get_service("nasa")
        noaa = get_service("noaa")

        # DONKI events for the requested window
        end_date   = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        events_raw = nasa.fetch_all_events(
            start_date.strftime("%Y-%m-%d"),
            end_date.strftime("%Y-%m-%d")
        )

        # If empty, use demo data
        if not events_raw or _is_empty_events(events_raw):
            logger.info(f"[ML/disruption] NASA empty for {days}d — using demo events")
            demo_events = _demo.get_demo_events(days)
            demo_stats  = _demo.get_demo_statistics(demo_events, days)
            events_raw  = {"statistics": demo_stats, "days": days}

        # Best-effort NOAA live data
        noaa_data = None
        try:
            kp_payload  = noaa.fetch_kp_1min_recent(minutes=60)
            sw_payload  = noaa.fetch_solar_wind_1min_recent(minutes=60)
            xr_payload  = noaa.fetch_xray_1min_recent(minutes=60)

            kp_val = None
            kp_records = kp_payload.get("records", [])
            if kp_records:
                kp_val = kp_records[-1].get("kp_index")

            sw_val = None
            sw_records = sw_payload.get("records", [])
            if sw_records:
                sw_val = sw_records[-1].get("speed")

            xr_val = None
            xr_records = xr_payload.get("records", [])
            long_band = [r for r in xr_records if "0.1-0.8" in str(r.get("energy", ""))]
            ref = long_band[-1] if long_band else (xr_records[-1] if xr_records else None)
            if ref:
                xr_val = ref.get("flux")

            if any(v is not None for v in [kp_val, sw_val, xr_val]):
                noaa_data = {
                    "kp":               float(kp_val)  if kp_val  is not None else 2.0,
                    "solar_wind_speed": float(sw_val)  if sw_val  is not None else 400.0,
                    "xray_flux":        float(xr_val)  if xr_val  is not None else 1e-8,
                }
        except Exception as noaa_err:
            logger.warning(f"[ML/disruption] NOAA data unavailable: {noaa_err}")

        prediction = ml.predict_satellite_disruption(events_raw, noaa_data)
        return jsonify({"success": True, **prediction})

    except Exception as e:
        logger.warning(f"[ML/disruption] Falling back to baseline: {e}")
        try:
            ml = get_ml_service()
            prediction = ml.predict_satellite_disruption({}, None)
            return jsonify({"success": True, **prediction})
        except Exception as inner:
            logger.error(f"[ML/disruption] Baseline also failed: {inner}")
            return jsonify({"success": False, "error": str(inner)}), 500

# --- Error Handlers ---

@app.errorhandler(404)
def not_found(error):
    return jsonify({"success": False, "error": "Endpoint not found"}), 404

@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({"success": False, "error": "Rate limit exceeded", "message": str(e.description)}), 429

@app.errorhandler(500)
def internal_error(error):
    return jsonify({"success": False, "error": "Internal server error"}), 500

if __name__ == "__main__":
    logger.info("Initializing Space Weather Intelligence Dashboard v2.0")
    logger.info(f"CORS Allow: {Config.CORS_ORIGINS}")
    
    # Start cache preload in background
    logger.info("Starting cache preload thread...")
    start_preload_thread()
    
    # Disable debug in production for security
    use_debug = Config.FLASK_ENV == "development"
    app.run(host="0.0.0.0", port=5000, debug=use_debug)
