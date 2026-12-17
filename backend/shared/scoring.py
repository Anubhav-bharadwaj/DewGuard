"""Shared score sanitization and interface-level risk-band helpers.

Note: These helper bands represent initial interface groupings only (0-24 low,
25-49 moderate, 50-74 high, 75-100 critical) and are not calibrated probabilities.
"""

from __future__ import annotations

from backend.shared.schemas import RiskLevel


def clamp_score(raw_score: float) -> int:
    """Clamp any illustrative score cleanly into the integer range [0, 100]."""
    return max(0, min(100, round(raw_score)))


def score_to_interface_level(score: int) -> RiskLevel:
    """Map a bounded 0-100 score into the four UI severity bands."""
    bounded = clamp_score(score)
    if bounded < 25:
        return "low"
    if bounded < 50:
        return "moderate"
    if bounded < 75:
        return "high"
    return "critical"
