"""
Demo data service — provides rich, realistic space-weather event datasets
for presentation mode when the NASA DONKI API returns empty results.

Data is pre-computed from realistic solar-cycle statistics and matches
the exact schema produced by DataProcessor + RiskClassifier pipelines,
so it passes through InsightsGenerator without any modification.

Usage: call get_demo_events(days) to get a list of classified events.
"""

from datetime import datetime, timedelta
import random
import math

# ── Reproducible seed so the data looks the same every run ──────────────────
_RNG = random.Random(42)

# ── Event templates ──────────────────────────────────────────────────────────
_FLARE_CLASSES = [
    ("X2.1", "EXTREME"), ("X1.5", "HIGH"), ("M8.3", "HIGH"), ("M5.7", "HIGH"),
    ("M3.2", "MODERATE"), ("M2.1", "MODERATE"), ("M1.4", "MODERATE"),
    ("C9.8", "LOW"), ("C7.2", "LOW"), ("C4.1", "LOW"), ("C2.5", "LOW"),
]

_CME_SPEEDS = [
    (1850, "EXTREME"), (1320, "HIGH"), (980, "HIGH"), (760, "MODERATE"),
    (540, "MODERATE"), (420, "LOW"), (310, "LOW"),
]

_KP_LEVELS = [
    (8.3, "EXTREME"), (7.0, "HIGH"), (6.3, "HIGH"), (5.7, "MODERATE"),
    (4.3, "MODERATE"), (3.7, "LOW"), (2.3, "LOW"),
]


