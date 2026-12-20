from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import boto3
from botocore.exceptions import ClientError

from app.config import Settings
from app.schemas.session import CreateSessionRequest, SessionStatus


class SessionNotFoundError(Exception):
    """Raised when a requested session does not exist."""


class SessionConflictError(Exception):
    """Raised when a session ID already exists."""


class DynamoDBService:
    """Persists session metadata and public processing status in DynamoDB."""

    def __init__(self, settings: Settings) -> None:
        if not settings.sessions_table:
            raise RuntimeError("SESSIONS_TABLE must be configured.")

        dynamodb = boto3.resource(
            "dynamodb",
            region_name=settings.aws_region,
        )
        self.table = dynamodb.Table(settings.sessions_table)

    def create_session(
        self,
        session_id: str,
        request: CreateSessionRequest,
    ) -> dict[str, Any]:
        """Create a session only when the ID has not been used before."""

        now = datetime.now(UTC).isoformat()

        item = {
            "sessionId": session_id,
            "status": SessionStatus.CREATED.value,
            "progress": 0,
            "createdAt": now,
            "updatedAt": now,
            "recipeName": request.recipe_name,
            "cookName": request.cook_name,
            "spokenLanguage": request.spoken_language,
            "outputLanguage": request.output_language,
            "fileName": request.file_name,
            "contentType": request.content_type,
            "fileSize": request.file_size,
            "activities": [],
        }

        try:
            self.table.put_item(
                Item=item,
                ConditionExpression="attribute_not_exists(sessionId)",
            )
        except ClientError as error:
            if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
                raise SessionConflictError(session_id) from error
            raise

        return item

    def get_session(self, session_id: str) -> dict[str, Any]:
        """Return a session or raise a safe domain-specific error."""

        response = self.table.get_item(
            Key={"sessionId": session_id},
            ConsistentRead=True,
        )
        item = response.get("Item")

        if not item:
            raise SessionNotFoundError(session_id)

        return item

    def update_status(
        self,
        session_id: str,
        status: SessionStatus,
        *,
        progress: int | None = None,
        activity: dict[str, str] | None = None,
        error_message: str | None = None,
    ) -> dict[str, Any]:
        """Update processing status and optionally append a public activity."""

        updated_at = datetime.now(UTC).isoformat()
        expression_parts = [
            "#status = :status",
            "updatedAt = :updated_at",
        ]
        values: dict[str, Any] = {
            ":status": status.value,
            ":updated_at": updated_at,
        }

        if progress is not None:
            expression_parts.append("progress = :progress")
            values[":progress"] = progress

        if error_message is not None:
            expression_parts.append("error = :error")
            values[":error"] = error_message

        if activity is not None:
            expression_parts.append(
                "activities = list_append(if_not_exists(activities, :empty), :activity)"
            )
            values[":empty"] = []
            values[":activity"] = [activity]

        try:
            response = self.table.update_item(
                Key={"sessionId": session_id},
                UpdateExpression="SET " + ", ".join(expression_parts),
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues=values,
                ConditionExpression="attribute_exists(sessionId)",
                ReturnValues="ALL_NEW",
            )
        except ClientError as error:
            if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
                raise SessionNotFoundError(session_id) from error
            raise

        return response["Attributes"]

    def complete_recipe(self, session_id: str, recipe_key: str) -> dict[str, Any]:
        """Atomically mark a session complete after its recipe was saved."""
        try:
            response = self.table.update_item(
                Key={"sessionId": session_id},
                UpdateExpression=(
                    "SET #status = :status, progress = :progress, recipeKey = :recipe_key, "
                    "updatedAt = :updated_at"
                ),
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues={
                    ":status": SessionStatus.COMPLETED.value,
                    ":progress": 100,
                    ":recipe_key": recipe_key,
                    ":updated_at": datetime.now(UTC).isoformat(),
                },
                ConditionExpression="attribute_exists(sessionId)",
                ReturnValues="ALL_NEW",
            )
        except ClientError as error:
            if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
                raise SessionNotFoundError(session_id) from error
            raise
        return response["Attributes"]
