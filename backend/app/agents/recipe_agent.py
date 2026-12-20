"""Strands-backed recipe agent with strict schema validation."""

from __future__ import annotations

import json
from typing import Any

from app.agents.prompts import SYSTEM_PROMPT, recipe_prompt
from app.agents.tools import align_speech_and_visuals
from app.config import Settings
from app.schemas.recipe import Recipe


class RecipeAgent:
    """Builds a validated recipe from normalized transcript and visual evidence."""

    def __init__(self, settings: Settings) -> None:
        self.model_id = settings.bedrock_model_id

    def build_input(
        self,
        transcript: list[dict[str, Any]],
        observations: list[dict[str, Any]],
    ) -> str:
        """Produce the bounded prompt used for the Strands model request."""
        aligned = align_speech_and_visuals(transcript, observations)
        observation_payload = {"observations": observations, "candidateAlignments": aligned}
        return recipe_prompt(
            json.dumps(transcript, ensure_ascii=False),
            json.dumps(observation_payload, ensure_ascii=False),
        )

    def generate(
        self,
        transcript: list[dict[str, Any]],
        observations: list[dict[str, Any]],
    ) -> Recipe:
        """Invoke Strands only when called by an authorized worker."""
        try:
            from strands import Agent
            from strands.models import BedrockModel
        except ImportError as error:  # pragma: no cover - deployment dependency guard
            raise RuntimeError("Install strands-agents before running recipe generation.") from error

        model = BedrockModel(model_id=self.model_id)
        agent = Agent(model=model, system_prompt=SYSTEM_PROMPT)
        result = agent(self.build_input(transcript, observations))
        return Recipe.model_validate_json(str(result))
