"""
Cache Service with Supabase Integration.
Provides data preloading and caching for NASA DONKI API responses.
"""

import logging
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
import json

from supabase import create_client, Client
from config import Config
from services.nasa_client import NASAClient

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class CacheService:
    """
    Cache service for storing and retrieving NASA DONKI data from Supabase.
    Supports 7-day, 30-day, and 90-day time ranges.
    """
    
    def __init__(self, supabase_url: Optional[str] = None, supabase_key: Optional[str] = None):
        """
        Initialize the cache service with Supabase client.
        
        Args:
            supabase_url: Supabase project URL (optional, uses config if not provided)
            supabase_key: Supabase anon key (optional, uses config if not provided)
        """
        self.supabase_url = supabase_url or Config.SUPABASE_URL
        self.supabase_key = supabase_key or Config.SUPABASE_ANON_KEY
        self.client: Optional[Client] = None
        self.supported_days = Config.CACHE_TIME_RANGES  # [7, 30, 90]
        
        if self.supabase_url and self.supabase_key:
            self._initialize_client()
        else:
            logger.warning("Supabase credentials not configured. Cache service will run in offline mode.")
    
    def _initialize_client(self) -> None:
        """Initialize the Supabase client."""
        try:
            self.client = create_client(self.supabase_url, self.supabase_key)
            logger.info("Supabase client initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Supabase client: {e}")
            self.client = None
    
    def _get_cache_key(self, days: int) -> str:
        """
        Generate a unique cache key for the given time range.
        
        Args:
            days: Number of days to look back
            
        Returns:
            Cache key string
        """
        return f"donki_{days}day"
    
    def get_cached_data(self, days: int) -> Dict[str, Any]:
        """
        Retrieve cached data for the specified time range.
        
        Args:
            days: Number of days to look back (7, 30, or 90)
            
        Returns:
            Dictionary containing cached events and metadata, or empty dict if not found
        """
        if not self.client:
            logger.warning("Supabase client not initialized. Returning empty cache.")
            return {}
        
        if days not in self.supported_days:
            logger.warning(f"Unsupported time range: {days} days. Supported: {self.supported_days}")
            return {}
        
        try:
            cache_key = self._get_cache_key(days)
            
            # Fetch cache metadata
            metadata_response = self.client.table('cache_metadata').select('*').eq('cache_key', cache_key).eq('is_active', True).execute()
            
            if not metadata_response.data:
                logger.info(f"No cached data found for {days} days")
                return {}
            
            metadata = metadata_response.data[0]
            
            # Update last accessed time
            self.client.table('cache_metadata').update({'last_accessed': datetime.utcnow().isoformat()}).eq('id', metadata['id']).execute()
            
            # Fetch cached events
            events_response = self.client.table('events_history').select('*').order('event_time', desc=True).execute()
            
            # Filter events based on date range
            cutoff_date = datetime.utcnow() - timedelta(days=days)
            filtered_events = [
                event for event in events_response.data
                if datetime.fromisoformat(event['event_time'].replace('Z', '+00:00')) >= cutoff_date
            ]
            
            logger.info(f"Retrieved {len(filtered_events)} cached events for {days} days")
            
            return {
                'metadata': metadata,
                'events': filtered_events,
                'events_count': len(filtered_events)
            }
            
        except Exception as e:
            logger.error(f"Error retrieving cached data: {e}")
            return {}
    
    def save_cached_data(self, days: int, events: List[Dict], metadata: Optional[Dict] = None) -> bool:
        """
        Save data to Supabase cache.
        
        Args:
            days: Number of days the data represents
            events: List of event dictionaries from NASA DONKI
            metadata: Optional additional metadata
            
        Returns:
            True if save was successful, False otherwise
        """
        if not self.client:
            logger.warning("Supabase client not initialized. Cannot save cache.")
            return False
        
        if days not in self.supported_days:
            logger.warning(f"Unsupported time range: {days} days")
            return False
        
        try:
            cache_key = self._get_cache_key(days)
            now = datetime.utcnow()
            expires_at = now + timedelta(hours=Config.CACHE_DEFAULT_MAX_AGE)
            
            # Deactivate any existing cache for this key
            self.client.table('cache_metadata').update({'is_active': False}).eq('cache_key', cache_key).execute()
            
            # Insert new cache metadata
            metadata_record = {
                'cache_key': cache_key,
                'days': days,
                'generated_at': now.isoformat(),
                'record_count': len(events),
                'last_accessed': now.isoformat(),
                'expires_at': expires_at.isoformat(),
                'is_active': True
            }
            
            if metadata:
                metadata_record.update(metadata)
            
            metadata_response = self.client.table('cache_metadata').insert(metadata_record).execute()
            
            if not metadata_response.data:
                logger.error("Failed to save cache metadata")
                return False
            
            metadata_id = metadata_response.data[0]['id']
            
            # Insert events
            for event in events:
                event_type = self._extract_event_type(event)
                event_time = self._extract_event_time(event)
                
                event_record = {
                    'event_id': self._extract_event_id(event),
                    'event_type': event_type,
                    'event_time': event_time,
                    'severity': self._extract_severity(event),
                    'risk_level': self._classify_risk_level(event),
                    'source_region': self._extract_source_region(event),
                    'raw_data': json.dumps(event)
                }
                
                self.client.table('events_history').upsert(event_record, on_conflict='event_id')
            
            logger.info(f"Successfully cached {len(events)} events for {days} days")
            return True
            
        except Exception as e:
            logger.error(f"Error saving cached data: {e}")
            return False
    
    def get_cache_metadata(self, days: int) -> Optional[Dict]:
        """
        Get cache metadata for the specified time range.
        
        Args:
            days: Number of days to look back
            
        Returns:
            Cache metadata dictionary or None if not found
        """
        if not self.client:
            return None
        
        try:
            cache_key = self._get_cache_key(days)
            response = self.client.table('cache_metadata').select('*').eq('cache_key', cache_key).eq('is_active', True).execute()
            
            if response.data:
                return response.data[0]
            return None
            
        except Exception as e:
            logger.error(f"Error retrieving cache metadata: {e}")
            return None
    
    def is_cache_valid(self, days: int, max_age: Optional[int] = None) -> bool:
        """
        Check if cache is valid and not expired.
        
        Args:
            days: Number of days to look back
            max_age: Maximum age in hours (default from config)
            
        Returns:
            True if cache is valid, False otherwise
        """
        if max_age is None:
            max_age = Config.CACHE_DEFAULT_MAX_AGE
        
        metadata = self.get_cache_metadata(days)
        
        if not metadata:
            return False
        
        try:
            generated_at = datetime.fromisoformat(metadata['generated_at'].replace('Z', '+00:00'))
            age = datetime.utcnow() - generated_at.replace(tzinfo=None)
            
            return age.total_seconds() < (max_age * 3600)
            
        except Exception as e:
            logger.error(f"Error checking cache validity: {e}")
            return False
    
    def refresh_cache(self, days: int, nasa_client: Optional[NASAClient] = None) -> bool:
        """
        Manually trigger a cache refresh from NASA API.
        
        Args:
            days: Number of days to fetch
            nasa_client: Optional NASA client instance
            
        Returns:
            True if refresh was successful, False otherwise
        """
        try:
            if nasa_client is None:
                nasa_client = NASAClient()
            
            # Fetch all events from NASA
            events_data = nasa_client.fetch_all_events()
            
            # Flatten all events into a single list
            all_events = []
            for event_type, events in events_data.items():
                all_events.extend(events)
            
            # Save to cache
            success = self.save_cached_data(days, all_events)
            
            if success:
                logger.info(f"Successfully refreshed cache for {days} days")
            else:
                logger.error(f"Failed to refresh cache for {days} days")
            
            return success
            
        except Exception as e:
            logger.error(f"Error refreshing cache: {e}")
            return False
    
    def cleanup_old_cache(self, days: Optional[int] = None) -> int:
        """
        Clean up old or expired cache records.
        
        Args:
            days: Optional specific time range to clean (clears all if not provided)
            
        Returns:
            Number of records cleaned up
        """
        if not self.client:
            return 0
        
        try:
            count = 0
            
            if days:
                # Clean specific time range
                cache_key = self._get_cache_key(days)
                response = self.client.table('cache_metadata').delete().eq('cache_key', cache_key).execute()
                count = len(response.data) if response.data else 0
            else:
                # Clean all expired caches
                now = datetime.utcnow().isoformat()
                response = self.client.table('cache_metadata').delete().lt('expires_at', now).execute()
                count = len(response.data) if response.data else 0
            
            logger.info(f"Cleaned up {count} old cache records")
            return count
            
        except Exception as e:
            logger.error(f"Error cleaning up cache: {e}")
            return 0
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """
        Get cache usage statistics.
        
        Returns:
            Dictionary containing cache statistics
        """
        if not self.client:
            return {
                'status': 'offline',
                'total_caches': 0,
                'total_events': 0,
                'caches': []
            }
        
        try:
            # Get all active caches
            caches_response = self.client.table('cache_metadata').select('*').eq('is_active', True).execute()
            
            caches = []
            total_events = 0
            
            for cache in caches_response.data:
                cache_info = {
                    'days': cache['days'],
                    'cache_key': cache['cache_key'],
                    'generated_at': cache['generated_at'],
                    'record_count': cache['record_count'],
                    'is_valid': self.is_cache_valid(cache['days'])
                }
                caches.append(cache_info)
                total_events += cache['record_count']
            
            return {
                'status': 'online',
                'total_caches': len(caches),
                'total_events': total_events,
                'caches': caches
            }
            
        except Exception as e:
            logger.error(f"Error getting cache stats: {e}")
            return {
                'status': 'error',
                'error': str(e)
            }
    
    def _extract_event_type(self, event: Dict) -> str:
        """Extract event type from event dictionary."""
        # Check various possible type indicators
        if 'classType' in event:
            return 'FLR'  # Solar Flare
        if 'cmeAnalyses' in event or 'activityID' in event:
            return 'CME'  # Coronal Mass Ejection
        if 'allKpIndex' in event or 'gstID' in event:
            return 'GST'  # Geomagnetic Storm
        if 'sepID' in event or 'eventTime' in event:
            return 'SEP'  # Solar Energetic Particle
        if 'activityID' in event and 'ips' in str(event).lower():
            return 'IPS'  # Interplanetary Shock
        if 'rbeID' in event:
            return 'RBE'  # Radiation Belt Enhancement
        if 'hssID' in event:
            return 'HSS'  # High Speed Stream
        return 'UNKNOWN'
    
    def _extract_event_id(self, event: Dict) -> str:
        """Extract unique event ID."""
        for id_field in ['flrID', 'activityID', 'gstID', 'sepID', 'rbeID', 'hssID', 'eventID']:
            if id_field in event:
                return event[id_field]
        return f"unknown_{hash(str(event))}"
    
    def _extract_event_time(self, event: Dict) -> str:
        """Extract event timestamp."""
        for time_field in ['beginTime', 'startTime', 'eventTime', 'peakTime']:
            if time_field in event:
                return event[time_field]
        return datetime.utcnow().isoformat()
    
    def _extract_severity(self, event: Dict) -> str:
        """Extract severity level from event."""
        if 'classType' in event:
            return event['classType']
        if 'cmeAnalyses' in event and event['cmeAnalyses']:
            speed = event['cmeAnalyses'][0].get('speed', 0)
            if speed >= 2000:
                return 'high'
            elif speed >= 1000:
                return 'medium'
            return 'low'
        if 'allKpIndex' in event:
            kp_indices = [k.get('kpIndex', 0) for k in event['allKpIndex']]
            max_kp = max(kp_indices) if kp_indices else 0
            if max_kp >= 7:
                return 'high'
            elif max_kp >= 5:
                return 'medium'
            return 'low'
        return 'unknown'
    
    def _extract_source_region(self, event: Dict) -> str:
        """Extract source region/location from event."""
        for loc_field in ['sourceLocation', 'location', 'catalog']:
            if loc_field in event:
                return str(event[loc_field])
        return 'unknown'
    
    def _classify_risk_level(self, event: Dict) -> str:
        """Classify risk level based on event characteristics."""
        severity = self._extract_severity(event)
        
        # Check for X-class (high) - starts with X
        if severity.startswith('X'):
            return 'high'
        # Check for M-class (medium) - starts with M
        if severity.startswith('M'):
            return 'medium'
        # Check for C-class or lower (low) - starts with C or lower
        if severity.startswith('C') or severity.startswith('B') or severity.startswith('A'):
            return 'low'
        
        # Check for severity levels
        if severity in ['high']:
            return 'high'
        if severity in ['medium']:
            return 'medium'
        if severity in ['low']:
            return 'low'
        
        return 'low'


# Singleton instance for easy import
_cache_service: Optional[CacheService] = None


def get_cache_service() -> CacheService:
    """Get or create the cache service singleton."""
    global _cache_service
    if _cache_service is None:
        _cache_service = CacheService()
    return _cache_service
