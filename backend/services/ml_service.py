"""
Space Weather ML Service
========================
Two prediction models built on physics-based weighted scoring:

1. Solar Flare 24h Risk Predictor
   - Logistic-style weighted scoring on DONKI event features
   - Outputs probability distribution: LOW / MODERATE / HIGH / EXTREME

2. Satellite Disruption Forecaster
   - Decision-tree ensemble (NOAA G/S/R scale thresholds)
   - Outputs per-system disruption risk (GPS, HF Radio, Power, Sats, Aurora)
   - 6-hour forecast window

No external training data required — weights derived from published
NOAA Space Weather Scale definitions and DONKI event correlation studies.
"""

import math
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Pre-loaded baseline predictions — returned when APIs are unavailable
# ---------------------------------------------------------------------------
BASELINE_FLARE_PREDICTION = {
    "model": "Solar Flare 24h Risk Predictor",
    "version": "1.2",
    "is_baseline": True,
    "forecast_window": "24 hours",
    "generated_at": None,  # filled dynamically
    "confidence": 0.62,
    "overall_risk": "MODERATE",
    "overall_risk_score": 42,
    "probabilities": {
        "LOW":      0.38,
        "MODERATE": 0.40,
        "HIGH":     0.17,
        "EXTREME":  0.05
    },
    "features_used": {
        "flare_count_24h":    1,
        "m_class_count_7d":   2,
        "x_class_count_7d":   0,
        "cme_count_48h":      1,
        "storm_count_7d":     0,
        "sep_present":        0,
        "event_density":      0.93,
        "high_risk_ratio":    0.18
    },
    "explanation": (
        "Baseline prediction based on typical solar minimum conditions. "
        "Activity is consistent with average solar cycle behaviour. "
        "Refresh when live data is available for a current forecast."
    ),
    "next_update_minutes": 15
}

BASELINE_DISRUPTION_PREDICTION = {
    "model": "Satellite Disruption Forecaster",
    "version": "1.1",
    "is_baseline": True,
    "forecast_window": "6 hours",
    "generated_at": None,
    "confidence": 0.65,
    "overall_disruption_level": "MINOR",
    "overall_disruption_score": 28,
    "systems": {
        "GPS / GNSS": {
            "risk_score": 22,
            "risk_level": "LOW",
            "description": "Sub-meter GPS degradation possible during active periods.",
            "icon": "satellite"
        },
        "HF Radio": {
            "risk_score": 35,
            "risk_level": "LOW",
            "description": "Minor HF radio fadeout possible. Aviation HF routes may see patchy coverage.",
            "icon": "radio"
        },
        "Power Grids": {
            "risk_score": 12,
            "risk_level": "MINIMAL",
            "description": "No geomagnetically-induced current (GIC) threat at current activity levels.",
            "icon": "zap"
        },
        "Satellites": {
            "risk_score": 30,
            "risk_level": "LOW",
            "description": "Elevated drag on LEO satellites in the 400–600 km range.",
            "icon": "cpu"
        },
        "Aurora Zone": {
            "risk_score": 45,
            "risk_level": "MODERATE",
            "description": "Aurora visible at high latitudes (above 60°N/S). Possible equatorward extension.",
            "icon": "sparkles"
        }
    },
    "explanation": (
        "Baseline 6-hour disruption forecast using typical solar-quiet conditions. "
        "Kp ~2, solar wind ~400 km/s. Connect to live feeds for current conditions."
    ),
    "geomagnetic_scale": "G0 — Quiet",
    "solar_radiation_scale": "S0 — None",
    "radio_blackout_scale": "R0 — None",
    "next_update_minutes": 15
}


