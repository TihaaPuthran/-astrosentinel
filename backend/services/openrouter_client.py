"""
OpenRouter AI Client for Space Weather Dashboard
Provides AI-powered briefings using OpenRouter's API (supports free models)
"""

import json
import logging
import os
from typing import Any, Dict

import requests

logger = logging.getLogger(__name__)

# API key - MUST be set via environment variable
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY")
if not OPENROUTER_API_KEY:
    raise RuntimeError("OPENROUTER_API_KEY environment variable is required")


class OpenRouterClient:
    """
    Client for OpenRouter API to generate space weather briefings.
    Supports free models like gpt-4o-mini, deepseek, etc.
    """

    API_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"

    # Free models that work well
    DEFAULT_MODEL = "openai/gpt-4o-mini"
    FALLBACK_MODEL = "deepseek/deepseek-chat"

    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or OPENROUTER_API_KEY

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
            '  "executive_summary": "...",\n'
            '  "operations_impact": "...",\n'
            '  "detailed_findings": ["...", "..."],\n'
            '  "recommendations": ["...", "...", "..."]\n'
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

    def generate_briefing(self, payload: Dict[str, Any], model: str | None = None) -> Dict[str, Any]:
        """
        Generate a space weather briefing using OpenRouter API.
        
        Args:
            payload: Dictionary containing statistics, summary, advancedInsights, timeline
            model: Optional model override (default: gpt-4o-mini)
        
        Returns:
            Dictionary with executive_summary, operations_impact, detailed_findings, recommendations
        """
        if not self.api_key:
            raise RuntimeError("OPENROUTER_API_KEY not configured on the server.")

        prompt = self._build_prompt(payload)
        selected_model = model or self.DEFAULT_MODEL

        try:
            resp = requests.post(
                self.API_ENDPOINT,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "HTTP-Referer": "http://localhost:8080",
                    "X-Title": "Space Weather Dashboard",
                    "Content-Type": "application/json",
                },
                json={
                    "model": selected_model,
                    "messages": [
                        {"role": "user", "content": prompt}
                    ],
                    "max_tokens": 1000,
                    "temperature": 0.7,
                },
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()

            # Extract the response text
            text = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )

            # Log token usage for monitoring
            usage = data.get("usage", {})
            logger.info(f"OpenRouter usage - Prompt: {usage.get('prompt_tokens')}, "
                       f"Completion: {usage.get('completion_tokens')}, "
                       f"Cost: ${usage.get('cost', 0):.6f}")

            try:
                briefing = json.loads(text)
            except Exception:
                logger.warning("OpenRouter response was not strict JSON, falling back to plain text.")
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

        except requests.exceptions.HTTPError as e:
            error_data = e.response.json() if e.response else {}
            logger.error(f"OpenRouter HTTP error: {e.response.status_code} - {error_data}")
            raise RuntimeError(f"OpenRouter API error: {error_data.get('error', {}).get('message', str(e))}")
        except Exception as e:
            logger.error(f"OpenRouter briefing generation failed: {e}")
            raise

    def chat(self, message: str, system_prompt: str | None = None, model: str | None = None) -> str:
        """
        Simple chat method for general queries.
        
        Args:
            message: User message
            system_prompt: Optional system prompt
            model: Optional model override
        
        Returns:
            AI response text
        """
        if not self.api_key:
            raise RuntimeError("OPENROUTER_API_KEY not configured on the server.")

        selected_model = model or self.DEFAULT_MODEL
        messages = []

        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        messages.append({"role": "user", "content": message})

        try:
            resp = requests.post(
                self.API_ENDPOINT,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "HTTP-Referer": "http://localhost:8080",
                    "X-Title": "Space Weather Dashboard",
                    "Content-Type": "application/json",
                },
                json={
                    "model": selected_model,
                    "messages": messages,
                    "max_tokens": 500,
                },
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()

            return (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )

        except Exception as e:
            logger.error(f"OpenRouter chat failed: {e}")
            raise


# Example usage
if __name__ == "__main__":
    # Test the client
    client = OpenRouterClient()
    
    test_payload = {
        "statistics": {"total_events": 15, "severe_events": 2},
        "summary": "Moderate solar activity observed.",
        "advancedInsights": {"flare_count": 3},
        "timeline": [{"time": "2024-01-01", "event": "M-class flare"}]
    }
    
    print("Testing OpenRouter Client...")
    try:
        result = client.generate_briefing(test_payload)
        print("Success! Briefing generated:")
        print(json.dumps(result, indent=2))
    except Exception as e:
        print(f"Error: {e}")
