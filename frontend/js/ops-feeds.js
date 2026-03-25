/**
 * Ops Feeds Module (NOAA SWPC)
 * Adds operational context: Kp, Solar Wind, X-ray flux.
 */

const OpsFeeds = {
    apiBase: `http://${window.location.hostname}:5000/api`,
    kpChart: null,
    swChart: null,

    init() {
        this.fetchAll();
        // Refresh every 5 minutes if the dashboard auto-refresh is enabled
        setInterval(() => this.fetchAll().catch(() => {}), 5 * 60 * 1000);
    },

    async fetchAll() {
        await Promise.allSettled([
            this.fetchKp(),
            this.fetchSolarWind(),
            this.fetchXray()
        ]);
    },

    async fetchKp() {
        const badge = document.getElementById('kp-latest');
        const status = document.getElementById('kp-status');
        const canvas = document.getElementById('kp-chart');
        if (!canvas) return;

        try {
            const res = await fetch(`${this.apiBase}/kp?minutes=360`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || data.error || 'Kp unavailable');

            const records = (data.records || []).filter(r => r && r.kp_index != null && r.time_tag);
            const latest = data.latest || records[records.length - 1] || null;

            const latestVal = latest?.kp_index != null ? Number(latest.kp_index) : null;
            if (badge) badge.textContent = latestVal == null ? '—' : latestVal.toFixed(1);

            if (status) {
                status.textContent = latest?.time_tag ? new Date(latest.time_tag).toLocaleString() : '—';
                status.style.opacity = 0.8;
            }

            const labels = records.map(r => r.time_tag);
            const values = records.map(r => Number(r.kp_index));
            this.renderLineChart('kp', canvas, labels, values, 'Kp (1-min)', '#70a1ff');
        } catch (e) {
            if (badge) badge.textContent = 'OFFLINE';
            if (status) status.textContent = 'NOAA SWPC unreachable';
            this.renderOffline(canvas, 'Kp feed offline');
        }
    },

    async fetchSolarWind() {
        const badge = document.getElementById('sw-speed');
        const status = document.getElementById('sw-status');
        const canvas = document.getElementById('sw-chart');
        if (!canvas) return;

        try {
            const res = await fetch(`${this.apiBase}/solarwind?minutes=360`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || data.error || 'Solar wind unavailable');

            const records = (data.records || []).filter(r => r && r.speed != null && r.time_tag);
            const latest = data.latest || records[records.length - 1] || null;
            const speed = latest?.speed != null ? Number(latest.speed) : null;

            if (badge) badge.textContent = speed == null ? '—' : `${Math.round(speed)} km/s`;
            if (status) status.textContent = latest?.time_tag ? new Date(latest.time_tag).toLocaleString() : '—';

            const labels = records.map(r => r.time_tag);
            const values = records.map(r => Number(r.speed));
            this.renderLineChart('sw', canvas, labels, values, 'Solar wind speed (km/s)', '#64ffda');
        } catch (e) {
            if (badge) badge.textContent = 'OFFLINE';
            if (status) status.textContent = 'NOAA SWPC unreachable';
            this.renderOffline(canvas, 'Solar wind feed offline');
        }
    },

    async fetchXray() {
        const badge = document.getElementById('xr-class');
        const status = document.getElementById('xr-status');
        if (!badge || !status) return;

        try {
            const res = await fetch(`${this.apiBase}/xray?minutes=360`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || data.error || 'X-ray unavailable');

            const records = (data.records || []).filter(r => r && r.flux != null && r.energy && r.time_tag);
            // Prefer 0.1-0.8nm band
            const longBand = records.filter(r => String(r.energy).includes("0.1-0.8"));
            const latest = (longBand[longBand.length - 1]) || (records[records.length - 1]) || null;
            const flux = latest?.flux != null ? Number(latest.flux) : null;

            badge.textContent = flux == null ? '—' : this.xrayClass(flux);
            status.textContent = latest?.time_tag ? new Date(latest.time_tag).toLocaleString() : '—';
        } catch (e) {
            badge.textContent = 'OFFLINE';
            status.textContent = 'NOAA SWPC unreachable';
        }
    },

    xrayClass(flux) {
        // Rough GOES class mapping (W/m^2)
        if (flux >= 1e-4) return 'X';
        if (flux >= 1e-5) return 'M';
        if (flux >= 1e-6) return 'C';
        if (flux >= 1e-7) return 'B';
        return 'A';
    },

    renderOffline(canvas, label) {
        try {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = 'rgba(166,197,215,0.75)';
            ctx.font = '12px Inter, sans-serif';
            ctx.fillText(label, 10, 20);
        } catch {}
    },

    renderLineChart(key, canvas, labels, values, label, stroke) {
        const ctx = canvas.getContext('2d');
        const chartRef = key === 'kp' ? 'kpChart' : 'swChart';
        if (this[chartRef]) this[chartRef].destroy();

        this[chartRef] = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label,
                    data: values,
                    borderColor: stroke,
                    backgroundColor: 'rgba(255,255,255,0)',
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.25
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { display: false },
                    y: {
                        ticks: { color: '#A6C5D7', font: { size: 10 } },
                        grid: { color: 'rgba(166, 197, 215, 0.08)' },
                        border: { display: false }
                    }
                }
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    try { OpsFeeds.init(); } catch {}
});

