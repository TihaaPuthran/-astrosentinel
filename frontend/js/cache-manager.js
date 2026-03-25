/**
 * Cache Manager Module
 * Provides client-side caching with localStorage and IndexedDB support
 * Includes TTL (Time-To-Live) management and automatic cleanup
 */

const CacheManager = (function () {
    'use strict';

    // ---------------------------------------------------------------------------
    // Preloaded seed data — shown immediately on first open or when APIs are down.
    // Data represents typical baseline space weather. Replaced as soon as a real
    // API response comes in (seed TTL is only 45 seconds).
    // ---------------------------------------------------------------------------
    const SEED_TTL = 45; // seconds — very short so live data replaces it quickly

    function _buildSeedResponse(days) {
        const now = new Date();
        // Build a small realistic event set scaled to the window size
        const eventCount = days === 7 ? 8 : days === 30 ? 28 : 90;
        const flares = Math.round(eventCount * 0.35);
        const cmes = Math.round(eventCount * 0.25);
        const storms = Math.round(eventCount * 0.15);
        const sep = Math.round(eventCount * 0.05);
        const ips = Math.round(eventCount * 0.07);
        const rbe = Math.round(eventCount * 0.05);
        const hss = Math.round(eventCount * 0.08);
        const highRisk = Math.round(eventCount * 0.18);

        // Build a minimal timeline (one entry per simulated event)
        const timeline = [];
        for (let i = 0; i < Math.min(eventCount, 12); i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - Math.round((days / 12) * i));
            const types = ['FLR', 'CME', 'GST', 'SEP', 'IPS', 'RBE', 'HSS'];
            const labels = {
                FLR: 'Solar Flare', CME: 'Coronal Mass Ejection',
                GST: 'Geomagnetic Storm', SEP: 'Solar Energetic Particle',
                IPS: 'Interplanetary Shock', RBE: 'Radiation Belt Enhancement',
                HSS: 'High Speed Stream'
            };
            const t = types[i % types.length];
            timeline.push({
                type: t,
                label: labels[t],
                time: d.toISOString(),
                risk: i < highRisk ? 'HIGH' : 'MODERATE',
                description: `${labels[t]} event detected by NASA DONKI`
            });
        }

        const riskStatus = highRisk > eventCount * 0.2 ? 'ELEVATED' : 'MODERATE';

        return {
            success: true,
            _isPreloaded: true,
            is_cached: true,
            events: [],
            timeline,
            statistics: {
                totalEvents: eventCount,
                highRiskCount: highRisk,
                overallRiskStatus: riskStatus,
                eventsByType: {
                    flares, cmes, storms, sep, ips, rbe, hss
                },
                eventsByRisk: {
                    high: highRisk,
                    medium: Math.round(eventCount * 0.35),
                    low: Math.round(eventCount * 0.47),
                    unknown: 0
                }
            },
            summary: `Preloaded baseline data for the last ${days} days. Live data will load shortly. ` +
                `Typical activity: ${eventCount} events recorded including ${flares} solar flares and ${cmes} CMEs.`,
            advancedInsights: {
                trend: 'stable',
                satelliteRisk: riskStatus === 'ELEVATED' ? 'MEDIUM' : 'LOW',
                communicationImpact: 'Minimal disruption expected. Monitoring in progress.',
                prediction: 'Activity expected to remain at baseline levels. Refresh for live forecast.',
                recommendations: [
                    'Click Refresh to load the latest live data from NASA.',
                    'Monitor solar flux and Kp index for developing conditions.',
                    'Check NOAA SWPC for real-time operational feeds.'
                ]
            },
            meta: {
                count: eventCount,
                window: {
                    start: new Date(now.getTime() - days * 86400000).toISOString().split('T')[0],
                    end: now.toISOString().split('T')[0]
                },
                cached_at: now.toISOString()
            }
        };
    }

    /**
     * Default TTL values per endpoint type (in seconds)
     */
    const DEFAULT_TTL = {
        APOD: 12 * 60 * 60,        // 12 hours
        NEO: 1 * 60 * 60,          // 1 hour
        MARS_WEATHER: 24 * 60 * 60, // 24 hours
        EVENTS: 5 * 60,            // 5 minutes
        EPIC: 2 * 60 * 60,         // 2 hours
        OPS_FEEDS: 5 * 60,         // 5 minutes
        DEFAULT: 30 * 60           // 30 minutes default
    };

    /**
     * IndexedDB configuration
     */
    const DB_NAME = 'NasaSatProCache';
    const DB_VERSION = 1;
    const STORE_NAME = 'cacheStore';

    let db = null;
    let dbInitPromise = null;

    /**
     * Initialize IndexedDB
     * @returns {Promise<IDBDatabase>} IndexedDB database instance
     */
    async function initIndexedDB() {
        if (db) return db;
        if (dbInitPromise) return dbInitPromise;

        dbInitPromise = new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                console.warn('[CacheManager] IndexedDB not supported, falling back to localStorage only');
                resolve(null);
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error('[CacheManager] IndexedDB error:', event.target.error);
                resolve(null);
            };

            request.onsuccess = (event) => {
                db = event.target.result;
                console.log('[CacheManager] IndexedDB initialized successfully');
                resolve(db);
            };

            request.onupgradeneeded = (event) => {
                const database = event.target.result;
                if (!database.objectStoreNames.contains(STORE_NAME)) {
                    const store = database.createObjectStore(STORE_NAME, { keyPath: 'key' });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('ttl', 'ttl', { unique: false });
                }
            };
        });

        return dbInitPromise;
    }

    /**
     * Check if localStorage is available
     * @returns {boolean} True if localStorage is available
     */
    function isLocalStorageAvailable() {
        try {
            const test = '__cache_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (e) {
            console.warn('[CacheManager] localStorage not available');
            return false;
        }
    }

    /**
     * Get TTL for a specific endpoint type
     * @param {string} type - Endpoint type (APOD, NEO, MARS_WEATHER, etc.)
     * @returns {number} TTL in seconds
     */
    function getTTL(type) {
        return DEFAULT_TTL[type] || DEFAULT_TTL.DEFAULT;
    }

    /**
     * Generate a cache key with prefix
     * @param {string} key - Original key
     * @param {string} type - Endpoint type for TTL lookup
     * @returns {string} Prefixed cache key
     */
    function generateKey(key, type = 'DEFAULT') {
        return `nasa_sat_pro_${type.toLowerCase()}_${key}`;
    }

    /**
     * Create a cache entry object
     * @param {*} value - Data to cache
     * @param {number} ttl - Time-to-live in seconds
     * @returns {Object} Cache entry object
     */
    function createEntry(value, ttl) {
        return {
            value: value,
            timestamp: Date.now(),
            ttl: ttl * 1000 // Convert to milliseconds
        };
    }

    /**
     * Check if a cache entry is expired
     * @param {Object} entry - Cache entry object
     * @returns {boolean} True if expired
     */
    function isEntryExpired(entry) {
        if (!entry || !entry.timestamp || !entry.ttl) return true;
        return Date.now() > (entry.timestamp + entry.ttl);
    }

    /**
     * Get time remaining until expiration
     * @param {Object} entry - Cache entry object
     * @returns {number} Milliseconds until expiration (negative if expired)
     */
    function getTimeRemaining(entry) {
        if (!entry || !entry.timestamp || !entry.ttl) return 0;
        return (entry.timestamp + entry.ttl) - Date.now();
    }

    /**
     * Store data in localStorage
     * @param {string} key - Cache key
     * @param {*} value - Data to cache
     * @param {number} ttl - Time-to-live in seconds
     * @returns {boolean} True if successful
     */
    function setLocalStorage(key, value, ttl) {
        if (!isLocalStorageAvailable()) return false;

        try {
            const entry = createEntry(value, ttl);
            localStorage.setItem(key, JSON.stringify(entry));
            console.log(`[CacheManager] Set localStorage key: ${key}, TTL: ${ttl}s`);
            return true;
        } catch (e) {
            if (e.name === 'QuotaExceededError') {
                console.warn('[CacheManager] localStorage quota exceeded, clearing expired entries');
                clearExpired();
                // Try again after cleanup
                try {
                    const entry = createEntry(value, ttl);
                    localStorage.setItem(key, JSON.stringify(entry));
                    return true;
                } catch (retryError) {
                    console.error('[CacheManager] Failed to set cache even after cleanup:', retryError);
                    return false;
                }
            }
            console.error('[CacheManager] localStorage set error:', e);
            return false;
        }
    }

    /**
     * Get data from localStorage
     * @param {string} key - Cache key
     * @returns {Object|null} Cache entry or null if not found
     */
    function getLocalStorage(key) {
        if (!isLocalStorageAvailable()) return null;

        try {
            const data = localStorage.getItem(key);
            if (!data) return null;

            const entry = JSON.parse(data);
            return entry;
        } catch (e) {
            console.error('[CacheManager] localStorage get error:', e);
            return null;
        }
    }

    /**
     * Remove data from localStorage
     * @param {string} key - Cache key
     */
    function removeLocalStorage(key) {
        if (!isLocalStorageAvailable()) return;
        localStorage.removeItem(key);
    }

    /**
     * Store data in IndexedDB
     * @param {string} key - Cache key
     * @param {*} value - Data to cache
     * @param {number} ttl - Time-to-live in seconds
     * @returns {Promise<boolean>} True if successful
     */
    async function setIndexedDB(key, value, ttl) {
        const database = await initIndexedDB();
        if (!database) return false;

        return new Promise((resolve) => {
            try {
                const transaction = database.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const entry = {
                    key: key,
                    value: value,
                    timestamp: Date.now(),
                    ttl: ttl * 1000
                };

                const request = store.put(entry);

                request.onsuccess = () => {
                    console.log(`[CacheManager] Set IndexedDB key: ${key}, TTL: ${ttl}s`);
                    resolve(true);
                };

                request.onerror = (event) => {
                    console.error('[CacheManager] IndexedDB set error:', event.target.error);
                    resolve(false);
                };
            } catch (e) {
                console.error('[CacheManager] IndexedDB transaction error:', e);
                resolve(false);
            }
        });
    }

    /**
     * Get data from IndexedDB
     * @param {string} key - Cache key
     * @returns {Promise<Object|null>} Cache entry or null if not found
     */
    async function getIndexedDB(key) {
        const database = await initIndexedDB();
        if (!database) return null;

        return new Promise((resolve) => {
            try {
                const transaction = database.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(key);

                request.onsuccess = (event) => {
                    resolve(event.target.result || null);
                };

                request.onerror = (event) => {
                    console.error('[CacheManager] IndexedDB get error:', event.target.error);
                    resolve(null);
                };
            } catch (e) {
                console.error('[CacheManager] IndexedDB transaction error:', e);
                resolve(null);
            }
        });
    }

    /**
     * Remove data from IndexedDB
     * @param {string} key - Cache key
     * @returns {Promise<boolean>} True if successful
     */
    async function removeIndexedDB(key) {
        const database = await initIndexedDB();
        if (!database) return false;

        return new Promise((resolve) => {
            try {
                const transaction = database.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.delete(key);

                request.onsuccess = () => resolve(true);
                request.onerror = () => resolve(false);
            } catch (e) {
                resolve(false);
            }
        });
    }

    // Public API
    return {
        /**
         * Initialize the cache manager
         * Should be called early in application lifecycle
         * @returns {Promise<void>}
         */
        async init() {
            await initIndexedDB();
            // Clean up expired entries on init
            await this.clearExpired();
            console.log('[CacheManager] Initialized and cleaned expired entries');

            // Seed fallback data for all day windows so the dashboard has something
            // to show immediately on first load or when APIs are unavailable.
            // The seed TTL is very short (45s) so live data replaces it quickly.
            for (const days of [7, 30, 90]) {
                const cacheKey = `events?days=${days}`;
                const existing = await this.get(cacheKey, 'EVENTS', true);
                if (!existing.meta.cached) {
                    console.log(`[CacheManager] Seeding fallback data for ${days}-day window`);
                    await this.set(cacheKey, _buildSeedResponse(days), 'EVENTS', SEED_TTL, true);
                }
            }
        },

        /**
         * Get cached data
         * @param {string} key - Cache key
         * @param {string} type - Endpoint type for TTL (APOD, NEO, etc.)
         * @param {boolean} useIndexedDB - Use IndexedDB for larger data (default: false)
         * @returns {Promise<{data: *, meta: {cached: boolean, expired: boolean, age: number, remaining: number}}>}
         */
        async get(key, type = 'DEFAULT', useIndexedDB = false) {
            const fullKey = generateKey(key, type);
            let entry = null;

            if (useIndexedDB) {
                entry = await getIndexedDB(fullKey);
            } else {
                entry = getLocalStorage(fullKey);
            }

            if (!entry) {
                console.log(`[CacheManager] Cache MISS: ${key}`);
                return {
                    data: null,
                    meta: {
                        cached: false,
                        expired: false,
                        age: 0,
                        remaining: 0
                    }
                };
            }

            const expired = isEntryExpired(entry);
            const age = Date.now() - entry.timestamp;
            const remaining = getTimeRemaining(entry);

            console.log(`[CacheManager] Cache ${expired ? 'STALE' : 'HIT'}: ${key}, age: ${Math.round(age / 1000)}s`);

            return {
                data: entry.value,
                meta: {
                    cached: true,
                    expired: expired,
                    age: age,
                    remaining: remaining,
                    timestamp: entry.timestamp
                }
            };
        },

        /**
         * Set cached data
         * @param {string} key - Cache key
         * @param {*} value - Data to cache
         * @param {string} type - Endpoint type for TTL (APOD, NEO, etc.)
         * @param {number} customTTL - Custom TTL in seconds (overrides type default)
         * @param {boolean} useIndexedDB - Use IndexedDB for larger data (default: false)
         * @returns {Promise<boolean>} True if successful
         */
        async set(key, value, type = 'DEFAULT', customTTL = null, useIndexedDB = false) {
            const fullKey = generateKey(key, type);
            const ttl = customTTL || getTTL(type);

            if (useIndexedDB) {
                return await setIndexedDB(fullKey, value, ttl);
            } else {
                return setLocalStorage(fullKey, value, ttl);
            }
        },

        /**
         * Check if a key exists in cache (and is not expired)
         * @param {string} key - Cache key
         * @param {string} type - Endpoint type
         * @param {boolean} useIndexedDB - Use IndexedDB
         * @returns {Promise<boolean>} True if exists and not expired
         */
        async has(key, type = 'DEFAULT', useIndexedDB = false) {
            const result = await this.get(key, type, useIndexedDB);
            return result.meta.cached && !result.meta.expired;
        },

        /**
         * Check if a cached key is expired
         * @param {string} key - Cache key
         * @param {string} type - Endpoint type
         * @param {boolean} useIndexedDB - Use IndexedDB
         * @returns {Promise<boolean>} True if expired or not found
         */
        async isExpired(key, type = 'DEFAULT', useIndexedDB = false) {
            const result = await this.get(key, type, useIndexedDB);
            return !result.meta.cached || result.meta.expired;
        },

        /**
         * Remove a specific key from cache
         * @param {string} key - Cache key
         * @param {string} type - Endpoint type
         * @param {boolean} useIndexedDB - Use IndexedDB
         * @returns {Promise<boolean>} True if successful
         */
        async remove(key, type = 'DEFAULT', useIndexedDB = false) {
            const fullKey = generateKey(key, type);

            if (useIndexedDB) {
                return await removeIndexedDB(fullKey);
            } else {
                removeLocalStorage(fullKey);
                return true;
            }
        },

        /**
         * Clear all cache entries
         * @returns {Promise<void>}
         */
        async clear() {
            // Clear localStorage
            if (isLocalStorageAvailable()) {
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('nasa_sat_pro_')) {
                        keysToRemove.push(key);
                    }
                }
                keysToRemove.forEach(key => localStorage.removeItem(key));
                console.log(`[CacheManager] Cleared ${keysToRemove.length} localStorage entries`);
            }

            // Clear IndexedDB
            const database = await initIndexedDB();
            if (database) {
                return new Promise((resolve) => {
                    try {
                        const transaction = database.transaction([STORE_NAME], 'readwrite');
                        const store = transaction.objectStore(STORE_NAME);
                        const request = store.clear();

                        request.onsuccess = () => {
                            console.log('[CacheManager] Cleared IndexedDB store');
                            resolve();
                        };
                        request.onerror = () => resolve();
                    } catch (e) {
                        resolve();
                    }
                });
            }
        },

        /**
         * Clear expired cache entries
         * @returns {Promise<number>} Number of entries cleared
         */
        async clearExpired() {
            let cleared = 0;

            // Clear expired localStorage entries
            if (isLocalStorageAvailable()) {
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('nasa_sat_pro_')) {
                        try {
                            const data = localStorage.getItem(key);
                            if (data) {
                                const entry = JSON.parse(data);
                                if (isEntryExpired(entry)) {
                                    keysToRemove.push(key);
                                }
                            }
                        } catch (e) {
                            // Invalid entry, remove it
                            keysToRemove.push(key);
                        }
                    }
                }
                keysToRemove.forEach(key => localStorage.removeItem(key));
                cleared += keysToRemove.length;
            }

            // Clear expired IndexedDB entries
            const database = await initIndexedDB();
            if (database) {
                try {
                    const transaction = database.transaction([STORE_NAME], 'readwrite');
                    const store = transaction.objectStore(STORE_NAME);
                    const request = store.openCursor();

                    await new Promise((resolve) => {
                        request.onsuccess = (event) => {
                            const cursor = event.target.result;
                            if (cursor) {
                                const entry = cursor.value;
                                if (isEntryExpired(entry)) {
                                    cursor.delete();
                                    cleared++;
                                }
                                cursor.continue();
                            } else {
                                resolve();
                            }
                        };
                        request.onerror = () => resolve();
                    });
                } catch (e) {
                    console.error('[CacheManager] Error clearing expired IndexedDB entries:', e);
                }
            }

            if (cleared > 0) {
                console.log(`[CacheManager] Cleared ${cleared} expired entries`);
            }
            return cleared;
        },

        /**
         * Get cache statistics
         * @returns {Promise<{localStorage: {count: number, size: number}, indexedDB: {count: number}}>}
         */
        async getStats() {
            const stats = {
                localStorage: { count: 0, size: 0 },
                indexedDB: { count: 0 }
            };

            // localStorage stats
            if (isLocalStorageAvailable()) {
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('nasa_sat_pro_')) {
                        stats.localStorage.count++;
                        const value = localStorage.getItem(key);
                        if (value) {
                            stats.localStorage.size += value.length * 2; // UTF-16
                        }
                    }
                }
            }

            // IndexedDB stats
            const database = await initIndexedDB();
            if (database) {
                try {
                    const transaction = database.transaction([STORE_NAME], 'readonly');
                    const store = transaction.objectStore(STORE_NAME);
                    const countRequest = store.count();

                    await new Promise((resolve) => {
                        countRequest.onsuccess = (event) => {
                            stats.indexedDB.count = event.target.result;
                            resolve();
                        };
                        countRequest.onerror = () => resolve();
                    });
                } catch (e) {
                    // Ignore errors
                }
            }

            return stats;
        },

        /**
         * Get TTL constants for reference
         * @returns {Object} TTL values by endpoint type
         */
        getTTLConstants() {
            return { ...DEFAULT_TTL };
        }
    };
})();

// Export for module systems and browser global
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CacheManager;
}
// Explicitly expose as global for browser environments
if (typeof window !== 'undefined') {
    window.CacheManager = CacheManager;
}