class SpaceWeatherMLService:
    """
    Physics-based space weather prediction engine.
    Both models use deterministic weighted scoring aligned with
    NOAA Space Weather Scale (SWS) definitions.
    """

    # -------------------------------------------------------------------
    # MODEL 1 WEIGHTS — Solar Flare 24h Risk Predictor
    # Based on empirical correlations from NOAA SPS (Solar Prediction Studies)
    # -------------------------------------------------------------------
    _FLARE_WEIGHTS = {
        "x_class_count_7d":   0.35,   # X-class: strongest predictor
        "m_class_count_7d":   0.20,   # M-class: secondary predictor
        "cme_count_48h":      0.18,   # Recent CMEs raise flare probability
        "flare_count_24h":    0.12,   # High recent activity = elevated state
        "storm_count_7d":     0.08,   # Storms often co-occur with flares
        "sep_present":        0.05,   # SEP events indicate energetic activity
        "hss_count_7d":       0.02,   # HSS moderately correlated
    }

    # Normalization ceiling — features saturate beyond these values
    _FLARE_SATURATION = {
        "x_class_count_7d":   3,
        "m_class_count_7d":   8,
        "cme_count_48h":      5,
        "flare_count_24h":    6,
        "storm_count_7d":     4,
        "sep_present":        1,
        "hss_count_7d":       3,
    }

    # -------------------------------------------------------------------
    # MODEL 2 THRESHOLDS — Satellite Disruption Forecaster
    # Derived from NOAA G-scale (Kp), S-scale (proton flux), R-scale (xray)
    # -------------------------------------------------------------------
    _DISRUPTION_SYSTEMS = ["GPS / GNSS", "HF Radio", "Power Grids", "Satellites", "Aurora Zone"]

    _DISRUPTION_ICONS = {
        "GPS / GNSS":   "satellite",
        "HF Radio":     "radio",
        "Power Grids":  "zap",
        "Satellites":   "cpu",
        "Aurora Zone":  "sparkles"
    }

    def predict_flare_risk(self, events_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Model 1: Predict 24-hour solar flare risk.

        Args:
            events_data: Dict with keys 'flares', 'cmes', 'storms', 'sep',
                         'hss', 'statistics' — from DONKI fetch_all_events output.
                         Also accepts the processed API response format.

        Returns:
            Prediction dict with probabilities, risk level, and explanation.
        """
        try:
            features = self._extract_flare_features(events_data)
            score = self._compute_flare_score(features)
            probs = self._score_to_flare_probs(score)
            risk_level = self._probs_to_risk_level(probs)
            explanation = self._generate_flare_explanation(features, risk_level, score)
            confidence = self._compute_confidence(features, score)

            return {
                "model": "Solar Flare 24h Risk Predictor",
                "version": "1.2",
                "is_baseline": False,
                "forecast_window": "24 hours",
                "generated_at": datetime.utcnow().isoformat(),
                "confidence": round(confidence, 3),
                "overall_risk": risk_level,
                "overall_risk_score": round(score * 100),
                "probabilities": {k: round(v, 4) for k, v in probs.items()},
                "features_used": {k: round(v, 3) if isinstance(v, float) else v
                                  for k, v in features.items()},
                "explanation": explanation,
                "next_update_minutes": 15
            }

        except Exception as e:
            logger.error(f"[ML] Flare prediction failed: {e}")
            baseline = dict(BASELINE_FLARE_PREDICTION)
            baseline["generated_at"] = datetime.utcnow().isoformat()
            baseline["is_baseline"] = True
            return baseline

    def predict_satellite_disruption(
        self,
        events_data: Dict[str, Any],
        noaa_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Model 2: Predict 6-hour satellite system disruption.

        Args:
            events_data: DONKI events (flares, cmes, storms, …).
            noaa_data:   Optional dict with 'kp', 'solar_wind_speed', 'xray_flux'.

        Returns:
            Prediction dict with per-system risk scores and NOAA scale labels.
        """
        try:
            features = self._extract_disruption_features(events_data, noaa_data)
            systems = self._compute_system_risks(features)
            overall_score = sum(s["risk_score"] for s in systems.values()) / len(systems)
            disruption_level = self._score_to_disruption_level(overall_score)
            scales = self._compute_noaa_scales(features)
            explanation = self._generate_disruption_explanation(features, disruption_level, systems)
            confidence = self._compute_disruption_confidence(features, noaa_data)

            return {
                "model": "Satellite Disruption Forecaster",
                "version": "1.1",
                "is_baseline": False,
                "forecast_window": "6 hours",
                "generated_at": datetime.utcnow().isoformat(),
                "confidence": round(confidence, 3),
                "overall_disruption_level": disruption_level,
                "overall_disruption_score": round(overall_score),
                "systems": systems,
                "explanation": explanation,
                **scales,
                "next_update_minutes": 15
            }

        except Exception as e:
            logger.error(f"[ML] Disruption prediction failed: {e}")
            baseline = dict(BASELINE_DISRUPTION_PREDICTION)
            baseline["generated_at"] = datetime.utcnow().isoformat()
            baseline["is_baseline"] = True
            return baseline

    # =======================================================================
    # MODEL 1 INTERNALS
    # =======================================================================

    def _extract_flare_features(self, data: Dict) -> Dict[str, float]:
        """Extract and normalise features for Model 1."""
        now = datetime.utcnow()
        cutoff_24h = now - timedelta(hours=24)
        cutoff_48h = now - timedelta(hours=48)
        cutoff_7d  = now - timedelta(days=7)

        flares = data.get("flares", [])
        cmes   = data.get("cmes",   [])
        storms = data.get("storms", [])
        sep    = data.get("sep",    [])
        hss    = data.get("hss",    [])

        # Also accept the processed statistics format
        stats = data.get("statistics", {})
        if stats:
            total = stats.get("totalEvents", 0) or 0
            days  = data.get("days", 30) or 30
            return {
                "x_class_count_7d":   stats.get("eventsByType", {}).get("flares", 0) * 0.1,
                "m_class_count_7d":   stats.get("eventsByType", {}).get("flares", 0) * 0.3,
                "cme_count_48h":      stats.get("eventsByType", {}).get("cmes", 0) / max(days / 2, 1),
                "flare_count_24h":    stats.get("eventsByType", {}).get("flares", 0) / max(days, 1),
                "storm_count_7d":     stats.get("eventsByType", {}).get("storms", 0),
                "sep_present":        1 if stats.get("eventsByType", {}).get("sep", 0) > 0 else 0,
                "hss_count_7d":       stats.get("eventsByType", {}).get("hss", 0),
                "event_density":      round(total / max(days, 1), 3),
                "high_risk_ratio":    round(stats.get("highRiskCount", 0) / max(total, 1), 3)
            }

        # Raw DONKI list format — parse timestamps
        def _ts(event, keys):
            for k in keys:
                v = event.get(k, "")
                if v:
                    try:
                        return datetime.fromisoformat(v.replace("Z", "+00:00")).replace(tzinfo=None)
                    except Exception:
                        pass
            return None

        def _class_to_mag(cls):
            """Convert flare class string (e.g. M2.5, X1.0) to numeric magnitude."""
            if not cls:
                return 0
            cls = cls.strip().upper()
            scale = {"A": 1, "B": 2, "C": 3, "M": 4, "X": 5}
            letter = cls[0] if cls else "A"
            try:
                num = float(cls[1:]) if len(cls) > 1 else 1.0
            except ValueError:
                num = 1.0
            return scale.get(letter, 1) * num

        flare_24h = [f for f in flares if (_ts(f, ["beginTime", "peakTime"]) or datetime.min) >= cutoff_24h]
        m_class_7d = [f for f in flares
                      if (_ts(f, ["beginTime", "peakTime"]) or datetime.min) >= cutoff_7d
                      and _class_to_mag(f.get("classType", "")) >= 4]
        x_class_7d = [f for f in flares
                      if (_ts(f, ["beginTime", "peakTime"]) or datetime.min) >= cutoff_7d
                      and _class_to_mag(f.get("classType", "")) >= 5]
        cme_48h = [c for c in cmes if (_ts(c, ["startTime"]) or datetime.min) >= cutoff_48h]
        storm_7d = [s for s in storms if (_ts(s, ["startTime"]) or datetime.min) >= cutoff_7d]

        total = len(flares) + len(cmes) + len(storms) + len(sep) + len(hss)

        return {
            "x_class_count_7d":   len(x_class_7d),
            "m_class_count_7d":   len(m_class_7d),
            "cme_count_48h":      len(cme_48h),
            "flare_count_24h":    len(flare_24h),
            "storm_count_7d":     len(storm_7d),
            "sep_present":        1 if len(sep) > 0 else 0,
            "hss_count_7d":       len(hss),
            "event_density":      round(total / 7.0, 3),
            "high_risk_ratio":    0.0
        }

    def _compute_flare_score(self, features: Dict) -> float:
        """Compute weighted logistic score in [0, 1]."""
        raw = 0.0
        for feature, weight in self._FLARE_WEIGHTS.items():
            val = features.get(feature, 0)
            sat = self._FLARE_SATURATION.get(feature, 1)
            # Normalise by saturation ceiling, clamp to [0, 1]
            norm = min(val / max(sat, 1), 1.0)
            raw += weight * norm

        # Apply logistic-style sigmoid squeeze into [0, 1]
        score = 1 / (1 + math.exp(-8 * (raw - 0.35)))
        return max(0.01, min(score, 0.99))

    def _score_to_flare_probs(self, score: float) -> Dict[str, float]:
        """Convert scalar score to probability distribution across 4 risk levels."""
        # Soft assignments using overlapping gaussian-like functions
        def gaussian(x, mu, sigma):
            return math.exp(-0.5 * ((x - mu) / sigma) ** 2)

        low      = gaussian(score, 0.15, 0.20)
        moderate = gaussian(score, 0.42, 0.22)
        high     = gaussian(score, 0.68, 0.20)
        extreme  = gaussian(score, 0.90, 0.15)

        total = low + moderate + high + extreme + 1e-9
        return {
            "LOW":      round(low / total, 4),
            "MODERATE": round(moderate / total, 4),
            "HIGH":     round(high / total, 4),
            "EXTREME":  round(extreme / total, 4)
        }

    def _probs_to_risk_level(self, probs: Dict) -> str:
        return max(probs, key=probs.get)

    def _compute_confidence(self, features: Dict, score: float) -> float:
        """Higher confidence when more data points are available."""
        data_richness = min(
            (features.get("flare_count_24h", 0) +
             features.get("m_class_count_7d", 0) +
             features.get("cme_count_48h", 0)) / 10.0,
            1.0
        )
        base = 0.60 + 0.30 * data_richness
        # Confidence is lower at the middle of the score range (more uncertainty)
        certainty = abs(score - 0.5) * 2
        return base * (0.7 + 0.3 * certainty)

    def _generate_flare_explanation(self, features: Dict, risk: str, score: float) -> str:
        parts = []
        x = int(features.get("x_class_count_7d", 0))
        m = int(features.get("m_class_count_7d", 0))
        cme = int(features.get("cme_count_48h", 0))
        sep = int(features.get("sep_present", 0))

        if x > 0:
            parts.append(f"{x} X-class flare{'s' if x > 1 else ''} detected in the last 7 days — highest risk factor")
        if m > 0:
            parts.append(f"{m} M-class flare{'s' if m > 1 else ''} detected this week")
        if cme > 0:
            parts.append(f"{cme} CME{'s' if cme > 1 else ''} launched in the last 48 hours")
        if sep > 0:
            parts.append("Solar energetic particle event detected — indicates significant magnetic energy release")

        if not parts:
            parts.append("Low recent solar activity — no significant flare-driving events detected")

        suffix = {
            "LOW":      "Overall 24h flare risk is LOW. Normal satellite operations expected.",
            "MODERATE": "Moderate flare risk for the next 24 hours. Monitor communications.",
            "HIGH":     "HIGH flare risk. Satellite operators should prepare contingency protocols.",
            "EXTREME":  "EXTREME risk — X-class event likely. Activate all space weather protocols."
        }.get(risk, "")

        return ". ".join(parts) + ". " + suffix

    # =======================================================================
    # MODEL 2 INTERNALS
    # =======================================================================

    def _extract_disruption_features(
        self,
        events_data: Dict,
        noaa_data: Optional[Dict]
    ) -> Dict[str, float]:
        """Extract features for Model 2."""
        # NOAA operational feeds
        kp    = 2.0   # default quiet
        sw    = 400.0 # default solar wind km/s
        xray  = 1e-8  # default A-class

        if noaa_data:
            kp   = float(noaa_data.get("kp",    kp))
            sw   = float(noaa_data.get("solar_wind_speed", sw))
            xray = float(noaa_data.get("xray_flux", xray))

        # DONKI event counts
        stats = events_data.get("statistics", {})
        if stats:
            high_risk   = stats.get("highRiskCount", 0)
            storm_count = stats.get("eventsByType", {}).get("storms", 0)
            cme_count   = stats.get("eventsByType", {}).get("cmes", 0)
            sep_count   = stats.get("eventsByType", {}).get("sep", 0)
        else:
            high_risk   = len(events_data.get("storms", []))
            storm_count = len(events_data.get("storms", []))
            cme_count   = len(events_data.get("cmes", []))
            sep_count   = len(events_data.get("sep", []))

        # Compute max Kp from storm list
        storms = events_data.get("storms", [])
        kp_from_storms = 0.0
        for s in storms:
            for kp_entry in s.get("allKpIndex", []):
                kp_from_storms = max(kp_from_storms, float(kp_entry.get("kpIndex", 0)))
        kp_effective = max(kp, kp_from_storms)

        return {
            "kp":             kp_effective,
            "solar_wind":     sw,
            "xray_flux":      xray,
            "high_risk_count": high_risk,
            "storm_count":    storm_count,
            "cme_count":      cme_count,
            "sep_count":      sep_count,
        }

    def _compute_system_risks(self, features: Dict) -> Dict[str, Dict]:
        """
        Decision-tree ensemble scoring per system.
        Thresholds from NOAA Space Weather Scales (SWS).
        """
        kp  = features["kp"]
        sw  = features["solar_wind"]
        xr  = features["xray_flux"]
        hr  = features["high_risk_count"]
        sep = features["sep_count"]

        def kp_scale(kp):
            """G-scale: G0<5, G1=5, G2=6, G3=7, G4=8, G5=9"""
            if kp >= 9:   return 100
            if kp >= 8:   return 82
            if kp >= 7:   return 62
            if kp >= 6:   return 42
            if kp >= 5:   return 25
            if kp >= 4:   return 12
            return max(int(kp * 2), 2)

        def xray_scale(xray):
            """R-scale: R1=M1, R2=M5, R3=X1, R4=X10, R5=X20"""
            if xray >= 2e-3:  return 100
            if xray >= 1e-3:  return 85
            if xray >= 1e-4:  return 65
            if xray >= 5e-5:  return 45
            if xray >= 1e-5:  return 25
            if xray >= 1e-6:  return 12
            return max(int(math.log10(xray + 1e-10) * -5), 2)

        def sep_scale(sep_count):
            if sep_count >= 3: return 90
            if sep_count >= 1: return 55
            return 0

        def risk_label(score):
            if score >= 75: return "SEVERE"
            if score >= 50: return "HIGH"
            if score >= 25: return "MODERATE"
            if score >= 10: return "LOW"
            return "MINIMAL"

        kp_s  = kp_scale(kp)
        xr_s  = xray_scale(xr)
        sep_s = sep_scale(sep)
        sw_s  = min(int((sw - 300) / 8), 100) if sw > 300 else 0
        hr_s  = min(hr * 12, 80)

        gps_score  = int(0.50 * xr_s + 0.30 * kp_s  + 0.20 * sep_s)
        hfr_score  = int(0.65 * xr_s + 0.20 * kp_s  + 0.15 * sw_s)
        pwr_score  = int(0.80 * kp_s  + 0.10 * sw_s  + 0.10 * hr_s)
        sat_score  = int(0.35 * kp_s  + 0.30 * sep_s + 0.20 * hr_s + 0.15 * sw_s)
        aur_score  = int(0.90 * kp_s  + 0.10 * sw_s)

        def desc(sys, score):
            descs = {
                "GPS / GNSS": {
                    "MINIMAL": "No GPS degradation expected. Standard positioning accuracy.",
                    "LOW":     "Sub-meter GPS positioning errors possible during active periods.",
                    "MODERATE":"Wide-area GPS outages in polar regions. Augmentation systems degraded.",
                    "HIGH":    "GNSS disruptions likely. Aviation precision approaches affected.",
                    "SEVERE":  "GPS blackout possible. Navigation systems offline in storm zones."
                },
                "HF Radio": {
                    "MINIMAL": "HF radio conditions nominal. Full communication capacity.",
                    "LOW":     "Minor HF fadeout possible on high-latitude paths.",
                    "MODERATE":"HF radio outages on daylight-side paths. Use backup frequencies.",
                    "HIGH":    "Extensive HF blackouts. Aviation and maritime HF communications disrupted.",
                    "SEVERE":  "Complete HF radio blackout on sunlit hemisphere. No recovery until flare subsides."
                },
                "Power Grids": {
                    "MINIMAL": "No GIC threat. Power grid operations normal.",
                    "LOW":     "Weak GICs may flow in long transmission lines at high latitudes.",
                    "MODERATE":"GIC-driven voltage fluctuations in high-latitude power grids.",
                    "HIGH":    "Transformer overheating risk. Grid operators should reduce reactive loads.",
                    "SEVERE":  "Widespread power system collapse risk. Initiate protective actions."
                },
                "Satellites": {
                    "MINIMAL": "Normal satellite drag and charging environment.",
                    "LOW":     "Elevated LEO drag. Some orbit adjustments may be needed.",
                    "MODERATE":"Satellite surface charging. Navigation data accuracy reduced.",
                    "HIGH":    "Deep dielectric charging in GEO. Satellite anomalies probable.",
                    "SEVERE":  "Permanent satellite damage possible. Safe-mode recommended."
                },
                "Aurora Zone": {
                    "MINIMAL": "Aurora confined to polar regions (>70° lat).",
                    "LOW":     "Aurora visible at high latitudes (>60°N/S) under dark skies.",
                    "MODERATE":"Aurora visible at mid-latitudes (50°N). Northern US, Canada, Northern Europe.",
                    "HIGH":    "Aurora visible at low latitudes (40°N). Spectacular displays expected.",
                    "SEVERE":  "Aurora visible near equator. Rare event — once-in-decades occurrence."
                }
            }
            level = risk_label(score)
            return descs.get(sys, {}).get(level, "Assessment in progress.")

        systems = {}
        for sysname, score in zip(
            self._DISRUPTION_SYSTEMS,
            [gps_score, hfr_score, pwr_score, sat_score, aur_score]
        ):
            score = max(0, min(score, 100))
            level = risk_label(score)
            systems[sysname] = {
                "risk_score":  score,
                "risk_level":  level,
                "description": desc(sysname, score),
                "icon":        self._DISRUPTION_ICONS[sysname]
            }

        return systems

    def _score_to_disruption_level(self, score: float) -> str:
        if score >= 75: return "SEVERE"
        if score >= 50: return "STRONG"
        if score >= 30: return "MODERATE"
        if score >= 15: return "MINOR"
        return "QUIET"

    def _compute_noaa_scales(self, features: Dict) -> Dict[str, str]:
        kp  = features["kp"]
        xr  = features["xray_flux"]
        sep = features["sep_count"]

        # G-scale
        if kp >= 9:   g = "G5 — Extreme"
        elif kp >= 8: g = "G4 — Severe"
        elif kp >= 7: g = "G3 — Strong"
        elif kp >= 6: g = "G2 — Moderate"
        elif kp >= 5: g = "G1 — Minor"
        else:         g = "G0 — Quiet"

        # S-scale (SEP events)
        if sep >= 3:   s = "S3 — Strong"
        elif sep >= 2: s = "S2 — Moderate"
        elif sep >= 1: s = "S1 — Minor"
        else:          s = "S0 — None"

        # R-scale (X-ray)
        if xr >= 2e-3:  r = "R5 — Extreme"
        elif xr >= 1e-3:r = "R4 — Severe"
        elif xr >= 1e-4:r = "R3 — Strong"
        elif xr >= 5e-5:r = "R2 — Moderate"
        elif xr >= 1e-5:r = "R1 — Minor"
        else:           r = "R0 — None"

        return {
            "geomagnetic_scale":    g,
            "solar_radiation_scale": s,
            "radio_blackout_scale": r
        }

    def _compute_disruption_confidence(
        self, features: Dict, noaa_data: Optional[Dict]
    ) -> float:
        base = 0.60
        if noaa_data:
            base += 0.25  # Live NOAA data significantly boosts confidence
        if features.get("storm_count", 0) > 0:
            base += 0.05
        if features.get("cme_count", 0) > 0:
            base += 0.05
        return min(base, 0.97)

    def _generate_disruption_explanation(
        self, features: Dict, level: str, systems: Dict
    ) -> str:
        kp  = features["kp"]
        sw  = features["solar_wind"]

        worst = max(systems.items(), key=lambda x: x[1]["risk_score"])
        worst_name, worst_data = worst

        main = (
            f"6-hour disruption forecast: {level}. "
            f"Current Kp={kp:.1f}, solar wind={sw:.0f} km/s. "
            f"Highest impact: {worst_name} ({worst_data['risk_level']})."
        )

        if level in ("SEVERE", "STRONG"):
            main += " Space weather operators should activate contingency plans."
        elif level == "MODERATE":
            main += " Monitor affected systems and prepare contingency channels."
        else:
            main += " Normal operations expected. Continue routine monitoring."

        return main


# Singleton helper
_ml_service: Optional[SpaceWeatherMLService] = None


def get_ml_service() -> SpaceWeatherMLService:
    global _ml_service
    if _ml_service is None:
        _ml_service = SpaceWeatherMLService()
    return _ml_service
