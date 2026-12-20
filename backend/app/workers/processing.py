"""Event-driven processing handlers; invoked by EventBridge after deployment."""

from __future__ import annotations

from typing import Any

from app.agents.recipe_agent import RecipeAgent
from app.config import get_settings
from app.schemas.session import SessionStatus
from app.services.dynamodb_service import DynamoDBService
from app.services.pegasus_service import PegasusService
from app.services.recipe_service import RecipeService
from app.services.s3_service import S3Service
from app.services.transcribe_service import TranscribeService


def _services() -> tuple[DynamoDBService, S3Service]:
    settings = get_settings()
    return DynamoDBService(settings), S3Service(settings)


def start_processing(event: dict[str, Any], _context: Any) -> None:
    """Start Transcribe and preserve Pegasus observations for the completion handler."""
    session_id = event["detail"]["sessionId"]
    settings = get_settings()
    dynamodb, s3 = _services()
    session = dynamodb.get_session(session_id)
    dynamodb.update_status(session_id, SessionStatus.ANALYZING, progress=20)
    video_url = s3.create_source_download_url(session_id, expires_in_seconds=3_600)
    observations = PegasusService(settings).analyze_video(video_url)
    s3.save_artifact(f"sessions/{session_id}/analysis/pegasus.json", observations)
    dynamodb.update_status(session_id, SessionStatus.TRANSCRIBING, progress=40)
    TranscribeService(settings, s3).start_job(session_id, session["spokenLanguage"])


def finish_processing(event: dict[str, Any], _context: Any) -> None:
    """Build, validate, and save a recipe after a Transcribe completion event."""
    job_name = event["detail"]["TranscriptionJobName"]
    if not job_name.startswith("andaaz-se-") or not job_name.endswith("-transcript"):
        return
    session_id = job_name.removeprefix("andaaz-se-").removesuffix("-transcript")
    settings = get_settings()
    dynamodb, s3 = _services()
    dynamodb.update_status(session_id, SessionStatus.ALIGNING, progress=60)
    transcript = TranscribeService(settings, s3).completed_transcript(session_id)
    observations = s3.load_artifact(f"sessions/{session_id}/analysis/pegasus.json")
    observation_items = observations.get("segments", observations.get("data", []))
    dynamodb.update_status(session_id, SessionStatus.GENERATING, progress=75)
    recipe = RecipeAgent(settings).generate(transcript, observation_items)
    dynamodb.update_status(session_id, SessionStatus.VALIDATING, progress=90)
    RecipeService(dynamodb, s3).save_final_recipe(session_id, recipe)
