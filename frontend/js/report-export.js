/**
 * ASTROSENTINEL — Space Weather Intelligence Report Export
 * Generates a self-contained, printable HTML report and triggers download.
 */

const PDFExport = (function () {
    'use strict';

    function _formatDate(iso) {
        if (!iso) return '—';
        try { return new Date(iso).toLocaleString(); } catch (_) { return iso; }
    }

    function _riskBadge(level) {
        const colors = {
            EXTREME: '#ff2d55', HIGH: '#ff6b35',
            MODERATE: '#ffd60a', LOW: '#34c759', NORMAL: '#34c759', QUIET: '#34c759'
        };
        const c = colors[(level || 'LOW').toUpperCase()] || '#888';
        return `<span style="background:${c};color:${level === 'MODERATE' || level === 'LOW' || level === 'QUIET' || level === 'NORMAL' ? '#111' : '#fff'};padding:2px 10px;border-radius:20px;font-size:12px;font-weight:700;">${(level || '—').toUpperCase()}</span>`;
    }

    function _eventsTable(events) {
        if (!events || events.length === 0) return '<p style="color:#888;">No events in this window.</p>';
        const rows = events.slice(0, 40).map(e => `
            <tr>
                <td>${e.display_label || e.event_type || '—'}</td>
                <td>${_formatDate(e.time || e.begin_time || e.event_time)}</td>
                <td>${e.class_type || (e.speed ? e.speed + ' km/s' : e.kp_index || '—')}</td>
                <td>${_riskBadge(e.risk_level)}</td>
                <td style="max-width:280px;font-size:12px;color:#555;">${e.description || '—'}</td>
            </tr>`).join('');
        return `
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
                <tr style="background:#0a1628;color:#64b5f6;">
                    <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #1e3a5f;">Event Type</th>
                    <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #1e3a5f;">Detection Time (UTC)</th>
                    <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #1e3a5f;">Key Metric</th>
                    <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #1e3a5f;">Risk Level</th>
                    <th style="padding:10px 8px;text-align:left;border-bottom:2px solid #1e3a5f;">Description</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>`;
    }

    function generateReport(data) {
        const stats = data.statistics || {};
        const summary = data.summary || '';
        const insights = data.advancedInsights || {};
        const events = data.events || [];
        const days = App.currentDays || 30;
        const now = new Date();
        const byType = stats.eventsByType || {};
        const byRisk = stats.eventsByRisk || {};
        const recs = insights.recommendations || [];

        // ML data (optional)
        let mlSection = '';
        try {
            const mlFlare = window._mlFlareData;
            const mlDisrupt = window._mlDisruptData;
            if (mlFlare || mlDisrupt) {
                mlSection = `
                <div style="background:#0d1f3c;border-radius:12px;padding:24px;margin-bottom:24px;border:1px solid #1e3a5f;">
                    <h2 style="color:#64b5f6;margin:0 0 16px;font-size:18px;">🤖 ML Model Predictions</h2>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
                        ${mlFlare ? `<div style="background:#0a1628;border-radius:8px;padding:16px;">
                            <h3 style="color:#a78bfa;margin:0 0 8px;font-size:14px;">Solar Flare 24h Risk</h3>
                            <p style="font-size:28px;font-weight:900;color:#fff;margin:4px 0;">${mlFlare.overall_risk}</p>
                            <p style="color:#888;font-size:12px;">Score: ${mlFlare.overall_risk_score}/100 &nbsp;|&nbsp; Confidence: ${Math.round((mlFlare.confidence || 0.5) * 100)}%</p>
                            <p style="color:#aaa;font-size:12px;margin-top:8px;">${mlFlare.explanation || ''}</p>
                        </div>` : ''}
                        ${mlDisrupt ? `<div style="background:#0a1628;border-radius:8px;padding:16px;">
                            <h3 style="color:#f59e0b;margin:0 0 8px;font-size:14px;">Satellite Disruption Forecast</h3>
                            <p style="font-size:28px;font-weight:900;color:#fff;margin:4px 0;">${mlDisrupt.overall_disruption_level}</p>
                            <p style="color:#888;font-size:12px;">Index: ${mlDisrupt.overall_disruption_score}/100</p>
                            <p style="color:#aaa;font-size:12px;margin-top:8px;">${mlDisrupt.forecast_explanation || ''}</p>
                        </div>` : ''}
                    </div>
                </div>`;
            }
        } catch (_) { }

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ASTROSENTINEL Report — ${now.toLocaleDateString()}</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background:#f0f4f8; color:#1a2a3a; margin:0; padding:24px; }
        @media print {
            body { background: white; padding: 0; }
            .no-print { display:none; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; }
        }
        .wrapper { max-width: 1100px; margin: 0 auto; }
        .header-banner { background: linear-gradient(135deg,#0a1628 0%,#0d2050 60%,#0f3080 100%); color:#fff; border-radius:16px; padding:32px 40px; margin-bottom:24px; }
        .header-banner h1 { margin:0 0 6px; font-size:28px; letter-spacing:-0.5px; }
        .header-banner p  { margin:0; color:#90caf9; font-size:14px; }
        .meta-row { display:flex; gap:12px; flex-wrap:wrap; margin-top:16px; }
        .meta-chip { background:rgba(255,255,255,0.12); border-radius:20px; padding:4px 14px; font-size:12px; color:#bbdefb; }
        .section { background:#fff; border-radius:12px; padding:24px; margin-bottom:24px; box-shadow:0 2px 8px rgba(0,0,0,0.06); }
        .section h2 { margin:0 0 16px; font-size:18px; color:#0d47a1; border-bottom:2px solid #e3f2fd; padding-bottom:10px; }
        .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:16px; margin-bottom:0; }
        .kpi { background:#e8f4fd; border-radius:10px; padding:16px; text-align:center; border-top:3px solid #1565c0; }
        .kpi .val { font-size:36px; font-weight:900; color:#0d47a1; line-height:1; }
        .kpi .lbl { font-size:11px; color:#546e7a; margin-top:6px; text-transform:uppercase; letter-spacing:0.5px; }
        .breakdown-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(110px,1fr)); gap:12px; }
        .event-chip { background:#f5f9fe; border:1px solid #bbdefb; border-radius:8px; padding:12px; text-align:center; }
        .event-chip .ev { font-size:22px; font-weight:800; color:#1565c0; }
        .event-chip .et { font-size:11px; color:#546e7a; text-transform:uppercase; }
        .risk-row { display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:12px; }
        .risk-chip { border-radius:8px; padding:14px; text-align:center; }
        .risk-chip.extreme { background:#fde8ec; border:2px solid #ef5350; }
        .risk-chip.high    { background:#fff3e0; border:2px solid #ff9800; }
        .risk-chip.medium  { background:#fffde7; border:2px solid #fdd835; }
        .risk-chip.low     { background:#e8f5e9; border:2px solid #66bb6a; }
        .risk-chip .rval   { font-size:28px; font-weight:900; }
        .risk-chip .rlbl   { font-size:11px; text-transform:uppercase; font-weight:600; }
        .summary-box { background:#e8f4fd; border-left:4px solid #1565c0; border-radius:0 8px 8px 0; padding:14px 18px; font-size:14px; line-height:1.7; color:#1a2a3a; }
        .rec-list { list-style:none; padding:0; margin:0; }
        .rec-list li { padding:10px 14px; background:#f5f9fe; border-left:3px solid #1565c0; border-radius:0 6px 6px 0; margin-bottom:8px; font-size:13px; }
        .footer { text-align:center; color:#90a4ae; font-size:12px; margin-top:24px; padding-bottom:12px; }
        table tbody tr:nth-child(even) { background:#f5f9fe; }
        table tbody td { padding:8px 8px; border-bottom:1px solid #e3f2fd; vertical-align:top; }
        .print-btn { display:block; margin:0 auto 20px; padding:12px 32px; background:#1565c0; color:#fff; border:none; border-radius:8px; font-size:15px; font-weight:600; cursor:pointer; }
    </style>
</head>
<body>
<div class="wrapper">
    <button class="print-btn no-print" onclick="window.print()">🖨️ Print / Save as PDF</button>

    <div class="header-banner">
        <!-- ASTROSENTINEL SVG Logo -->
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
            <svg width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="16" cy="16" r="14.5" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="4 2"/>
                <circle cx="16" cy="16" r="9" stroke="#00e5ff" stroke-width="1.2"/>
                <ellipse cx="16" cy="16" rx="4.5" ry="3" fill="#00e5ff"/>
                <circle cx="16" cy="16" r="1.5" fill="#0a0f1e"/>
                <line x1="16" y1="7" x2="16" y2="2" stroke="#00e5ff" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="6" y1="16" x2="3" y2="16" stroke="#7c3aed" stroke-width="1.2" stroke-linecap="round"/>
                <line x1="26" y1="16" x2="29" y2="16" stroke="#7c3aed" stroke-width="1.2" stroke-linecap="round"/>
            </svg>
            <span style="font-size:22px;font-weight:900;letter-spacing:0.12em;background:linear-gradient(135deg,#00e5ff,#7c3aed);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">ASTROSENTINEL</span>
        </div>
        <h1>Space Weather Intelligence Report</h1>
        <p>ASTROSENTINEL Platform — Powered by NASA DONKI API & ASTROSENTINEL AI</p>
        <div class="meta-row">
            <span class="meta-chip">📅 Generated: ${now.toLocaleString()}</span>
            <span class="meta-chip">🗓️ Analysis Window: Last ${days} Days</span>
            <span class="meta-chip">⚠️ Risk Status: ${stats.overallRiskStatus || 'NORMAL'}</span>
            <span class="meta-chip">📊 Total Events: ${stats.totalEvents || 0}</span>
        </div>
    </div>

    <!-- KPI Summary -->
    <div class="section">
        <h2>Mission Dashboard</h2>
        <div class="kpi-grid">
            <div class="kpi"><div class="val">${stats.totalEvents || 0}</div><div class="lbl">Total Events</div></div>
            <div class="kpi"><div class="val">${stats.highRiskCount || 0}</div><div class="lbl">High Risk Events</div></div>
            <div class="kpi"><div class="val">${stats.totalEvents ? (stats.totalEvents / days).toFixed(2) : '0.00'}</div><div class="lbl">Events / Day</div></div>
            <div class="kpi"><div class="val">${byType.flares || 0}</div><div class="lbl">Solar Flares</div></div>
            <div class="kpi"><div class="val">${byType.cmes || 0}</div><div class="lbl">CMEs</div></div>
            <div class="kpi"><div class="val">${byType.storms || 0}</div><div class="lbl">Geo Storms</div></div>
        </div>
    </div>

    <!-- Event Breakdown -->
    <div class="section">
        <h2>Event Type Breakdown</h2>
        <div class="breakdown-grid">
            <div class="event-chip"><div class="ev">${byType.flares || 0}</div><div class="et">Solar Flares</div></div>
            <div class="event-chip"><div class="ev">${byType.cmes || 0}</div><div class="et">CMEs</div></div>
            <div class="event-chip"><div class="ev">${byType.storms || 0}</div><div class="et">Geo Storms</div></div>
            <div class="event-chip"><div class="ev">${byType.sep || 0}</div><div class="et">SEP Events</div></div>
            <div class="event-chip"><div class="ev">${byType.ips || 0}</div><div class="et">IP Shocks</div></div>
            <div class="event-chip"><div class="ev">${byType.rbe || 0}</div><div class="et">Rad Belt Enh.</div></div>
            <div class="event-chip"><div class="ev">${byType.hss || 0}</div><div class="et">High-Speed Streams</div></div>
        </div>
    </div>

    <!-- Risk Distribution -->
    <div class="section">
        <h2>Risk Classification</h2>
        <div class="risk-row">
            <div class="risk-chip extreme"><div class="rval" style="color:#c62828;">${byRisk.high || 0}</div><div class="rlbl" style="color:#c62828;">High + Extreme</div></div>
            <div class="risk-chip medium"><div class="rval" style="color:#f57f17;">${byRisk.medium || 0}</div><div class="rlbl" style="color:#f57f17;">Moderate</div></div>
            <div class="risk-chip low"><div class="rval" style="color:#2e7d32;">${byRisk.low || 0}</div><div class="rlbl" style="color:#2e7d32;">Low</div></div>
            <div class="risk-chip low"><div class="rval" style="color:#546e7a;">${byRisk.unknown || 0}</div><div class="rlbl" style="color:#546e7a;">Unknown</div></div>
        </div>
    </div>

    <!-- Operational Summary -->
    <div class="section">
        <h2>Operational Summary</h2>
        <div class="summary-box">${summary || 'No summary available.'}</div>
    </div>

    ${mlSection}

    <!-- Advanced Insights -->
    ${insights.recommendations && insights.recommendations.length ? `
    <div class="section">
        <h2>Operator Recommendations</h2>
        <ul class="rec-list">
            ${recs.map(r => `<li>▶ ${r}</li>`).join('')}
        </ul>
        ${insights.communicationImpact ? `<div class="summary-box" style="margin-top:16px;"><strong>Communications Impact:</strong> ${insights.communicationImpact}</div>` : ''}
        ${insights.prediction ? `<div class="summary-box" style="margin-top:8px;background:#e8f5e9;border-color:#388e3c;"><strong>Forecast:</strong> ${insights.prediction}</div>` : ''}
    </div>` : ''}

    <!-- Event Log -->
    <div class="section">
        <h2>Space Weather Event Log (Last ${Math.min(events.length, 40)} Events)</h2>
        ${_eventsTable(events)}
    </div>

    <div class="footer">
        Report generated by <strong>ASTROSENTINEL</strong> • Data sourced from NASA DONKI API &amp; NOAA SWPC •
        ${now.toUTCString()}
    </div>
</div>
</body>
</html>`;

        // Use Blob URL so browser always preserves the filename
        const filename = `astrosentinel-report-${now.toISOString().slice(0, 10)}.html`;
        const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

        App.showToast('✅ Report downloaded: ' + filename + ' — open in any browser to view or print to PDF.', 'success', 5000);
    }

    return { generateReport };
})();
