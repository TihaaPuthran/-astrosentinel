import requests
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import os

logger = logging.getLogger(__name__)

class NeoClient:
    """
    Client for NASA's NEO (Near Earth Object) API.
    Tracks asteroids and comets approaching Earth.
    """
    
    BASE_URL = "https://api.nasa.gov/neo/rest/v1/feed"
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.environ.get('NASA_API_KEY', 'DEMO_KEY')
        
    def fetch_approaching_objects(self, start_date: Optional[str] = None, days: int = 7) -> List[Dict]:
        """
        Fetch near earth objects approaching within the specified date range.
        
        Args:
            start_date: Start date string 'YYYY-MM-DD'. Defaults to today.
            days: Number of days to look ahead (max 7).
            
        Returns:
            List of simplified asteroid objects sorted by date and proximity.
        """
        try:
            if not start_date:
                start_date = datetime.now().strftime('%Y-%m-%d')
                
            # Calculate end date (API limits range to 7 days)
            start_dt = datetime.strptime(start_date, '%Y-%m-%d')
            end_dt = start_dt + timedelta(days=min(days, 7))
            end_date = end_dt.strftime('%Y-%m-%d')
            
            params = {
                'start_date': start_date,
                'end_date': end_date,
                'api_key': self.api_key
            }
            
            response = requests.get(self.BASE_URL, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            # Flatten and normalize the data
            asteroids = []
            near_earth_objects = data.get('near_earth_objects', {})
            
            for date_str, objects in near_earth_objects.items():
                for obj in objects:
                    # Extract key data points
                    estimated_diameter_km = obj.get('estimated_diameter', {}).get('kilometers', {})
                    diameter_avg = (estimated_diameter_km.get('estimated_diameter_min', 0) + 
                                  estimated_diameter_km.get('estimated_diameter_max', 0)) / 2
                    
                    close_approach_data = obj.get('close_approach_data', [{}])[0]
                    
                    asteroids.append({
                        'id': obj.get('id'),
                        'name': obj.get('name'),
                        'is_hazardous': obj.get('is_potentially_hazardous_asteroid'),
                        'absolute_magnitude': obj.get('absolute_magnitude_h'),
                        'estimated_diameter_km': round(diameter_avg, 3),
                        'close_approach_date': close_approach_data.get('close_approach_date'),
                        'close_approach_date_full': close_approach_data.get('close_approach_date_full'),
                        'relative_velocity_kph': round(float(close_approach_data.get('relative_velocity', {}).get('kilometers_per_hour', 0)), 2),
                        'miss_distance_km': round(float(close_approach_data.get('miss_distance', {}).get('kilometers', 0)), 2),
                        'orbiting_body': close_approach_data.get('orbiting_body')
                    })
            
            # Sort by date
            asteroids.sort(key=lambda x: x['close_approach_date_full'] or x['close_approach_date'])
            
            logger.info(f"Fetched {len(asteroids)} near earth objects")
            return asteroids
            
        except Exception as e:
            logger.error(f"Error fetching NEO data: {str(e)}")
            return []