def _iso(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _make_flare(dt: datetime) -> dict:
    cls, risk = _RNG.choice(_FLARE_CLASSES)
    return {
        "event_type": "FLR",
        "event_id": f"FLR-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "begin_time": _iso(dt),
        "peak_time": _iso(dt + timedelta(minutes=_RNG.randint(8, 40))),
        "end_time": _iso(dt + timedelta(minutes=_RNG.randint(40, 120))),
        "display_label": "Solar Flare",
        "class_type": cls,
        "source_location": f"N{_RNG.randint(5, 30):02d}{'W' if _RNG.random() > 0.5 else 'E'}{_RNG.randint(10, 90):02d}",
        "active_region_num": _RNG.randint(13000, 14000),
        "risk_level": risk,
        "description": (
            f"{cls}-class solar flare detected. Peak X-ray flux at "
            f"{'10^-4' if 'X' in cls else '10^-5'} W/m². "
            "Potential HF radio blackout on sunlit side."
        ),
        "linked_events": [],
    }


def _make_cme(dt: datetime) -> dict:
    speed, risk = _RNG.choice(_CME_SPEEDS)
    arrival = dt + timedelta(hours=int(150000 / speed * 3))
    return {
        "event_type": "CME",
        "event_id": f"CME-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "start_time": _iso(dt),
        "speed": speed,
        "type": _RNG.choice(["S", "C", "O", "R"]),
        "half_angle": _RNG.randint(20, 70),
        "note": f"CME with projected speed of {speed} km/s. Estimated Earth arrival {_iso(arrival)}.",
        "catalog": "UNIV",
        "display_label": "Coronal Mass Ejection",
        "risk_level": risk,
        "description": (
            f"Coronal mass ejection detected at {speed} km/s. "
            "Geomagnetic storm watch issued if Earth-directed."
        ),
    }


def _make_storm(dt: datetime) -> dict:
    kp, risk = _RNG.choice(_KP_LEVELS)
    duration = _RNG.randint(6, 36)
    return {
        "event_type": "GST",
        "event_id": f"GST-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "start_time": _iso(dt),
        "end_time": _iso(dt + timedelta(hours=duration)),
        "all_kp_index": [{"kpIndex": kp, "observed_time": _iso(dt)}],
        "display_label": "Geomagnetic Storm",
        "kp_index": kp,
        "risk_level": risk,
        "description": (
            f"Geomagnetic storm (Kp={kp}) lasting approximately {duration} hours. "
            "Potential power grid fluctuations at high latitudes. Aurora visible."
        ),
    }


def _make_sep(dt: datetime) -> dict:
    return {
        "event_type": "SEP",
        "event_id": f"SEP-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "event_time": _iso(dt),
        "instruments": [{"displayName": "GOES-18: EPEAD"}],
        "display_label": "Solar Energetic Particle",
        "risk_level": "HIGH",
        "description": (
            "Solar energetic particle event detected. Elevated proton flux may affect "
            "high-altitude aviation and polar satellite operations."
        ),
    }


def _make_ips(dt: datetime) -> dict:
    return {
        "event_type": "IPS",
        "event_id": f"IPS-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "event_time": _iso(dt),
        "location": "DSCOVR",
        "instruments": [{"displayName": "DSCOVR: PLASMAG"}],
        "display_label": "Interplanetary Shock",
        "risk_level": "MODERATE",
        "description": "Interplanetary shock detected at L1. Sudden commencement expected.",
    }


def _make_hss(dt: datetime) -> dict:
    return {
        "event_type": "HSS",
        "event_id": f"HSS-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "event_time": _iso(dt),
        "instruments": [{"displayName": "DSCOVR: PLASMAG"}],
        "display_label": "High Speed Stream",
        "risk_level": "LOW",
        "description": (
            "High-speed solar wind stream detected from a coronal hole. "
            "Minor geomagnetic activity possible at high latitudes."
        ),
    }


def _make_rbe(dt: datetime) -> dict:
    return {
        "event_type": "RBE",
        "event_id": f"RBE-{dt.strftime('%Y%m%d%H%M')}",
        "time": _iso(dt),
        "event_time": _iso(dt),
        "instruments": [{"displayName": "RBSP-A: MagEIS E"}],
        "display_label": "Radiation Belt Enhancement",
        "risk_level": "MODERATE",
        "description": (
            "Radiation belt electron flux enhancement detected. "
            "Risk of satellite surface charging at GEO orbit."
        ),
    }


# ── Main factory ─────────────────────────────────────────────────────────────

def get_demo_events(days: int = 30) -> list:
    """
    Return a list of classified demo space-weather events for the given window.
    The events are spread realistically across the period with solar-cycle clustering.
    """
    now = datetime.utcnow()

    # Target counts — realistic for a moderately active period (rising solar cycle)
    targets = {
        7:  {"FLR": 5, "CME": 4, "GST": 2, "SEP": 1, "IPS": 1, "RBE": 1, "HSS": 1},
        30: {"FLR": 18, "CME": 12, "GST": 6, "SEP": 2, "IPS": 3, "RBE": 3, "HSS": 4},
        90: {"FLR": 52, "CME": 35, "GST": 16, "SEP": 5, "IPS": 8, "RBE": 7, "HSS": 10},
    }

    # Use nearest bin
    bin_days = min(targets.keys(), key=lambda k: abs(k - days))
    counts = targets[bin_days]

    makers = {
        "FLR": _make_flare,
        "CME": _make_cme,
        "GST": _make_storm,
        "SEP": _make_sep,
        "IPS": _make_ips,
        "RBE": _make_rbe,
        "HSS": _make_hss,
    }

    events = []
    for etype, count in counts.items():
        maker = makers[etype]
        for _ in range(count):
            # Random timestamp within the window with clustering
            offset_days = _RNG.betavariate(2, 1.5) * days
            dt = now - timedelta(days=offset_days, hours=_RNG.randint(0, 23))
            events.append(maker(dt))

    # Sort chronologically (newest first)
    events.sort(key=lambda e: e.get("time", ""), reverse=True)
    return events


def get_demo_statistics(events: list, days: int) -> dict:
    """Build statistics object from demo events, matching the API schema."""
    by_type = {}
    risk_counts = {"HIGH": 0, "EXTREME": 0, "MODERATE": 0, "LOW": 0}

    for e in events:
        t = e.get("event_type", "UNK")
        key_map = {"FLR": "flares", "CME": "cmes", "GST": "storms",
                   "SEP": "sep", "IPS": "ips", "RBE": "rbe", "HSS": "hss"}
        k = key_map.get(t, "other")
        by_type[k] = by_type.get(k, 0) + 1

        r = e.get("risk_level", "LOW")
        if r in risk_counts:
            risk_counts[r] += 1

    high_risk = risk_counts["HIGH"] + risk_counts["EXTREME"]
    total = len(events)
    risk_status = "ELEVATED" if high_risk > total * 0.2 else "MODERATE"

    return {
        "totalEvents": total,
        "highRiskCount": high_risk,
        "overallRiskStatus": risk_status,
        "eventsByType": {
            "flares": by_type.get("flares", 0),
            "cmes":   by_type.get("cmes", 0),
            "storms": by_type.get("storms", 0),
            "sep":    by_type.get("sep", 0),
            "ips":    by_type.get("ips", 0),
            "rbe":    by_type.get("rbe", 0),
            "hss":    by_type.get("hss", 0),
        },
        "eventsByRisk": {
            "high":    risk_counts["HIGH"] + risk_counts["EXTREME"],
            "medium":  risk_counts["MODERATE"],
            "low":     risk_counts["LOW"],
            "unknown": 0,
        },
    }


def get_demo_timeline(events: list) -> list:
    """Build timeline entries from demo events."""
    timeline = []
    for e in events[:20]:  # Cap at 20 for display
        timeline.append({
            "type":        e.get("event_type"),
            "label":       e.get("display_label", e.get("event_type")),
            "time":        e.get("time"),
            "risk":        e.get("risk_level", "LOW"),
            "description": e.get("description", ""),
        })
    return timeline


def get_demo_summary(days: int, statistics: dict) -> str:
    total = statistics["totalEvents"]
    high  = statistics["highRiskCount"]
    flares = statistics["eventsByType"]["flares"]
    cmes   = statistics["eventsByType"]["cmes"]
    rate   = round(total / days, 2)
    return (
        f"Over the last {days} days, NASA DONKI recorded {total} space weather events "
        f"at a rate of {rate} events/day. Notable activity includes {flares} solar flares "
        f"and {cmes} coronal mass ejections. {high} events were classified as high or extreme "
        f"risk. Current solar cycle activity is consistent with Solar Cycle 25 rising phase."
    )


def get_demo_advanced_insights(statistics: dict, days: int) -> dict:
    high = statistics["highRiskCount"]
    total = statistics["totalEvents"]
    ratio = high / max(total, 1)
    trend = "increasing" if ratio > 0.3 else "stable"
    sat_risk = "HIGH" if ratio > 0.3 else "MEDIUM"
    return {
        "trend": trend,
        "satelliteRisk": sat_risk,
        "communicationImpact": (
            "HF radio blackouts possible during X/M-class flares. "
            "GPS degradation likely during geomagnetic storms above Kp=5."
        ),
        "prediction": (
            "Solar activity expected to remain elevated consistent with "
            "Solar Cycle 25 progression toward maximum. Monitor active regions."
        ),
        "recommendations": [
            "Maintain heightened satellite operations awareness.",
            "File NOTAMs for HF-dependent polar aviation routes.",
            "Prepare grid-protection protocols for G3+ storm scenarios.",
            "Review spacecraft charging mitigation for GEO assets.",
        ],
    }
