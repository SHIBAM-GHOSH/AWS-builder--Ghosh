from __future__ import annotations

from functools import lru_cache
from uuid import uuid4

from botocore.exceptions import BotoCoreError, ClientError

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.schemas.session import (
    CreateSessionRequest,
    SessionResponse,
    SessionStatus,
    UploadUrlResponse,
)
from app.services.dynamodb_service import (
    DynamoDBService,
    SessionNotFoundError,
)
from app.services.eventbridge_service import EventBridgeService
from app.services.s3_service import S3Service

router = APIRouter(prefix="/sessions", tags=["sessions"])


@lru_cache(maxsize=1)
def _cached_dynamodb_service() -> DynamoDBService:
    return DynamoDBService(get_settings())


@lru_cache(maxsize=1)
def _cached_s3_service() -> S3Service:
    return S3Service(get_settings())


@lru_cache(maxsize=1)
def _cached_eventbridge_service() -> EventBridgeService:
    return EventBridgeService(get_settings())


def get_dynamodb_service() -> DynamoDBService:
    return _cached_dynamodb_service()


def get_s3_service() -> S3Service:
    return _cached_s3_service()


def get_eventbridge_service() -> EventBridgeService:
    return _cached_eventbridge_service()


def session_response(session: dict) -> SessionResponse:
    """Convert a DynamoDB session item to the public frontend response."""
    return SessionResponse.model_validate(session)


@router.post(
    "",
    response_model=SessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_session(
    request: CreateSessionRequest,
    settings: Settings = Depends(get_settings),
    dynamodb: DynamoDBService = Depends(get_dynamodb_service),
) -> SessionResponse:
    """Create metadata for a new cooking-video processing session."""

    maximum_bytes = settings.max_upload_mb * 1_000_000

    if request.file_size > maximum_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Video must be {settings.max_upload_mb} MB or smaller.",
        )

    if not request.file_name.lower().endswith(".mp4"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only MP4 video files are supported.",
        )

    session_id = uuid4().hex
    session = dynamodb.create_session(session_id, request)

    return session_response(session)


@router.post(
    "/{session_id}/upload-url",
    response_model=UploadUrlResponse,
)
def create_upload_url(
    session_id: str,
    dynamodb: DynamoDBService = Depends(get_dynamodb_service),
    s3: S3Service = Depends(get_s3_service),
) -> UploadUrlResponse:
    """Return a short-lived private S3 upload URL for the session video."""

    try:
        session = dynamodb.get_session(session_id)
    except SessionNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        ) from error

    if session["status"] not in {
        SessionStatus.CREATED.value,
        SessionStatus.UPLOADING.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This session cannot accept another upload.",
        )

    dynamodb.update_status(
        session_id,
        SessionStatus.UPLOADING,
        progress=0,
        activity={
            "id": "upload-started",
            "message": "Upload link created.",
            "status": "COMPLETED",
        },
    )

    return UploadUrlResponse.model_validate(
        s3.create_source_upload_target(session_id)
    )


@router.post(
    "/{session_id}/process",
    response_model=SessionResponse,
)
def start_processing(
    session_id: str,
    dynamodb: DynamoDBService = Depends(get_dynamodb_service),
    s3: S3Service = Depends(get_s3_service),
    eventbridge: EventBridgeService = Depends(get_eventbridge_service),
) -> SessionResponse:
    """Confirm upload completion and publish a ProcessingRequested event."""

    try:
        dynamodb.get_session(session_id)
    except SessionNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        ) from error

    if not s3.source_video_exists(session_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Video upload has not completed yet.",
        )

    session = dynamodb.update_status(
        session_id,
        SessionStatus.TRANSCRIBING,
        progress=5,
        activity={
            "id": "processing-queued",
            "message": "Video received and queued for transcription.",
            "status": "COMPLETED",
        },
    )
    try:
        eventbridge.publish_processing_requested(session_id)
    except (RuntimeError, BotoCoreError, ClientError) as error:
        dynamodb.update_status(
            session_id,
            SessionStatus.FAILED,
            error_message="Processing could not be queued. Please retry.",
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Processing could not be queued. Please retry.",
        ) from error

    return session_response(session)


@router.get(
    "/{session_id}",
    response_model=SessionResponse,
)
def get_session_status(
    session_id: str,
    dynamodb: DynamoDBService = Depends(get_dynamodb_service),
) -> SessionResponse:
    """Return public processing status for one session."""

    try:
        session = dynamodb.get_session(session_id)
    except SessionNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        ) from error

    return session_response(session)
