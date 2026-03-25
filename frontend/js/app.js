/**
 * Main Application Module
 * Coordinates all dashboard functionality
 * Implements SWR pattern and graceful degradation
 */

const App = (function () {
    'use strict';

    // Application state
    let currentData = null;
    let currentDays = 30;
    let autoRefreshTimer = null;
    let networkUnsubscribe = null;
    let isBackgroundRefreshing = false;

    /**
     * Format relative time for display
     * @param {number} timestamp - Timestamp in milliseconds
     * @returns {string} Relative time string
     */
    function formatRelativeTime(timestamp) {
        if (!timestamp) return 'unknown';

        const now = Date.now();
        const diff = now - timestamp;

        if (diff < 60000) return 'just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
        return `${Math.floor(diff / 86400000)} days ago`;
    }

    /**
     * Format timestamp for display
     * @param {number|string|Date} timestamp - Timestamp
     * @returns {string} Formatted date string
     */
    function formatTimestamp(timestamp) {
        if (!timestamp) return '—';
        try {
            return new Date(timestamp).toLocaleString();
        } catch (e) {
            return '—';
        }
    }

    /**
     * Show a toast notification
     * @param {string} message - Message to display
     * @param {string} type - Toast type: 'success', 'warning', 'error', 'info'
     * @param {number} duration - Duration in milliseconds
     */
    function showToast(message, type = 'info', duration = 4000) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        const icons = {
            success: '✓',
            warning: '⚠',
            error: '✕',
            info: 'ℹ'
        };

        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span class="toast-message">${message}</span>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;

        container.appendChild(toast);

        // Trigger animation
        requestAnimationFrame(() => {
            toast.classList.add('toast-visible');
        });

        // Auto remove
        setTimeout(() => {
            toast.classList.remove('toast-visible');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    /**
     * Show/hide background refresh indicator
     * @param {boolean} show - Whether to show the indicator
     */
    function setBackgroundRefreshing(show) {
        isBackgroundRefreshing = show;
        const indicator = document.getElementById('background-refresh-indicator');
        if (indicator) {
            indicator.style.display = show ? 'flex' : 'none';
        }
    }

    /**
     * Update the cache status indicator
     * @param {Object} meta - Cache metadata
     */
    function updateCacheStatus(meta) {
        const statusEl = document.getElementById('cache-status');
        if (!statusEl) return;

        if (!meta) {
            statusEl.innerHTML = '';
            return;
        }

        let statusText = '';
        let statusClass = '';

        if (meta.fromCache) {
            if (meta.isStale) {
                statusText = `Using cached data from ${formatRelativeTime(meta.timestamp)}`;
                statusClass = 'cache-stale';
            } else {
                statusText = `Cached ${formatRelativeTime(meta.timestamp)}`;
                statusClass = 'cache-fresh';
            }
        } else {
            statusText = 'Fresh data';
            statusClass = 'cache-fresh';
        }

        if (meta.isRefreshing) {
            statusText += ' • Refreshing...';
            statusClass = 'cache-refreshing';
        }

        statusEl.innerHTML = `<span class="cache-indicator ${statusClass}">${statusText}</span>`;
    }

    /**
     * Show cached data with degradation notice
     * @param {Object} data - Cached data
     * @param {Object} meta - Cache metadata
     * @param {Error} error - The error that caused fallback
     */
    function showCachedDataWithNotice(data, meta, error) {
        // Update dashboard with cached data
        updateDashboard(data);

        // Show degradation notice
        const age = formatRelativeTime(meta.timestamp);
        const errorMessage = error ? error.message : 'Network error';

        showToast(
            `Unable to fetch latest data. Showing cached data from ${age}.`,
            'warning',
            6000
        );

        updateCacheStatus({ ...meta, isStale: true });

        // Update last updated to show cache age
        const lastUpdatedEl = document.getElementById('last-updated');
        if (lastUpdatedEl) {
            lastUpdatedEl.textContent = `${formatTimestamp(meta.timestamp)} (cached)`;
        }
    }

    /**
     * Handle background refresh completion
     * @param {Object} freshData - Fresh data from API
     * @param {Object} oldData - Previous cached data
     */
    function handleBackgroundRefresh(freshData, oldData) {
        setBackgroundRefreshing(true);

        console.log('[App] Background refresh completed');

        // Update dashboard with fresh data
        updateDashboard(freshData.data);

        // Update cache status
        updateCacheStatus(freshData.meta);

        // Show subtle notification
        showToast('Data updated', 'success', 2000);

        setBackgroundRefreshing(false);
    }

    /**
     * Handle network status changes
     * @param {string} status - 'online' or 'offline'
     */
    function handleNetworkChange(status) {
        const offlineBanner = document.getElementById('offline-banner');

        if (status === 'offline') {
            showToast('You are offline. Showing cached data.', 'warning', 5000);
            if (offlineBanner) {
                offlineBanner.style.display = 'flex';
            }
        } else {
            showToast('Back online. Refreshing data...', 'success', 3000);
            if (offlineBanner) {
                offlineBanner.style.display = 'none';
            }
            // Trigger a refresh
            refresh({ bypassCache: true }).catch(() => { });
        }
    }

    /**
     * Initialize the application
     */
    async function init() {
        console.log('[App] Initializing Space Weather Dashboard...');

        // Initialize API module
        await API.init();

        // Show loading state with skeletons
        showLoading();

        // Set up network status listener
        networkUnsubscribe = API.onNetworkChange(handleNetworkChange);

        // Check initial network status
        if (!API.isOnline()) {
            handleNetworkChange('offline');
        }

        try {
            bindControls();
            await refresh();
            showDashboard();
        } catch (error) {
            console.error('[App] Failed to initialize dashboard:', error);
            showError(error.message);
        }
    }

    /**
     * Bind UI controls
     */
    function bindControls() {
        const daysSelect = document.getElementById('days-window');
        const refreshBtn = document.getElementById('refresh-btn');
        const autoRefresh = document.getElementById('auto-refresh');

        if (daysSelect) {
            currentDays = parseInt(daysSelect.value, 10) || 30;
            daysSelect.addEventListener('change', async () => {
                currentDays = parseInt(daysSelect.value, 10) || 30;
                // Show loading state immediately so the user gets feedback
                showLoading();
                await refresh();
                // Refresh ML predictions for the new time window
                if (typeof MLModels !== 'undefined') {
                    MLModels.loadAll().catch(e => console.warn('[App] ML reload failed:', e));
                }
            });
        }

        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                // Add spinning animation
                refreshBtn.classList.add('refreshing');
                try {
                    await refresh({ bypassCache: true });
                } finally {
                    refreshBtn.classList.remove('refreshing');
                }
            });
        }

        if (autoRefresh) {
            autoRefresh.addEventListener('change', async () => {
                if (autoRefresh.checked) {
                    await refresh();
                    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
                    autoRefreshTimer = setInterval(() => {
                        refresh().catch(() => { });
                    }, 5 * 60 * 1000);
                } else {
                    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
                    autoRefreshTimer = null;
                }
            });
        }
    }

    /**
     * Refresh dashboard data
     * @param {Object} options - Refresh options
     */
    async function refresh(options = {}) {
        const { bypassCache = false } = options;

        // Show skeletons if not background refresh
        if (!isBackgroundRefreshing) {
            showLoading();
        }

        try {
            const result = await API.fetchEvents(currentDays || 30, {
                bypassCache,
                onBackgroundRefresh: handleBackgroundRefresh
            });

            // Handle the response
            if (result.meta.fromCache && result.meta.isStale) {
                // Stale cache — show with notice
                showCachedDataWithNotice(result.data, result.meta, result.meta.error);
            } else if (result.meta.fromCache && result.meta.isRefreshing) {
                // Cache hit but refreshing in background
                updateDashboard(result.data);
                updateCacheStatus(result.meta);
            } else {
                // Fresh data
                updateDashboard(result.data);
                updateCacheStatus(result.meta);
            }

            // Always show dashboard after any successful data path
            showDashboard();

            // Notify user if we're showing preloaded seed data
            if (result.data && result.data._isPreloaded) {
                showToast(
                    `Showing baseline data for ${currentDays || 30} days. Connecting to NASA servers...`,
                    'info',
                    5000
                );
            }

        } catch (error) {
            console.error('[App] Refresh failed:', error);

            // Try to show cached / seed data so the user never sees a blank screen
            const cacheManager = typeof CacheManager !== 'undefined' ? CacheManager : (window.CacheManager || null);
            if (cacheManager) {
                try {
                    const cached = await cacheManager.get(`events?days=${currentDays || 30}`, 'EVENTS', true);
                    if (cached.data) {
                        updateDashboard(cached.data);
                        showDashboard();
                        const isPreloaded = cached.data._isPreloaded;
                        if (isPreloaded) {
                            showToast(
                                `Could not reach NASA servers. Showing baseline data. Click Refresh to retry.`,
                                'warning',
                                7000
                            );
                        } else {
                            showCachedDataWithNotice(cached.data, cached.meta, error);
                        }
                        return;
                    }
                } catch (cacheError) {
                    console.warn('[App] Failed to retrieve cached data:', cacheError);
                }
            }
            showError(error.message);
        }
    }

    /**
     * Update all dashboard components with data
     * @param {Object} data - API response data
     */
    function updateDashboard(data) {
        if (!data) { console.warn('[App] updateDashboard called with no data'); return; }

        // Normalise — some paths wrap under data.data
        const payload = (data.statistics !== undefined) ? data : (data.data || data);
        const { statistics, summary, timeline, advancedInsights } = payload;

        // Store data for PDF export
        currentData = payload;

        // Update summary cards
        if (statistics) updateSummaryCards(statistics);

        // Update insight summary
        updateInsightSummary(summary);

        // Update advanced insights
        if (advancedInsights) {
            updateAdvancedInsights(advancedInsights);
        }

        // Render charts
        if (typeof Charts !== 'undefined') {
            Charts.renderAll(statistics);
        }

        // Render timeline
        if (typeof Timeline !== 'undefined') {
            Timeline.render(timeline);
        }

        // Update recency / derived KPIs
        updateOpsRecency(payload);
        updateDerivedKpis(payload);

        // Show export button
        const exportBtn = document.getElementById('export-pdf-btn');
        if (exportBtn) {
            exportBtn.style.display = 'inline-block';
        }

        // Expose for chatbot context
        if (statistics) window._dashboardStats = statistics;
    }

    /**
     * Update summary cards with statistics
     * @param {Object} statistics - Event statistics
     */
    function updateSummaryCards(statistics) {
        if (!statistics) return;  // guard: never crash on undefined

        const setVal = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = (value !== null && value !== undefined) ? value : '—';
        };

        const byType = statistics.eventsByType || {};

        setVal('total-events', statistics.totalEvents);
        setVal('high-risk-events', statistics.highRiskCount);
        setVal('solar-flares', byType.flares);
        setVal('cmes', byType.cmes);
        setVal('storms', byType.storms);
        setVal('sep-events', byType.sep);
        setVal('ips-events', byType.ips);
        setVal('rbe-events', byType.rbe);
        setVal('hss-events', byType.hss);

        // Risk status badge
        const riskStatus = document.getElementById('risk-status');
        if (riskStatus) {
            const status = statistics.overallRiskStatus || 'NORMAL';
            riskStatus.textContent = status;
            const riskColors = {
                'ELEVATED': '#ff4757',
                'MODERATE': '#ffa502',
                'NORMAL': '#2ed573'
            };
            riskStatus.style.color = riskColors[status] || '#e0e0e0';
        }
    }

    /**
     * Update insight summary text
     * @param {string} summary - Generated summary text
     */
    function updateInsightSummary(summary) {
        const el = document.getElementById('insight-text');
        if (el) el.textContent = summary;
    }

    /**
     * Update ops recency information
     * @param {Object} data - API response data
     */
    function updateOpsRecency(data) {
        const lastUpdatedEl = document.getElementById('last-updated');
        const mostRecentEl = document.getElementById('most-recent-event');

        const cachedAt = data?.meta?.cached_at;
        if (lastUpdatedEl) {
            lastUpdatedEl.textContent = cachedAt ? new Date(cachedAt).toLocaleString() : new Date().toLocaleString();
        }

        const mostRecent = Array.isArray(data?.timeline) && data.timeline.length > 0 ? data.timeline[0] : null;
        if (mostRecentEl) {
            mostRecentEl.textContent = mostRecent?.time ? new Date(mostRecent.time).toLocaleString() : '—';
        }
    }

    /**
     * Update derived KPIs
     * @param {Object} data - API response data
     */
    function updateDerivedKpis(data) {
        const stats = data?.statistics;
        if (!stats) return;

        const days = currentDays || 30;
        const total = Number(stats.totalEvents || 0);
        const high = Number(stats.highRiskCount || 0);

        const eventRateEl = document.getElementById('event-rate');
        const highRiskRatioEl = document.getElementById('high-risk-ratio');
        const postureEl = document.getElementById('risk-posture');

        const perDay = days > 0 ? (total / days) : 0;
        if (eventRateEl) eventRateEl.textContent = perDay.toFixed(2);

        const ratio = total > 0 ? (high / total) : 0;
        if (highRiskRatioEl) highRiskRatioEl.textContent = `${Math.round(ratio * 100)}%`;

        const posture = (stats.overallRiskStatus || 'NORMAL').toString().toUpperCase();
        if (postureEl) postureEl.textContent = posture;
    }

    /**
     * Update advanced insights section
     * @param {Object} insights - Advanced insights data
     */
    function updateAdvancedInsights(insights) {
        const setTextContent = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };

        const trendEmoji = {
            'increasing': '📈 Increasing',
            'stable': '➡️ Stable',
            'decreasing': '📉 Decreasing'
        };
        setTextContent('trend-analysis', trendEmoji[insights.trend] || insights.trend);

        const riskBadge = document.getElementById('satellite-risk');
        if (riskBadge) {
            riskBadge.textContent = insights.satelliteRisk;
            const riskColors = {
                'CRITICAL': '#ff4757',
                'HIGH': '#ff6348',
                'MEDIUM': '#ffa502',
                'LOW': '#2ed573'
            };
            riskBadge.style.backgroundColor = riskColors[insights.satelliteRisk] || '#747d8c';
            riskBadge.style.color = 'white';
        }

        setTextContent('comm-impact', insights.communicationImpact);
        setTextContent('prediction', insights.prediction);

        const recList = document.getElementById('recommendations-list');
        if (recList && insights.recommendations) {
            recList.innerHTML = '';
            insights.recommendations.forEach(rec => {
                const li = document.createElement('li');
                li.textContent = rec;
                recList.appendChild(li);
            });
        }
    }

    /**
     * Show loading state with skeletons
     */
    function showLoading() {
        const loading = document.getElementById('loading');
        const dashboard = document.getElementById('dashboard');
        const error = document.getElementById('error');

        if (loading) loading.style.display = 'block';
        if (dashboard) dashboard.style.display = 'none';
        if (error) error.style.display = 'none';

        // Show skeletons in dashboard sections
        document.querySelectorAll('.skeleton-container').forEach(el => {
            el.style.display = 'block';
        });
    }

    /**
     * Show dashboard (hide loading and error)
     */
    function showDashboard() {
        const loading = document.getElementById('loading');
        const dashboard = document.getElementById('dashboard');
        const error = document.getElementById('error');

        if (loading) loading.style.display = 'none';
        if (dashboard) dashboard.style.display = 'block';
        if (error) error.style.display = 'none';

        // Hide skeletons
        document.querySelectorAll('.skeleton-container').forEach(el => {
            el.style.display = 'none';
        });
    }

    /**
     * Show error state
     * @param {string} message - Error message to display
     */
    function showError(message) {
        const loading = document.getElementById('loading');
        const dashboard = document.getElementById('dashboard');
        const error = document.getElementById('error');
        const errorText = document.getElementById('error-text');

        if (loading) loading.style.display = 'none';
        if (dashboard) dashboard.style.display = 'none';
        if (error) error.style.display = 'block';
        if (errorText) errorText.textContent = message || 'An unexpected error occurred.';
    }

    /**
     * Get current data (for PDF export)
     * @returns {Object|null} Current data
     */
    function getCurrentData() {
        return currentData;
    }

    /**
     * Cleanup on page unload
     */
    function destroy() {
        if (autoRefreshTimer) {
            clearInterval(autoRefreshTimer);
        }
        if (networkUnsubscribe) {
            networkUnsubscribe();
        }
    }

    // Public API
    return {
        init,
        refresh,
        updateDashboard,
        showLoading,
        showDashboard,
        showError,
        showToast,
        getCurrentData,
        destroy,
        // Expose for backward compatibility
        get currentData() { return currentData; },
        get currentDays() { return currentDays; }
    };
})();

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();

    // Add PDF export button listener
    const exportBtn = document.getElementById('export-pdf-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const data = App.getCurrentData();
            if (data) {
                if (typeof PDFExport !== 'undefined') {
                    PDFExport.generateReport(data);
                } else {
                    console.error('PDFExport module not loaded');
                }
            } else {
                App.showToast('No data available to export. Please wait for data to load.', 'warning');
            }
        });
    }
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    App.destroy();
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = App;
}
