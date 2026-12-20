from __future__ import annotations

import json
from typing import Any

import boto3

from botocore.client import BaseClient
from botocore.exceptions import ClientError

from app.config import Settings


class S3Service:
    """Handles private S3 object locations and short-lived signed URLs."""

    def __init__(self, settings: Settings) -> None:
        if not settings.source_video_bucket:
            raise RuntimeError("SOURCE_VIDEO_BUCKET must be configured.")

        self.source_video_bucket = settings.source_video_bucket
        self.artifact_bucket = settings.artifact_bucket or settings.source_video_bucket
        self.upload_url_expiry_seconds = settings.upload_url_expiry_seconds
        self.client: BaseClient = boto3.client(
            "s3",
            region_name=settings.aws_region,
        )

    @staticmethod
    def source_video_key(session_id: str) -> str:
        """Return the server-controlled S3 key for an uploaded MP4."""
        return f"sessions/{session_id}/source/video.mp4"

    @staticmethod
    def recipe_key(session_id: str) -> str:
        """Return the private S3 key for the final recipe JSON."""
        return f"sessions/{session_id}/recipe/final.json"

    def create_source_upload_target(self, session_id: str) -> dict[str, Any]:
        """
        Create a signed PUT URL for exactly one session-owned MP4 object.

        S3 bucket default encryption should be enabled. Do not expose bucket
        credentials to the frontend.
        """
        key = self.source_video_key(session_id)

        upload_url = self.client.generate_presigned_url(
            ClientMethod="put_object",
            Params={
                "Bucket": self.source_video_bucket,
                "Key": key,
                "ContentType": "video/mp4",
            },
            ExpiresIn=self.upload_url_expiry_seconds,
            HttpMethod="PUT",
        )

        return {
            "method": "PUT",
            "uploadUrl": upload_url,
            "headers": {"Content-Type": "video/mp4"},
        }

    def create_source_download_url(
        self,
        session_id: str,
        expires_in_seconds: int = 900,
    ) -> str:
        """Create a short-lived read URL for authorized video playback."""
        return self.client.generate_presigned_url(
            ClientMethod="get_object",
            Params={
                "Bucket": self.source_video_bucket,
                "Key": self.source_video_key(session_id),
            },
            ExpiresIn=expires_in_seconds,
            HttpMethod="GET",
        )

    def source_video_exists(self, session_id: str) -> bool:
        """Return whether the expected source video object exists."""
        try:
            self.client.head_object(
                Bucket=self.source_video_bucket,
                Key=self.source_video_key(session_id),
            )
            return True
        except ClientError as error:
            status_code = error.response.get("ResponseMetadata", {}).get("HTTPStatusCode")
            if status_code == 404:
                return False
            raise

    def save_recipe(self, session_id: str, recipe: dict[str, Any]) -> str:
        """Store validated recipe JSON privately and return its S3 key."""
        key = self.recipe_key(session_id)
        self.client.put_object(
            Bucket=self.artifact_bucket,
            Key=key,
            Body=json.dumps(recipe, ensure_ascii=False).encode("utf-8"),
            ContentType="application/json",
        )
        return key

    def load_recipe(self, recipe_key: str) -> dict[str, Any]:
        """Load a private recipe JSON document after authorization is complete."""
        response = self.client.get_object(
            Bucket=self.artifact_bucket,
            Key=recipe_key,
        )
        return json.loads(response["Body"].read().decode("utf-8"))

    def save_artifact(self, key: str, document: dict[str, Any]) -> None:
        self.client.put_object(
            Bucket=self.artifact_bucket,
            Key=key,
            Body=json.dumps(document, ensure_ascii=False).encode("utf-8"),
            ContentType="application/json",
        )

    def load_artifact(self, key: str) -> dict[str, Any]:
        response = self.client.get_object(Bucket=self.artifact_bucket, Key=key)
        return json.loads(response["Body"].read().decode("utf-8"))
