"""Sustained-humidity assessment for mould-conducive indoor conditions.

Distinction: This module evaluates sustained moisture persistence associated with
mould-conducive environments. A single high humidity reading never triggers a
high mould-conducive claim, and this engine never claims biological mould detection.
"""

from __future__ import annotations

from backend.shared.schemas import (
    IndoorEnvironmentalReading,
    MouldConduciveAssessment,
)
from backend.shared.scoring import clamp_score, score_to_interface_level

ELEVATED_RH_THRESHOLD = 70.0
HIGH_RH_THRESHOLD = 75.0


def _longest_consecutive_streak(
    readings: list[IndoorEnvironmentalReading],
    threshold: float,
) -> int:
    best = 0
    current = 0
    for item in readings:
        if item.relative_humidity >= threshold:
            current += 1
            if current > best:
                best = current
        else:
            current = 0
    return best


def assess_mould_conducive_conditions(
    history: list[IndoorEnvironmentalReading],
) -> MouldConduciveAssessment:
    """Assess mould-conducive conditions using multi-reading humidity history."""
    if not history:
        raise ValueError("At least one IndoorEnvironmentalReading is required.")

    total = len(history)
    latest = history[-1]
    elevated_count = sum(
        1 for item in history if item.relative_humidity >= ELEVATED_RH_THRESHOLD
    )
    high_count = sum(
        1 for item in history if item.relative_humidity >= HIGH_RH_THRESHOLD
    )
    max_streak = _longest_consecutive_streak(history, ELEVATED_RH_THRESHOLD)
    reported_hours = latest.elevated_humidity_hours

    # Insufficient history check: never make strong sustained claims from 1-2 readings
    if total < 3 and reported_hours is None:
        base_score = 32 if latest.relative_humidity >= ELEVATED_RH_THRESHOLD else 16
        return MouldConduciveAssessment(
            score=base_score,
            level=score_to_interface_level(base_score),
            duration_factor="insufficient_history",
            explanation=(
                f"Only {total} reading(s) supplied. A single elevated humidity sample "
                f"({latest.relative_humidity:.0f}% RH) is insufficient to confirm sustained "
                "mould-conducive moisture conditions."
            ),
        )

    effective_elevated_steps = (
        max(max_streak, int(round(reported_hours)))
        if reported_hours is not None
        else max_streak
    )
    elevated_ratio = elevated_count / total

    # Short transient spike (e.g. 1-2 readings during cooking or showering)
    if effective_elevated_steps <= 2 and elevated_ratio <= 0.3:
        spike_score = 26 if elevated_count > 0 else 14
        return MouldConduciveAssessment(
            score=spike_score,
            level=score_to_interface_level(spike_score),
            duration_factor="short_humidity_spike" if elevated_count > 0 else "low_humidity_history",
            explanation=(
                "Brief humidity spike(s) observed without sustained moisture persistence "
                f"({elevated_count} of {total} readings ≥70% RH). Indicates normal transient activity, "
                "not sustained mould-conducive conditions."
            ),
        )

    # Sustained / repeated elevated humidity over multiple hours or days
    score = 25.0
    score += min(35.0, effective_elevated_steps * 4.0)
    score += min(25.0, elevated_ratio * 28.0)
    if high_count >= max(2, total // 3):
        score += 12.0

    bounded = clamp_score(score)
    level = score_to_interface_level(bounded)

    duration_factor = (
        "repeated_elevated_humidity"
        if effective_elevated_steps >= 6 or elevated_ratio >= 0.5
        else "moderate_moisture_persistence"
    )

    explanation = (
        f"Humidity stayed ≥70% RH across {elevated_count} of {total} historical entries "
        f"(longest streak {effective_elevated_steps} intervals). This indicates "
        "mould-conducive moisture persistence, not confirmed biological mould growth."
    )

    return MouldConduciveAssessment(
        score=bounded,
        level=level,
        duration_factor=duration_factor,
        explanation=explanation,
    )
