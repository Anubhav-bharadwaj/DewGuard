"""CLI bridge exposing LocalDatabaseService and subscription actions for Next.js routes."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from pydantic import ValidationError

from backend.services.database_service import (
    DatabaseServiceError,
    LocalDatabaseService,
)
from backend.services.notification_service import (
    NotificationServiceError,
    SnsAlertNotifier,
)
from backend.shared.schemas import FarmProfile, IndoorPropertyProfile


def _default_storage_path() -> Path:
    return Path(__file__).resolve().parent.parent / ".data" / "dewguard_store.json"


def main() -> int:
    raw = sys.stdin.read()
    try:
        req = json.loads(raw) if raw.strip() else {}
        action = str(req.get("action", ""))
        db = LocalDatabaseService(storage_path=_default_storage_path())

        if action == "list_profiles":
            items = db.list_profiles()
            sys.stdout.write(
                json.dumps(
                    {"count": len(items), "profiles": [i.model_dump(mode="json") for i in items]}
                )
            )
            return 0

        if action == "save_profile":
            candidate = req.get("profile")
            if not isinstance(candidate, dict):
                raise ValueError("'profile' object is required.")
            if "rooms" in candidate:
                env = db.save_profile(IndoorPropertyProfile.model_validate(candidate))
            else:
                env = db.save_profile(FarmProfile.model_validate(candidate))
            sys.stdout.write(env.model_dump_json())
            return 0

        if action == "get_profile":
            pid = str(req.get("profile_id", ""))
            env_opt = db.get_profile(pid)
            if env_opt is None:
                sys.stderr.write(json.dumps({"error": f"Profile '{pid}' not found.", "code": "PROFILE_NOT_FOUND"}))
                return 2
            sys.stdout.write(env_opt.model_dump_json())
            return 0

        if action == "get_risk_history":
            raw_pid = req.get("profile_id")
            limit = int(req.get("limit", 100))
            recs = (
                db.get_risk_history(str(raw_pid), limit=limit)
                if raw_pid
                else db.list_all_risk_history(limit=limit)
            )
            sys.stdout.write(
                json.dumps(
                    {
                        "profile_id": str(raw_pid or "all"),
                        "count": len(recs),
                        "records": [r.model_dump(mode="json") for r in recs],
                    }
                )
            )
            return 0

        if action == "get_alerts":
            raw_alert_pid = req.get("profile_id")
            limit = int(req.get("limit", 100))
            alerts = (
                db.get_alerts(str(raw_alert_pid), limit=limit)
                if raw_alert_pid
                else db.list_all_alerts(limit=limit)
            )
            sys.stdout.write(
                json.dumps(
                    {
                        "profile_id": str(raw_alert_pid or "all"),
                        "count": len(alerts),
                        "alerts": [a.model_dump(mode="json") for a in alerts],
                    }
                )
            )
            return 0

        if action == "acknowledge_alert":
            alert_id = str(req.get("alert_id", ""))
            acknowledged = bool(req.get("acknowledged", True))
            updated = db.acknowledge_alert(alert_id, acknowledged=acknowledged)
            if updated is None:
                sys.stderr.write(json.dumps({"error": f"Alert '{alert_id}' not found."}))
                return 2
            sys.stdout.write(updated.model_dump_json())
            return 0

        if action == "get_subscription":
            sub = db.get_subscription()
            sys.stdout.write(sub.model_dump_json())
            return 0

        if action == "update_subscription":
            sub_action = str(req.get("sub_action", ""))
            notifier = SnsAlertNotifier()
            current = db.get_subscription()
            if sub_action == "subscribe":
                email = str(req.get("email", ""))
                threshold = float(req.get("indoor_rh_threshold_pct", 70.0))
                next_sub = notifier.subscribe_email(
                    email,
                    indoor_rh_threshold_pct=threshold,
                )
            elif sub_action == "confirm":
                next_sub = current.model_copy(
                    update={
                        "status": "confirmed",
                        "updated_at": datetime.now(timezone.utc),
                    }
                )
            elif sub_action == "unsubscribe":
                next_sub = notifier.unsubscribe_email(current)
            else:
                raise ValueError(f"Unsupported subscription action: {sub_action}")

            saved_sub = db.save_subscription(next_sub)
            sys.stdout.write(saved_sub.model_dump_json())
            return 0

        raise ValueError(f"Unsupported cli_bridge action: {action}")
    except (ValueError, ValidationError, DatabaseServiceError, NotificationServiceError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
