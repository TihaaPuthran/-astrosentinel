/**
 * PDF Export Module
 * Handles generation of professional PDF reports
 */

const PDFExport = {
    _safeText(doc, text, x, y) {
        doc.text(String(text ?? ''), x, y);
    },

    _addSectionTitle(doc, title, margin, yPos) {
        doc.setFontSize(14);
        doc.setTextColor(15, 82, 186);
        doc.text(title, margin, yPos);
        return yPos + 8;
    },

    _ensurePage(doc, yPos, threshold = 270) {
        if (yPos > threshold) {
            doc.addPage();
            return 20;
        }
        return yPos;
    },

    _tryAddChartImage(doc, canvasId, margin, yPos, contentWidth, maxHeight = 70) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || !canvas.toDataURL) return yPos;
        try {
            const imgData = canvas.toDataURL('image/png', 1.0);
            const w = contentWidth;
            const h = Math.min(maxHeight, (canvas.height / canvas.width) * w);
            doc.addImage(imgData, 'PNG', margin, yPos, w, h, undefined, 'FAST');
            return yPos + h + 8;
        } catch {
            return yPos;
        }
    },

    /**
     * Generate and download PDF report
     * @param {Object} data - Dashboard data including events, statistics, insights
     */
    async generateReport(data) {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            let yPos = 20;
            const pageWidth = doc.internal.pageSize.getWidth();
            const margin = 20;
            const contentWidth = pageWidth - (2 * margin);

            // Optionally enrich with AI briefing (Gemini via backend).
            let aiBriefing = null;
            try {
                const res = await fetch(`http://${window.location.hostname}:5000/api/ai-briefing`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        statistics: data.statistics,
                        summary: data.summary,
                        advancedInsights: data.advancedInsights,
                        timeline: data.timeline?.slice(0, 30) || []
                    })
                });
                const json = await res.json();
                if (json.success && json.briefing) {
                    aiBriefing = json.briefing;
                }
            } catch (e) {
                console.warn('AI briefing unavailable, falling back to rule-based summary.');
            }

            // Cover title
            doc.setFontSize(20);
            doc.setTextColor(15, 82, 186);
            doc.text('Space Weather Situational Awareness Brief', margin, yPos);

            yPos += 10;
            doc.setFontSize(10);
            doc.setTextColor(160, 160, 160);
            const generatedAt = new Date().toLocaleString();
            const windowDays = data?.meta?.window ? `${data.meta.window.start} → ${data.meta.window.end}` : `Last ${30} days`;
            doc.text(`Generated: ${generatedAt}`, margin, yPos);
            yPos += 6;
            doc.text(`Window: ${windowDays}`, margin, yPos);
            yPos += 6;
            doc.text(`Backend snapshot: ${data?.meta?.cached_at ? new Date(data.meta.cached_at).toLocaleString() : '—'}`, margin, yPos);

            // Separator line
            yPos += 5;
            doc.setDrawColor(15, 82, 186);
            doc.setLineWidth(0.5);
            doc.line(margin, yPos, pageWidth - margin, yPos);

            yPos += 15;

            // Executive Summary
            yPos = this._addSectionTitle(doc, 'Executive Summary', margin, yPos);

            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            const summaryText = aiBriefing?.executive_summary || data.summary;
            const summaryLines = doc.splitTextToSize(summaryText, contentWidth);
            doc.text(summaryLines, margin, yPos);
            yPos += summaryLines.length * 5 + 10;

            // Statistics Section
            yPos = this._ensurePage(doc, yPos, 250);
            yPos = this._addSectionTitle(doc, 'Event Statistics', margin, yPos);
            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);

            const stats = data.statistics;
            doc.text(`Total Events: ${stats.totalEvents}`, margin, yPos);
            yPos += 6;
            doc.text(`Solar Flares: ${stats.eventsByType.flares}`, margin, yPos);
            yPos += 6;
            doc.text(`CMEs: ${stats.eventsByType.cmes}`, margin, yPos);
            yPos += 6;
            doc.text(`Geomagnetic Storms: ${stats.eventsByType.storms}`, margin, yPos);
            yPos += 6;
            doc.text(`High Risk Events: ${stats.highRiskCount}`, margin, yPos);
            yPos += 6;
            doc.text(`Overall Risk Status: ${stats.overallRiskStatus}`, margin, yPos);

            yPos += 15;

            // Charts page (visuals)
            doc.addPage();
            yPos = 20;
            yPos = this._addSectionTitle(doc, 'Visual Analytics', margin, yPos);
            doc.setFontSize(10);
            doc.setTextColor(90, 90, 90);
            doc.text('Charts captured from the dashboard at export time.', margin, yPos);
            yPos += 10;
            yPos = this._tryAddChartImage(doc, 'event-chart', margin, yPos, contentWidth, 80);
            yPos = this._tryAddChartImage(doc, 'risk-chart', margin, yPos, contentWidth, 80);

            // Advanced Insights Section
            if (data.advancedInsights) {
                yPos = this._ensurePage(doc, yPos, 240);
                yPos = this._addSectionTitle(doc, 'Operational Analysis', margin, yPos);
                doc.setFontSize(10);
                doc.setTextColor(0, 0, 0);

                const insights = data.advancedInsights;

                doc.text(`Trend: ${insights.trend.toUpperCase()}`, margin, yPos);
                yPos += 6;
                doc.text(`Satellite Risk: ${insights.satelliteRisk}`, margin, yPos);
                yPos += 6;
                doc.text(`Communication Impact: ${insights.communicationImpact}`, margin, yPos);
                yPos += 6;
                doc.text(`Event Density: ${insights.eventDensity} events/day`, margin, yPos);
                yPos += 6;
                doc.text(`Risk Score: ${insights.riskScore}/10`, margin, yPos);

                yPos += 10;

                // Prediction
                doc.setFontSize(11);
                doc.setTextColor(15, 82, 186);
                doc.text('Forecast:', margin, yPos);
                yPos += 6;
                doc.setFontSize(10);
                doc.setTextColor(0, 0, 0);
                const predictionLines = doc.splitTextToSize(insights.prediction, contentWidth);
                doc.text(predictionLines, margin, yPos);
                yPos += predictionLines.length * 5 + 10;

                // Recommendations
                yPos = this._ensurePage(doc, yPos, 250);
                yPos = this._addSectionTitle(doc, 'Recommended Actions', margin, yPos);
                doc.setFontSize(10);
                doc.setTextColor(0, 0, 0);

                insights.recommendations.forEach((rec, index) => {
                    if (yPos > 270) {
                        doc.addPage();
                        yPos = 20;
                    }
                    doc.text(`${index + 1}. ${rec}`, margin, yPos);
                    yPos += 6;
                });
            }

            // Add new page for event details
            doc.addPage();
            yPos = 20;

            yPos = this._addSectionTitle(doc, 'Recent Events (Top 20)', margin, yPos);

            yPos += 10;
            doc.setFontSize(9);
            doc.setTextColor(0, 0, 0);

            // Show top 20 events
            const eventsToShow = data.timeline.slice(0, 20);
            eventsToShow.forEach((event, index) => {
                if (yPos > 270) {
                    doc.addPage();
                    yPos = 20;
                }

                const typeNames = {
                    'FLR': 'Solar Flare',
                    'CME': 'CME',
                    'GST': 'Geomagnetic Storm'
                };

                doc.text(`${index + 1}. ${typeNames[event.type] || event.type || 'Event'} - ${event.time}`, margin, yPos);
                yPos += 5;
                doc.text(`   Risk: ${event.risk} | Severity: ${event.severity}`, margin + 5, yPos);
                yPos += 8;
            });

            // Footer on last page
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(160, 160, 160);
                doc.text(
                    `Page ${i} of ${pageCount} | SW-SAC (NASA API-based awareness)`,
                    margin,
                    doc.internal.pageSize.getHeight() - 10
                );
            }

            // Save the PDF
            const filename = `space-weather-report-${new Date().toISOString().split('T')[0]}.pdf`;
            doc.save(filename);

            console.log('PDF report generated successfully');

        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('Failed to generate PDF report. Please try again.');
        }
    }
};
