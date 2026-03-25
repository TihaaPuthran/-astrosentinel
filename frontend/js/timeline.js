/**
 * Timeline Module - Premium Space Theme
 * Renders chronological event timeline with luxury styling
 */

const Timeline = {
    /**
     * Render timeline with event data
     * @param {Array} events - Processed event data for timeline
     */
    render(events) {
        const container = document.getElementById('timeline');
        if (!container) return;

        if (!events || events.length === 0) {
            container.innerHTML = `
                <div class="timeline-empty">
                    <span style="font-size: 3rem; opacity: 0.5;">🌌</span>
                    <p style="color: var(--powder-blue); margin-top: 1rem;">No events detected in the selected time range</p>
                </div>
            `;
            return;
        }

        // Limit to most recent 15 events for performance
        const displayEvents = events.slice(0, 15);

        container.innerHTML = displayEvents.map((event, index) => `
            <div class="timeline-item glass-card risk-${event.risk || 'LOW'}" 
                 style="animation-delay: ${1.2 + (index * 0.1)}s">
                <div class="timeline-event-type">
                    ${this.getEventIcon(event.type)} ${this.getEventTypeName(event.type)}
                </div>
                <div class="timeline-event-time">
                    🕐 ${this.formatTime(event.time)}
                </div>
                <div style="margin-top: 0.5rem;">
                    <span class="timeline-risk-badge ${event.risk || 'LOW'}">
                        ${this.getRiskIcon(event.risk)} ${event.risk || 'UNKNOWN'}
                    </span>
                    ${event.severity ? `<span style="margin-left: 0.75rem; color: var(--powder-blue); font-size: 0.9rem;">Severity: ${event.severity}</span>` : ''}
                </div>
            </div>
        `).join('');
    },

    /**
     * Get icon for event type
     * @param {string} type - Event type code
     * @returns {string} Emoji icon
     */
    /**
     * Get icon for event type
     * @param {string} type - Event type code
     * @returns {string} SVG icon string
     */
    getEventIcon(type) {
        // Professional SVG icons
        const icons = {
            'FLR': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #ffa502; vertical-align: text-bottom;"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
            'CME': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #a6c5d7; vertical-align: text-bottom;"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>',
            'GST': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #70a1ff; vertical-align: text-bottom;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>',
            'SEP': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #eccc68; vertical-align: text-bottom;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
            'IPS': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #ff6b81; vertical-align: text-bottom;"><circle cx="12" cy="12" r="10"/><line x1="14.31" y1="8" x2="20.05" y2="17.94"/><line x1="9.69" y1="8" x2="21.17" y2="8"/><line x1="7.38" y1="12" x2="13.12" y2="2.06"/><line x1="9.69" y1="16" x2="3.95" y2="6.06"/><line x1="14.31" y1="16" x2="2.83" y2="16"/><line x1="16.62" y1="12" x2="10.88" y2="21.94"/></svg>',
            'RBE': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #2ed573; vertical-align: text-bottom;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
            'HSS': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #1e90ff; vertical-align: text-bottom;"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>'
        };

        // Return icon or generic fallback
        return icons[type] || '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #a6c5d7; vertical-align: text-bottom;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    },

    /**
     * Get full name for event type
     * @param {string} type - Event type code
     * @returns {string} Full event type name
     */
    getEventTypeName(type) {
        const names = {
            'FLR': 'Solar Flare',
            'CME': 'Coronal Mass Ejection',
            'GST': 'Geomagnetic Storm',
            'SEP': 'Solar Energetic Particles',
            'IPS': 'Interplanetary Shock',
            'RBE': 'Radiation Belt Enhancement',
            'HSS': 'High Speed Stream'
        };
        return names[type] || type || 'Unknown Event';
    },

    /**
     * Get icon for risk level
     * @param {string} risk - Risk level
     * @returns {string} SVG icon string
     */
    getRiskIcon(risk) {
        // Colored circles/indicators instead of emojis
        const colors = {
            'HIGH': '#ff4757',
            'MEDIUM': '#ffa502',
            'LOW': '#2ed573'
        };
        const color = colors[risk] || '#a6c5d7';

        return `<span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: ${color}; margin-right: 5px;"></span>`;
    },

    /**
     * Format timestamp for display
     * @param {string} time - ISO timestamp
     * @returns {string} Formatted date/time string
     */
    formatTime(time) {
        if (!time) return 'Unknown time';

        try {
            const date = new Date(time);
            const options = {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZoneName: 'short'
            };
            return date.toLocaleDateString('en-US', options);
        } catch {
            return time;
        }
    }
};
