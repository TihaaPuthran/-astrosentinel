import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger(__name__)


class NoaaSpaceWeatherClient:
    """
    Client for NOAA SWPC public JSON feeds.

    These endpoints are unauthenticated and commonly used for operational
    situational awareness (Kp index, solar wind, X-ray flux).
    """

    BASE = "https://services.swpc.noaa.gov/json"

    def __init__(self):
        self.last_error: Optional[str] = None

    def _get_json(self, path: str, timeout: int = 10) -> Any:
        self.last_error = None
        url = f"{self.BASE}/{path.lstrip('/')}"
        try:
            resp = requests.get(url, timeout=timeout)
            resp.raise_for_status()
            return resp.json()
        except Exception as e:
            self.last_error = str(e)
            logger.error(f"NOAA SWPC fetch failed: {url} ({self.last_error})")
            raise

    def fetch_kp_3day(self) -> Dict[str, Any]:
        """
        Returns the SWPC 3-day forecast Kp (table) if reachable.
        """
        data = self._get_json("planetary_k_index_3_day.json", timeout=10)
        # Response is usually a list of records with time_tag and kp_index.
        return {"records": data or []}

    def fetch_kp_1min_recent(self, minutes: int = 180) -> Dict[str, Any]:
        """
        Returns recent Kp measurements (1-minute cadence), trimmed to the last N minutes.
        """
        minutes = max(15, min(int(minutes), 24 * 60))
        data = self._get_json("planetary_k_index_1m.json", timeout=10) or []

        cutoff = datetime.now(timezone.utc) - timedelta(minutes=minutes)
        records: List[Dict[str, Any]] = []
        for row in data:
            try:
                t = row.get("time_tag")
                if not t:
                    continue
                # Example: "2024-01-01T00:00:00Z"
                dt = datetime.fromisoformat(t.replace("Z", "+00:00"))
                if dt >= cutoff:
                    records.append(row)
            except Exception:
                continue

        latest = records[-1] if records else (data[-1] if data else None)
        return {"latest": latest, "records": records}

    def fetch_solar_wind_1min_recent(self, minutes: int = 180) -> Dict[str, Any]:
        """
        Returns recent solar wind (speed/density/temp) in 1-minute cadence.
        """
        minutes = max(15, min(int(minutes), 24 * 60))
        data = self._get_json("rtsw/rtsw_wind_1m.json", timeout=10) or []

        cutoff = datetime.now(timezone.utc) - timedelta(minutes=minutes)
        records: List[Dict[str, Any]] = []
        for row in data:
            try:
                t = row.get("time_tag")
                if not t:
                    continue
                dt = datetime.fromisoformat(t.replace("Z", "+00:00"))
                if dt >= cutoff:
                    records.append(row)
            except Exception:
                continue

        latest = records[-1] if records else (data[-1] if data else None)
        return {"latest": latest, "records": records}

    def fetch_xray_1min_recent(self, minutes: int = 180) -> Dict[str, Any]:
        """
        Returns recent GOES X-ray flux (0.1-0.8nm and 0.05-0.4nm).
        """
        minutes = max(15, min(int(minutes), 24 * 60))
        data = self._get_json("goes/primary/xrays-1-day.json", timeout=10) or []

        cutoff = datetime.now(timezone.utc) - timedelta(minutes=minutes)
        records: List[Dict[str, Any]] = []
        for row in data:
            try:
                t = row.get("time_tag")
                if not t:
                    continue
                dt = datetime.fromisoformat(t.replace("Z", "+00:00"))
                if dt >= cutoff:
                    records.append(row)
            except Exception:
                continue

        latest = records[-1] if records else (data[-1] if data else None)
        return {"latest": latest, "records": records}

