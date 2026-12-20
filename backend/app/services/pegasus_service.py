"""TwelveLabs Pegasus adapter with no automatic network activity."""

from __future__ import annotations

import json
from typing import Any
from urllib.request import Request, urlopen

from app.config import Settings


class PegasusService:
    """Requests timestamped visual observations from TwelveLabs when configured."""

    def __init__(self, settings: Settings) -> None:
        if not settings.twelvelabs_api_key:
            raise RuntimeError("TWELVELABS_API_KEY must be configured.")
        self.api_key = settings.twelvelabs_api_key
        self.base_url = str(settings.twelvelabs_base_url).rstrip("/")

    def analyze_video(self, video_url: str) -> dict[str, Any]:
        """Request structured cooking observations from a short-lived video URL."""
        payload = {
            "model_name": "pegasus1.5",
            "video": {"type": "url", "url": video_url},
            "prompt": (
                "Identify cooking actions in time order. For each action report start and end "
                "timestamps, ingredients, tools, visible colour/texture/state changes, and "
                "confidence. Do not infer exact amounts from gestures. Return JSON."
            ),
        }
        request = Request(
            f"{self.base_url}/analyze",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-api-key": self.api_key,
            },
            method="POST",
        )
        with urlopen(request, timeout=120) as response:  # noqa: S310 - configured API endpoint
            return json.loads(response.read().decode("utf-8"))
