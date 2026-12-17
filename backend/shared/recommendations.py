"""Shared recommendation builder helpers."""

from __future__ import annotations

from backend.shared.schemas import ModuleType, RecommendationItem, RiskLevel


def build_recommendation(
    rec_id: str,
    title: str,
    action: str,
    priority: RiskLevel,
    module: ModuleType,
    rationale: str | None = None,
) -> RecommendationItem:
    """Construct a validated RecommendationItem."""
    return RecommendationItem(
        id=rec_id,
        title=title,
        action=action,
        priority=priority,
        module=module,
        rationale=rationale,
    )
