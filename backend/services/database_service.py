"""Persistence services for profiles, risk history, and alerts.

Supports both:
- `LocalDatabaseService` (in-memory / JSON file for local dev & tests)
- `DynamoDBService` (AWS DynamoDB tables for Lambda deployment)
"""

from __future__ import annotations

import hashlib
import json
import re
import threading
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Literal, Protocol, Union

from pydantic import BaseModel, Field, ValidationError

from backend.shared.schemas import (
    AlertRecord,
    AlertSubscriptionRecord,
    CropRiskAssessmentResponse,
    FarmProfile,
    IndoorPropertyProfile,
    IndoorRiskAssessmentResponse,
    RiskHistoryRecord,
)

ALERT_DEDUP_WINDOW = timedelta(hours=6)

StoredProfile = Union[FarmProfile, IndoorPropertyProfile]


class DatabaseServiceError(Exception):
    """Raised when profile or history storage operations fail."""

    def __init__(
        self,
        message: str,
        code: str = "DATABASE_ERROR",
        status_code: int = 500,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class StoredProfileEnvelope(BaseModel):
    """Typed wrapper distinguishing farm and indoor profiles in storage."""

    profile_type: Literal["farm", "indoor"]
    profile: FarmProfile | IndoorPropertyProfile


class StoreSnapshot(BaseModel):
    """Serializable snapshot of local profiles, risk history, alerts, and subscription."""

    profiles: dict[str, StoredProfileEnvelope] = Field(default_factory=dict)
    history: dict[str, list[RiskHistoryRecord]] = Field(default_factory=dict)
    alerts: dict[str, list[AlertRecord]] = Field(default_factory=dict)
    subscription: AlertSubscriptionRecord | None = None


class DatabaseBackend(Protocol):
    """Shared persistence contract implemented by local and DynamoDB stores."""

    def save_profile(self, profile: StoredProfile) -> StoredProfileEnvelope: ...

    def get_profile(self, profile_id: str) -> StoredProfileEnvelope | None: ...

    def list_profiles(self) -> list[StoredProfileEnvelope]: ...

    def append_risk_history(self, record: RiskHistoryRecord) -> RiskHistoryRecord: ...

    def get_risk_history(
        self, profile_id: str, *, limit: int = 50
    ) -> list[RiskHistoryRecord]: ...

    def list_all_risk_history(
        self, *, limit: int = 100
    ) -> list[RiskHistoryRecord]: ...

    def append_alert(self, alert: AlertRecord) -> AlertRecord | None: ...

    def get_alerts(self, profile_id: str, *, limit: int = 50) -> list[AlertRecord]: ...

    def list_all_alerts(self, *, limit: int = 100) -> list[AlertRecord]: ...

    def acknowledge_alert(
        self, alert_id: str, *, acknowledged: bool = True
    ) -> AlertRecord | None: ...

    def get_subscription(self) -> AlertSubscriptionRecord: ...

    def save_subscription(
        self, subscription: AlertSubscriptionRecord
    ) -> AlertSubscriptionRecord: ...

    def record_crop_assessment(
        self,
        profile: FarmProfile,
        assessment: CropRiskAssessmentResponse,
    ) -> list[AlertRecord]: ...

    def record_indoor_assessment(
        self,
        location_label: str,
        assessment: IndoorRiskAssessmentResponse,
    ) -> list[AlertRecord]: ...


def _build_alert_id(prefix: str, *parts: str) -> str:
    """Build a deterministic alert_id guaranteed to stay within AlertRecord's 64-char limit."""
    raw = f"{prefix}-{'-'.join(parts)}"
    if len(raw) <= 64:
        return raw
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", "-".join(parts)).strip("-")
    budget = 64 - len(prefix) - len(digest) - 2
    if budget > 0 and slug:
        return f"{prefix}-{slug[:budget]}-{digest}"
    return f"{prefix}-{digest}"[:64]


def _build_crop_history_and_alerts(
    profile: FarmProfile,
    assessment: CropRiskAssessmentResponse,
) -> tuple[list[RiskHistoryRecord], list[AlertRecord]]:
    history_items = [
        RiskHistoryRecord(
            profile_id=assessment.profile_id,
            timestamp=assessment.timestamp,
            risk_type="crop_dew",
            score=assessment.dew_likelihood.score,
            level=assessment.dew_likelihood.level,
            confidence=assessment.confidence,
            source=assessment.source,
            module="crop",
        ),
        RiskHistoryRecord(
            profile_id=assessment.profile_id,
            timestamp=assessment.timestamp,
            risk_type="crop_frost",
            score=assessment.frost_condition.score,
            level=assessment.frost_condition.level,
            confidence=assessment.confidence,
            source=assessment.source,
            module="crop",
        ),
    ]

    alerts: list[AlertRecord] = []
    if assessment.frost_condition.level in ("high", "critical"):
        action_text = (
            assessment.recommendations[0].action
            if assessment.recommendations
            else "Inspect crop canopy conditions on-site."
        )
        alerts.append(
            AlertRecord(
                alert_id=_build_alert_id(
                    "frost", assessment.profile_id, assessment.timestamp.isoformat()
                ),
                profile_id=assessment.profile_id,
                title=f"Elevated Crop Frost Condition ({assessment.frost_condition.level.title()})",
                category="crop_frost",
                module="crop",
                severity=assessment.frost_condition.level,
                location_name=profile.name,
                timestamp=assessment.timestamp,
                description=assessment.frost_condition.explanation,
                recommended_action=action_text,
                source=assessment.source,
            )
        )

    if assessment.dew_likelihood.level in ("high", "critical"):
        action_text = (
            assessment.recommendations[0].action
            if assessment.recommendations
            else "Allow surface moisture to dry before field operations."
        )
        alerts.append(
            AlertRecord(
                alert_id=_build_alert_id(
                    "dew", assessment.profile_id, assessment.timestamp.isoformat()
                ),
                profile_id=assessment.profile_id,
                title=f"Elevated Crop Dew Likelihood ({assessment.dew_likelihood.level.title()})",
                category="crop_dew",
                module="crop",
                severity=assessment.dew_likelihood.level,
                location_name=profile.name,
                timestamp=assessment.timestamp,
                description=assessment.dew_likelihood.explanation,
                recommended_action=action_text,
                source=assessment.source,
            )
        )

    return history_items, alerts


def _build_indoor_history_and_alerts(
    location_label: str,
    assessment: IndoorRiskAssessmentResponse,
) -> tuple[list[RiskHistoryRecord], list[AlertRecord]]:
    history_items = [
        RiskHistoryRecord(
            profile_id=assessment.profile_id,
            timestamp=assessment.timestamp,
            risk_type="indoor_condensation",
            score=assessment.condensation_risk.score,
            level=assessment.condensation_risk.level,
            confidence=assessment.confidence,
            source=assessment.source,
            module="indoor",
        ),
        RiskHistoryRecord(
            profile_id=assessment.profile_id,
            timestamp=assessment.timestamp,
            risk_type="mould_conducive_conditions",
            score=assessment.mould_conducive_conditions.score,
            level=assessment.mould_conducive_conditions.level,
            confidence=assessment.confidence,
            source=assessment.source,
            module="indoor",
        ),
    ]

    alerts: list[AlertRecord] = []
    if assessment.condensation_risk.level in ("high", "critical"):
        action_text = (
            assessment.recommendations[0].action
            if assessment.recommendations
            else "Increase room ventilation and check cold surfaces."
        )
        alerts.append(
            AlertRecord(
                alert_id=_build_alert_id(
                    "cond",
                    assessment.profile_id,
                    assessment.room_id,
                    assessment.timestamp.isoformat(),
                ),
                profile_id=assessment.profile_id,
                title=f"Indoor Condensation Risk ({assessment.condensation_risk.level.title()})",
                category="indoor_condensation",
                module="indoor",
                severity=assessment.condensation_risk.level,
                location_name=location_label,
                timestamp=assessment.timestamp,
                description=assessment.condensation_risk.explanation,
                recommended_action=action_text,
                source=assessment.source,
            )
        )

    if assessment.mould_conducive_conditions.level in ("high", "critical"):
        action_text = (
            assessment.recommendations[0].action
            if assessment.recommendations
            else "Investigate sustained indoor moisture sources."
        )
        alerts.append(
            AlertRecord(
                alert_id=_build_alert_id(
                    "mould",
                    assessment.profile_id,
                    assessment.room_id,
                    assessment.timestamp.isoformat(),
                ),
                profile_id=assessment.profile_id,
                title=f"Sustained Mould-Conducive Moisture ({assessment.mould_conducive_conditions.level.title()})",
                category="mould_conditions",
                module="indoor",
                severity=assessment.mould_conducive_conditions.level,
                location_name=location_label,
                timestamp=assessment.timestamp,
                description=assessment.mould_conducive_conditions.explanation,
                recommended_action=action_text,
                source=assessment.source,
            )
        )

    return history_items, alerts


class LocalDatabaseService:
    """Thread-safe in-memory store with optional atomic JSON file persistence."""

    def __init__(self, storage_path: Path | None = None) -> None:
        self._storage_path = storage_path
        self._lock = threading.RLock()
        self._snapshot = StoreSnapshot()
        if self._storage_path is not None and self._storage_path.exists():
            self._load_from_disk()

    def _load_from_disk(self) -> None:
        assert self._storage_path is not None
        try:
            raw = self._storage_path.read_text(encoding="utf-8")
            self._snapshot = StoreSnapshot.model_validate_json(raw)
        except (OSError, ValueError, ValidationError) as exc:
            raise DatabaseServiceError(
                f"Failed to load local database file: {exc}",
                code="DATABASE_READ_ERROR",
                status_code=500,
            ) from exc

    def _flush_to_disk(self) -> None:
        if self._storage_path is None:
            return
        try:
            self._storage_path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = self._storage_path.with_suffix(".tmp")
            tmp_path.write_text(
                self._snapshot.model_dump_json(indent=2),
                encoding="utf-8",
            )
            tmp_path.replace(self._storage_path)
        except OSError as exc:
            raise DatabaseServiceError(
                f"Failed to persist local database file: {exc}",
                code="DATABASE_WRITE_ERROR",
                status_code=500,
            ) from exc

    def save_profile(self, profile: StoredProfile) -> StoredProfileEnvelope:
        """Create or update a farm or indoor property profile."""
        with self._lock:
            profile_type: Literal["farm", "indoor"] = (
                "farm" if isinstance(profile, FarmProfile) else "indoor"
            )
            envelope = StoredProfileEnvelope(
                profile_type=profile_type,
                profile=profile,
            )
            self._snapshot.profiles[profile.profile_id] = envelope
            self._flush_to_disk()
            return envelope

    def get_profile(self, profile_id: str) -> StoredProfileEnvelope | None:
        """Retrieve a profile by profile_id, or None if not found."""
        with self._lock:
            return self._snapshot.profiles.get(profile_id)

    def list_profiles(self) -> list[StoredProfileEnvelope]:
        """List all stored farm and indoor profiles."""
        with self._lock:
            return list(self._snapshot.profiles.values())

    def append_risk_history(self, record: RiskHistoryRecord) -> RiskHistoryRecord:
        """Append a risk history entry for a profile."""
        with self._lock:
            entries = self._snapshot.history.setdefault(record.profile_id, [])
            entries.insert(0, record)
            if len(entries) > 200:
                del entries[200:]
            self._flush_to_disk()
            return record

    def get_risk_history(
        self,
        profile_id: str,
        *,
        limit: int = 50,
    ) -> list[RiskHistoryRecord]:
        """Return recent risk history entries for a profile."""
        with self._lock:
            entries = self._snapshot.history.get(profile_id, [])
            return entries[: max(1, min(200, limit))]

    def list_all_risk_history(self, *, limit: int = 100) -> list[RiskHistoryRecord]:
        """Return recent risk history across all profiles sorted newest first."""
        with self._lock:
            combined: list[RiskHistoryRecord] = []
            for entries in self._snapshot.history.values():
                combined.extend(entries)
            combined.sort(key=lambda r: r.timestamp, reverse=True)
            return combined[: max(1, min(200, limit))]

    def append_alert(self, alert: AlertRecord) -> AlertRecord | None:
        """Store an alert record unless a matching alert exists within cooldown."""
        with self._lock:
            entries = self._snapshot.alerts.setdefault(alert.profile_id, [])
            for existing in entries:
                if existing.alert_id == alert.alert_id:
                    return None
                if (
                    existing.category == alert.category
                    and existing.severity == alert.severity
                    and abs(alert.timestamp - existing.timestamp) < ALERT_DEDUP_WINDOW
                ):
                    return None

            entries.insert(0, alert)
            if len(entries) > 100:
                del entries[100:]
            self._flush_to_disk()
            return alert

    def get_alerts(
        self,
        profile_id: str,
        *,
        limit: int = 50,
    ) -> list[AlertRecord]:
        """Return recent alert records for a profile."""
        with self._lock:
            entries = self._snapshot.alerts.get(profile_id, [])
            return entries[: max(1, min(100, limit))]

    def list_all_alerts(self, *, limit: int = 100) -> list[AlertRecord]:
        """Return recent alerts across all profiles sorted newest first."""
        with self._lock:
            combined: list[AlertRecord] = []
            for entries in self._snapshot.alerts.values():
                combined.extend(entries)
            combined.sort(key=lambda a: a.timestamp, reverse=True)
            return combined[: max(1, min(200, limit))]

    def acknowledge_alert(
        self,
        alert_id: str,
        *,
        acknowledged: bool = True,
    ) -> AlertRecord | None:
        """Update acknowledged state on a stored alert."""
        with self._lock:
            for entries in self._snapshot.alerts.values():
                for idx, item in enumerate(entries):
                    if item.alert_id == alert_id:
                        updated = item.model_copy(
                            update={"acknowledged": acknowledged}
                        )
                        entries[idx] = updated
                        self._flush_to_disk()
                        return updated
            return None

    def get_subscription(self) -> AlertSubscriptionRecord:
        """Return current user email subscription & threshold settings."""
        with self._lock:
            if self._snapshot.subscription is None:
                return AlertSubscriptionRecord(
                    updated_at=datetime.now(timezone.utc)
                )
            return self._snapshot.subscription

    def save_subscription(
        self, subscription: AlertSubscriptionRecord
    ) -> AlertSubscriptionRecord:
        """Persist email subscription and alert threshold preferences."""
        with self._lock:
            self._snapshot.subscription = subscription
            self._flush_to_disk()
            return subscription

    def record_crop_assessment(
        self,
        profile: FarmProfile,
        assessment: CropRiskAssessmentResponse,
    ) -> list[AlertRecord]:
        """Persist crop dew & frost history records and trigger deduplicated alerts."""
        history_items, candidate_alerts = _build_crop_history_and_alerts(
            profile, assessment
        )
        for item in history_items:
            self.append_risk_history(item)
        created_alerts: list[AlertRecord] = []
        for alert in candidate_alerts:
            saved = self.append_alert(alert)
            if saved is not None:
                created_alerts.append(saved)
        return created_alerts

    def record_indoor_assessment(
        self,
        location_label: str,
        assessment: IndoorRiskAssessmentResponse,
    ) -> list[AlertRecord]:
        """Persist indoor condensation & mould-conducive history and deduplicated alerts."""
        history_items, candidate_alerts = _build_indoor_history_and_alerts(
            location_label, assessment
        )
        for item in history_items:
            self.append_risk_history(item)
        created_alerts: list[AlertRecord] = []
        for alert in candidate_alerts:
            saved = self.append_alert(alert)
            if saved is not None:
                created_alerts.append(saved)
        return created_alerts


class DynamoDBTableProtocol(Protocol):
    """Minimal boto3 DynamoDB Table protocol for strict typing and unit tests."""

    def put_item(self, **kwargs: Any) -> dict[str, Any]: ...

    def get_item(self, **kwargs: Any) -> dict[str, Any]: ...

    def query(self, **kwargs: Any) -> dict[str, Any]: ...

    def scan(self, **kwargs: Any) -> dict[str, Any]: ...


def _to_dynamo_compat(obj: Any) -> Any:
    """Recursively convert floats to Decimal for DynamoDB compatibility."""
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: _to_dynamo_compat(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_dynamo_compat(v) for v in obj]
    return obj


def _from_dynamo_compat(obj: Any) -> Any:
    """Recursively convert Decimal back to int/float for Pydantic validation."""
    if isinstance(obj, Decimal):
        if obj == obj.to_integral_value():
            return int(obj)
        return float(obj)
    if isinstance(obj, dict):
        return {k: _from_dynamo_compat(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_from_dynamo_compat(v) for v in obj]
    return obj


class DynamoDBService:
    """AWS DynamoDB persistence adapter matching Blueprint Section 10.3."""

    def __init__(
        self,
        *,
        profiles_table_name: str,
        history_table_name: str,
        alerts_table_name: str | None = None,
        profiles_table: DynamoDBTableProtocol | None = None,
        history_table: DynamoDBTableProtocol | None = None,
        alerts_table: DynamoDBTableProtocol | None = None,
    ) -> None:
        self.profiles_table_name = profiles_table_name
        self.history_table_name = history_table_name
        self.alerts_table_name = alerts_table_name or history_table_name
        self._profiles_table = profiles_table
        self._history_table = history_table
        self._alerts_table = alerts_table

    def _get_table(self, kind: Literal["profiles", "history", "alerts"]) -> DynamoDBTableProtocol:
        cached = (
            self._profiles_table
            if kind == "profiles"
            else self._history_table
            if kind == "history"
            else self._alerts_table
        )
        if cached is not None:
            return cached

        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise DatabaseServiceError(
                "boto3 is required when running with DynamoDB persistence.",
                code="BOTO3_MISSING",
                status_code=500,
            ) from exc

        resource = boto3.resource("dynamodb")
        table_name = (
            self.profiles_table_name
            if kind == "profiles"
            else self.history_table_name
            if kind == "history"
            else self.alerts_table_name
        )
        table: DynamoDBTableProtocol = resource.Table(table_name)
        if kind == "profiles":
            self._profiles_table = table
        elif kind == "history":
            self._history_table = table
        else:
            self._alerts_table = table
        return table

    def save_profile(self, profile: StoredProfile) -> StoredProfileEnvelope:
        profile_type: Literal["farm", "indoor"] = (
            "farm" if isinstance(profile, FarmProfile) else "indoor"
        )
        envelope = StoredProfileEnvelope(
            profile_type=profile_type,
            profile=profile,
        )
        item = _to_dynamo_compat(envelope.model_dump(mode="json"))
        item["profile_id"] = profile.profile_id
        try:
            self._get_table("profiles").put_item(Item=item)
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB save_profile failed: {exc}",
                code="DYNAMODB_WRITE_ERROR",
                status_code=502,
            ) from exc
        return envelope

    def get_profile(self, profile_id: str) -> StoredProfileEnvelope | None:
        try:
            resp = self._get_table("profiles").get_item(
                Key={"profile_id": profile_id}
            )
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB get_profile failed: {exc}",
                code="DYNAMODB_READ_ERROR",
                status_code=502,
            ) from exc

        raw_item = resp.get("Item")
        if not raw_item:
            return None
        clean = _from_dynamo_compat(raw_item)
        return StoredProfileEnvelope.model_validate(
            {
                "profile_type": clean["profile_type"],
                "profile": clean["profile"],
            }
        )

    def list_profiles(self) -> list[StoredProfileEnvelope]:
        try:
            resp = self._get_table("profiles").scan(Limit=100)
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB list_profiles failed: {exc}",
                code="DYNAMODB_READ_ERROR",
                status_code=502,
            ) from exc

        items = resp.get("Items", [])
        results: list[StoredProfileEnvelope] = []
        for raw_item in items:
            clean = _from_dynamo_compat(raw_item)
            results.append(
                StoredProfileEnvelope.model_validate(
                    {
                        "profile_type": clean["profile_type"],
                        "profile": clean["profile"],
                    }
                )
            )
        return results

    def append_risk_history(self, record: RiskHistoryRecord) -> RiskHistoryRecord:
        item = _to_dynamo_compat(record.model_dump(mode="json"))
        item["timestamp_sk"] = f"HISTORY#{record.timestamp.isoformat()}#{record.risk_type}"
        try:
            self._get_table("history").put_item(Item=item)
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB append_risk_history failed: {exc}",
                code="DYNAMODB_WRITE_ERROR",
                status_code=502,
            ) from exc
        return record

    def _query_by_prefix(
        self,
        table_kind: Literal["history", "alerts"],
        profile_id: str,
        prefix: str,
        limit: int,
    ) -> list[dict[str, Any]]:
        try:
            from boto3.dynamodb.conditions import Key  # type: ignore[import-not-found]

            key_expr = Key("profile_id").eq(profile_id) & Key("timestamp_sk").begins_with(
                prefix
            )
            resp = self._get_table(table_kind).query(
                KeyConditionExpression=key_expr,
                ScanIndexForward=False,
                Limit=limit,
            )
        except ImportError:
            resp = self._get_table(table_kind).query(
                profile_id=profile_id,
                prefix=prefix,
                limit=limit,
            )
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB query ({prefix}) failed: {exc}",
                code="DYNAMODB_READ_ERROR",
                status_code=502,
            ) from exc

        raw_items = resp.get("Items", [])
        return list(raw_items) if isinstance(raw_items, list) else []

    def get_risk_history(
        self,
        profile_id: str,
        *,
        limit: int = 50,
    ) -> list[RiskHistoryRecord]:
        items = self._query_by_prefix(
            "history",
            profile_id,
            "HISTORY#",
            max(1, min(200, limit)),
        )
        records: list[RiskHistoryRecord] = []
        for raw_item in items:
            clean = _from_dynamo_compat(raw_item)
            clean.pop("timestamp_sk", None)
            records.append(RiskHistoryRecord.model_validate(clean))
        return records

    def append_alert(self, alert: AlertRecord) -> AlertRecord | None:
        existing_alerts = self.get_alerts(alert.profile_id, limit=25)
        for existing in existing_alerts:
            if existing.alert_id == alert.alert_id:
                return None
            if (
                existing.category == alert.category
                and existing.severity == alert.severity
                and abs(alert.timestamp - existing.timestamp) < ALERT_DEDUP_WINDOW
            ):
                return None

        item = _to_dynamo_compat(alert.model_dump(mode="json"))
        item["timestamp_sk"] = f"ALERT#{alert.timestamp.isoformat()}#{alert.alert_id}"
        try:
            self._get_table("alerts").put_item(Item=item)
        except DatabaseServiceError:
            raise
        except Exception as exc:
            raise DatabaseServiceError(
                f"DynamoDB append_alert failed: {exc}",
                code="DYNAMODB_WRITE_ERROR",
                status_code=502,
            ) from exc
        return alert

    def list_all_risk_history(self, *, limit: int = 100) -> list[RiskHistoryRecord]:
        records: list[RiskHistoryRecord] = []
        for env in self.list_profiles():
            records.extend(self.get_risk_history(env.profile.profile_id, limit=25))
        records.sort(key=lambda r: r.timestamp, reverse=True)
        return records[: max(1, min(200, limit))]

    def list_all_alerts(self, *, limit: int = 100) -> list[AlertRecord]:
        alerts: list[AlertRecord] = []
        for env in self.list_profiles():
            alerts.extend(self.get_alerts(env.profile.profile_id, limit=25))
        alerts.sort(key=lambda a: a.timestamp, reverse=True)
        return alerts[: max(1, min(200, limit))]

    def acknowledge_alert(
        self,
        alert_id: str,
        *,
        acknowledged: bool = True,
    ) -> AlertRecord | None:
        for alert in self.list_all_alerts(limit=100):
            if alert.alert_id == alert_id:
                updated = alert.model_copy(update={"acknowledged": acknowledged})
                item = _to_dynamo_compat(updated.model_dump(mode="json"))
                item["timestamp_sk"] = (
                    f"ALERT#{updated.timestamp.isoformat()}#{updated.alert_id}"
                )
                self._get_table("alerts").put_item(Item=item)
                return updated
        return None

    def get_subscription(self) -> AlertSubscriptionRecord:
        return AlertSubscriptionRecord(updated_at=datetime.now(timezone.utc))

    def save_subscription(
        self, subscription: AlertSubscriptionRecord
    ) -> AlertSubscriptionRecord:
        return subscription

    def get_alerts(
        self,
        profile_id: str,
        *,
        limit: int = 50,
    ) -> list[AlertRecord]:
        items = self._query_by_prefix(
            "alerts",
            profile_id,
            "ALERT#",
            max(1, min(100, limit)),
        )
        alerts: list[AlertRecord] = []
        for raw_item in items:
            clean = _from_dynamo_compat(raw_item)
            clean.pop("timestamp_sk", None)
            alerts.append(AlertRecord.model_validate(clean))
        return alerts

    def record_crop_assessment(
        self,
        profile: FarmProfile,
        assessment: CropRiskAssessmentResponse,
    ) -> list[AlertRecord]:
        history_items, candidate_alerts = _build_crop_history_and_alerts(
            profile, assessment
        )
        for item in history_items:
            self.append_risk_history(item)
        created_alerts: list[AlertRecord] = []
        for alert in candidate_alerts:
            saved = self.append_alert(alert)
            if saved is not None:
                created_alerts.append(saved)
        return created_alerts

    def record_indoor_assessment(
        self,
        location_label: str,
        assessment: IndoorRiskAssessmentResponse,
    ) -> list[AlertRecord]:
        history_items, candidate_alerts = _build_indoor_history_and_alerts(
            location_label, assessment
        )
        for item in history_items:
            self.append_risk_history(item)
        created_alerts: list[AlertRecord] = []
        for alert in candidate_alerts:
            saved = self.append_alert(alert)
            if saved is not None:
                created_alerts.append(saved)
        return created_alerts


def get_farm_profile_stub(profile_id: str) -> FarmProfile | None:
    """Backward-compatible helper reading from the default local store."""
    store = LocalDatabaseService()
    envelope = store.get_profile(profile_id)
    if envelope is not None and isinstance(envelope.profile, FarmProfile):
        return envelope.profile
    return None


def save_risk_history_stub(record: RiskHistoryRecord) -> None:
    """Backward-compatible helper writing to the default local store."""
    store = LocalDatabaseService()
    store.append_risk_history(record)


def dump_json_safe(data: object) -> str:
    """Serialize helper for debug/logging without mutating Pydantic models."""
    return json.dumps(data, default=str)
