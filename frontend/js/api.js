/**
 * API Communication Module
 * Handles all communication with the backend API
 * Integrates caching, retry logic, and request deduplication
 */

const API = (function () {
    'use strict';

    // Prefer same-host backend (works on LAN, avoids hard-coded localhost)
    const BASE_URL = `http://${window.location.hostname}:5000`;

    /**
     * Get the CacheManager instance with fallback
     * @returns {Object|null} CacheManager instance or null if not available
     */
    function _getCacheManager() {
        // Try multiple sources for CacheManager
        if (typeof CacheManager !== 'undefined') {
            return CacheManager;
        }
        if (typeof window !== 'undefined' && window.CacheManager) {
            return window.CacheManager;
        }
        console.warn('[API] CacheManager not available, caching disabled');
        return null;
    }

    /**
     * Generate a cache-busting timestamp parameter
     * @returns {string} URL parameter string with timestamp
     */
    function _getCacheBuster() {
        return `_t=${Date.now()}`;
    }

    /**
     * Generate a cache key for an endpoint
     * @param {string} endpoint - API endpoint
     * @param {Object} params - Query parameters
     * @returns {string} Cache key
     */
    function _generateCacheKey(endpoint, params = {}) {
        const sortedParams = Object.keys(params)
            .sort()
            .map(key => `${key}=${params[key]}`)
            .join('&');
        return `${endpoint}?${sortedParams}`;
    }

    /**
     * Stale-While-Revalidate (SWR) fetch pattern
     * Returns cached data immediately if available, triggers background refresh if stale
     * 
     * @param {string} key - Cache key
     * @param {string} type - Cache type for TTL (EVENTS, APOD, NEO, etc.)
     * @param {Function} fetcher - Async function to fetch fresh data
     * @param {Object} options - SWR options
     * @returns {Promise<{data: *, meta: {fromCache: boolean, isStale: boolean, isRefreshing: boolean}}>}
     */
    async function fetchWithSWR(key, type, fetcher, options = {}) {
        const {
            forceRefresh = false,
            onBackgroundRefresh = null,
            useIndexedDB = false
        } = options;

        const cacheManager = _getCacheManager();

        // Check cache first (if available)
        const cached = cacheManager ? await cacheManager.get(key, type, useIndexedDB) : { data: null, meta: { cached: false, expired: false } };

        // Scenario 1: Cache hit and not expired (or force refresh not requested)
        if (cached.meta.cached && !cached.meta.expired && !forceRefresh) {
            console.log(`[API] SWR: Cache HIT for ${key}`);

            // Check if data is getting old (more than 50% of TTL used)
            const ttlConstants = cacheManager ? cacheManager.getTTLConstants() : { DEFAULT: 1800 };
            const ttl = ttlConstants[type] || ttlConstants.DEFAULT;
            const ageRatio = cached.meta.age / (ttl * 1000);

            if (ageRatio > 0.5 && cacheManager) {
                // Trigger background refresh but return cached data
                console.log(`[API] SWR: Triggering background refresh for aging cache (${Math.round(ageRatio * 100)}% of TTL used)`);
                fetcher()
                    .then(freshData => {
                        if (cacheManager) {
                            cacheManager.set(key, freshData, type, null, useIndexedDB);
                        }
                        if (onBackgroundRefresh) {
                            onBackgroundRefresh(freshData, cached.data);
                        }
                    })
                    .catch(err => {
                        console.warn(`[API] SWR: Background refresh failed for ${key}:`, err.message);
                    });
            }

            return {
                data: cached.data,
                meta: {
                    fromCache: true,
                    isStale: false,
                    isRefreshing: ageRatio > 0.5,
                    timestamp: cached.meta.timestamp,
                    age: cached.meta.age
                }
            };
        }

        // Scenario 2: Cache exists but is stale
        if (cached.meta.cached && cached.meta.expired && !forceRefresh) {
            console.log(`[API] SWR: Cache STALE for ${key}, returning stale + triggering refresh`);

            // Return stale data immediately, refresh in background
            fetcher()
                .then(freshData => {
                    if (cacheManager) {
                        cacheManager.set(key, freshData, type, null, useIndexedDB);
                    }
                    if (onBackgroundRefresh) {
                        onBackgroundRefresh(freshData, cached.data);
                    }
                })
                .catch(err => {
                    console.warn(`[API] SWR: Background refresh failed for ${key}:`, err.message);
                });

            return {
                data: cached.data,
                meta: {
                    fromCache: true,
                    isStale: true,
                    isRefreshing: true,
                    timestamp: cached.meta.timestamp,
                    age: cached.meta.age
                }
            };
        }

        // Scenario 3: No cache or force refresh - fetch fresh data
        console.log(`[API] SWR: Cache MISS for ${key}, fetching fresh data`);

        try {
            const freshData = await fetcher();
            if (cacheManager) {
                await cacheManager.set(key, freshData, type, null, useIndexedDB);
            }

            return {
                data: freshData,
                meta: {
                    fromCache: false,
                    isStale: false,
                    isRefreshing: false,
                    timestamp: Date.now(),
                    age: 0
                }
            };
        } catch (error) {
            // If fetch fails but we have stale cache, return it
            if (cached.meta.cached) {
                console.warn(`[API] SWR: Fetch failed, returning stale cache for ${key}`);
                return {
                    data: cached.data,
                    meta: {
                        fromCache: true,
                        isStale: true,
                        isRefreshing: false,
                        timestamp: cached.meta.timestamp,
                        age: cached.meta.age,
                        error: error.message
                    }
                };
            }

            // No cache available, rethrow error
            throw error;
        }
    }

    /**
     * Core fetch function with retry and deduplication
     * @param {string} url - URL to fetch
     * @param {Object} options - Fetch options
     * @returns {Promise<Object>} Parsed JSON response
     */
    async function coreFetch(url, options = {}) {
        const dedupeKey = `${options.method || 'GET'}:${url}`;

        return Resilience.deduplicatedFetch(dedupeKey, async () => {
            const response = await Resilience.fetchWithRetry(url, options);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return response.json();
        });
    }

    // Public API
    return {
        BASE_URL,

        /**
         * Fetch space weather events from backend with SWR pattern
         * @param {number} days - Number of days to look back (default: 30)
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} API response with metadata
         */
        async fetchEvents(days = 30, options = {}) {
            const {
                bypassCache = false,
                onBackgroundRefresh = null
            } = options;

            const params = { days };
            const cacheKey = _generateCacheKey('events', params);

            return fetchWithSWR(
                cacheKey,
                'EVENTS',
                async () => {
                    let url = `${BASE_URL}/api/events?days=${days}`;
                    if (bypassCache) {
                        url += `&${_getCacheBuster()}`;
                    }
                    console.log('[API] Fetching events from:', url);

                    const data = await coreFetch(url);

                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch events');
                    }

                    console.log('[API] Successfully fetched events');
                    return data;
                },
                {
                    forceRefresh: bypassCache,
                    onBackgroundRefresh,
                    useIndexedDB: true // Events can be large
                }
            );
        },

        /**
         * Check backend health status
         * @returns {Promise<Object>} Health check response
         */
        async checkHealth() {
            try {
                const url = `${BASE_URL}/api/health`;
                const data = await coreFetch(url);
                console.log('[API] Backend health:', data);
                return data;
            } catch (error) {
                console.error('[API] Backend health check failed:', error);
                throw error;
            }
        },

        /**
         * Clear the backend cache and optionally refresh data
         * @returns {Promise<Object>} Cache clear response
         */
        async clearCache() {
            try {
                const url = `${BASE_URL}/api/cache/clear`;
                const data = await coreFetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
                console.log('[API] Backend cache cleared:', data);
                return data;
            } catch (error) {
                console.error('[API] Failed to clear backend cache:', error);
                throw error;
            }
        },

        /**
         * Clear frontend cache for a specific key or all
         * @param {string} key - Optional specific key to clear
         * @param {string} type - Cache type if clearing specific key
         * @returns {Promise<void>}
         */
        async clearFrontendCache(key = null, type = 'DEFAULT') {
            const cacheManager = _getCacheManager();
            if (!cacheManager) {
                console.warn('[API] CacheManager not available, cannot clear cache');
                return;
            }
            if (key) {
                await cacheManager.remove(key, type, true);
                console.log(`[API] Cleared frontend cache for: ${key}`);
            } else {
                await cacheManager.clear();
                console.log('[API] Cleared all frontend cache');
            }
        },

        /**
         * Refresh data by clearing cache and fetching fresh events
         * @param {number} days - Number of days to look back
         * @param {Object} options - Refresh options
         * @returns {Promise<{data: Object, meta: Object}>} Fresh API response data
         */
        async refreshData(days = 30, options = {}) {
            const { onBackgroundRefresh = null } = options;

            try {
                // Clear both backend and frontend caches
                await this.clearCache();
                await this.clearFrontendCache(`events?days=${days}`, 'EVENTS');

                // Fetch fresh data
                return await this.fetchEvents(days, {
                    bypassCache: true,
                    onBackgroundRefresh
                });
            } catch (error) {
                console.error('[API] Failed to refresh data:', error);
                throw error;
            }
        },

        /**
         * Fetch APOD (Astronomy Picture of the Day) data
         * @param {string} date - Optional date string (YYYY-MM-DD)
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} APOD data
         */
        async fetchAPOD(date = null, options = {}) {
            const { bypassCache = false, onBackgroundRefresh = null } = options;
            const params = date ? { date } : {};
            const cacheKey = _generateCacheKey('apod', params);

            return fetchWithSWR(
                cacheKey,
                'APOD',
                async () => {
                    let url = `${BASE_URL}/api/apod`;
                    if (date) {
                        url += `?date=${date}`;
                    }
                    if (bypassCache) {
                        url += (date ? '&' : '?') + _getCacheBuster();
                    }

                    const data = await coreFetch(url);
                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch APOD');
                    }
                    return data;
                },
                { forceRefresh: bypassCache, onBackgroundRefresh }
            );
        },

        /**
         * Fetch NEO (Near-Earth Objects) data
         * @param {number} days - Number of days to look ahead (default: 7)
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} NEO data
         */
        async fetchNEO(days = 7, options = {}) {
            const { bypassCache = false, onBackgroundRefresh = null } = options;
            const params = { days };
            const cacheKey = _generateCacheKey('neo', params);

            return fetchWithSWR(
                cacheKey,
                'NEO',
                async () => {
                    let url = `${BASE_URL}/api/neo?days=${days}`;
                    if (bypassCache) {
                        url += `&${_getCacheBuster()}`;
                    }

                    const data = await coreFetch(url);
                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch NEO data');
                    }
                    return data;
                },
                { forceRefresh: bypassCache, onBackgroundRefresh, useIndexedDB: true }
            );
        },

        /**
         * Fetch EPIC (Earth Polychromatic Imaging Camera) data
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} EPIC data
         */
        async fetchEPIC(options = {}) {
            const { bypassCache = false, onBackgroundRefresh = null } = options;
            const cacheKey = 'epic_latest';

            return fetchWithSWR(
                cacheKey,
                'EPIC',
                async () => {
                    let url = `${BASE_URL}/api/epic`;
                    if (bypassCache) {
                        url += `?${_getCacheBuster()}`;
                    }

                    const data = await coreFetch(url);
                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch EPIC data');
                    }
                    return data;
                },
                { forceRefresh: bypassCache, onBackgroundRefresh, useIndexedDB: true }
            );
        },

        /**
         * Fetch Mars weather data
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} Mars weather data
         */
        async fetchMarsWeather(options = {}) {
            const { bypassCache = false, onBackgroundRefresh = null } = options;
            const cacheKey = 'mars_weather';

            return fetchWithSWR(
                cacheKey,
                'MARS_WEATHER',
                async () => {
                    let url = `${BASE_URL}/api/mars`;
                    if (bypassCache) {
                        url += `?${_getCacheBuster()}`;
                    }

                    const data = await coreFetch(url);
                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch Mars weather');
                    }
                    return data;
                },
                { forceRefresh: bypassCache, onBackgroundRefresh }
            );
        },

        /**
         * Fetch operational feeds (Kp, Solar Wind, X-ray)
         * @param {Object} options - Fetch options
         * @returns {Promise<{data: Object, meta: Object}>} Ops feeds data
         */
        async fetchOpsFeeds(options = {}) {
            const { bypassCache = false, onBackgroundRefresh = null } = options;
            const cacheKey = 'ops_feeds';

            return fetchWithSWR(
                cacheKey,
                'OPS_FEEDS',
                async () => {
                    let url = `${BASE_URL}/api/ops-feeds`;
                    if (bypassCache) {
                        url += `?${_getCacheBuster()}`;
                    }

                    const data = await coreFetch(url);
                    if (!data.success) {
                        throw new Error(data.message || 'Failed to fetch ops feeds');
                    }
                    return data;
                },
                { forceRefresh: bypassCache, onBackgroundRefresh }
            );
        },

        /**
         * Get cache statistics
         * @returns {Promise<Object>} Cache stats
         */
        async getCacheStats() {
            const cacheManager = _getCacheManager();
            if (!cacheManager) {
                return { localStorage: { count: 0, size: 0 }, indexedDB: { count: 0 } };
            }
            return cacheManager.getStats();
        },

        /**
         * Check if network is online
         * @returns {boolean} Online status
         */
        isOnline() {
            return Resilience.isOnline();
        },

        /**
         * Add network status change listener
         * @param {Function} listener - Callback function
         * @returns {Function} Unsubscribe function
         */
        onNetworkChange(listener) {
            return Resilience.onNetworkChange(listener);
        },

        /**
         * Get consecutive failure count
         * @returns {number} Number of consecutive failures
         */
        getConsecutiveFailures() {
            return Resilience.getConsecutiveFailures();
        },

        /**
         * Check if network is unstable
         * @returns {boolean} True if unstable
         */
        isNetworkUnstable() {
            return Resilience.isNetworkUnstable();
        },

        /**
         * Initialize the API module
         * Should be called early in application lifecycle
         */
        async init() {
            const cacheManager = _getCacheManager();
            if (cacheManager) {
                await cacheManager.init();
            }
            console.log('[API] Module initialized');
        }
    };
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
}
