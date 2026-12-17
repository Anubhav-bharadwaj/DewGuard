"""JSON stdin/stdout runner for the Crop Risk Engine (`python -m backend.risk_engine`)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from pydantic import BaseModel, ValidationError

from backend.risk_engine.engine import evaluate_crop_risk_series
from backend.services.database_service import LocalDatabaseService
from backend.shared.schemas import FarmProfile, OutdoorEnvironmentalReading


class CropRiskEngineRequest(BaseModel):
    profile: FarmProfile
    readings: list[OutdoorEnvironmentalReading]
    spot_index: int = 0
    persist: bool = True


def _default_storage_path() -> Path:
    return Path(__file__).resolve().parent.parent / ".data" / "dewguard_store.json"


def main() -> int:
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw)
        req = CropRiskEngineRequest.model_validate(payload)
        result = evaluate_crop_risk_series(
            req.profile,
            req.readings,
            spot_index=req.spot_index,
        )
        if req.persist:
            db = LocalDatabaseService(storage_path=_default_storage_path())
            db.record_crop_assessment(req.profile, result.assessment)
    except (ValueError, ValidationError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}))
        return 1

    sys.stdout.write(result.model_dump_json())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
