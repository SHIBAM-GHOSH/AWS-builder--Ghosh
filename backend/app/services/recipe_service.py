"""Validation and persistence of final recipe documents."""

from __future__ import annotations

from app.schemas.recipe import Recipe
from app.services.dynamodb_service import DynamoDBService
from app.services.s3_service import S3Service


class RecipeService:
    def __init__(self, dynamodb: DynamoDBService, s3: S3Service) -> None:
        self.dynamodb = dynamodb
        self.s3 = s3

    def save_final_recipe(self, session_id: str, recipe: Recipe) -> Recipe:
        """Validate, save, then publish the final recipe pointer atomically enough for retries."""
        document = recipe.model_dump(by_alias=True, mode="json")
        recipe_key = self.s3.save_recipe(session_id, document)
        self.dynamodb.complete_recipe(session_id, recipe_key)
        return recipe

    def get_final_recipe(self, session_id: str) -> Recipe:
        session = self.dynamodb.get_session(session_id)
        recipe_key = session.get("recipeKey")
        if not recipe_key:
            raise ValueError("Recipe is not available for this session.")
        return Recipe.model_validate(self.s3.load_recipe(recipe_key))
