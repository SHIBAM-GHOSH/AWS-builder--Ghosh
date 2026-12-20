"""Validation helpers for timestamped recipe evidence."""

from __future__ import annotations


def seconds_to_timestamp(seconds: float) -> str:
    """Format non-negative seconds as an `MM:SS` display value."""
    if seconds < 0:
        raise ValueError("Timestamp cannot be negative.")
    total_seconds = int(seconds)
    return f"{total_seconds // 60:02d}:{total_seconds % 60:02d}"


def intervals_overlap(
    first_start: float,
    first_end: float,
    second_start: float,
    second_end: float,
) -> bool:
    """Return whether two half-open time intervals overlap."""
    if first_end <= first_start or second_end <= second_start:
        raise ValueError("Each interval must end after it starts.")
    return max(first_start, second_start) < min(first_end, second_end)
