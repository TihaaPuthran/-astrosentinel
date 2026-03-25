import requests
import logging
from typing import Dict, Optional
import os

logger = logging.getLogger(__name__)

class ApodClient:
    """
    Client for NASA's APOD (Astronomy Picture of the Day) API.
    """
    
    BASE_URL = "https://api.nasa.gov/planetary/apod"
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.environ.get('NASA_API_KEY', 'DEMO_KEY')
        
    def fetch_apod(self, date: Optional[str] = None) -> Dict:
        """
        Fetch Astronomy Picture of the Day.
        
        Args:
            date: Optional date string 'YYYY-MM-DD'. Defaults to today.
            
        Returns:
            Dictionary containing APOD data (url, title, explanation, etc.)
        """
        try:
            params = {'api_key': self.api_key}
            if date:
                params['date'] = date
                
            response = requests.get(self.BASE_URL, params=params, timeout=10)
            response.raise_for_status()
            
            data = response.json()
            logger.info(f"Fetched APOD: {data.get('title', 'Unknown')}")
            return data
            
        except Exception as e:
            logger.error(f"Error fetching APOD: {str(e)}")
            return {
                'title': 'Error fetching APOD',
                'explanation': 'Could not retrieve data from NASA.',
                'media_type': 'image',
                'url': '',
                'error': str(e)
            }
