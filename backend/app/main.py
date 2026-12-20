from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum

from app.config import get_settings
from app.routes.session_routes import router as session_router
from app.routes.recipe_routes import router as recipe_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Backend API for Andaaz Se cooking-video recipe generation.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, str]:
    """Health endpoint that does not require AWS configuration."""
    return {
        "status": "ok",
        "environment": settings.environment,
    }


@app.get("/", tags=["system"])
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "health": "/health",
    }

app.include_router(session_router)
app.include_router(recipe_router)

# AWS Lambda entry point.
handler = Mangum(app)
