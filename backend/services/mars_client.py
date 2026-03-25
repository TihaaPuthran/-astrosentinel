import requests
import logging
from typing import Dict, List, Optional
import os

logger = logging.getLogger(__name__)

class MarsClient:
    """
    Client for NASA's Mars APIs.
    Fetches weather data from InSight and imagery from Rovers (Perseverance/Curiosity).
    """
    
    WEATHER_URL = "https://api.nasa.gov/insight_weather/"
    ROVER_URL = "https://api.nasa.gov/mars-photos/api/v1/rovers"
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.environ.get('NASA_API_KEY', 'DEMO_KEY')
        
    def fetch_weather(self) -> Dict:
        """
        Fetch latest Mars weather data from InSight.
        Note: InSight mission has ended, so this may return historical or empty data.
        """
        try:
            params = {
                'api_key': self.api_key,
                'feedtype': 'json',
                'ver': '1.0'
            }
            response = requests.get(self.WEATHER_URL, params=params, timeout=10)
            
            if response.status_code != 200:
                logger.warning(f"Mars weather API returned status {response.status_code}")
                return {}
                
            data = response.json()
            sol_keys = data.get('sol_keys', [])
            
            if not sol_keys:
                return {}
                
            latest_sol = sol_keys[-1]
            weather_data = data.get(latest_sol, {})
            
            return {
                'sol': latest_sol,
                'season': weather_data.get('Season'),
                'avg_temp': weather_data.get('AT', {}).get('av'),
                'min_temp': weather_data.get('AT', {}).get('mn'),
                'max_temp': weather_data.get('AT', {}).get('mx'),
                'pressure': weather_data.get('PRE', {}).get('av'),
                'wind_speed': weather_data.get('HWS', {}).get('av')
            }
            
        except Exception as e:
            logger.error(f"Error fetching Mars weather: {str(e)}")
            return {}

    def fetch_rover_photos(self, rover: str = 'perseverance', sol: int = None) -> List[Dict]:
        """
        Fetch photos from Mars rovers.
        
        Args:
            rover: 'perseverance', 'curiosity', or 'opportunity'
            sol: Martian day to fetch photos for. If None, uses latest availability.
        """
        try:
            # If sol not provided, find the max sol first
            if not sol:
                manifest_url = f"{self.ROVER_URL}/{rover}/manifest"
                resp = requests.get(manifest_url, params={'api_key': self.api_key}, timeout=10)
                if resp.status_code == 200:
                    sol = resp.json().get('photo_manifest', {}).get('max_sol')
            
            if not sol:
                sol = 1000 # Fallback
                
            url = f"{self.ROVER_URL}/{rover}/photos"
            params = {
                'sol': sol,
                'api_key': self.api_key
            }
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            photos = data.get('photos', [])
            # Return subset of photos (max 10) to avoid overloading
            return photos[:10]
            
        except Exception as e:
            logger.error(f"Error fetching Mars rover photos: {str(e)}")
            return []
            
    def get_mars_data(self) -> Dict:
        """
        Comprehensive method to get best available Mars data.
        Tries weather first, then rover photos.
        """
        weather = self.fetch_weather()
        photos = self.fetch_rover_photos(rover='perseverance')
        
        return {
            'weather': weather,
            'photos': photos,
            'source': 'InSight & Perseverance'
        }
