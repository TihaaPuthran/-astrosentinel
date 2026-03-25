import json
import logging
import os
from typing import Any, Dict

import requests

logger = logging.getLogger(__name__)


class GeminiBriefingClient:
    """
    Thin client around Gemini's generateContent API to produce
    a structured space-weather briefing from already-processed data.
    """

    MODEL_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"

    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or os.environ.get("GEMINI_API_KEY")

    def _build_prompt(self, payload: Dict[str, Any]) -> str:
        stats = payload.get("statistics") or {}
        summary = payload.get("summary") or ""
        advanced = payload.get("advancedInsights") or {}
        timeline = payload.get("timeline") or []

        return (
            "You are a senior NASA space-weather operations analyst with 12 years of experience. "
            "You are helping produce a concise but high-quality operations briefing for a console similar "
            "to SWPC / satellite operations.\n\n"
            "You are given pre-processed JSON with statistics, an existing rule-based summary, advanced insights, "
            "and a small set of recent events.\n\n"
            "Respond ONLY with strict JSON (no markdown) in this shape:\n"
            "{\n"
            '  \"executive_summary\": \"...\",\n'
            '  \"operations_impact\": \"...\",\n'
            '  \"detailed_findings\": [\"...\", \"...\"],\n'
            '  \"recommendations\": [\"...\", \"...\", \"...\"]\n'
            "}\n\n"
            "Guidance:\n"
            "- Executive summary: 2–4 sentences, mission-operator focused (what matters now).\n"
            "- Operations impact: 2–3 sentences about satellites, comms, GNSS, power grids.\n"
            "- Detailed findings: bullet-style points (max ~6) about specific events or trends.\n"
            "- Recommendations: concrete actions / monitoring guidance (max ~6 items).\n\n"
            f"Existing rule-based summary:\n{summary}\n\n"
            f"Statistics JSON:\n{json.dumps(stats, ensure_ascii=False)}\n\n"
            f"Advanced insights JSON:\n{json.dumps(advanced, ensure_ascii=False)}\n\n"
            f"Recent timeline events JSON (truncated):\n{json.dumps(timeline[:20], ensure_ascii=False)}\n"
        )

    def generate_briefing(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        if not self.api_key:
            raise RuntimeError("GEMINI_API_KEY not configured on the server.")

        prompt = self._build_prompt(payload)

        try:
            resp = requests.post(
                self.MODEL_ENDPOINT,
                params={"key": self.api_key},
                json={
                    "contents": [
                        {
                            "parts": [
                                {"text": prompt}
                            ]
                        }
                    ]
                },
                timeout=20,
            )
            resp.raise_for_status()
            data = resp.json()

            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )

            try:
                briefing = json.loads(text)
            except Exception:
                # If the model did not return strict JSON, wrap as a simple structure
                logger.warning("Gemini response was not strict JSON, falling back to plain text.")
                briefing = {
                    "executive_summary": text.strip(),
                    "operations_impact": "",
                    "detailed_findings": [],
                    "recommendations": [],
                }

            # Ensure keys exist
            briefing.setdefault("executive_summary", "")
            briefing.setdefault("operations_impact", "")
            briefing.setdefault("detailed_findings", [])
            briefing.setdefault("recommendations", [])
            return briefing

        except Exception as e:
            logger.error(f"Gemini briefing generation failed: {e}")
            raise

