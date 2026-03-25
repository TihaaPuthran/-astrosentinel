"""
Pytest fixtures for Space Weather Dashboard backend tests.
"""

import pytest
from unittest.mock import Mock, patch


@pytest.fixture
def mock_nasa_response():
    """Sample NASA API response for testing"""
    return {
        'flares': [
            {
                'flrID': 'test-flare-1',
                'classType': 'M5.0',
                'beginTime': '2024-01-01T00:00:00Z',
                'sourceLocation': 'N10W15'
            },
            {
                'flrID': 'test-flare-2',
                'classType': 'X1.5',
                'beginTime': '2024-01-02T12:00:00Z',
                'sourceLocation': 'S15E10'
            }
        ],
        'cmes': [
            {
                'activityID': 'test-cme-1',
                'startTime': '2024-01-01T06:00:00Z',
                'sourceLocation': 'N10W15',
                'cmeAnalyses': [
                    {
                        'speed': 1200,
                        'latitude': 10,
                        'longitude': -15,
                        'isMostAccurate': True
                    }
                ]
            }
        ],
        'storms': [
            {
                'gstID': 'test-storm-1',
                'startTime': '2024-01-01T12:00:00Z',
                'allKpIndex': [
                    {'kpIndex': 5},
                    {'kpIndex': 6},
                    {'kpIndex': 7}
                ]
            }
        ],
        'sep': [
            {
                'sepID': 'test-sep-1',
                'eventTime': '2024-01-01T08:00:00Z',
                'sourceLocation': 'N10W15',
                'instruments': [
                    {'displayName': '>10 MeV'}
                ]
            }
        ],
        'ips': [
            {
                'activityID': 'test-ips-1',
                'eventTime': '2024-01-01T10:00:00Z',
                'location': 'Earth',
                'catalog': 'WILLIAMS'
            }
        ],
        'rbe': [
            {
                'rbeID': 'test-rbe-1',
                'eventTime': '2024-01-01T14:00:00Z',
                'instruments': [
                    {'displayName': 'GOES'}
                ]
            }
        ],
        'hss': [
            {
                'hssID': 'test-hss-1',
                'eventTime': '2024-01-01T16:00:00Z',
                'instruments': [
                    {'displayName': 'ACE'}
                ]
            }
        ]
    }


@pytest.fixture
def mock_requests():
    """Mock requests.Session for testing"""
    with patch('requests.Session') as mock:
        yield mock


@pytest.fixture
def sample_solar_flare():
    """Sample solar flare event for testing"""
    return {
        'flrID': '2024-01-01T00:00:00-FLR-001',
        'classType': 'X2.5',
        'beginTime': '2024-01-01T00:00:00Z',
        'peakTime': '2024-01-01T00:15:00Z',
        'endTime': '2024-01-01T00:30:00Z',
        'sourceLocation': 'N15W20',
        'activeRegionNum': 12345
    }


@pytest.fixture
def sample_cme():
    """Sample CME event for testing"""
    return {
        'activityID': '2024-01-01T06:00:00-CME-001',
        'startTime': '2024-01-01T06:00:00Z',
        'sourceLocation': 'N15W20',
        'cmeAnalyses': [
            {
                'speed': 1500,
                'latitude': 15,
                'longitude': -20,
                'halfAngle': 30,
                'isMostAccurate': True
            }
        ]
    }


@pytest.fixture
def sample_geomagnetic_storm():
    """Sample geomagnetic storm event for testing"""
    return {
        'gstID': '2024-01-01T12:00:00-GST-001',
        'startTime': '2024-01-01T12:00:00Z',
        'allKpIndex': [
            {'kpIndex': 6, 'source': 'NOAA'},
            {'kpIndex': 7, 'source': 'NOAA'},
            {'kpIndex': 8, 'source': 'NOAA'}
        ]
    }


@pytest.fixture
def empty_nasa_response():
    """Empty NASA API response for testing edge cases"""
    return {
        'flares': [],
        'cmes': [],
        'storms': [],
        'sep': [],
        'ips': [],
        'rbe': [],
        'hss': []
    }
