"""
NASA DONKI API Client.
Handles all HTTP requests to NASA's Database Of Notifications, Knowledge, Information.
"""

import requests
from datetime import datetime, timedelta
from typing import List, Dict, Optional
import logging

from config import Config

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class NASAClient:
    """Client for interacting with NASA DONKI API."""
    
    def __init__(self) -> None:
        self.base_url = Config.NASA_BASE_URL
        self.api_key = Config.NASA_API_KEY
        self.timeout = Config.API_TIMEOUT
        self.session = requests.Session()  # Enable connection pooling
    
    def _make_request(self, endpoint: str, params: Dict) -> List[Dict]:
        """
        Make HTTP request to NASA API with error handling.
        
        Args:
            endpoint: API endpoint (e.g., 'FLR', 'CME', 'GST')
            params: Query parameters including date range
            
        Returns:
            List of event dictionaries, empty list on failure
        """
        url = f"{self.base_url}{endpoint}"
        params['api_key'] = self.api_key
        
        try:
            logger.info(f"Fetching {endpoint} data from {params.get('startDate')} to {params.get('endDate')}")
            logger.info(f"Full URL: {url}")
            logger.info(f"Full params: {params}")
            # Use session for connection pooling
            response = self.session.get(url, params=params, timeout=self.timeout)
            response.raise_for_status()
            data = response.json()
            logger.info(f"Successfully fetched {len(data)} {endpoint} events")
            if len(data) > 0:
                logger.info(f"Sample event: {list(data[0].keys())}")
            return data
        
        except requests.exceptions.Timeout:
            logger.error(f"Timeout while fetching {endpoint} data")
            return []
        
        except requests.exceptions.RequestException as e:
            logger.error(f"Error fetching {endpoint} data: {str(e)}")
            return []
        
        except ValueError as e:
            logger.error(f"Invalid JSON response for {endpoint}: {str(e)}")
            return []
    
    def _get_date_range(self, days_back: int | None = None) -> tuple[str, str]:
        """
        Calculate start and end dates for API request.
        
        Args:
            days_back: Number of days to look back (default from config)
            
        Returns:
            Tuple of (start_date, end_date) in YYYY-MM-DD format
        """
        if days_back is None:
            days_back = Config.DEFAULT_DAYS_BACK
        
        # Use dynamic dates based on current time
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=days_back)
        
        return (
            start_date.strftime('%Y-%m-%d'),
            end_date.strftime('%Y-%m-%d')
        )
    
    def fetch_solar_flares(self, start_date: Optional[str] = None, 
                          end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch solar flare events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of solar flare event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('FLR', params)
    
    def fetch_cmes(self, start_date: Optional[str] = None, 
                   end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch Coronal Mass Ejection events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of CME event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('CME', params)
    
    def fetch_geomagnetic_storms(self, start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch geomagnetic storm events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of geomagnetic storm event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('GST', params)
    
    def fetch_solar_energetic_particles(self, start_date: Optional[str] = None, 
                                        end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch Solar Energetic Particle events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of SEP event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('SEP', params)
    
    def fetch_interplanetary_shocks(self, start_date: Optional[str] = None, 
                                    end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch Interplanetary Shock events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of IPS event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('IPS', params)
    
    def fetch_radiation_belt_enhancements(self, start_date: Optional[str] = None, 
                                          end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch Radiation Belt Enhancement events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of RBE event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('RBE', params)
    
    def fetch_high_speed_streams(self, start_date: Optional[str] = None, 
                                 end_date: Optional[str] = None) -> List[Dict]:
        """
        Fetch High Speed Stream events from NASA DONKI.
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            List of HSS event dictionaries
        """
        if not start_date or not end_date:
            start_date, end_date = self._get_date_range()
        
        params = {
            'startDate': start_date,
            'endDate': end_date
        }
        
        return self._make_request('HSS', params)
    
    def fetch_all_events(self, start_date: Optional[str] = None, 
                        end_date: Optional[str] = None) -> Dict[str, List[Dict]]:
        """
        Fetch all event types (FLR, CME, GST, SEP, IPS, RBE, HSS).
        
        Args:
            start_date: Start date in YYYY-MM-DD format (optional)
            end_date: End date in YYYY-MM-DD format (optional)
            
        Returns:
            Dictionary with keys 'flares', 'cmes', 'storms', 'sep', 'ips', 'rbe', 'hss' containing event lists
        """
        return {
            'flares': self.fetch_solar_flares(start_date, end_date),
            'cmes': self.fetch_cmes(start_date, end_date),
            'storms': self.fetch_geomagnetic_storms(start_date, end_date),
            'sep': self.fetch_solar_energetic_particles(start_date, end_date),
            'ips': self.fetch_interplanetary_shocks(start_date, end_date),
            'rbe': self.fetch_radiation_belt_enhancements(start_date, end_date),
            'hss': self.fetch_high_speed_streams(start_date, end_date)
        }
    
    def close(self) -> None:
        """Close the session when done."""
        self.session.close()
