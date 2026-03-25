/**
 * ML Models Frontend Module — Space Weather Intelligence
 * 
 * Two prediction models:
 *   1. Solar Flare 24h Risk Predictor
 *   2. Satellite Disruption Forecaster (6h)
 * 
 * Includes preloaded fallback data shown when the backend is unavailable.
 * Auto-refreshes every 15 minutes.
 */

const MLModels = (function () {
    'use strict';

    const API_BASE = `http://${window.location.hostname}:5000/api`;
    const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

    let _refreshTimer = null;
    let _flareData = null;
    let _disruptData = null;

    // -----------------------------------------------------------------------
    // Preloaded baseline predictions — used when backend is unavailable
    // -----------------------------------------------------------------------
    const BASELINE_FLARE = {
        model: 'Solar Flare 24h Risk Predictor',
        is_baseline: true,
        forecast_window: '24 hours',
        confidence: 0.62,
        overall_risk: 'MODERATE',
        overall_risk_score: 42,
        probabilities: { LOW: 0.38, MODERATE: 0.40, HIGH: 0.17, EXTREME: 0.05 },
        explanation:
            'Baseline prediction — live data unavailable. Typical solar-quiet conditions. ' +
            'Activity is consistent with average solar cycle behaviour. ' +
            'Refresh when backend is running for a current forecast.',
        next_update_minutes: 15
    };

    const BASELINE_DISRUPTION = {
        model: 'Satellite Disruption Forecaster',
        is_baseline: true,
        forecast_window: '6 hours',
        confidence: 0.65,
        overall_disruption_level: 'MINOR',
        overall_disruption_score: 28,
        geomagnetic_scale: 'G0 — Quiet',
        solar_radiation_scale: 'S0 — None',
        radio_blackout_scale: 'R0 — None',
        systems: {
            'GPS / GNSS': { risk_score: 22, risk_level: 'LOW', description: 'Sub-meter GPS degradation possible during active periods.', icon: 'satellite' },
            'HF Radio': { risk_score: 35, risk_level: 'LOW', description: 'Minor HF radio fadeout possible on high-latitude paths.', icon: 'radio' },
            'Power Grids': { risk_score: 12, risk_level: 'MINIMAL', description: 'No geomagnetically-induced current (GIC) threat at current activity levels.', icon: 'zap' },
            'Satellites': { risk_score: 30, risk_level: 'LOW', description: 'Elevated drag on LEO satellites in the 400–600 km range.', icon: 'cpu' },
            'Aurora Zone': { risk_score: 45, risk_level: 'MODERATE', description: 'Aurora visible at high latitudes (above 60°N/S). Possible equatorward extension.', icon: 'sparkles' }
        },
        explanation: 'Baseline 6-hour disruption forecast using typical solar-quiet conditions. Connect to live feeds for current conditions.'
    };

    // -----------------------------------------------------------------------
    // Risk colour helpers
    // -----------------------------------------------------------------------
    const RISK_COLORS = {
        LOW: { bg: 'rgba(46,213,115,0.15)', border: 'rgba(46,213,115,0.6)', text: '#2ed573', glow: 'rgba(46,213,115,0.35)' },
        MINIMAL: { bg: 'rgba(46,213,115,0.10)', border: 'rgba(46,213,115,0.4)', text: '#2ed573', glow: 'rgba(46,213,115,0.25)' },
        MODERATE: { bg: 'rgba(255,165,2,0.15)', border: 'rgba(255,165,2,0.6)', text: '#ffa502', glow: 'rgba(255,165,2,0.35)' },
        HIGH: { bg: 'rgba(255,71,87,0.15)', border: 'rgba(255,71,87,0.6)', text: '#ff4757', glow: 'rgba(255,71,87,0.35)' },
        EXTREME: { bg: 'rgba(200,0,255,0.15)', border: 'rgba(200,0,255,0.6)', text: '#c800ff', glow: 'rgba(200,0,255,0.4)' },
        SEVERE: { bg: 'rgba(200,0,255,0.15)', border: 'rgba(200,0,255,0.6)', text: '#c800ff', glow: 'rgba(200,0,255,0.4)' },
        STRONG: { bg: 'rgba(255,71,87,0.15)', border: 'rgba(255,71,87,0.6)', text: '#ff4757', glow: 'rgba(255,71,87,0.35)' },
        QUIET: { bg: 'rgba(46,213,115,0.10)', border: 'rgba(46,213,115,0.4)', text: '#2ed573', glow: 'rgba(46,213,115,0.25)' },
        MINOR: { bg: 'rgba(100,255,218,0.10)', border: 'rgba(100,255,218,0.4)', text: '#64ffda', glow: 'rgba(100,255,218,0.25)' }
    };

    function _riskColor(level) {
        return RISK_COLORS[level] || RISK_COLORS.LOW;
    }

    // -----------------------------------------------------------------------
    // SVG icon library
    // -----------------------------------------------------------------------
    const ICONS = {
        satellite: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-12 12-4-4 12-12z"/><path d="m2 22 4-4"/><path d="m7 17 6-6"/><circle cx="17" cy="7" r="1"/></svg>`,
        radio: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>`,
        zap: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
        cpu: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`,
        sparkles: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>`,
        brain: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/><path d="M17.599 6.5a3 3 0 0 0 .399-1.375"/><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5"/><path d="M3.477 10.896a4 4 0 0 1 .585-.396"/><path d="M19.938 10.5a4 4 0 0 1 .585.396"/><path d="M6 18a4 4 0 0 1-1.967-.516"/><path d="M19.967 17.484A4 4 0 0 1 18 18"/></svg>`,
        flare: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
        shield: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
    };

    // -----------------------------------------------------------------------
    // API fetch helpers
    // -----------------------------------------------------------------------
    async function _fetchFlare() {
        const days = (typeof App !== 'undefined' && App.currentDays) || 30;
        const res = await fetch(`${API_BASE}/ml/flare-prediction?days=${days}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'ML flare endpoint error');
        return data;
    }

    async function _fetchDisruption() {
        const days = (typeof App !== 'undefined' && App.currentDays) || 30;
        const res = await fetch(`${API_BASE}/ml/satellite-disruption?days=${days}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'ML disruption endpoint error');
        return data;
    }

    // -----------------------------------------------------------------------
    // Render: Model 1 — Solar Flare 24h Risk Predictor
    // -----------------------------------------------------------------------
    function _renderFlare(data) {
        const el = document.getElementById('ml-flare-card');
        if (!el) return;

        const probs = data.probabilities || BASELINE_FLARE.probabilities;
        const risk = data.overall_risk || 'MODERATE';
        const score = data.overall_risk_score ?? 42;
        const conf = Math.round((data.confidence ?? 0.62) * 100);
        const colors = _riskColor(risk);
        const isBase = data.is_baseline ? '<span class="ml-badge ml-badge-baseline">BASELINE</span>' : '<span class="ml-badge ml-badge-live">LIVE</span>';
        const confDot = conf >= 80 ? '#2ed573' : conf >= 60 ? '#ffa502' : '#ff4757';

        const probRows = Object.entries(probs).map(([level, prob]) => {
            const pct = Math.round(prob * 100);
            const c = _riskColor(level);
            const width = Math.max(pct, 2);
            return `
            <div class="ml-prob-row">
                <span class="ml-prob-label" style="color:${c.text}">${level}</span>
                <div class="ml-prob-track">
                    <div class="ml-prob-bar" style="width:${width}%; background:${c.text}; box-shadow:0 0 8px ${c.glow};" data-target="${width}"></div>
                </div>
                <span class="ml-prob-pct" style="color:${c.text}">${pct}%</span>
            </div>`;
        }).join('');

        // Gauge arc
        const gaugeAngle = Math.round(score * 1.8); // 0–180 degrees
        const gaugeColor = colors.text;

        el.innerHTML = `
        <div class="ml-card-inner">
            <div class="ml-card-header">
                <div class="ml-card-title-row">
                    <span class="ml-icon" style="color:#ffa502">${ICONS.flare}</span>
                    <div>
                        <h3 class="ml-title">Solar Flare Predictor</h3>
                        <p class="ml-subtitle">24-hour risk forecast • DONKI features</p>
                    </div>
                </div>
                <div class="ml-badges">${isBase}</div>
            </div>

            <!-- Gauge -->
            <div class="ml-gauge-container">
                <svg class="ml-gauge" viewBox="0 0 160 90" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                        <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%"   stop-color="#2ed573"/>
                            <stop offset="40%"  stop-color="#ffa502"/>
                            <stop offset="70%"  stop-color="#ff4757"/>
                            <stop offset="100%" stop-color="#c800ff"/>
                        </linearGradient>
                    </defs>
                    <!-- Track -->
                    <path d="M 15 80 A 65 65 0 0 1 145 80" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="10" stroke-linecap="round"/>
                    <!-- Fill -->
                    <path id="ml-gauge-fill" d="M 15 80 A 65 65 0 0 1 145 80" fill="none" stroke="url(#gaugeGrad)" stroke-width="10" stroke-linecap="round"
                          stroke-dasharray="204" stroke-dashoffset="${Math.round(204 - (score / 100) * 204)}"/>
                    <!-- Risk score -->
                    <text x="80" y="72" text-anchor="middle" font-size="22" font-weight="800" fill="${gaugeColor}" font-family="Inter, sans-serif">${score}</text>
                    <text x="80" y="84" text-anchor="middle" font-size="8" fill="rgba(166,197,215,0.7)" font-family="Inter, sans-serif">RISK SCORE</text>
                    <text x="12" y="90" text-anchor="middle" font-size="7" fill="#2ed573" font-family="Inter, sans-serif">LOW</text>
                    <text x="148" y="90" text-anchor="middle" font-size="7" fill="#c800ff" font-family="Inter, sans-serif">EXT</text>
                </svg>
                <div class="ml-risk-badge" style="background:${colors.bg}; border-color:${colors.border}; color:${colors.text}; box-shadow:0 0 16px ${colors.glow}">
                    ${risk}
                </div>
            </div>

            <!-- Probability bars -->
            <div class="ml-section-label">Probability Distribution</div>
            <div class="ml-prob-list">${probRows}</div>

            <!-- Confidence -->
            <div class="ml-meta-row">
                <span class="ml-meta-label">Model Confidence</span>
                <div class="ml-conf-bar-wrap">
                    <div class="ml-conf-bar" style="width:${conf}%; background:${confDot}; box-shadow:0 0 6px ${confDot}44;"></div>
                </div>
                <span class="ml-meta-val" style="color:${confDot}">${conf}%</span>
            </div>

            <!-- Explanation -->
            <p class="ml-explanation">${data.explanation || BASELINE_FLARE.explanation}</p>

            <div class="ml-footer">
                <span class="ml-update-hint">↻ Updates every ${data.next_update_minutes || 15} min</span>
                ${data.generated_at ? `<span class="ml-timestamp">${new Date(data.generated_at).toLocaleTimeString()}</span>` : ''}
            </div>
        </div>`;

        // Animate bars after render
        requestAnimationFrame(() => {
            el.querySelectorAll('.ml-prob-bar').forEach(bar => {
                bar.style.width = '0%';
                setTimeout(() => {
                    bar.style.width = bar.dataset.target + '%';
                }, 80);
            });
        });
    }

    // -----------------------------------------------------------------------
    // Render: Model 2 — Satellite Disruption Forecaster
    // -----------------------------------------------------------------------
    function _renderDisruption(data) {
        const el = document.getElementById('ml-disruption-card');
        if (!el) return;

        const systems = data.systems || BASELINE_DISRUPTION.systems;
        const level = data.overall_disruption_level || 'MINOR';
        const score = data.overall_disruption_score ?? 28;
        const conf = Math.round((data.confidence ?? 0.65) * 100);
        const colors = _riskColor(level);
        const isBase = data.is_baseline ? '<span class="ml-badge ml-badge-baseline">BASELINE</span>' : '<span class="ml-badge ml-badge-live">LIVE</span>';
        const confDot = conf >= 80 ? '#2ed573' : conf >= 60 ? '#ffa502' : '#ff4757';

        const scaleItems = [
            { label: 'Geomagnetic', val: data.geomagnetic_scale || 'G0 — Quiet' },
            { label: 'Solar Radiation', val: data.solar_radiation_scale || 'S0 — None' },
            { label: 'Radio Blackout', val: data.radio_blackout_scale || 'R0 — None' }
        ].map(({ label, val }) => {
            const isActive = !val.includes('0 —');
            const c = isActive ? _riskColor('HIGH') : _riskColor('MINIMAL');
            return `<div class="ml-scale-chip" style="border-color:${c.border}; background:${c.bg}">
                <span style="color:${c.text}; font-weight:700">${val.split('—')[0].trim()}</span>
                <span style="color:rgba(166,197,215,0.75); font-size:0.75rem">${label}</span>
            </div>`;
        }).join('');

        const systemRows = Object.entries(systems).map(([name, sys]) => {
            const c = _riskColor(sys.risk_level);
            const pct = Math.max(sys.risk_score, 2);
            return `
            <div class="ml-system-row">
                <div class="ml-system-header">
                    <div class="ml-system-icon" style="color:${c.text}">${ICONS[sys.icon] || ICONS.cpu}</div>
                    <div class="ml-system-info">
                        <div class="ml-system-name">${name}</div>
                        <div class="ml-system-desc">${sys.description}</div>
                    </div>
                    <div class="ml-system-badge" style="background:${c.bg}; border-color:${c.border}; color:${c.text}">${sys.risk_level}</div>
                </div>
                <div class="ml-prob-track" style="margin-top:6px">
                    <div class="ml-prob-bar" style="width:${pct}%; background:${c.text}; box-shadow:0 0 8px ${c.glow};" data-target="${pct}"></div>
                </div>
            </div>`;
        }).join('');

        el.innerHTML = `
        <div class="ml-card-inner">
            <div class="ml-card-header">
                <div class="ml-card-title-row">
                    <span class="ml-icon" style="color:#64ffda">${ICONS.shield}</span>
                    <div>
                        <h3 class="ml-title">Disruption Forecaster</h3>
                        <p class="ml-subtitle">6-hour system disruption • NOAA + DONKI</p>
                    </div>
                </div>
                <div class="ml-badges">${isBase}</div>
            </div>

            <!-- Overall level ring -->
            <div class="ml-level-ring-container">
                <div class="ml-level-ring" style="
                    border-color:${colors.text};
                    box-shadow:0 0 24px ${colors.glow}, inset 0 0 14px ${colors.glow}33;
                ">
                    <span class="ml-level-score" style="color:${colors.text}">${score}</span>
                    <span class="ml-level-label">/ 100</span>
                </div>
                <div class="ml-level-name" style="color:${colors.text}">${level}</div>
                <div class="ml-level-sub">Overall Disruption Index</div>
            </div>

            <!-- NOAA Scales -->
            <div class="ml-section-label">NOAA Space Weather Scales</div>
            <div class="ml-scales-row">${scaleItems}</div>

            <!-- Per-system risks -->
            <div class="ml-section-label" style="margin-top:14px">System-Level Impact (6h)</div>
            <div class="ml-systems-list">${systemRows}</div>

            <!-- Confidence -->
            <div class="ml-meta-row">
                <span class="ml-meta-label">Model Confidence</span>
                <div class="ml-conf-bar-wrap">
                    <div class="ml-conf-bar" style="width:${conf}%; background:${confDot}; box-shadow:0 0 6px ${confDot}44;"></div>
                </div>
                <span class="ml-meta-val" style="color:${confDot}">${conf}%</span>
            </div>

            <!-- Explanation -->
            <p class="ml-explanation">${data.explanation || BASELINE_DISRUPTION.explanation}</p>

            <div class="ml-footer">
                <span class="ml-update-hint">↻ Updates every ${data.next_update_minutes || 15} min</span>
                ${data.generated_at ? `<span class="ml-timestamp">${new Date(data.generated_at).toLocaleTimeString()}</span>` : ''}
            </div>
        </div>`;

        requestAnimationFrame(() => {
            el.querySelectorAll('.ml-prob-bar').forEach(bar => {
                bar.style.width = '0%';
                setTimeout(() => {
                    bar.style.width = bar.dataset.target + '%';
                }, 80);
            });
        });
    }

    // -----------------------------------------------------------------------
    // Inject CSS (self-contained, no external file needed)
    // -----------------------------------------------------------------------
    function _injectStyles() {
        if (document.getElementById('ml-models-styles')) return;
        const style = document.createElement('style');
        style.id = 'ml-models-styles';
        style.textContent = `
/* ========== ML Intelligence Section ========== */
.ml-intelligence-section {
    margin: 3rem 0 2rem;
}

.ml-section-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 1.5rem;
}

.ml-section-header h2 {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--light-powder, #e0e8f0);
    margin: 0;
}

.ml-section-header .ml-header-badge {
    background: linear-gradient(135deg, rgba(100,255,218,0.18), rgba(112,161,255,0.18));
    border: 1px solid rgba(100,255,218,0.3);
    color: #64ffda;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    padding: 3px 9px;
    border-radius: 20px;
}

.ml-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.25rem;
}

@media (max-width: 900px) {
    .ml-grid { grid-template-columns: 1fr; }
}

/* ---- Cards ---- */
.ml-card {
    background: rgba(10, 18, 40, 0.55);
    border: 1px solid rgba(100, 200, 255, 0.14);
    border-radius: 20px;
    backdrop-filter: blur(18px) saturate(1.4);
    -webkit-backdrop-filter: blur(18px) saturate(1.4);
    box-shadow: 0 8px 40px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.07);
    overflow: hidden;
    transition: transform 0.25s ease, box-shadow 0.25s ease;
    position: relative;
}

.ml-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 2px;
    background: linear-gradient(90deg, transparent, rgba(100,255,218,0.6), transparent);
    opacity: 0.7;
}

.ml-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 14px 50px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.09);
}

.ml-card-inner {
    padding: 1.4rem 1.5rem 1.2rem;
}

/* ---- Header ---- */
.ml-card-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 1.1rem;
}

.ml-card-title-row {
    display: flex;
    align-items: center;
    gap: 12px;
}

.ml-icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255,255,255,0.05);
    border-radius: 10px;
    border: 1px solid rgba(255,255,255,0.08);
}

.ml-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--light-powder, #e0e8f0);
    margin: 0 0 2px;
}

.ml-subtitle {
    font-size: 0.75rem;
    color: rgba(166,197,215,0.7);
    margin: 0;
}

/* ---- Badges ---- */
.ml-badges { display: flex; gap: 6px; flex-shrink: 0; }

.ml-badge {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 2px 7px;
    border-radius: 10px;
    border: 1px solid;
}

.ml-badge-live {
    background: rgba(46,213,115,0.15);
    border-color: rgba(46,213,115,0.5);
    color: #2ed573;
}

.ml-badge-baseline {
    background: rgba(255,165,2,0.15);
    border-color: rgba(255,165,2,0.5);
    color: #ffa502;
}

/* ---- Gauge (Model 1) ---- */
.ml-gauge-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    margin: 0.6rem 0 1.1rem;
}

.ml-gauge {
    width: 170px;
    height: auto;
    filter: drop-shadow(0 0 10px rgba(0,0,0,0.4));
}

.ml-risk-badge {
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    padding: 5px 18px;
    border-radius: 20px;
    border: 1px solid;
}

/* ---- Level Ring (Model 2) ---- */
.ml-level-ring-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin: 0.6rem 0 1.1rem;
}

.ml-level-ring {
    width: 90px;
    height: 90px;
    border-radius: 50%;
    border: 4px solid;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(0,0,0,0.25);
    transition: box-shadow 0.4s ease;
}

.ml-level-score {
    font-size: 1.6rem;
    font-weight: 900;
    line-height: 1;
}

.ml-level-label {
    font-size: 0.7rem;
    color: rgba(166,197,215,0.6);
}

.ml-level-name {
    font-size: 0.9rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    margin-top: 2px;
}

.ml-level-sub {
    font-size: 0.72rem;
    color: rgba(166,197,215,0.6);
}

/* ---- Section label ---- */
.ml-section-label {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(166,197,215,0.6);
    margin-bottom: 8px;
}

/* ---- Probability bars ---- */
.ml-prob-list { display: flex; flex-direction: column; gap: 7px; margin-bottom: 1rem; }

.ml-prob-row {
    display: grid;
    grid-template-columns: 62px 1fr 36px;
    align-items: center;
    gap: 8px;
}

.ml-prob-label {
    font-size: 0.73rem;
    font-weight: 700;
    letter-spacing: 0.05em;
}

.ml-prob-track {
    height: 7px;
    background: rgba(255,255,255,0.07);
    border-radius: 10px;
    overflow: hidden;
}

.ml-prob-bar {
    height: 100%;
    border-radius: 10px;
    transition: width 0.7s cubic-bezier(.25,.8,.25,1);
}

.ml-prob-pct {
    font-size: 0.73rem;
    font-weight: 700;
    text-align: right;
}

/* ---- NOAA scales ---- */
.ml-scales-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
    margin-bottom: 0.2rem;
}

.ml-scale-chip {
    border: 1px solid;
    border-radius: 10px;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 0.8rem;
}

/* ---- System rows ---- */
.ml-systems-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 1rem; }

.ml-system-row { display: flex; flex-direction: column; }

.ml-system-header {
    display: flex;
    align-items: flex-start;
    gap: 9px;
}

.ml-system-icon {
    flex-shrink: 0;
    margin-top: 1px;
}

.ml-system-info { flex: 1; min-width: 0; }

.ml-system-name {
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--light-powder, #e0e8f0);
    margin-bottom: 2px;
}

.ml-system-desc {
    font-size: 0.72rem;
    color: rgba(166,197,215,0.7);
    line-height: 1.4;
}

.ml-system-badge {
    flex-shrink: 0;
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 2px 8px;
    border-radius: 10px;
    border: 1px solid;
    white-space: nowrap;
}

/* ---- Confidence row ---- */
.ml-meta-row {
    display: grid;
    grid-template-columns: 110px 1fr 38px;
    align-items: center;
    gap: 8px;
    margin-bottom: 0.9rem;
}

.ml-meta-label { font-size: 0.73rem; color: rgba(166,197,215,0.65); }

.ml-conf-bar-wrap {
    height: 5px;
    background: rgba(255,255,255,0.07);
    border-radius: 10px;
    overflow: hidden;
}

.ml-conf-bar {
    height: 100%;
    border-radius: 10px;
    transition: width 0.8s cubic-bezier(.25,.8,.25,1);
}

.ml-meta-val { font-size: 0.73rem; font-weight: 700; text-align: right; }

/* ---- Explanation ---- */
.ml-explanation {
    font-size: 0.78rem;
    color: rgba(166,197,215,0.75);
    line-height: 1.55;
    margin: 0 0 0.9rem;
    padding: 10px 12px;
    background: rgba(255,255,255,0.03);
    border-left: 2px solid rgba(100,255,218,0.3);
    border-radius: 0 8px 8px 0;
}

/* ---- Footer ---- */
.ml-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 8px;
    border-top: 1px solid rgba(255,255,255,0.06);
}

.ml-update-hint {
    font-size: 0.7rem;
    color: rgba(166,197,215,0.5);
}

.ml-timestamp {
    font-size: 0.7rem;
    color: rgba(166,197,215,0.5);
    font-variant-numeric: tabular-nums;
}

/* ---- Loading skeleton ---- */
.ml-skeleton-pulse {
    background: linear-gradient(90deg,
        rgba(255,255,255,0.04) 25%,
        rgba(255,255,255,0.08) 50%,
        rgba(255,255,255,0.04) 75%);
    background-size: 200% 100%;
    animation: ml-pulse 1.6s ease-in-out infinite;
    border-radius: 8px;
}

@keyframes ml-pulse {
    0%   { background-position: 200% 0; }
    100% { background-position: -200% 0; }
}
        `;
        document.head.appendChild(style);
    }

    // -----------------------------------------------------------------------
    // Show loading skeleton
    // -----------------------------------------------------------------------
    function _showSkeleton(elId) {
        const el = document.getElementById(elId);
        if (!el) return;
        el.innerHTML = `
        <div style="padding:1.5rem">
            <div class="ml-skeleton-pulse" style="height:16px; width:55%; margin-bottom:12px;"></div>
            <div class="ml-skeleton-pulse" style="height:90px; border-radius:50%; width:90px; margin:0 auto 14px;"></div>
            <div class="ml-skeleton-pulse" style="height:10px; margin-bottom:7px;"></div>
            <div class="ml-skeleton-pulse" style="height:10px; width:80%; margin-bottom:7px;"></div>
            <div class="ml-skeleton-pulse" style="height:10px; width:65%; margin-bottom:7px;"></div>
            <div class="ml-skeleton-pulse" style="height:10px; width:72%;"></div>
        </div>`;
    }

    // -----------------------------------------------------------------------
    // Public: load both models
    // -----------------------------------------------------------------------
    async function loadAll() {
        _showSkeleton('ml-flare-card');
        _showSkeleton('ml-disruption-card');

        // Fetch both in parallel — fall back independently
        const [flareResult, disruptResult] = await Promise.allSettled([
            _fetchFlare(),
            _fetchDisruption()
        ]);

        _flareData = flareResult.status === 'fulfilled' ? flareResult.value : BASELINE_FLARE;
        _disruptData = disruptResult.status === 'fulfilled' ? disruptResult.value : BASELINE_DISRUPTION;

        if (flareResult.status !== 'fulfilled') {
            console.warn('[MLModels] Flare API unreachable — using baseline data');
        }
        if (disruptResult.status !== 'fulfilled') {
            console.warn('[MLModels] Disruption API unreachable — using baseline data');
        }

        _renderFlare(_flareData);
        _renderDisruption(_disruptData);

        // Expose for report-export.js
        window._mlFlareData = _flareData;
        window._mlDisruptData = _disruptData;
    }

    // -----------------------------------------------------------------------
    // Init
    // -----------------------------------------------------------------------
    async function init() {
        _injectStyles();
        await loadAll();

        // Auto-refresh every 15 minutes
        if (_refreshTimer) clearInterval(_refreshTimer);
        _refreshTimer = setInterval(loadAll, REFRESH_INTERVAL_MS);
        console.log('[MLModels] Initialized — refreshing every 15 min');
    }

    return { init, loadAll };
})();

// Boot when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    try { MLModels.init(); } catch (e) {
        console.error('[MLModels] Init failed:', e);
    }
});
