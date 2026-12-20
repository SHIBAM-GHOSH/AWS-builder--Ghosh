from contextlib import contextmanager

from fastapi.testclient import TestClient

from app.main import app
from app.routes.recipe_routes import get_recipe_service
from app.routes.session_routes import (
    get_dynamodb_service,
    get_eventbridge_service,
    get_s3_service,
)


class FakeDynamoDB:
    def __init__(self):
        self.sessions = {}

    def create_session(self, session_id, request):
        item = {
            "sessionId": session_id,
            "status": "CREATED",
            "progress": 0,
            "activities": [],
            "recipeName": request.recipe_name,
        }
        self.sessions[session_id] = item
        return item

    def get_session(self, session_id):
        from app.services.dynamodb_service import SessionNotFoundError

        if session_id not in self.sessions:
            raise SessionNotFoundError(session_id)
        return self.sessions[session_id]

    def update_status(self, session_id, state, progress=None, activity=None, error_message=None):
        item = self.get_session(session_id)
        item["status"] = state.value
        if progress is not None:
            item["progress"] = progress
        if activity:
            item["activities"].append(activity)
        if error_message:
            item["error"] = error_message
        return item


class FakeS3:
    def create_source_upload_target(self, _session_id):
        return {"method": "PUT", "uploadUrl": "https://example.test/upload", "headers": {}}

    def source_video_exists(self, _session_id):
        return True


class FakeEventBridge:
    def publish_processing_requested(self, _session_id):
        return None


@contextmanager
def client():
    database = FakeDynamoDB()
    app.dependency_overrides[get_dynamodb_service] = lambda: database
    app.dependency_overrides[get_s3_service] = FakeS3
    app.dependency_overrides[get_eventbridge_service] = FakeEventBridge
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


def test_health_endpoint():
    with TestClient(app) as test_client:
        response = test_client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_session_upload_and_process_flow():
    with client() as test_client:
        created = test_client.post(
            "/sessions",
            json={
                "recipeName": "Gajar ka halwa",
                "cookName": "Dadi",
                "spokenLanguage": "hi",
                "outputLanguage": "en",
                "fileName": "halwa.mp4",
                "contentType": "video/mp4",
                "fileSize": 1024,
            },
        )
        assert created.status_code == 201
        session_id = created.json()["sessionId"]

        upload_url = test_client.post(f"/sessions/{session_id}/upload-url")
        assert upload_url.status_code == 200
        assert upload_url.json()["method"] == "PUT"

        processing = test_client.post(f"/sessions/{session_id}/process")
        assert processing.status_code == 200
        assert processing.json()["status"] == "TRANSCRIBING"


def test_process_marks_failed_on_eventbridge_client_error():
    from botocore.exceptions import ClientError

    class FailingEventBridge:
        def publish_processing_requested(self, _session_id):
            raise ClientError(
                {"Error": {"Code": "InternalFailure", "Message": "boom"}},
                "PutEvents",
            )

    database = FakeDynamoDB()
    app.dependency_overrides[get_dynamodb_service] = lambda: database
    app.dependency_overrides[get_s3_service] = FakeS3
    app.dependency_overrides[get_eventbridge_service] = FailingEventBridge
    try:
        with TestClient(app) as test_client:
            created = test_client.post(
                "/sessions",
                json={
                    "recipeName": "Dal tadka",
                    "cookName": "Dadi",
                    "spokenLanguage": "hi",
                    "outputLanguage": "en",
                    "fileName": "dal.mp4",
                    "contentType": "video/mp4",
                    "fileSize": 1024,
                },
            )
            session_id = created.json()["sessionId"]
            processing = test_client.post(f"/sessions/{session_id}/process")
            assert processing.status_code == 503
            assert database.sessions[session_id]["status"] == "FAILED"
    finally:
        app.dependency_overrides.clear()


def test_s3_upload_target_includes_content_type_header():
    from app.config import Settings
    from app.services.s3_service import S3Service

    service = S3Service.__new__(S3Service)
    service.source_video_bucket = "test-bucket"
    service.upload_url_expiry_seconds = 900

    class StubS3Client:
        def generate_presigned_url(self, **_kwargs):
            return "https://example.test/presigned"

    service.client = StubS3Client()
    target = service.create_source_upload_target("abc123")
    assert target["headers"] == {"Content-Type": "video/mp4"}
