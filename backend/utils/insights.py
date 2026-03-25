"""
Insights Generation Module.
Generates automated summaries and statistics from space weather data.
"""

from typing import List, Dict, Any
from datetime import datetime
from collections import Counter
import logging

logger = logging.getLogger(__name__)


class InsightsGenerator:
    """Generates insights and summaries from space weather events."""
    
    @staticmethod
    def generate_statistics(events: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Calculate aggregate statistics from events.
        
        Args:
            events: List of classified events
            
        Returns:
            Dictionary containing various statistics
        """
        total_events = len(events)
        
        # Count by event type
        event_types = Counter(event.get('eventType', 'UNKNOWN') for event in events)
        
        # Count by risk level
        risk_levels = Counter(event.get('riskLevel', 'UNKNOWN') for event in events)
        
        # Find most recent event
        most_recent = events[0] if events else None
        
        # Find highest risk event
        high_risk_events = [e for e in events if e.get('riskLevel') == 'HIGH']
        
        # Calculate overall risk status
        if not events:
            overall_risk = "NORMAL"
        elif risk_levels.get('HIGH', 0) > 0:
            overall_risk = "ELEVATED"
        elif risk_levels.get('MEDIUM', 0) > total_events * 0.3:
            overall_risk = "MODERATE"
        else:
            overall_risk = "NORMAL"
        
        return {
            'totalEvents': total_events,
            'eventsByType': {
                'flares': event_types.get('FLR', 0),
                'cmes': event_types.get('CME', 0),
                'storms': event_types.get('GST', 0),
                'sep': event_types.get('SEP', 0),
                'ips': event_types.get('IPS', 0),
                'rbe': event_types.get('RBE', 0),
                'hss': event_types.get('HSS', 0)
            },
            'eventsByRisk': {
                'high': risk_levels.get('HIGH', 0),
                'medium': risk_levels.get('MEDIUM', 0),
                'low': risk_levels.get('LOW', 0),
                'unknown': risk_levels.get('UNKNOWN', 0)
            },
            'mostRecentEvent': most_recent,
            'highRiskCount': len(high_risk_events),
            'overallRiskStatus': overall_risk
        }
    
    @staticmethod
    def generate_summary(events: List[Dict[str, Any]], days: int = 7) -> str:
        """
        Generate human-readable summary of space weather activity.
        
        Args:
            events: List of classified events
            days: Number of days the data covers
            
        Returns:
            Text summary string
        """
        if not events:
            return f"No space weather events detected in the past {days} days. Space weather conditions are calm with minimal solar activity."
        
        stats = InsightsGenerator.generate_statistics(events)
        
        # Build summary components
        summary_parts = []
        
        # Event counts
        flare_count = stats['eventsByType']['flares']
        cme_count = stats['eventsByType']['cmes']
        storm_count = stats['eventsByType']['storms']
        sep_count = stats['eventsByType']['sep']
        ips_count = stats['eventsByType']['ips']
        rbe_count = stats['eventsByType']['rbe']
        hss_count = stats['eventsByType']['hss']
        
        event_summary = f"In the past {days} days, {stats['totalEvents']} space weather events were detected"
        
        details = []
        if flare_count > 0:
            details.append(f"{flare_count} solar flare{'s' if flare_count != 1 else ''}")
        if cme_count > 0:
            details.append(f"{cme_count} CME{'s' if cme_count != 1 else ''}")
        if storm_count > 0:
            details.append(f"{storm_count} geomagnetic storm{'s' if storm_count != 1 else ''}")
        if sep_count > 0:
            details.append(f"{sep_count} SEP event{'s' if sep_count != 1 else ''}")
        if ips_count > 0:
            details.append(f"{ips_count} interplanetary shock{'s' if ips_count != 1 else ''}")
        if rbe_count > 0:
            details.append(f"{rbe_count} radiation belt enhancement{'s' if rbe_count != 1 else ''}")
        if hss_count > 0:
            details.append(f"{hss_count} high speed stream{'s' if hss_count != 1 else ''}")
        
        if details:
            event_summary += f" ({', '.join(details)})."
        else:
            event_summary += "."
        
        summary_parts.append(event_summary)
        
        # High risk events
        high_risk_count = stats['highRiskCount']
        if high_risk_count > 0:
            high_risk_events = [e for e in events if e.get('riskLevel') == 'HIGH']
            most_recent_high = high_risk_events[0]
            
            event_type_name = {
                'FLR': 'solar flare',
                'CME': 'CME',
                'GST': 'geomagnetic storm',
                'SEP': 'solar energetic particle event',
                'IPS': 'interplanetary shock',
                'RBE': 'radiation belt enhancement',
                'HSS': 'high speed stream'
            }.get(most_recent_high.get('eventType'), 'event')
            
            try:
                event_date = datetime.fromisoformat(most_recent_high.get('eventTime', '').replace('Z', '+00:00'))
                date_str = event_date.strftime('%b %d')
            except:
                date_str = 'recently'
            
            summary_parts.append(
                f"{'One' if high_risk_count == 1 else high_risk_count} HIGH-risk {event_type_name}{'s' if high_risk_count > 1 else ''} "
                f"detected, with the most recent on {date_str} posing elevated risk to satellite communications."
            )
        
        # Overall status
        summary_parts.append(f"Current space weather conditions: {stats['overallRiskStatus']}.")
        
        return " ".join(summary_parts)
    
    @staticmethod
    def generate_advanced_insights(events: List[Dict[str, Any]], days: int = 7) -> Dict[str, Any]:
        """
        Generate advanced insights including trends, predictions, and risk assessments.
        
        Args:
            events: List of classified events
            days: Number of days the data covers
            
        Returns:
            Dictionary with advanced insights
        """
        if not events:
            return {
                'trend': 'stable',
                'prediction': 'Space weather activity expected to remain calm.',
                'satelliteRisk': 'LOW',
                'communicationImpact': 'Minimal',
                'recommendations': ['Continue normal operations', 'Monitor for updates']
            }
        
        stats = InsightsGenerator.generate_statistics(events)
        high_risk_count = stats['highRiskCount']
        total_events = stats['totalEvents']
        
        # Trend analysis
        trend = 'increasing' if high_risk_count > total_events * 0.2 else 'stable' if high_risk_count > 0 else 'decreasing'
        
        # Satellite risk assessment
        if high_risk_count >= 3:
            satellite_risk = 'CRITICAL'
            comm_impact = 'Severe - Expect disruptions'
        elif high_risk_count >= 1:
            satellite_risk = 'HIGH'
            comm_impact = 'Moderate - Possible interference'
        elif stats['eventsByRisk']['medium'] > 5:
            satellite_risk = 'MEDIUM'
            comm_impact = 'Minor - Monitor closely'
        else:
            satellite_risk = 'LOW'
            comm_impact = 'Minimal - Normal operations'
        
        # Predictions
        if high_risk_count > 0:
            prediction = f"Elevated solar activity detected. {high_risk_count} high-risk event(s) may impact satellite operations and GPS accuracy in the next 24-48 hours."
        elif stats['eventsByRisk']['medium'] > 3:
            prediction = "Moderate solar activity ongoing. Minor impacts to high-frequency communications possible."
        else:
            prediction = "Solar activity within normal parameters. No significant impacts expected."
        
        # Recommendations
        recommendations = []
        if satellite_risk == 'CRITICAL':
            recommendations = [
                'Activate satellite protection protocols',
                'Defer non-critical satellite maneuvers',
                'Increase monitoring frequency',
                'Alert communication teams of potential disruptions'
            ]
        elif satellite_risk == 'HIGH':
            recommendations = [
                'Monitor satellite health closely',
                'Prepare backup communication channels',
                'Review contingency plans'
            ]
        elif satellite_risk == 'MEDIUM':
            recommendations = [
                'Continue routine monitoring',
                'Stay alert for updates',
                'Review space weather forecasts'
            ]
        else:
            recommendations = [
                'Maintain normal operations',
                'Periodic monitoring recommended'
            ]
        
        return {
            'trend': trend,
            'prediction': prediction,
            'satelliteRisk': satellite_risk,
            'communicationImpact': comm_impact,
            'recommendations': recommendations,
            'eventDensity': round(total_events / days, 2),
            'riskScore': round((high_risk_count * 10 + stats['eventsByRisk']['medium'] * 5) / max(total_events, 1), 2)
        }
    
    @staticmethod
    def generate_timeline_data(events: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Prepare events for timeline visualization.
        
        Args:
            events: List of classified events
            
        Returns:
            List of timeline-ready event dictionaries
        """
        timeline_events = []
        
        for event in events:
            try:
                event_time = event.get('eventTime', '')
                if event_time:
                    dt = datetime.fromisoformat(event_time.replace('Z', '+00:00'))
                    formatted_time = dt.strftime('%Y-%m-%d %H:%M UTC')
                else:
                    formatted_time = 'Unknown time'
                
                timeline_events.append({
                    'id': event.get('eventID'),
                    'type': event.get('eventType'),
                    'time': formatted_time,
                    'severity': event.get('severity'),
                    'risk': event.get('riskLevel'),
                    'description': event.get('description')
                })
            
            except Exception as e:
                logger.error(f"Error formatting timeline event: {str(e)}")
                continue
        
        return timeline_events
