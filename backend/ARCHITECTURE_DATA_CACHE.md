# Space Weather Dashboard: Data Preloading and ML Prediction System

## Technical Design Document

**Version:** 1.0  
**Date:** 2026-02-22  
**Author:** Architect Mode

---

## 1. Executive Summary

This document outlines the technical design for implementing a robust data preloading and ML prediction system for the NASA Space Weather Dashboard. The solution addresses the current vulnerability to NASA DONKI API outages (503 errors) by introducing multi-tier caching, automatic data refresh mechanisms, and a statistical prediction model for forecasting significant space weather events.

---

## 2. Architecture Overview

### 2.1 Current System Architecture

The existing system consists of:

- **Backend**: Flask application (`backend/app.py`) exposing RESTful API endpoints
- **NASA Client**: [`NASAClient`](backend/services/nasa_client.py) - handles DONKI API calls for 7 event types
- **Data Processor**: [`DataProcessor`](backend/services/data_processor.py) - normalizes raw NASA data into unified schema
- **Risk Classifier**: [`RiskClassifier`](backend/services/risk_classifier.py) - applies rule-based risk categorization
- **NOAA Client**: [`NoaaSpaceWeatherClient`](backend/services/noaa_client.py) - fetches real-time space weather data
- **Frontend**: Static HTML/JS with client-side caching via IndexedDB

### 2.2 Proposed Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend Layer"]
        UI[HTML/JS Dashboard]
        CM[Cache Manager]
        IDB[IndexedDB]
    end

    subgraph Backend["Flask Backend"]
        API[API Routes]
        GW[Cache Gateway]
        
        subgraph Services["Service Layer"]
            NC[NASA Client]
            DP[Data Processor]
            RC[Risk Classifier]
            Noaa[NOAA Client]
        end
        
        subgraph NewComponents["New Components"]
            CS[Cache Service]
            PR[Prediction Engine]
            SS[Scheduler Service]
        end
        
        subgraph Storage["Storage Layer"]
            JSON[JSON Cache Files]
            SQLite[(SQLite DB)]
            FE[Feature Store]
        end
    end

    subgraph External["External APIs"]
        NASA[DONKI API]
        NOAA[NOAA SWPC]
    end

    UI --> API
    UI --> CM
    CM --> IDB
    
    API --> GW
    GW --> CS
    GW --> NC
    
    CS --> JSON
    CS --> SQLite
    CS --> SS
    
    NC --> NASA
    Noaa --> NOAA
    
    DP --> RC
    RC --> CS
    
    CS --> PR
    PR --> FE
```

### 2.3 Component Interactions

```mermaid
sequenceDiagram
    participant Client as Frontend
    participant API as /api/events
    participant CS as Cache Service
    participant NC as NASA Client
    participant PR as Prediction Engine

    Client->>API: GET /api/events?days=30
    
    alt Live API Available
        API->>NC: Fetch DONKI data
        NC-->>API: Raw events
        API->>CS: Store in cache
        API-->>Client: Fresh data + meta.cached=false
    else Live API Fails (503)
        API->>CS: Get cached data
        CS-->>API: Cached events + timestamp
        API-->>Client: Cached data + meta.cached=true
    end
    
    alt New Data Retrieved
        API->>PR: Update prediction model
        PR-->>API: Prediction results
    end
```

---

## 3. Data Preloading System

### 3.1 Cache Service Design

Create a new service: `backend/services/cache_service.py`

**Responsibilities:**
- Periodic fetching of NASA DONKI data for multiple time windows
- Storage management (JSON files + SQLite for metadata)
- Cache invalidation and cleanup
- Providing fallback data when live API fails

**Configuration:**

| Parameter | Default | Description |
|-----------|---------|-------------|
| `CACHE_7_DAY_PATH` | `cache/data_7d.json` | 7-day cached data |
| `CACHE_30_DAY_PATH` | `cache/data_30d.json` | 30-day cached data |
| `CACHE_90_DAY_PATH` | `cache/data_90d.json` | 90-day cached data |
| `CACHE_METADATA_PATH` | `cache/metadata.json` | Cache timestamps and stats |
| `AUTO_REFRESH_INTERVAL` | 3600 seconds | Background refresh interval |
| `MAX_CACHE_AGE_SECONDS` | 86400 (24h) | Maximum age before forced refresh |

### 3.2 Cache Storage Schema

**JSON Cache File Structure** (`cache/data_30d.json`):

```json
{
  "version": "1.0",
  "generated_at": "2026-02-22T12:00:00Z",
  "time_range": {
    "start": "2026-01-23",
    "end": "2026-02-22"
  },
  "events": {
    "flares": [...],
    "cmes": [...],
    "storms": [...],
    "sep": [...],
    "ips": [...],
    "rbe": [...],
    "hss": [...]
  },
  "statistics": {
    "total_events": 156,
    "by_type": {
      "flares": 89,
      "cmes": 34,
      "storms": 12,
      ...
    },
    "by_risk": {
      "HIGH": 8,
      "MEDIUM": 45,
      "LOW": 103
    }
  },
  "source": "nasa_donki",
  "is_cached": true
}
```

**SQLite Database Schema** (`cache/space_weather.db`):

```sql
-- Cache metadata table
CREATE TABLE cache_metadata (
    id INTEGER PRIMARY KEY,
    cache_key TEXT UNIQUE NOT NULL,
    file_path TEXT NOT NULL,
    generated_at TIMESTAMP NOT NULL,
    record_count INTEGER DEFAULT 0,
    last_accessed TIMESTAMP,
    expires_at TIMESTAMP,
    is_active BOOLEAN DEFAULT 1
);

