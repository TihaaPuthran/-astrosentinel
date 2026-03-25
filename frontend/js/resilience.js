/**
 * Resilience Module
 * Provides retry logic, request deduplication, and network status monitoring
 * for robust API communication
 */

const Resilience = (function () {
    'use strict';

    /**
     * Default retry configuration
     */
    const DEFAULT_RETRY_CONFIG = {
        maxAttempts: 3,
        baseDelay: 1000,      // 1 second
        maxDelay: 10000,      // 10 seconds max delay
        retryableStatuses: [408, 429, 500, 502, 503, 504],
        retryableErrors: ['TypeError', 'NetworkError', 'AbortError']
    };

    /**
     * RequestDeduplicator class
     * Prevents duplicate concurrent requests to the same endpoint
     */
    class RequestDeduplicator {
        constructor() {
            this.pendingRequests = new Map();
        }

        /**
         * Execute a request with deduplication
         * @param {string} key - Unique key for the request
         * @param {Function} fetcher - Async function that performs the fetch
         * @returns {Promise<*>} Result of the fetch
         */
        async execute(key, fetcher) {
            // Check if there's already a pending request for this key
            if (this.pendingRequests.has(key)) {
                console.log(`[Resilience] Deduplicating request: ${key}`);
                return this.pendingRequests.get(key);
            }

            // Create new promise for this request
            const promise = fetcher().finally(() => {
                // Clean up after request completes
                this.pendingRequests.delete(key);
            });

            this.pendingRequests.set(key, promise);
            return promise;
        }

        /**
         * Check if a request is pending
         * @param {string} key - Request key
         * @returns {boolean} True if pending
         */
        isPending(key) {
            return this.pendingRequests.has(key);
        }

        /**
         * Get all pending request keys
         * @returns {string[]} Array of pending keys
         */
        getPendingKeys() {
            return Array.from(this.pendingRequests.keys());
        }

        /**
         * Clear all pending requests (use with caution)
         */
        clear() {
            this.pendingRequests.clear();
        }
    }

    /**
     * NetworkStatus class
     * Monitors online/offline status and provides connectivity info
     */
    class NetworkStatus {
        constructor() {
            this.isOnline = navigator.onLine;
            this.listeners = new Set();
            this.lastOnlineTime = this.isOnline ? Date.now() : null;
            this.lastOfflineTime = this.isOnline ? null : Date.now();
            this.consecutiveFailures = 0;
            this.lastFailureTime = null;

            this._bindEvents();
        }

        /**
         * Bind online/offline event listeners
         * @private
         */
        _bindEvents() {
            window.addEventListener('online', () => {
                this.isOnline = true;
                this.lastOnlineTime = Date.now();
                console.log('[Resilience] Network: ONLINE');
                this._notifyListeners('online');
            });

            window.addEventListener('offline', () => {
                this.isOnline = false;
                this.lastOfflineTime = Date.now();
                console.log('[Resilience] Network: OFFLINE');
                this._notifyListeners('offline');
            });
        }

        /**
         * Notify all listeners of status change
         * @param {string} status - 'online' or 'offline'
         * @private
         */
        _notifyListeners(status) {
            this.listeners.forEach(listener => {
                try {
                    listener(status);
                } catch (e) {
                    console.error('[Resilience] Listener error:', e);
                }
            });
        }

        /**
         * Add a status change listener
         * @param {Function} listener - Callback function(status)
         * @returns {Function} Unsubscribe function
         */
        addListener(listener) {
            this.listeners.add(listener);
            return () => this.listeners.delete(listener);
        }

        /**
         * Record a successful request
         */
        recordSuccess() {
            this.consecutiveFailures = 0;
        }

        /**
         * Record a failed request
         */
        recordFailure() {
            this.consecutiveFailures++;
            this.lastFailureTime = Date.now();
        }

        /**
         * Get consecutive failure count
         * @returns {number} Number of consecutive failures
         */
        getConsecutiveFailures() {
            return this.consecutiveFailures;
        }

        /**
         * Check if network appears unstable
         * @returns {boolean} True if multiple recent failures
         */
        isUnstable() {
            return this.consecutiveFailures >= 2;
        }

        /**
         * Get time since last online (if currently offline)
         * @returns {number|null} Milliseconds since last online, or null if online
         */
        getTimeSinceLastOnline() {
            if (this.isOnline) return null;
            return this.lastOnlineTime ? Date.now() - this.lastOnlineTime : null;
        }

        /**
         * Get network status summary
         * @returns {Object} Status summary
         */
        getStatus() {
            return {
                isOnline: this.isOnline,
                consecutiveFailures: this.consecutiveFailures,
                isUnstable: this.isUnstable(),
                lastOnlineTime: this.lastOnlineTime,
                lastOfflineTime: this.lastOfflineTime,
                lastFailureTime: this.lastFailureTime
            };
        }
    }

    // Create singleton instances
    const deduplicator = new RequestDeduplicator();
    const networkStatus = new NetworkStatus();

    /**
     * Calculate delay for exponential backoff
     * @param {number} attempt - Current attempt number (0-indexed)
     * @param {number} baseDelay - Base delay in milliseconds
     * @param {number} maxDelay - Maximum delay in milliseconds
     * @returns {number} Delay in milliseconds
     */
    function calculateDelay(attempt, baseDelay, maxDelay) {
        // Exponential backoff with jitter
        const exponentialDelay = baseDelay * Math.pow(2, attempt);
        const jitter = Math.random() * 0.1 * exponentialDelay; // 10% jitter
        return Math.min(exponentialDelay + jitter, maxDelay);
    }

    /**
     * Check if an error is retryable
     * @param {Error} error - Error to check
     * @param {Object} config - Retry configuration
     * @returns {boolean} True if error is retryable
     */
    function isRetryableError(error, config) {
        // Check error type
        if (config.retryableErrors.some(type => error.name === type || error.constructor.name === type)) {
            return true;
        }

        // Check for network errors
        if (error.message && (
            error.message.includes('network') ||
            error.message.includes('Network') ||
            error.message.includes('fetch') ||
            error.message.includes('Failed to fetch') ||
            error.message.includes('ENOTFOUND') ||
            error.message.includes('ETIMEDOUT')
        )) {
            return true;
        }

        return false;
    }

    /**
     * Check if an HTTP status is retryable
     * @param {number} status - HTTP status code
     * @param {Object} config - Retry configuration
     * @returns {boolean} True if status is retryable
     */
    function isRetryableStatus(status, config) {
        return config.retryableStatuses.includes(status);
    }

    /**
     * Sleep for a specified duration
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise<void>}
     */
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Public API
    return {
        /**
         * Fetch with automatic retry and exponential backoff
         * @param {string} url - URL to fetch
         * @param {Object} options - Fetch options
         * @param {Object} retryConfig - Override default retry configuration
         * @returns {Promise<Response>} Fetch response
         * @throws {Error} After all retry attempts exhausted
         */
        async fetchWithRetry(url, options = {}, retryConfig = {}) {
            const config = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
            let lastError = null;

            for (let attempt = 0; attempt < config.maxAttempts; attempt++) {
                try {
                    // Check if online before attempting
                    if (!networkStatus.isOnline) {
                        throw new Error('Network is offline');
                    }

                    const response = await fetch(url, options);

                    // Check for retryable HTTP status
                    if (!response.ok && isRetryableStatus(response.status, config)) {
                        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                    }

                    // Success - record it and return
                    networkStatus.recordSuccess();
                    return response;

                } catch (error) {
                    lastError = error;
                    networkStatus.recordFailure();

                    const isLastAttempt = attempt === config.maxAttempts - 1;
                    const shouldRetry = !isLastAttempt && (
                        isRetryableError(error, config) ||
                        (error.message && error.message.startsWith('HTTP'))
                    );

                    if (shouldRetry) {
                        const delay = calculateDelay(attempt, config.baseDelay, config.maxDelay);
                        console.log(`[Resilience] Retry attempt ${attempt + 1}/${config.maxAttempts} for ${url} after ${Math.round(delay)}ms`);
                        await sleep(delay);
                    } else {
                        // Non-retryable error or last attempt
                        break;
                    }
                }
            }

            // All retries exhausted
            console.error(`[Resilience] All ${config.maxAttempts} attempts failed for ${url}`);
            throw lastError || new Error('All retry attempts failed');
        },

        /**
         * Execute a request with deduplication
         * @param {string} key - Unique key for the request
         * @param {Function} fetcher - Async function that performs the fetch
         * @returns {Promise<*>} Result of the fetch
         */
        async deduplicatedFetch(key, fetcher) {
            return deduplicator.execute(key, fetcher);
        },

        /**
         * Combined fetch with retry and deduplication
         * @param {string} key - Cache/deduplication key
         * @param {string} url - URL to fetch
         * @param {Object} options - Fetch options
         * @param {Object} retryConfig - Retry configuration
         * @returns {Promise<Response>} Fetch response
         */
        async fetchWithRetryAndDedup(key, url, options = {}, retryConfig = {}) {
            return deduplicator.execute(key, () => this.fetchWithRetry(url, options, retryConfig));
        },

        /**
         * Get the network status monitor
         * @returns {NetworkStatus} Network status instance
         */
        getNetworkStatus() {
            return networkStatus;
        },

        /**
         * Get the request deduplicator
         * @returns {RequestDeduplicator} Deduplicator instance
         */
        getDeduplicator() {
            return deduplicator;
        },

        /**
         * Check if currently online
         * @returns {boolean} True if online
         */
        isOnline() {
            return networkStatus.isOnline;
        },

        /**
         * Add a network status change listener
         * @param {Function} listener - Callback function(status)
         * @returns {Function} Unsubscribe function
         */
        onNetworkChange(listener) {
            return networkStatus.addListener(listener);
        },

        /**
         * Get consecutive failure count
         * @returns {number} Number of consecutive failures
         */
        getConsecutiveFailures() {
            return networkStatus.getConsecutiveFailures();
        },

        /**
         * Check if network appears unstable
         * @returns {boolean} True if multiple recent failures
         */
        isNetworkUnstable() {
            return networkStatus.isUnstable();
        },

        /**
         * Get default retry configuration
         * @returns {Object} Default config
         */
        getDefaultRetryConfig() {
            return { ...DEFAULT_RETRY_CONFIG };
        },

        /**
         * Utility to create a timeout wrapper for any promise
         * @param {Promise} promise - Promise to wrap
         * @param {number} ms - Timeout in milliseconds
         * @param {string} message - Timeout error message
         * @returns {Promise<*>} Promise that rejects on timeout
         */
        withTimeout(promise, ms, message = 'Request timed out') {
            return Promise.race([
                promise,
                new Promise((_, reject) => {
                    setTimeout(() => reject(new Error(message)), ms);
                })
            ]);
        },

        /**
         * Create a circuit breaker pattern
         * @param {Object} options - Circuit breaker options
         * @returns {Object} Circuit breaker instance
         */
        createCircuitBreaker(options = {}) {
            const config = {
                failureThreshold: options.failureThreshold || 5,
                resetTimeout: options.resetTimeout || 30000, // 30 seconds
                ...options
            };

            let state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
            let failureCount = 0;
            let lastFailureTime = null;

            return {
                /**
                 * Execute a function through the circuit breaker
                 * @param {Function} fn - Async function to execute
                 * @returns {Promise<*>} Result of the function
                 */
                async execute(fn) {
                    if (state === 'OPEN') {
                        if (Date.now() - lastFailureTime > config.resetTimeout) {
                            state = 'HALF_OPEN';
                            console.log('[Resilience] Circuit breaker: HALF_OPEN');
                        } else {
                            throw new Error('Circuit breaker is OPEN');
                        }
                    }

                    try {
                        const result = await fn();
                        this.recordSuccess();
                        return result;
                    } catch (error) {
                        this.recordFailure();
                        throw error;
                    }
                },

                /**
                 * Record a successful call
                 */
                recordSuccess() {
                    failureCount = 0;
                    if (state === 'HALF_OPEN') {
                        state = 'CLOSED';
                        console.log('[Resilience] Circuit breaker: CLOSED');
                    }
                },

                /**
                 * Record a failed call
                 */
                recordFailure() {
                    failureCount++;
                    lastFailureTime = Date.now();
                    if (failureCount >= config.failureThreshold) {
                        state = 'OPEN';
                        console.log('[Resilience] Circuit breaker: OPEN');
                    }
                },

                /**
                 * Get current state
                 * @returns {string} State name
                 */
                getState() {
                    return state;
                },

                /**
                 * Reset the circuit breaker
                 */
                reset() {
                    state = 'CLOSED';
                    failureCount = 0;
                    lastFailureTime = null;
                    console.log('[Resilience] Circuit breaker: RESET');
                }
            };
        }
    };
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Resilience;
}
