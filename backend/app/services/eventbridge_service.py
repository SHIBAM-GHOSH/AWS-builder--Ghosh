"""EventBridge publisher for decoupled processing jobs."""

from __future__ import annotations

import json

import boto3

from app.config import Settings


class EventBridgeService:
    """Publishes small, non-sensitive session events to EventBridge."""

    def __init__(self, settings: Settings) -> None:
        if not settings.event_bus_name:
            raise RuntimeError("EVENT_BUS_NAME must be configured.")
        self.event_bus_name = settings.event_bus_name
        self.client = boto3.client("events", region_name=settings.aws_region)

    def publish_processing_requested(self, session_id: str) -> None:
        response = self.client.put_events(
            Entries=[
                {
                    "Source": "andaaz-se.sessions",
                    "DetailType": "ProcessingRequested",
                    "Detail": json.dumps({"sessionId": session_id}),
                    "EventBusName": self.event_bus_name,
                }
            ]
        )
        if response.get("FailedEntryCount", 0):
            raise RuntimeError("Could not queue video processing.")
