"""
Configuration management for Space Weather Dashboard.
Loads environment variables and defines application settings.
"""

import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration class."""
    
    # NASA API Configuration
    NASA_API_KEY = os.getenv('NASA_API_KEY', 'DEMO_KEY')
    NASA_BASE_URL = 'https://api.nasa.gov/DONKI/'
    
    # API Request Settings
    API_TIMEOUT = 5  # seconds
    CACHE_TTL = 300  # 5 minutes (for future caching implementation)
    
    # Flask Settings
    FLASK_ENV = os.getenv('FLASK_ENV', 'development')
    # Allow both localhost and 127.0.0.1 for robust local testing
    CORS_ORIGINS = os.getenv('CORS_ORIGINS', 'http://localhost:8080,http://127.0.0.1:8080').split(',')
    
    # Default Date Range
    DEFAULT_DAYS_BACK = 30
    
    # Cache Configuration
    CACHE_TYPE = os.getenv('CACHE_TYPE', 'SimpleCache')  # 'SimpleCache' or 'RedisCache'
    CACHE_REDIS_URL = os.getenv('CACHE_REDIS_URL', 'redis://localhost:6379/0')
    CACHE_DEFAULT_TIMEOUT = int(os.getenv('CACHE_DEFAULT_TIMEOUT', '300'))
    
    # Supabase Configuration
    SUPABASE_URL = os.getenv('SUPABASE_URL', '')
    SUPABASE_ANON_KEY = os.getenv('SUPABASE_ANON_KEY', '')
    SUPABASE_SERVICE_KEY = os.getenv('SUPABASE_SERVICE_KEY', '')
    
    # Supported cache time ranges (in days)
    CACHE_TIME_RANGES = [7, 30, 90]
    CACHE_DEFAULT_MAX_AGE = 24  # hours
    
    @staticmethod
    def validate():
        """Validate that required configuration is present."""
        if not Config.NASA_API_KEY or Config.NASA_API_KEY == 'DEMO_KEY':
            print("WARNING: Using DEMO_KEY for NASA API. Please set NASA_API_KEY in .env file.")
            print("Get your free API key at: https://api.nasa.gov/")
        
        if not Config.SUPABASE_URL:
            print("WARNING: SUPABASE_URL not set. Please configure Supabase in .env file.")
            print("Get your credentials at: https://app.supabase.com/project/_/settings/api")
        
        return True
