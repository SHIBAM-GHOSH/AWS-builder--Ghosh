"""Constrained evidence-retrieval tools available to recipe orchestration."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any


def items_for_time_range(
    items: Iterable[dict[str, Any]],
    start_time: float,
    end_time: float,
) -> list[dict[str, Any]]:
    """Return only evidence that overlaps a requested time range."""
    if start_time < 0 or end_time <= start_time:
        raise ValueError("Provide a valid non-negative time range.")
    return [
        item
        for item in items
        if float(item["startTime"]) < end_time and float(item["endTime"]) > start_time
    ]


def align_speech_and_visuals(
    transcript: Iterable[dict[str, Any]],
    observations: Iterable[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Create deterministic timestamp-overlap candidates for later model review."""
    alignments: list[dict[str, Any]] = []
    for line in transcript:
        overlaps = items_for_time_range(
            observations,
            float(line["startTime"]),
            float(line["endTime"]),
        )
        for observation in overlaps:
            alignments.append(
                {
                    "transcriptId": line["id"],
                    "observationId": observation["id"],
                    "startTime": max(float(line["startTime"]), float(observation["startTime"])),
                    "endTime": min(float(line["endTime"]), float(observation["endTime"])),
                }
            )
    return alignments
