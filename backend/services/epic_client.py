import requests
import logging
from datetime import datetime
from typing import Dict, List, Optional
import os

logger = logging.getLogger(__name__)

class EpicClient:
    """
    Client for NASA's EPIC (Earth Polychromatic Imaging Camera) API.
    Provides access to daily imagery collected by DSCOVR's EPIC instrument.
    """
    
    BASE_URL = "https://api.nasa.gov/EPIC"
    ARCHIVE_URL = "https://epic.gsfc.nasa.gov/archive/natural"
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.environ.get('NASA_API_KEY', 'DEMO_KEY')
        # Populated when upstream calls fail; used by the API layer
        # to distinguish "no images today" from "can't reach NASA".
        self.last_error: Optional[str] = None
        
    def fetch_latest_images(self) -> List[Dict]:
        """
        Fetch metadata for the most recent available EPIC images.
        Includes constructed image URLs for the frontend.
        
        Returns:
            List of image metadata dictionaries with 'image_url' added
        """
        # Clear previous error state
        self.last_error = None

        try:
            # NASA's EPIC "latest" endpoint can legitimately return an empty list
            # (e.g., data delay). In that case, fall back to the most recent
            # available date and fetch imagery for that date.
            params = {'api_key': self.api_key}

            def _get_json(url: str):
                resp = requests.get(url, params=params, timeout=10)
                resp.raise_for_status()
                return resp.json()

            def _process(items: List[Dict]) -> List[Dict]:
                processed_images: List[Dict] = []
                for item in items or []:
                    # Date format in response: "2023-10-25 00:36:28"
                    date_str = (item.get('date', '') or '').split(' ')[0]
                    if not date_str or '-' not in date_str:
                        continue
                    year, month, day = date_str.split('-')

                    image_name = item.get('image', '')
                    if not image_name:
                        continue

                    # Use jpg (smaller ~100KB) instead of png (~3MB) for faster dashboard loading
                    image_url = f"{self.ARCHIVE_URL}/{year}/{month}/{day}/jpg/{image_name}.jpg"

                    processed_images.append({
                        'identifier': item.get('identifier'),
                        'caption': item.get('caption'),
                        'image': image_name,
                        'date': item.get('date'),
                        'centroid_coordinates': item.get('centroid_coordinates'),
                        'dscovr_j2000_position': item.get('dscovr_j2000_position'),
                        'sun_j2000_position': item.get('sun_j2000_position'),
                        'image_url': image_url
                    })
                return processed_images

            latest_url = f"{self.BASE_URL}/api/natural"
            data = _get_json(latest_url)

            if not data:
                # Fall back: get list of all dates, then fetch the most recent date.
                # The EPIC API returns a list like: [{"date":"YYYY-MM-DD"}, ...]
                all_dates_url = f"{self.BASE_URL}/api/natural/all"
                dates = _get_json(all_dates_url) or []
                latest_date = None
                for d in reversed(dates):
                    candidate = (d.get('date') if isinstance(d, dict) else None) or None
                    if candidate:
                        latest_date = candidate
                        break

                if latest_date:
                    dated_url = f"{self.BASE_URL}/api/natural/date/{latest_date}"
                    data = _get_json(dated_url)
                    logger.info(f"EPIC latest empty; fell back to date {latest_date} ({len(data) if data else 0} items)")
                else:
                    logger.warning("EPIC latest empty and no dates available from /all")
                    data = []

            processed_images = _process(data)
            logger.info(f"Fetched {len(processed_images)} EPIC images")
            return processed_images

        except Exception as e:
            self.last_error = str(e)
            logger.error(f"Error fetching EPIC images: {self.last_error}")
            return []
