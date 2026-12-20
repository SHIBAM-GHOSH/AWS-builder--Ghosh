"""Validated recipe contracts shared by agents, services, and API routes."""

from __future__ import annotations

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Confidence(StrEnum):
    SUPPORTED = "SUPPORTED"
    PARTIAL = "PARTIAL"
    UNCERTAIN = "UNCERTAIN"
    NOT_SPECIFIED = "NOT_SPECIFIED"


class EvidenceReference(BaseModel):
    """A source item supporting one generated claim."""

    model_config = ConfigDict(str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=128)
    source: str = Field(min_length=1, max_length=32)
    start_time: float = Field(alias="startTime", ge=0)
    end_time: float = Field(alias="endTime", ge=0)
    summary: str = Field(min_length=1, max_length=1_000)
    confidence: Confidence = Confidence.NOT_SPECIFIED

    @model_validator(mode="after")
    def check_interval(self) -> "EvidenceReference":
        if self.end_time <= self.start_time:
            raise ValueError("Evidence endTime must be greater than startTime.")
        return self


class Ingredient(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=128)
    name: str = Field(min_length=1, max_length=160)
    quantity: float | str | None = None
    unit: str | None = Field(default=None, max_length=64)
    original_phrase: str | None = Field(default=None, alias="originalPhrase", max_length=300)
    confidence: Confidence = Confidence.NOT_SPECIFIED
    timestamp: float | None = Field(default=None, ge=0)


class RecipeStep(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    step_number: int = Field(alias="stepNumber", ge=1)
    title: str = Field(min_length=1, max_length=160)
    instructions: str = Field(min_length=1, max_length=2_000)
    start_time: float = Field(alias="startTime", ge=0)
    end_time: float = Field(alias="endTime", ge=0)
    original_speech: str | None = Field(default=None, alias="originalSpeech", max_length=1_000)
    visual_cue: str | None = Field(default=None, alias="visualCue", max_length=1_000)
    image_url: str | None = Field(default=None, alias="imageUrl", max_length=2_048)
    frame_timestamp: float | None = Field(default=None, alias="frameTimestamp", ge=0)
    confidence: Confidence = Confidence.NOT_SPECIFIED
    evidence: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_interval(self) -> "RecipeStep":
        if self.end_time <= self.start_time:
            raise ValueError("Step endTime must be greater than startTime.")
        return self


class TranscriptLine(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=128)
    start_time: float = Field(alias="startTime", ge=0)
    end_time: float = Field(alias="endTime", ge=0)
    text: str = Field(min_length=1, max_length=2_000)
    language: str | None = Field(default=None, max_length=32)

    @model_validator(mode="after")
    def check_interval(self) -> "TranscriptLine":
        if self.end_time <= self.start_time:
            raise ValueError("Transcript endTime must be greater than startTime.")
        return self


class UnresolvedQuestion(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    id: str = Field(min_length=1, max_length=128)
    question: str = Field(min_length=1, max_length=500)
    reason: str | None = Field(default=None, max_length=500)
    evidence: list[str] = Field(default_factory=list)
    confidence: Confidence = Confidence.UNCERTAIN


class Recipe(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=160)
    cook_name: str | None = Field(default=None, alias="cookName", max_length=120)
    description: str | None = Field(default=None, max_length=1_000)
    original_languages: list[str] = Field(default_factory=list, alias="originalLanguages")
    prep_time: str | None = Field(default=None, alias="prepTime", max_length=64)
    cook_time: str | None = Field(default=None, alias="cookTime", max_length=64)
    servings: int | str | None = None
    ingredients: list[Ingredient] = Field(default_factory=list)
    steps: list[RecipeStep] = Field(min_length=1)
    transcript: list[TranscriptLine] = Field(default_factory=list)
    unresolved_questions: list[UnresolvedQuestion] = Field(
        default_factory=list,
        alias="unresolvedQuestions",
    )
    evidence: list[EvidenceReference] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_step_order(self) -> "Recipe":
        ordered = sorted(self.steps, key=lambda step: step.step_number)
        if [step.step_number for step in ordered] != list(range(1, len(ordered) + 1)):
            raise ValueError("Recipe step numbers must be consecutive and start at 1.")
        if any(
            later.start_time < earlier.end_time
            for earlier, later in zip(
                sorted(self.steps, key=lambda step: step.start_time),
                sorted(self.steps, key=lambda step: step.start_time)[1:],
            )
        ):
            raise ValueError("Recipe step timestamps must not overlap.")
        return self


class RecipeResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    session_id: str = Field(alias="sessionId", pattern=r"^[A-Za-z0-9_-]{1,128}$")
    status: str = "COMPLETED"
    video_url: str | None = Field(default=None, alias="videoUrl", max_length=2_048)
    recipe: Recipe
