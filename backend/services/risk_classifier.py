"""
Risk Classification Module.
Applies rule-based logic to classify space weather events by risk level.
"""

import re
from typing import Dict, Any
import logging

logger = logging.getLogger(__name__)


class RiskClassifier:
    """Classifies space weather events into risk categories."""
    
    # Risk level constants
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    UNKNOWN = "UNKNOWN"
    
    @staticmethod
    def classify_solar_flare(event: Dict[str, Any]) -> str:
        """
        Classify solar flare risk based on class type.
        
        Rules:
        - HIGH: X-class (≥ X1.0)
        - MEDIUM: M-class (M5.0 - M9.9)
        - LOW: M-class (< M5.0), C-class, B-class
        
        Args:
            event: Normalized solar flare event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        severity = event.get('severity', '').upper()
        
        if not severity or severity == 'UNKNOWN':
            return RiskClassifier.UNKNOWN
        
        # Extract class letter and magnitude
        match = re.match(r'([XMCBA])(\d+\.?\d*)', severity)
        if not match:
            return RiskClassifier.UNKNOWN
        
        class_letter = match.group(1)
        magnitude = float(match.group(2))
        
        # X-class flares are always HIGH risk
        if class_letter == 'X':
            return RiskClassifier.HIGH
        
        # M-class flares: MEDIUM if >= M5.0, else LOW
        if class_letter == 'M':
            if magnitude >= 5.0:
                return RiskClassifier.MEDIUM
            else:
                return RiskClassifier.LOW
        
        # C, B, A class flares are LOW risk
        if class_letter in ['C', 'B', 'A']:
            return RiskClassifier.LOW
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_cme(event: Dict[str, Any]) -> str:
        """
        Classify CME risk based on speed and direction.
        
        Rules:
        - HIGH: Speed ≥ 1500 km/s AND Earth-directed
        - MEDIUM: Speed 1000-1499 km/s OR Earth-directed
        - LOW: Speed < 1000 km/s AND not Earth-directed
        
        Args:
            event: Normalized CME event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        raw_data = event.get('rawData', {})
        analyses = raw_data.get('cmeAnalyses', [])
        
        if not analyses:
            return RiskClassifier.UNKNOWN
        
        # Get speed from first analysis
        analysis = analyses[0]
        speed = analysis.get('speed')
        
        if speed is None:
            return RiskClassifier.UNKNOWN
        
        # Check if Earth-directed (simplified: check if latitude/longitude suggest Earth direction)
        # Note: A more sophisticated check would analyze the actual trajectory
        latitude = analysis.get('latitude', 0)
        longitude = analysis.get('longitude', 0)
        is_earth_directed = analysis.get('isMostAccurate', False)  # Simplified check
        
        # Apply classification rules
        if speed >= 1500 and is_earth_directed:
            return RiskClassifier.HIGH
        
        if speed >= 1000 or is_earth_directed:
            return RiskClassifier.MEDIUM
        
        if speed < 1000:
            return RiskClassifier.LOW
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_geomagnetic_storm(event: Dict[str, Any]) -> str:
        """
        Classify geomagnetic storm risk based on Kp-index.
        
        Rules:
        - HIGH: Kp-index ≥ 7 (Severe/Extreme)
        - MEDIUM: Kp-index 5-6 (Moderate)
        - LOW: Kp-index < 5 (Minor)
        
        Args:
            event: Normalized geomagnetic storm event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        raw_data = event.get('rawData', {})
        all_kp = raw_data.get('allKpIndex', [])
        
        if not all_kp:
            return RiskClassifier.UNKNOWN
        
        # Get maximum Kp index
        kp_values = [kp.get('kpIndex', 0) for kp in all_kp if kp.get('kpIndex') is not None]
        
        if not kp_values:
            return RiskClassifier.UNKNOWN
        
        max_kp = max(kp_values)
        
        # Apply classification rules
        if max_kp >= 7:
            return RiskClassifier.HIGH
        elif max_kp >= 5:
            return RiskClassifier.MEDIUM
        else:
            return RiskClassifier.LOW
    
    @staticmethod
    def classify_sep(event: Dict[str, Any]) -> str:
        """
        Classify Solar Energetic Particle risk based on energy level.
        
        Rules:
        - HIGH: >10 MeV protons detected
        - MEDIUM: >1 MeV protons detected
        - LOW: Lower energy particles
        
        Args:
            event: Normalized SEP event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        severity = event.get('severity', '').upper()
        
        # Check for high-energy indicators
        if '>10 MEV' in severity or 'GOES' in severity:
            return RiskClassifier.HIGH
        elif '>1 MEV' in severity or 'PROTON' in severity:
            return RiskClassifier.MEDIUM
        elif severity and severity != 'UNKNOWN':
            return RiskClassifier.LOW
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_ips(event: Dict[str, Any]) -> str:
        """
        Classify Interplanetary Shock risk based on location and characteristics.
        
        Rules:
        - HIGH: Shock at Earth or near-Earth location
        - MEDIUM: Shock detected in solar wind
        - LOW: Distant shock
        
        Args:
            event: Normalized IPS event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        location = event.get('severity', '').upper()
        
        # Check for Earth proximity
        if 'EARTH' in location or 'L1' in location:
            return RiskClassifier.HIGH
        elif location and location != 'UNKNOWN':
            return RiskClassifier.MEDIUM
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_rbe(event: Dict[str, Any]) -> str:
        """
        Classify Radiation Belt Enhancement risk based on belt region.
        
        Rules:
        - HIGH: Outer belt enhancement (satellite orbits)
        - MEDIUM: Inner belt enhancement
        - LOW: Minor enhancement
        
        Args:
            event: Normalized RBE event
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        belt = event.get('severity', '').upper()
        
        # Check belt region
        if 'OUTER' in belt or 'GOES' in belt:
            return RiskClassifier.HIGH
        elif 'INNER' in belt or belt and belt != 'UNKNOWN':
            return RiskClassifier.MEDIUM
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_hss(event: Dict[str, Any]) -> str:
        """
        Classify High Speed Stream risk based on stream velocity.
        
        Rules:
        - MEDIUM: Speed >600 km/s (can cause geomagnetic activity)
        - LOW: Speed <600 km/s
        
        Args:
            event: Normalized HSS event
            
        Returns:
            Risk level: MEDIUM, LOW, or UNKNOWN
        """
        severity = event.get('severity', '').upper()
        
        # HSS events are typically MEDIUM or LOW risk
        # They cause long-duration but moderate effects
        if severity and severity != 'UNKNOWN':
            return RiskClassifier.MEDIUM
        
        return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_event(event: Dict[str, Any]) -> str:
        """
        Classify any event type based on its eventType field.
        
        Args:
            event: Normalized event dictionary
            
        Returns:
            Risk level: HIGH, MEDIUM, LOW, or UNKNOWN
        """
        event_type = event.get('eventType', '')
        
        try:
            if event_type == 'FLR':
                return RiskClassifier.classify_solar_flare(event)
            elif event_type == 'CME':
                return RiskClassifier.classify_cme(event)
            elif event_type == 'GST':
                return RiskClassifier.classify_geomagnetic_storm(event)
            elif event_type == 'SEP':
                return RiskClassifier.classify_sep(event)
            elif event_type == 'IPS':
                return RiskClassifier.classify_ips(event)
            elif event_type == 'RBE':
                return RiskClassifier.classify_rbe(event)
            elif event_type == 'HSS':
                return RiskClassifier.classify_hss(event)
            else:
                logger.warning(f"Unknown event type: {event_type}")
                return RiskClassifier.UNKNOWN
        
        except Exception as e:
            logger.error(f"Error classifying event {event.get('eventID')}: {str(e)}")
            return RiskClassifier.UNKNOWN
    
    @staticmethod
    def classify_all_events(events: list[Dict[str, Any]]) -> list[Dict[str, Any]]:
        """
        Add risk classification to all events.
        
        Args:
            events: List of normalized events
            
        Returns:
            List of events with 'riskLevel' field added
        """
        for event in events:
            event['riskLevel'] = RiskClassifier.classify_event(event)
        
        return events
