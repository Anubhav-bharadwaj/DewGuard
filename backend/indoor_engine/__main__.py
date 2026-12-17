"""JSON stdin/stdout runner for the Indoor Risk Engine (`python -m backend.indoor_engine`)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from pydantic import BaseModel, Field, ValidationError

from backend.indoor_engine.engine import evaluate_indoor_risk
from backend.services.database_service import LocalDatabaseService
from backend.shared.schemas import IndoorEnvironmentalReading, RoomType


class IndoorRiskEngineRequest(BaseModel):
    profile_id: str = Field(min_length=1, max_length=64)
    room_id: str = Field(min_length=1, max_length=64)
    room_type: RoomType
    location_label: str | None = None
    history: list[IndoorEnvironmentalReading] = Field(min_length=1)
    persist: bool = True


def _default_storage_path() -> Path:
    return Path(__file__).resolve().parent.parent / ".data" / "dewguard_store.json"


def main() -> int:
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw)
        req = IndoorRiskEngineRequest.model_validate(payload)
        result = evaluate_indoor_risk(
            req.profile_id,
            req.room_id,
            req.room_type,
            req.history,
        )
        if req.persist:
            db = LocalDatabaseService(storage_path=_default_storage_path())
            label = req.location_label or f"{req.profile_id} — {req.room_id}"
            db.record_indoor_assessment(label, result.assessment)
    except (ValueError, ValidationError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}))
        return 1

    sys.stdout.write(result.model_dump_json())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
