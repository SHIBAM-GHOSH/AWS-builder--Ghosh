"""Completed-recipe retrieval endpoint."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.routes.session_routes import get_dynamodb_service, get_s3_service
from app.schemas.recipe import RecipeResponse
from app.schemas.session import SessionStatus
from app.services.dynamodb_service import DynamoDBService, SessionNotFoundError
from app.services.recipe_service import RecipeService
from app.services.s3_service import S3Service

router = APIRouter(prefix="/sessions", tags=["recipes"])


@lru_cache(maxsize=1)
def _cached_recipe_service() -> RecipeService:
    return RecipeService(get_dynamodb_service(), get_s3_service())


def get_recipe_service() -> RecipeService:
    return _cached_recipe_service()


@router.get("/{session_id}/recipe", response_model=RecipeResponse)
def get_recipe(
    session_id: str,
    settings: Settings = Depends(get_settings),
    service: RecipeService = Depends(get_recipe_service),
) -> RecipeResponse:
    """Return a completed recipe and a short-lived source-video read URL."""
    try:
        session = service.dynamodb.get_session(session_id)
    except SessionNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.") from error

    if session.get("status") != SessionStatus.COMPLETED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Recipe processing has not completed.",
        )

    try:
        recipe = service.get_final_recipe(session_id)
        video_url = service.s3.create_source_download_url(session_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Recipe processing has not completed.",
        ) from error

    return RecipeResponse(
        sessionId=session_id,
        status=SessionStatus.COMPLETED.value,
        videoUrl=video_url,
        recipe=recipe,
    )