-- Historical events for ML training
CREATE TABLE events_history (
    id INTEGER PRIMARY KEY,
    event_id TEXT UNIQUE NOT NULL,
    event_type TEXT NOT NULL,
ESTAMP NOT NULL,
    severity TEXT,
    risk    event_time TIM_level TEXT,
    source_region TEXT,
    raw_data JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Prediction features
CREATE TABLE prediction_features (
    id INTEGER PRIMARY KEY,
    event_type TEXT NOT NULL,
    feature_date DATE NOT NULL,
    features JSON NOT NULL,
    target_value REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Prediction results
CREATE TABLE predictions (
    id INTEGER PRIMARY KEY,
    event_type TEXT NOT NULL,
    prediction_date DATE NOT NULL,
    probability REAL NOT NULL,
    confidence REAL,
    model_version TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for query performance
CREATE INDEX idx_events_type_time ON events_history(event_type, event_time);
CREATE INDEX idx_predictions_date ON predictions(prediction_date, event_type);
CREATE INDEX idx_features_date ON prediction_features(feature_date);
```

### 3.3 Cache Service API

```python
class CacheService:
    """Service for managing NASA DONKI data cache."""
    
    def __init__(self, cache_dir: str = "cache"):
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(exist_ok=True)
        self._init_database()
    
    def get_cached_data(self, days: int = 30) -> Optional[Dict]:
        """Retrieve cached data for specified time range."""
        
    def save_cached_data(self, days: int, events: Dict, metadata: Dict) -> bool:
        """Save events data to cache."""
        
    def get_cache_metadata(self, days: int) -> Optional[Dict]:
        """Get metadata about cached data."""
        
    def is_cache_valid(self, days: int, max_age: int = None) -> bool:
        """Check if cached data is still valid."""
        
    def refresh_cache(self, days: int, nasa_client: NASAClient) -> Dict:
        """Manually trigger cache refresh."""
        
    def cleanup_old_cache(self, days_to_keep: int = 90) -> int:
        """Remove cached files older than specified days."""
        
    def get_cache_stats(self) -> Dict:
        """Get statistics about cache usage."""
```

### 3.4 Scheduler Service

Create: `backend/services/scheduler_service.py`

**Responsibilities:**
- Schedule automatic cache refresh on server startup
- Periodic background refresh of cached data
- Manage scheduled prediction model updates

```python
class SchedulerService:
    """Background scheduler for cache refresh and predictions."""
    
    def __init__(self, cache_service: CacheService, nasa_client: NASAClient):
        self.cache_service = cache_service
        self.nasa_client = nasa_client
        self.scheduler = BackgroundScheduler()
    
    def start(self):
        """Start all scheduled tasks."""
        
    def stop(self):
        """Stop all scheduled tasks."""
        
    def schedule_cache_refresh(self, interval_seconds: int = 3600):
        """Schedule periodic cache refresh."""
        
    def schedule_prediction_update(self, interval_seconds: int = 7200):
        """Schedule periodic prediction model updates."""
        
    def refresh_all_caches(self):
        """Refresh all time range caches (7, 30, 90 days)."""
```

### 3.5 Data Preloading Script

Create: `backend/scripts/preload_data.py`

```python
#!/usr/bin/env python3
"""
Manual data preloading script.
Run this script to fetch and cache NASA DONKI data for all time ranges.

Usage:
    python -m scripts.preload_data
    python -m scripts.preload_data --days 7 --days 30 --days 90
    python -m scripts.preload_data --force
"""

import argparse
import logging
from datetime import datetime

from services.nasa_client import NASAClient
from services.cache_service import CacheService
from services.data_processor import DataProcessor

def main():
    parser = argparse.ArgumentParser(description="Preload NASA DONKI data")
    parser.add_argument('--days', type=int, action='append', default=[7, 30, 90],
                        help='Time ranges to cache (can specify multiple)')
    parser.add_argument('--force', action='store_true',
                        help='Force refresh even if cache is valid')
    args = parser.parse_args()
    
    nasa_client = NASAClient()
    cache_service = CacheService()
    processor = DataProcessor()
    
    for days in args.days:
        print(f"\n{'='*50}")
        print(f"Preloading {days}-day data...")
        print(f"{'='*50}")
        
        # Calculate date range
        from datetime import timedelta
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        
        # Fetch data
        raw_events = nasa_client.fetch_all_events(
            start_date.strftime('%Y-%m-%d'),
            end_date.strftime('%Y-%m-%d')
        )
        
        # Process events
        normalized_events = processor.process_all_events(raw_events)
        
        # Save to cache
        cache_service.save_cached_data(days, raw_events, {
            'generated_at': datetime.utcnow().isoformat(),
            'event_count': len(normalized_events),
            'source': 'nasa_donki'
        })
        
        print(f"✓ Cached {len(normalized_events)} events for {days}-day range")
    
    print("\n✓ Data preloading complete!")

if __name__ == '__main__':
    main()
```

---

## 4. Fallback Mechanism

### 4.1 API Endpoint Changes

Modify [`backend/app.py`](backend/app.py) to integrate cache fallback:

```python
@app.route('/api/events', methods=['GET'])
@limiter.limit("20 per minute")
@validate_args(EventQuerySchema)
def get_events():
    """
    Fetch and process space weather events.
    Uses cached data as fallback when live API fails.
    """
    try:
        start_date, end_date = get_date_range(g.clean_args)
        days_window = g.clean_args['days']
        
        # Determine which cache to use based on days parameter
        cache_days = _determine_cache_days(days_window)
        
        # Try to fetch live data
        raw_events = None
        is_cached = False
        
        try:
            raw_events = get_service('nasa').fetch_all_events(start_date, end_date)
            
            # If we got data, also update the cache
            if raw_events:
                _update_cache(cache_days, raw_events)
                
        except Exception as nasa_error:
            logger.warning(f"NASA API failed: {nasa_error}, attempting cache fallback")
            
            # Fallback to cached data
            cache_data = get_cache_service().get_cached_data(cache_days)
            if cache_data:
                raw_events = cache_data.get('events', {})
                is_cached = True
                logger.info(f"Serving {cache_days}-day data from cache")
            else:
                # No cache available, return empty with clear message
                return jsonify({
                    'success': False,
                    'error': 'DATA_UNAVAILABLE',
                    'message': 'Unable to fetch live data and no cache available',
                    'is_cached': False
                }), 503
        
        if not raw_events or _is_empty_events(raw_events):
            return jsonify({
                'success': True,
                'events': [],
                'message': 'No events found for date range',
                'is_cached': is_cached,
                'meta': {
                    'cached_at': _get_cache_timestamp(cache_days) if is_cached else None
                }
            })
        
        # Process events (same pipeline)
        normalized_events = DataProcessor.process_all_events(raw_events)
        classified_events = RiskClassifier.classify_all_events(normalized_events)
        
        # Generate insights
        response = {
            'success': True,
            'events': classified_events,
            'timeline': InsightsGenerator.generate_timeline_data(classified_events),
            'statistics': InsightsGenerator.generate_statistics(classified_events),
            'summary': InsightsGenerator.generate_summary(classified_events, days_window),
            'advancedInsights': InsightsGenerator.generate_advanced_insights(classified_events, days_window),
            'is_cached': is_cached,
            'meta': {
                'count': len(classified_events),
                'window': {'start': start_date, 'end': end_date},
                'cached_at': _get_cache_timestamp(cache_days) if is_cached else datetime.utcnow().isoformat(),
                'cache_valid': _is_cache_valid(cache_days)
            }
        }
        
        # Add prediction if available
        prediction = get_prediction_engine().get_current_prediction()
        if prediction:
            response['prediction'] = prediction
        
        return jsonify(response)

    except Exception as e:
        logger.error(f"Pipeline Failure: {str(e)}", exc_info=True)
        return jsonify({
            'success': False, 
            'error': 'DATA_PROCESSING_FAILED', 
            'message': str(e)
        }), 502

def _determine_cache_days(requested_days: int) -> int:
    """Determine which cached data to use based on requested days."""
    if requested_days <= 7:
        return 7
    elif requested_days <= 30:
        return 30
    else:
        return 90

def _is_empty_events(events: Dict) -> bool:
    """Check if events dictionary is empty."""
    return not any(events.get(key) for key in ['flares', 'cmes', 'storms', 'sep', 'ips', 'rbe', 'hss'])
```

### 4.2 Cache Status Endpoint

Add new endpoint for cache management:

```python
@app.route('/api/cache/status', methods=['GET'])
def get_cache_status():
    """Get current cache status for all time ranges."""
    try:
        cache_service = get_cache_service()
        stats = cache_service.get_cache_stats()
        
        return jsonify({
            'success': True,
            'cache_status': stats,
            'timestamp': datetime.utcnow().isoformat()
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/cache/refresh', methods=['POST'])
@limiter.limit("5 per hour")
@csrf.exempt
def trigger_cache_refresh():
    """Manually trigger cache refresh for all time ranges."""
    try:
        cache_service = get_cache_service()
        nasa_client = get_service('nasa')
        
        results = {}
        for days in [7, 30, 90]:
            result = cache_service.refresh_cache(days, nasa_client)
            results[f'{days}d'] = result
        
        return jsonify({
            'success': True,
            'refresh_results': results,
            'timestamp': datetime.utcnow().isoformat()
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e),
            'message': 'Cache refresh failed'
        }), 500
```

### 4.3 Frontend Integration

The frontend already has a CacheManager that can be enhanced to display cache status:

**New API Response Fields:**

```javascript
// Response from /api/events
{
    "success": true,
    "events": [...],
    "is_cached": true,                    // NEW: indicates data source
    "meta": {
        "count": 45,
        "window": {"start": "...", "end": "..."},
        "cached_at": "2026-02-22T10:00:00Z",  // NEW: cache timestamp
        "cache_valid": true                // NEW: cache validity flag
    },
    "prediction": {                       // NEW: ML prediction
        "next_event_probability": 0.73,
        "event_type": "FLR",
        "expected_severity": "M5+",
        "confidence": 0.82,
        "prediction_date": "2026-02-22"
    }
}
```

**Frontend Cache Indicator:**

```javascript
// In frontend/js/app.js or a new module
function updateCacheIndicator(response) {
    const indicator = document.getElementById('cache-indicator');
    
    if (!indicator) return;
    
    if (response.is_cached) {
        indicator.className = 'cache-indicator cached';
        indicator.innerHTML = `
            <span class="icon">📦</span>
            <span class="text">Cached Data</span>
            <span class="timestamp">${formatTimestamp(response.meta.cached_at)}</span>
        `;
        indicator.title = `Data from cache (${response.meta.cached_at})`;
    } else {
        indicator.className = 'cache-indicator live';
        indicator.innerHTML = `
            <span class="icon">🟢</span>
            <span class="text">Live Data</span>
        `;
    }
}
```

---

## 5. ML Prediction Model

### 5.1 Model Approach

**Strategy:** Hybrid Statistical-ML Model

Given the nature of space weather data (relatively sparse events, strong cyclical patterns), we implement a hybrid approach:

1. **Statistical Analysis**: Time-series analysis of event frequency and correlations
2. **Simple ML Model**: Logistic regression or Random Forest for probability prediction

**Why not Deep Learning:**
- Limited historical data (few years of quality data)
- Events are relatively rare (sparse labels)
- Interpretability is important for operational use
- Fast inference required for real-time predictions

### 5.2 Feature Engineering

Create: `backend/services/prediction/features.py`

```python
from typing import Dict, List, Any
from datetime import datetime, timedelta
import numpy as np

class PredictionFeatures:
    """Feature engineering for space weather prediction."""
    
    # Solar cycle approximate period (in days)
    SOLAR_CYCLE_PERIOD = 4054  # ~11 years
    
    @staticmethod
    def extract_features(events: List[Dict], target_date: datetime) -> Dict[str, float]:
        """
        Extract features from historical events for prediction.
        
        Args:
            events: List of historical space weather events
            target_date: Date to make prediction for
            
        Returns:
            Dictionary of extracted features
        """
        features = {}
        
        # Convert target_date to ordinal for cycle calculation
        target_ordinal = target_date.toordinal()
        cycle_position = (target_ordinal % PredictionFeatures.SOLAR_CYCLE_PERIOD) / PredictionFeatures.SOLAR_CYCLE_PERIOD
        features['solar_cycle_phase'] = cycle_position
        features['solar_cycle_sin'] = np.sin(2 * np.pi * cycle_position)
        features['solar_cycle_cos'] = np.cos(2 * np.pi * cycle_position)
        
        # Event counts in different windows
        for days in [7, 14, 30, 90]:
            cutoff = target_date - timedelta(days=days)
            window_events = [e for e in events if _parse_event_time(e) >= cutoff]
            
            features[f'event_count_{days}d'] = len(window_events)
            features[f'flare_count_{daysd}'] = len([e for e in window_events if e.get('eventType') == 'FLR'])
            features[f'cme_count_{days}d'] = len([e for e in window_events if e.get('eventType') == 'CME'])
            features[f'storm_count_{days}d'] = len([e for e in window_events if e.get('eventType') == 'GST'])
        
        # Time since last significant event
        features['days_since_last_flare'] = PredictionFeatures._days_since_event(events, 'FLR', target_date)
        features['days_since_last_cme'] = PredictionFeatures._days_since_event(events, 'CME', target_date)
        features['days_since_last_storm'] = PredictionFeatures._days_since_event(events, 'GST', target_date)
        
        # High-risk event counts
        features['high_risk_30d'] = len([e for e in window_events if e.get('riskLevel') == 'HIGH'])
        features['medium_risk_30d'] = len([e for e in window_events if e.get('riskLevel') == 'MEDIUM'])
        
        # Trend features (are events increasing or decreasing?)
        features['event_trend_7d'] = PredictionFeatures._calculate_trend(events, 7, target_date)
        features['event_trend_30d'] = PredictionFeatures._calculate_trend(events, 30, target_date)
        
        # Seasonal features (solar activity has seasonal patterns)
        features['day_of_year'] = target_date.timetuple().tm_yday
        features['day_of_year_sin'] = np.sin(2 * np.pi * features['day_of_year'] / 365)
        features['day_of_year_cos'] = np.cos(2 * np.pi * features['day_of_year'] / 365)
        
        return features
    
    @staticmethod
    def _days_since_event(events: List[Dict], event_type: str, target_date: datetime) -> float:
        """Calculate days since last event of specified type."""
        type_events = [e for e in events if e.get('eventType') == event_type]
        if not type_events:
            return 90.0  # Default to max window
        
        sorted_events = sorted(type_events, key=lambda e: _parse_event_time(e), reverse=True)
        last_event_time = _parse_event_time(sorted_events[0])
        
        return (target_date - last_event_time).days
    
    @staticmethod
    def _calculate_trend(events: List[Dict], window_days: int, target_date: datetime) -> float:
        """Calculate event trend: positive = increasing, negative = decreasing."""
        mid_cutoff = target_date - timedelta(days=window_days)
        early_cutoff = target_date - timedelta(days=window_days * 2)
        
        early_count = len([e for e in events if early_cutoff <= _parse_event_time(e) < mid_cutoff])
        late_count = len([e for e in events if mid_cutoff <= _parse_event_time(e) <= target_date])
        
        if early_count == 0:
            return 1.0 if late_count > 0 else 0.0
        
        return (late_count - early_count) / early_count
```

### 5.3 Prediction Model

Create: `backend/services/prediction/model.py`

```python
import pickle
from pathlib import Path
from typing import Dict, Any, Optional
from datetime import datetime
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler

class SpaceWeatherPredictor:
    """
    ML model for predicting space weather events.
    Uses Random Forest for multi-class classification.
    """
    
    MODEL_VERSION = "1.0.0"
    EVENT_TYPES = ['FLR', 'CME', 'GST']
    
    def __init__(self, model_dir: str = "models"):
        self.model_dir = Path(model_dir)
        self.model_dir.mkdir(exist_ok=True)
        
        self.models: Dict[str, RandomForestClassifier] = {}
        self.scalers: Dict[str, StandardScaler] = {}
        
        # Try to load existing models
        self._load_models()
    
    def _load_models(self):
        """Load pre-trained models if available."""
        for event_type in self.EVENT_TYPES:
            model_path = self.model_dir / f"model_{event_type}.pkl"
            scaler_path = self.model_dir / f"scaler_{event_type}.pkl"
            
            if model_path.exists() and scaler_path.exists():
                try:
                    with open(model_path, 'rb') as f:
                        self.models[event_type] = pickle.load(f)
                    with open(scaler_path, 'rb') as f:
                        self.scalers[event_type] = pickle.load(f)
                except Exception:
                    pass  # Models will be trained fresh
    
    def train(self, features: np.ndarray, labels: np.ndarray, event_type: str):
        """
        Train the prediction model.
        
        Args:
            features: Feature matrix (n_samples, n_features)
            labels: Binary labels (1 = event occurs, 0 = no event)
            event_type: Type of event to predict
        """
        # Scale features
        scaler = StandardScaler()
        features_scaled = scaler.fit_transform(features)
        
        # Train model
        model = RandomForestClassifier(
            n_estimators=100,
            max_depth=10,
            class_weight='balanced',
            random_state=42
        )
        model.fit(features_scaled, labels)
        
        # Save model
        self.models[event_type] = model
        self.scalers[event_type] = scaler
        
        model_path = self.model_dir / f"model_{event_type}.pkl"
        scaler_path = self.model_dir / f"scaler_{event_type}.pkl"
        
        with open(model_path, 'wb') as f:
            pickle.dump(model, f)
        with open(scaler_path, 'wb') as f:
            pickle.dump(scaler, f)
    
    def predict(self, features: Dict[str, float], event_type: str) -> Dict[str, Any]:
        """
        Predict probability of event occurrence.
        
        Args:
            features: Feature dictionary
            event_type: Type of event to predict
            
        Returns:
            Prediction results with probability and confidence
        """
        if event_type not in self.models:
            # Return baseline prediction if no model trained
            return self._baseline_prediction(features, event_type)
        
        model = self.models[event_type]
        scaler = self.scalers[event_type]
        
        # Convert features to array (ensure consistent feature order)
        feature_names = self._get_feature_names()
        feature_array = np.array([[features.get(f, 0) for f in feature_names]])
        feature_array_scaled = scaler.transform(feature_array)
        
        # Get prediction and probability
        prediction = model.predict(feature_array_scaled)[0]
        probabilities = model.predict_proba(feature_array_scaled)[0]
        
        return {
            'event_type': event_type,
            'prediction': int(prediction),
            'probability': float(probabilities[1]),  # Probability of class 1
            'confidence': float(max(probabilities)),
            'model_version': self.MODEL_VERSION
        }
    
    def _baseline_prediction(self, features: Dict[str, float], event_type: str) -> Dict[str, Any]:
        """Generate baseline statistical prediction when no model is available."""
        
        # Simple statistical heuristic
        base_probability = 0.3  # Base probability
        
        # Adjust based on recent activity
        count_7d = features.get('event_count_7d', 0)
        count_30d = features.get('event_count_30d', 0)
        
        if count_7d > 10:
            probability = min(0.8, base_probability + 0.3)
        elif count_30d > 20:
            probability = min(0.7, base_probability + 0.2)
        else:
            probability = base_probability
        
        # Adjust for solar cycle phase
        cycle_phase = features.get('solar_cycle_phase', 0.5)
        if 0.4 < cycle_phase < 0.6:  # Solar maximum
            probability = min(0.9, probability + 0.15)
        
        return {
            'event_type': event_type,
            'prediction': 1 if probability > 0.5 else 0,
            'probability': probability,
            'confidence': 0.5,
            'model_version': 'baseline',
            'method': 'statistical_heuristic'
        }
    
    def _get_feature_names(self) -> List[str]:
        """Return ordered list of feature names."""
        return [
            'solar_cycle_phase', 'solar_cycle_sin', 'solar_cycle_cos',
            'event_count_7d', 'event_count_14d', 'event_count_30d', 'event_count_90d',
            'flare_count_7d', 'flare_count_14d', 'flare_count_30d', 'flare_count_90d',
            'cme_count_7d', 'cme_count_14d', 'cme_count_30d', 'cme_count_90d',
            'storm_count_7d', 'storm_count_14d', 'storm_count_30d', 'storm_count_90d',
            'days_since_last_flare', 'days_since_last_cme', 'days_since_last_storm',
            'high_risk_30d', 'medium_risk_30d',
            'event_trend_7d', 'event_trend_30d',
            'day_of_year', 'day_of_year_sin', 'day_of_year_cos'
        ]
```

### 5.4 Prediction Engine

Create: `backend/services/prediction/engine.py`

```python
from typing import Dict, Any, Optional, List
from datetime import datetime, timedelta
import logging

from .features import PredictionFeatures
from .model import SpaceWeatherPredictor

logger = logging.getLogger(__name__)


class PredictionEngine:
    """
    Main prediction engine that coordinates feature extraction and prediction.
    """
    
    def __init__(self, cache_service=None):
        self.predictor = SpaceWeatherPredictor()
        self.cache_service = cache_service
        self._cached_prediction: Optional[Dict] = None
        self._prediction_cache_time: Optional[datetime] = None
        self._prediction_cache_ttl = 3600  # 1 hour
    
    def get_current_prediction(self) -> Optional[Dict]:
        """
        Get current prediction for next significant event.
        Uses cached prediction if still valid.
        """
        # Check if cached prediction is still valid
        if (self._cached_prediction is not None and 
            self._prediction_cache_time is not None and
            (datetime.utcnow() - self._prediction_cache_time).total_seconds() < self._prediction_cache_ttl):
            return self._cached_prediction
        
        # Generate new prediction
        prediction = self._generate_prediction()
        
        # Cache the result
        self._cached_prediction = prediction
        self._prediction_cache_time = datetime.utcnow()
        
        return prediction
    
    def _generate_prediction(self) -> Dict[str, Any]:
        """Generate new prediction based on cached data."""
        
        # Get historical events from cache
        events = self._get_historical_events()
        
        if not events:
            logger.warning("No historical events available for prediction")
            return self._empty_prediction()
        
        # Extract features for today
        target_date = datetime.utcnow()
        features = PredictionFeatures.extract_features(events, target_date)
        
        # Make predictions for each event type
        predictions = {}
        overall_probability = 0.0
        highest_prob_event = None
        highest_prob = 0.0
        
        for event_type in ['FLR', 'CME', 'GST']:
            pred = self.predictor.predict(features, event_type)
            predictions[event_type] = pred
            
            if pred['probability'] > highest_prob:
                highest_prob = pred['probability']
                highest_prob_event = event_type
        
        # Calculate overall probability (weighted average)
        if predictions:
            overall_probability = sum(p['probability'] for p in predictions.values()) / len(predictions)
        
        # Determine expected severity based on recent events
        expected_severity = self._predict_severity(events)
        
        return {
            'next_event_probability': round(overall_probability, 2),
            'event_type': highest_prob_event or 'UNKNOWN',
            'expected_severity': expected_severity,
            'confidence': round(highest_prob, 2),
            'prediction_date': target_date.strftime('%Y-%m-%d'),
            'by_type': predictions,
            'generated_at': target_date.isoformat()
        }
    
    def _get_historical_events(self) -> List[Dict]:
        """Get historical events from cache service."""
        if self.cache_service is None:
            return []
        
        # Get 90-day cached data for historical analysis
        cache_data = self.cache_service.get_cached_data(90)
        
        if cache_data and 'events' in cache_data:
            events = []
            for event_type, event_list in cache_data['events'].items():
                for event in event_list:
                    event['eventType'] = event_type.upper()
                    events.append(event)
            return events
        
        return []
    
    def _predict_severity(self, events: List[Dict]) -> str:
        """Predict expected severity of next event."""
        
        # Get recent high-risk events
        recent_high_risk = [e for e in events 
                          if e.get('riskLevel') == 'HIGH' 
                          and self._is_recent(e, 30)]
        
        if recent_high_risk:
            # Check for X-class flares or severe storms
            for event in recent_high_risk:
                severity = str(event.get('severity', '')).upper()
                if 'X' in severity or 'KP 7' in severity or 'KP 8' in severity or 'KP 9' in severity:
                    return 'X-class or Severe'
            
            return 'M-class or higher'
        
        # Check medium risk
        recent_medium = [e for e in events 
                        if e.get('riskLevel') == 'MEDIUM'
                        and self._is_recent(e, 14)]
        
        if recent_medium:
            return 'M-class'
        
        return 'C-class or lower'
    
    def _is_recent(self, event: Dict, days: int) -> bool:
        """Check if event is within recent days."""
        try:
            event_time = datetime.fromisoformat(event.get('eventTime', '').replace('Z', '+00:00'))
            return (datetime.utcnow() - event_time).days <= days
        except:
            return False
    
    def _empty_prediction(self) -> Dict[str, Any]:
        """Return empty prediction when no data available."""
        return {
            'next_event_probability': None,
            'event_type': None,
            'expected_severity': None,
            'confidence': None,
            'prediction_date': datetime.utcnow().strftime('%Y-%m-%d'),
            'status': 'insufficient_data'
        }
    
    def update_model(self, events: List[Dict]):
        """
        Update prediction model with new events.
        Called when new data is cached.
        """
        # This would typically train on historical data
        # For now, we use the statistical baseline
        logger.info("Prediction model update triggered")
```

---

## 6. Server Startup Integration

### 6.1 Modified app.py Initialization

Add cache preloading on Flask startup:

```python
# In backend/app.py, after app initialization

def initialize_cache_on_startup():
    """Initialize cache service and preload data on server startup."""
    logger.info("Initializing cache service...")
    
    cache_service = get_cache_service()
    nasa_client = get_service('nasa')
    
    # Check if we have valid cache
    needs_refresh = False
    for days in [7, 30, 90]:
        if not cache_service.is_cache_valid(days):
            needs_refresh = True
            break
    
    if needs_refresh:
        logger.info("Cache needs refresh, starting preloading...")
        
        # Run in background to not block startup
        import threading
        def preload_task():
            try:
                for days in [7, 30, 90]:
                    logger.info(f"Preloading {days}-day cache...")
                    cache_service.refresh_cache(days, nasa_client)
                    logger.info(f"✓ {days}-day cache preloaded")
                
                # Initialize prediction engine
                logger.info("Initializing prediction engine...")
                prediction_engine = get_prediction_engine()
                prediction_engine.get_current_prediction()
                logger.info("✓ Prediction engine initialized")
                
            except Exception as e:
                logger.error(f"Cache preloading error: {e}")
        
        preload_thread = threading.Thread(target=preload_task, daemon=True)
        preload_thread.start()
        
        logger.info("Cache preloading started in background")
    else:
        logger.info("Cache is valid, skipping preloading")

# Run initialization
with app.app_context():
    initialize_cache_on_startup()
```

---

## 7. File Structure

### 7.1 New Directory Layout

```
backend/
├── app.py                          # Modified: Added cache integration
├── config.py                       # Modified: New cache config
├── requirements.txt               # Modified: New dependencies
│
├── services/
│   ├── nasa_client.py              # Existing
│   ├── data_processor.py          # Existing
│   ├── risk_classifier.py         # Existing
│   ├── noaa_client.py             # Existing
│   │
│   ├── cache_service.py           # NEW: Cache management
│   ├── scheduler_service.py       # NEW: Background scheduler
│   │
│   └── prediction/                # NEW: ML Prediction Module
│       ├── __init__.py
│       ├── features.py             # Feature extraction
│       ├── model.py               # ML model
│       └── engine.py               # Prediction engine
│
├── cache/                         # NEW: Cache storage directory
│   ├── data_7d.json
│   ├── data_30d.json
│   ├── data_90d.json
│   ├── metadata.json
│   └── space_weather.db            # SQLite database
│
├── models/                        # NEW: ML model storage
│   ├── model_FLR.pkl
│   ├── model_CME.pkl
│   ├── model_GST.pkl
│   └── scalers/
│
├── scripts/                       # NEW: Utility scripts
│   ├── __init__.py
│   └── preload_data.py            # Manual data preloading
│
└── tests/
    ├── test_cache_service.py      # NEW
    └── test_prediction.py         # NEW
```

### 7.2 New Dependencies

Add to `backend/requirements.txt`:

```
# Data caching and scheduling
APScheduler==3.10.4

# Database
sqlite3 (built-in)

# ML (optional, for prediction model)
scikit-learn==1.3.0
numpy==1.24.3

# Additional utilities
python-dotenv==1.0.0
```

---

## 8. API Endpoint Summary

### 8.1 Modified Endpoints

| Endpoint | Method | Change |
|----------|--------|--------|
| `/api/events` | GET | Added `is_cached`, `cached_at`, `prediction` fields |
| `/api/health` | GET | May include cache status |

### 8.2 New Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/cache/status` | GET | Get cache status for all time ranges |
| `/api/cache/refresh` | POST | Manually trigger cache refresh |
| `/api/prediction` | GET | Get current event prediction |
| `/api/prediction/retrain` | POST | Retrain prediction model |

---

## 9. Implementation Phases

### Phase 1: Cache Service Implementation

**Duration:** 1-2 days

**Tasks:**
1. Create `cache_service.py` with JSON and SQLite storage
2. Implement `get_cached_data()` and `save_cached_data()` methods
3. Add `is_cache_valid()` for checking cache freshness
4. Create cache directory and initialize database
5. Write unit tests for cache service

**Deliverables:**
- `backend/services/cache_service.py`
- Unit tests in `backend/tests/test_cache_service.py`

### Phase 2: Fallback Integration

**Duration:** 1 day

**Tasks:**
1. Modify `app.py` to integrate cache fallback
2. Add `is_cached` field to API responses
3. Add cache timestamp to metadata
4. Implement `_determine_cache_days()` logic
5. Add cache status endpoint
6. Test fallback with simulated API failure

**Deliverables:**
- Modified `backend/app.py`
- New `/api/cache/status` endpoint

### Phase 3: Scheduler and Preload Script

**Duration:** 1 day

**Tasks:**
1. Create `scheduler_service.py` with APScheduler
2. Implement background cache refresh
3. Add startup cache initialization
4. Create `scripts/preload_data.py` for manual preloading
5. Add configuration options for refresh intervals

**Deliverables:**
- `backend/services/scheduler_service.py`
- `backend/scripts/preload_data.py`
- Modified `app.py` for startup initialization

### Phase 4: ML Prediction System

**Duration:** 2-3 days

**Tasks:**
1. Create `services/prediction/` module
2. Implement `PredictionFeatures` class
3. Implement `SpaceWeatherPredictor` class
4. Implement `PredictionEngine` class
5. Add baseline statistical prediction
6. Add `/api/prediction` endpoint
7. Integrate prediction into `/api/events` response

**Deliverables:**
- `backend/services/prediction/` module
- New `/api/prediction` endpoint
- Prediction data in `/api/events` response

### Phase 5: Frontend Updates

**Duration:** 1 day

**Tasks:**
1. Add cache indicator UI component
2. Update JavaScript to handle `is_cached` field
3. Display cache timestamp
4. Add prediction display (if desired)
5. Test fallback scenarios

**Deliverables:**
- Updated frontend UI with cache indicator

### Phase 6: Testing and Optimization

**Duration:** 1-2 days

**Tasks:**
1. Integration testing with mock NASA API failures
2. Load testing for cache performance
3. Prediction accuracy evaluation
4. Documentation update
5. Bug fixes and optimizations

**Deliverables:**
- Test reports
- Updated documentation

---

## 10. Security Considerations

1. **Cache Validation**: Validate cached data structure before use to prevent injection attacks
2. **Rate Limiting**: Already implemented via Flask-Limiter, continue protecting new endpoints
3. **Cache Size Limits**: Implement maximum cache size to prevent disk exhaustion
4. **API Key Protection**: NASA API key already handled via environment variables
5. **Input Validation**: Use Marshmallow schemas for all new endpoints

---

## 11. Monitoring and Observability

### 11.1 Logging

Add structured logging for cache operations:

```python
logger.info("Cache hit", extra={
    "cache_key": "30d",
    "records": 45,
    "age_seconds": 1800
})

logger.warning("Cache miss, falling back", extra={
    "reason": "expired",
    "requested_days": 30
})
```

### 11.2 Health Check Enhancement

```python
@app.route('/api/health', methods=['GET'])
def health_check():
    cache_service = get_cache_service()
    cache_stats = cache_service.get_cache_stats()
    
    return jsonify({
        'status': 'ok',
        'service': 'Space Weather Intelligence Dashboard',
        'version': '2.0.0-stable',
        'cache': {
            '7d_valid': cache_stats['7d']['is_valid'],
            '30d_valid': cache_stats['30d']['is_valid'],
            '90d_valid': cache_stats['90d']['is_valid']
        },
        'timestamp': datetime.utcnow().isoformat()
    })
```

---

## 12. Rollback Strategy

If issues arise during deployment:

1. **Quick Rollback**: Revert to previous `app.py` - cache is backward compatible
2. **Feature Flags**: Can disable cache fallback via environment variable
3. **Cache Clear**: `/api/cache/clear` endpoint to reset cache state

---

## 13. Success Metrics

- [ ] NASA API failures no longer show empty data to users
- [ ] Cache is populated within 30 seconds of server startup
- [ ] API response includes cache status indicator
- [ ] Prediction endpoint returns probability for next event
- [ ] Manual preload script successfully fetches all time ranges
- [ ] All existing tests continue to pass
- [ ] Frontend displays cache indicator correctly

---

## Appendix A: Error Handling

### A.1 Cache-Related Errors

| Error | Handling |
|-------|----------|
| Cache file corrupted | Delete and re-fetch |
| SQLite database locked | Retry with exponential backoff |
| Disk full | Alert and disable caching |
| Stale cache (>7 days) | Force refresh and warn |

### A.2 Prediction Errors

| Scenario | Handling |
|----------|----------|
| No historical data | Return `insufficient_data` status |
| Model not trained | Use baseline statistical prediction |
| Invalid features | Use default values |

---

## Appendix B: Configuration Reference

```python
# backend/config.py additions

# Cache Configuration
CACHE_DIR = os.getenv('CACHE_DIR', 'cache')
CACHE_7_DAY_PATH = os.path.join(CACHE_DIR, 'data_7d.json')
CACHE_30_DAY_PATH = os.path.join(CACHE_DIR, 'data_30d.json')
CACHE_90_DAY_PATH = os.path.join(CACHE_DIR, 'data_90d.json')
CACHE_METADATA_PATH = os.path.join(CACHE_DIR, 'metadata.json')
MAX_CACHE_AGE_HOURS = int(os.getenv('MAX_CACHE_AGE_HOURS', '24'))

# Scheduler Configuration
AUTO_REFRESH_INTERVAL = int(os.getenv('AUTO_REFRESH_INTERVAL', '3600'))
PREDICTION_UPDATE_INTERVAL = int(os.getenv('PREDICTION_UPDATE_INTERVAL', '7200'))

# ML Model Configuration
MODEL_DIR = os.getenv('MODEL_DIR', 'models')
ENABLE_PREDICTION = os.getenv('ENABLE_PREDICTION', 'true').lower() == 'true'
```

---

**End of Document**
