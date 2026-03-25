/**
 * Charts Module - Premium Space Theme
 * Chart.js integration with luxury styling
 */

const Charts = {
    eventChart: null,
    riskChart: null,

    // Space Luxury Color Palette
    colors: {
        sapphire: '#0F52BA',
        powderBlue: '#A6C5D7',
        lightPowder: '#D6E6F3',
        deepNavy: '#000926',
        riskHigh: '#FF4757',
        riskMedium: '#FFA502',
        riskLow: '#2ED573'
    },

    /**
     * Initialize all charts
     * @param {Object} statistics - Event statistics data
     */
    renderAll(statistics) {
        if (!statistics) return;
        this.renderEventChart(statistics.eventsByType || {});
        this.renderRiskChart(statistics.eventsByRisk || {});
    },

    /**
     * Render event distribution bar chart
     * @param {Object} eventsByType - Events grouped by type
     */
    renderEventChart(eventsByType) {
        const ctx = document.getElementById('event-chart');
        if (!ctx) return;

        // Destroy existing chart
        if (this.eventChart) {
            this.eventChart.destroy();
        }

        const gradient = ctx.getContext('2d').createLinearGradient(0, 300, 0, 0);
        gradient.addColorStop(0, this.colors.sapphire);
        gradient.addColorStop(1, this.colors.powderBlue);

        this.eventChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Solar Flares', 'CMEs', 'Storms', 'SEP', 'Shocks', 'Belt', 'Streams'],
                datasets: [{
                    label: 'Events',
                    data: [
                        eventsByType.flares || 0,
                        eventsByType.cmes || 0,
                        eventsByType.storms || 0,
                        eventsByType.sep || 0,
                        eventsByType.ips || 0,
                        eventsByType.rbe || 0,
                        eventsByType.hss || 0
                    ],
                    backgroundColor: gradient,
                    borderColor: this.colors.powderBlue,
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false,
                    hoverBackgroundColor: this.colors.lightPowder,
                    hoverBorderColor: this.colors.lightPowder,
                    hoverBorderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 1500,
                    easing: 'easeInOutQuart',
                    delay: (context) => context.dataIndex * 200
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 82, 186, 0.95)',
                        titleColor: '#D6E6F3',
                        bodyColor: '#A6C5D7',
                        borderColor: 'rgba(166, 197, 215, 0.3)',
                        borderWidth: 1,
                        cornerRadius: 12,
                        padding: 12,
                        titleFont: { weight: 'bold', size: 14 },
                        bodyFont: { size: 13 },
                        displayColors: false,
                        callbacks: {
                            label: (context) => `${context.parsed.y} events detected`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: this.colors.powderBlue,
                            font: { weight: '500', size: 12 }
                        },
                        border: {
                            display: false
                        }
                    },
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(166, 197, 215, 0.08)',
                            drawBorder: false
                        },
                        ticks: {
                            color: this.colors.powderBlue,
                            font: { size: 11 },
                            stepSize: 1
                        },
                        border: {
                            display: false
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
    },

    /**
     * Render risk distribution doughnut chart
     * @param {Object} eventsByRisk - Events grouped by risk level
     */
    renderRiskChart(eventsByRisk) {
        const ctx = document.getElementById('risk-chart');
        if (!ctx) return;

        // Destroy existing chart
        if (this.riskChart) {
            this.riskChart.destroy();
        }

        // Guard against undefined / null eventsByRisk
        if (!eventsByRisk || typeof eventsByRisk !== 'object') {
            eventsByRisk = {};
        }

        const data = [
            eventsByRisk.high || 0,
            eventsByRisk.medium || 0,
            eventsByRisk.low || 0,
            eventsByRisk.unknown || 0
        ];

        // Don't render if no data
        if (data.every(v => v === 0)) {
            data[2] = 1; // Show at least one segment
        }

        this.riskChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['High Risk', 'Medium Risk', 'Low Risk', 'Unknown'],
                datasets: [{
                    data: data,
                    backgroundColor: [
                        this.colors.riskHigh,
                        this.colors.riskMedium,
                        this.colors.riskLow,
                        'rgba(166, 197, 215, 0.3)'
                    ],
                    borderColor: this.colors.deepNavy,
                    borderWidth: 3,
                    hoverOffset: 15,
                    hoverBorderColor: this.colors.lightPowder,
                    hoverBorderWidth: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                animation: {
                    duration: 1800,
                    easing: 'easeInOutQuart',
                    animateRotate: true,
                    animateScale: true
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: this.colors.lightPowder,
                            padding: 20,
                            font: { size: 12, weight: '500' },
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 82, 186, 0.95)',
                        titleColor: '#D6E6F3',
                        bodyColor: '#A6C5D7',
                        borderColor: 'rgba(166, 197, 215, 0.3)',
                        borderWidth: 1,
                        cornerRadius: 12,
                        padding: 12,
                        titleFont: { weight: 'bold', size: 14 },
                        bodyFont: { size: 13 },
                        callbacks: {
                            label: (context) => {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((context.parsed / total) * 100) : 0;
                                return `${context.parsed} events (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    },

    /**
     * Destroy all charts (cleanup)
     */
    destroy() {
        if (this.eventChart) {
            this.eventChart.destroy();
            this.eventChart = null;
        }
        if (this.riskChart) {
            this.riskChart.destroy();
            this.riskChart = null;
        }
    }
};
