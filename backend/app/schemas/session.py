from __future__ import annotations

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SessionStatus(StrEnum):
    CREATED = "CREATED"
    UPLOADING = "UPLOADING"
    TRANSCRIBING = "TRANSCRIBING"
    ANALYZING = "ANALYZING"
    ALIGNING = "ALIGNING"
    GENERATING = "GENERATING"
    VALIDATING = "VALIDATING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class CreateSessionRequest(BaseModel):
    """Metadata validated before a video receives an upload URL."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    recipe_name: str = Field(
        ...,
        alias="recipeName",
        min_length=1,
        max_length=160,
    )
    cook_name: str = Field(
        ...,
        alias="cookName",
        min_length=1,
        max_length=120,
    )
    spoken_language: Literal["auto", "en", "hi"] = Field(
        default="auto",
        alias="spokenLanguage",
    )
    output_language: Literal["en", "hi"] = Field(
        default="en",
        alias="outputLanguage",
    )
    file_name: str = Field(
        ...,
        alias="fileName",
        min_length=1,
        max_length=255,
    )
    content_type: Literal["video/mp4"] = Field(alias="contentType")
    file_size: int = Field(
        ...,
        alias="fileSize",
        gt=0,
    )


class Activity(BaseModel):
    """A public, safe-to-display processing activity."""

    model_config = ConfigDict(str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=128)
    message: str = Field(min_length=1, max_length=500)
    status: str | None = Field(default=None, max_length=50)
    tool: str | None = Field(default=None, max_length=100)
    timestamp: str | None = Field(default=None, max_length=64)


class SessionResponse(BaseModel):
    """Status response expected by the existing frontend."""

    model_config = ConfigDict(populate_by_name=True)

    session_id: str = Field(
        ...,
        alias="sessionId",
        pattern=r"^[A-Za-z0-9_-]{1,128}$",
    )
    status: SessionStatus
    progress: float | None = Field(default=None, ge=0, le=100)
    activities: list[Activity] = Field(default_factory=list)
    error: str | None = Field(default=None, max_length=500)
    recipe_name: str | None = Field(default=None, alias="recipeName", max_length=160)
    thumbnail_url: str | None = Field(default=None, alias="thumbnailUrl", max_length=2_048)


class UploadUrlResponse(BaseModel):
    """A short-lived S3 destination for one source MP4."""

    model_config = ConfigDict(populate_by_name=True)

    method: Literal["PUT"] = "PUT"
    upload_url: str = Field(..., alias="uploadUrl", min_length=1)
    headers: dict[str, str] = Field(default_factory=dict)