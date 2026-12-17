"""SNS alert notification and subscription management for DewGuard AWS deployment."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any, Protocol

from backend.shared.schemas import AlertRecord, AlertSubscriptionRecord


class SnsClientProtocol(Protocol):
    """Minimal boto3 SNS client protocol for strict typing and test mocking."""

    def publish(self, **kwargs: Any) -> dict[str, Any]: ...

    def subscribe(self, **kwargs: Any) -> dict[str, Any]: ...

    def unsubscribe(self, **kwargs: Any) -> dict[str, Any]: ...


class NotificationServiceError(Exception):
    """Raised when publishing an alert or updating an SNS subscription fails."""


class SnsAlertNotifier:
    """Publishes confirmed high/critical alerts and manages SNS email subscriptions."""

    def __init__(
        self,
        *,
        topic_arn: str | None = None,
        sns_client: SnsClientProtocol | None = None,
    ) -> None:
        self.topic_arn = (
            topic_arn
            if topic_arn is not None
            else os.environ.get("DEWGUARD_SNS_TOPIC_ARN")
        )
        self._client = sns_client

    def _get_client(self) -> SnsClientProtocol:
        if self._client is not None:
            return self._client
        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise NotificationServiceError(
                "boto3 is required to communicate with AWS SNS."
            ) from exc
        self._client = boto3.client("sns")
        return self._client

    def publish_alert(self, alert: AlertRecord) -> str | None:
        """Publish an alert to SNS if topic_arn is configured; returns MessageId or None."""
        if not self.topic_arn:
            return None

        subject = f"[DewGuard {alert.severity.upper()}] {alert.title}"[:100]
        message_body = json.dumps(
            {
                "alert_id": alert.alert_id,
                "profile_id": alert.profile_id,
                "module": alert.module,
                "category": alert.category,
                "severity": alert.severity,
                "location_name": alert.location_name,
                "timestamp": alert.timestamp.isoformat(),
                "description": alert.description,
                "recommended_action": alert.recommended_action,
                "source": alert.source,
            },
            indent=2,
        )

        try:
            client = self._get_client()
            resp = client.publish(
                TopicArn=self.topic_arn,
                Subject=subject,
                Message=message_body,
            )
            msg_id = resp.get("MessageId")
            return str(msg_id) if msg_id is not None else None
        except Exception as exc:
            raise NotificationServiceError(
                f"Failed to publish alert '{alert.alert_id}' to SNS: {exc}"
            ) from exc

    def subscribe_email(
        self,
        email: str,
        *,
        indoor_rh_threshold_pct: float = 70.0,
    ) -> AlertSubscriptionRecord:
        """Opt in an email address to DewGuardAlerts SNS topic (pending AWS confirmation)."""
        cleaned = email.strip()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise NotificationServiceError("Please provide a valid email address.")

        if not self.topic_arn:
            return AlertSubscriptionRecord(
                email=cleaned,
                status="pending_confirmation",
                subscription_arn=None,
                indoor_rh_threshold_pct=indoor_rh_threshold_pct,
                updated_at=datetime.now(timezone.utc),
            )

        try:
            client = self._get_client()
            resp = client.subscribe(
                TopicArn=self.topic_arn,
                Protocol="email",
                Endpoint=cleaned,
                ReturnSubscriptionArn=True,
            )
            sub_arn = resp.get("SubscriptionArn")
            is_pending = not sub_arn or str(sub_arn).lower() == "pending confirmation"
            return AlertSubscriptionRecord(
                email=cleaned,
                status="pending_confirmation" if is_pending else "confirmed",
                subscription_arn=None if is_pending else str(sub_arn),
                indoor_rh_threshold_pct=indoor_rh_threshold_pct,
                updated_at=datetime.now(timezone.utc),
            )
        except Exception as exc:
            raise NotificationServiceError(
                f"Failed to subscribe '{cleaned}' to SNS: {exc}"
            ) from exc

    def unsubscribe_email(
        self,
        current: AlertSubscriptionRecord,
    ) -> AlertSubscriptionRecord:
        """Unsubscribe from SNS when a SubscriptionArn exists, or mark local state unsubscribed."""
        if (
            self.topic_arn
            and current.subscription_arn
            and current.subscription_arn.startswith("arn:aws:sns:")
        ):
            try:
                client = self._get_client()
                client.unsubscribe(SubscriptionArn=current.subscription_arn)
            except Exception as exc:
                raise NotificationServiceError(
                    f"Failed to unsubscribe from SNS: {exc}"
                ) from exc

        return AlertSubscriptionRecord(
            email=current.email,
            status="unsubscribed",
            subscription_arn=None,
            notify_severities=current.notify_severities,
            indoor_rh_threshold_pct=current.indoor_rh_threshold_pct,
            updated_at=datetime.now(timezone.utc),
        )
