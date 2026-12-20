"""Amazon Transcribe adapter. No job is started until its methods are called."""

from __future__ import annotations

from typing import Any
import json
from urllib.request import urlopen

import boto3

from app.config import Settings
from app.services.s3_service import S3Service


class TranscribeService:
    """Starts and reads batch transcription jobs for session videos."""

    def __init__(self, settings: Settings, s3: S3Service) -> None:
        if not settings.artifact_bucket:
            raise RuntimeError("ARTIFACT_BUCKET must be configured.")
        self.client = boto3.client("transcribe", region_name=settings.aws_region)
        self.s3 = s3
        self.artifact_bucket = settings.artifact_bucket

    @staticmethod
    def job_name(session_id: str) -> str:
        return f"andaaz-se-{session_id}-transcript"

    def start_job(self, session_id: str, spoken_language: str) -> str:
        """Start a batch job using the private source-video S3 URI."""
        kwargs: dict[str, Any] = {
            "TranscriptionJobName": self.job_name(session_id),
            "Media": {
                "MediaFileUri": (
                    f"s3://{self.s3.source_video_bucket}/{self.s3.source_video_key(session_id)}"
                )
            },
            "MediaFormat": "mp4",
            "OutputBucketName": self.artifact_bucket,
            "OutputKey": f"sessions/{session_id}/transcript/",
        }
        if spoken_language == "auto":
            kwargs["IdentifyLanguage"] = True
            kwargs["LanguageOptions"] = ["en-IN", "hi-IN"]
        else:
            kwargs["LanguageCode"] = "hi-IN" if spoken_language == "hi" else "en-IN"
        self.client.start_transcription_job(**kwargs)
        return self.job_name(session_id)

    def completed_transcript(self, session_id: str) -> list[dict[str, Any]]:
        """Download a completed job's JSON and normalize timestamped words."""
        job = self.client.get_transcription_job(
            TranscriptionJobName=self.job_name(session_id)
        )["TranscriptionJob"]
        if job["TranscriptionJobStatus"] != "COMPLETED":
            raise RuntimeError("Transcription job has not completed.")
        uri = job["Transcript"]["TranscriptFileUri"]
        with urlopen(uri, timeout=30) as response:  # noqa: S310 - AWS-provided output URI
            payload = json.loads(response.read().decode("utf-8"))
        lines: list[dict[str, Any]] = []
        for index, item in enumerate(payload.get("results", {}).get("items", []), start=1):
            if item.get("type") != "pronunciation":
                continue
            alternative = item.get("alternatives", [{}])[0]
            lines.append(
                {
                    "id": f"transcript-{index}",
                    "startTime": float(item["start_time"]),
                    "endTime": float(item["end_time"]),
                    "text": alternative.get("content", ""),
                    "language": job.get("LanguageCode"),
                }
            )
        return lines
