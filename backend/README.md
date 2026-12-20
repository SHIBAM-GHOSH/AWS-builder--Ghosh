# Andaaz Se backend

FastAPI and AWS serverless backend for turning a private cooking video into an evidence-linked recipe. It has no local mock server for AWS: tests replace every cloud adapter with fakes, and real AWS/TwelveLabs/Bedrock calls occur only when deployed handlers are invoked with configured credentials.

## Local setup

Requires Python 3.12+.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --reload
```

Open `http://127.0.0.1:8000/docs` or check `http://127.0.0.1:8000/health`.

Run tests without AWS credentials or cloud calls:

```powershell
python -m pytest
```

## API

- `POST /sessions` creates validated session metadata.
- `POST /sessions/{id}/upload-url` returns a short-lived S3 PUT URL.
- `POST /sessions/{id}/process` verifies an upload and emits `ProcessingRequested`.
- `GET /sessions/{id}` returns safe status and progress.
- `GET /sessions/{id}/recipe` returns a completed recipe and short-lived video URL.

The frontend contract is in `../frontend/src/services/contract.ts`.

## Processing workflow

1. API creates a DynamoDB session and issues a private S3 upload URL.
2. The process endpoint publishes an EventBridge event.
3. `app.workers.processing.start_processing` starts Transcribe and obtains timestamped Pegasus observations.
4. A Transcribe completion event triggers `finish_processing`.
5. The Strands/Nova agent produces a validated recipe; S3 stores its JSON and DynamoDB records completion.

## Before deployment

Configure private S3 buckets, a DynamoDB table keyed by `sessionId`, an EventBridge bus/rules, Lambda roles, and the variables in `.env.example`. Enable bucket encryption, short retention, exact CORS origins, least-privilege IAM, authentication/session ownership, CloudWatch alarms, and a DLQ. Do not place real credentials in `.env` or Git.
