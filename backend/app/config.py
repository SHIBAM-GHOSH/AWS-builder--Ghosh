"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, HttpUrl, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the Andaaz Se backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Andaaz Se API"
    environment: Literal["local", "development", "staging", "production"] = "local"
    aws_region: str = "eu-west-2"

    # Configure these before enabling AWS-connected routes.
    source_video_bucket: str | None = None
    artifact_bucket: str | None = None
    sessions_table: str | None = None
    event_bus_name: str | None = None
    twelvelabs_api_key: str | None = None
    twelvelabs_base_url: HttpUrl = HttpUrl("https://api.twelvelabs.io/v1.3")
    bedrock_model_id: str = "eu.amazon.nova-2-lite-v1:0"

    max_upload_mb: int = Field(default=100, ge=1, le=5_000)
    max_video_seconds: int = Field(default=600, ge=1, le=14_400)
    upload_url_expiry_seconds: int = Field(default=900, ge=60, le=3_600)

    allowed_frontend_origins: str = "http://localhost:5173"

    @field_validator("allowed_frontend_origins", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: object) -> object:
        """Accept comma-separated ALLOWED_FRONTEND_ORIGINS values."""
        if not isinstance(value, str):
            raise ValueError("ALLOWED_FRONTEND_ORIGINS must be comma-separated URLs.")
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins:
            raise ValueError("At least one frontend origin is required.")
        for origin in origins:
            HttpUrl(origin)
        return ",".join(origins)

    @property
    def cors_origins(self) -> list[str]:
        """Return validated origins in the format required by FastAPI CORS."""
        return [origin.rstrip("/") for origin in self.allowed_frontend_origins.split(",")]


@lru_cache
def get_settings() -> Settings:
    """Return one settings instance per running process."""
    return Settings()
