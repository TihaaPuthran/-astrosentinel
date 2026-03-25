"""
Data Processing Module.
Normalizes raw NASA DONKI event data into unified schema.
"""

from typing import List, Dict, Any
from datetime import datetime
import logging

logger = logging.getLogger(__name__)


class DataProcessor:
    """Processes and normalizes space weather event data."""
    
    @staticmethod
    def normalize_solar_flare(flare: Dict) -> Dict[str, Any]:
        """
        Normalize solar flare data to unified schema.
        
        Args:
            flare: Raw solar flare data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        return {
            'eventID': flare.get('flrID', 'UNKNOWN'),
            'eventType': 'FLR',
            'eventTime': flare.get('beginTime', ''),
            'severity': flare.get('classType', 'UNKNOWN'),
            'sourceRegion': flare.get('sourceLocation', 'N/A'),
            'description': f"Solar Flare - Class {flare.get('classType', 'Unknown')}",
            'rawData': flare
        }
    
    @staticmethod
    def normalize_cme(cme: Dict) -> Dict[str, Any]:
        """
        Normalize CME data to unified schema.
        
        Args:
            cme: Raw CME data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract speed from analysis if available
        speed = 'Unknown'
        analyses = cme.get('cmeAnalyses', [])
        if analyses and len(analyses) > 0:
            speed_val = analyses[0].get('speed')
            if speed_val:
                speed = f"{speed_val} km/s"
        
        return {
            'eventID': cme.get('activityID', 'UNKNOWN'),
            'eventType': 'CME',
            'eventTime': cme.get('startTime', ''),
            'severity': speed,
            'sourceRegion': cme.get('sourceLocation', 'N/A'),
            'description': f"Coronal Mass Ejection - Speed: {speed}",
            'rawData': cme
        }
    
    @staticmethod
    def normalize_geomagnetic_storm(storm: Dict) -> Dict[str, Any]:
        """
        Normalize geomagnetic storm data to unified schema.
        
        Args:
            storm: Raw geomagnetic storm data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract maximum Kp index
        kp_index = 'Unknown'
        all_kp = storm.get('allKpIndex', [])
        if all_kp and len(all_kp) > 0:
            kp_values = [kp.get('kpIndex', 0) for kp in all_kp if kp.get('kpIndex')]
            if kp_values:
                kp_index = f"Kp {max(kp_values)}"
        
        return {
            'eventID': storm.get('gstID', 'UNKNOWN'),
            'eventType': 'GST',
            'eventTime': storm.get('startTime', ''),
            'severity': kp_index,
            'sourceRegion': 'N/A',
            'description': f"Geomagnetic Storm - {kp_index}",
            'rawData': storm
        }
    
    @staticmethod
    def normalize_sep(sep: Dict) -> Dict[str, Any]:
        """
        Normalize Solar Energetic Particle data to unified schema.
        
        Args:
            sep: Raw SEP data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract energy level from instruments if available
        energy_level = 'Unknown'
        instruments = sep.get('instruments', [])
        if instruments and len(instruments) > 0:
            # Get first instrument's display name
            energy_level = instruments[0].get('displayName', 'Unknown')
        
        return {
            'eventID': sep.get('sepID', 'UNKNOWN'),
            'eventType': 'SEP',
            'eventTime': sep.get('eventTime', ''),
            'severity': energy_level,
            'sourceRegion': sep.get('sourceLocation', 'N/A'),
            'description': f"Solar Energetic Particles - {energy_level}",
            'rawData': sep
        }
    
    @staticmethod
    def normalize_ips(ips: Dict) -> Dict[str, Any]:
        """
        Normalize Interplanetary Shock data to unified schema.
        
        Args:
            ips: Raw IPS data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract shock location - IPS events have 'location' field
        location = ips.get('location', 'Unknown')
        
        # Get catalog for additional context
        catalog = ips.get('catalog', '')
        severity_text = f"{location}" if location != 'Unknown' else catalog
        
        return {
            'eventID': ips.get('activityID', 'UNKNOWN'),
            'eventType': 'IPS',
            'eventTime': ips.get('eventTime', ''),
            'severity': severity_text,
            'sourceRegion': location,
            'description': f"Interplanetary Shock - {severity_text}",
            'rawData': ips
        }
    
    @staticmethod
    def normalize_rbe(rbe: Dict) -> Dict[str, Any]:
        """
        Normalize Radiation Belt Enhancement data to unified schema.
        
        Args:
            rbe: Raw RBE data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract belt information - RBE events have instruments array
        belt_info = 'Unknown'
        instruments = rbe.get('instruments', [])
        if instruments and len(instruments) > 0:
            # Get instrument display name if available
            belt_info = instruments[0].get('displayName', 'Unknown')
        
        # Fallback to using event ID or catalog if no instrument info
        if belt_info == 'Unknown':
            belt_info = 'Radiation Belt'
        
        return {
            'eventID': rbe.get('rbeID', 'UNKNOWN'),
            'eventType': 'RBE',
            'eventTime': rbe.get('eventTime', ''),
            'severity': belt_info,
            'sourceRegion': 'N/A',
            'description': f"Radiation Belt Enhancement - {belt_info}",
            'rawData': rbe
        }
    
    @staticmethod
    def normalize_hss(hss: Dict) -> Dict[str, Any]:
        """
        Normalize High Speed Stream data to unified schema.
        
        Args:
            hss: Raw HSS data from NASA API
            
        Returns:
            Normalized event dictionary
        """
        # Extract stream information - HSS events have instruments array
        stream_info = 'Unknown'
        instruments = hss.get('instruments', [])
        if instruments and len(instruments) > 0:
            # Get instrument display name if available
            stream_info = instruments[0].get('displayName', 'Unknown')
        
        # Fallback to using event ID or generic description
        if stream_info == 'Unknown':
            stream_info = 'High Speed Stream'
        
        return {
            'eventID': hss.get('hssID', 'UNKNOWN'),
            'eventType': 'HSS',
            'eventTime': hss.get('eventTime', ''),
            'severity': stream_info,
            'sourceRegion': 'N/A',
            'description': f"High Speed Stream - {stream_info}",
            'rawData': hss
        }
    
    @staticmethod
    def process_all_events(raw_events: Dict[str, List[Dict]]) -> List[Dict[str, Any]]:
        """
        Process and normalize all event types.
        
        Args:
            raw_events: Dictionary with 'flares', 'cmes', 'storms', 'sep', 'ips', 'rbe', 'hss' keys
            
        Returns:
            List of normalized events sorted by timestamp (most recent first)
        """
        normalized_events = []
        
        # Process solar flares
        for flare in raw_events.get('flares', []):
            try:
                normalized_events.append(DataProcessor.normalize_solar_flare(flare))
            except Exception as e:
                logger.error(f"Error normalizing solar flare: {str(e)}")
        
        # Process CMEs
        for cme in raw_events.get('cmes', []):
            try:
                normalized_events.append(DataProcessor.normalize_cme(cme))
            except Exception as e:
                logger.error(f"Error normalizing CME: {str(e)}")
        
        # Process geomagnetic storms
        for storm in raw_events.get('storms', []):
            try:
                normalized_events.append(DataProcessor.normalize_geomagnetic_storm(storm))
            except Exception as e:
                logger.error(f"Error normalizing geomagnetic storm: {str(e)}")
        
        # Process Solar Energetic Particles
        for sep in raw_events.get('sep', []):
            try:
                normalized_events.append(DataProcessor.normalize_sep(sep))
            except Exception as e:
                logger.error(f"Error normalizing SEP: {str(e)}")
        
        # Process Interplanetary Shocks
        for ips in raw_events.get('ips', []):
            try:
                normalized_events.append(DataProcessor.normalize_ips(ips))
            except Exception as e:
                logger.error(f"Error normalizing IPS: {str(e)}")
        
        # Process Radiation Belt Enhancements
        for rbe in raw_events.get('rbe', []):
            try:
                normalized_events.append(DataProcessor.normalize_rbe(rbe))
            except Exception as e:
                logger.error(f"Error normalizing RBE: {str(e)}")
        
        # Process High Speed Streams
        for hss in raw_events.get('hss', []):
            try:
                normalized_events.append(DataProcessor.normalize_hss(hss))
            except Exception as e:
                logger.error(f"Error normalizing HSS: {str(e)}")
        
        # Sort by event time (most recent first)
        normalized_events.sort(
            key=lambda x: x.get('eventTime', ''),
            reverse=True
        )
        
        logger.info(f"Processed {len(normalized_events)} total events")
        return normalized_events
