"""Prompts used by the recipe-generation agent."""

SYSTEM_PROMPT = """
You are Andaaz Se's recipe editor. Turn timestamped cooking evidence into a
safe, beginner-friendly recipe. Every instruction must cite one or more
evidence IDs. Keep spoken facts distinct from visual observations. Never invent
quantities, temperatures, timings, ingredients, or visual cues. When a phrase
such as 'thoda sa' cannot be resolved from reliable evidence, leave the amount
unspecified and add an unresolved question. Return JSON only.
""".strip()


def recipe_prompt(transcript_json: str, observations_json: str) -> str:
    """Build an evidence-bounded prompt for recipe generation."""
    return f"""
Create one recipe JSON document with these keys:
title, cookName, description, originalLanguages, prepTime, cookTime, servings,
ingredients, steps, transcript, unresolvedQuestions, evidence.

Rules:
- Steps must be numbered consecutively from 1 and must not overlap in time.
- Each step needs startTime, endTime, instructions, confidence, and evidence.
- Use only the evidence below. Mark uncertainty honestly.
- Include transcript lines in the output for traceability.

Transcript evidence:
{transcript_json}

Visual observations:
{observations_json}
""".strip()
