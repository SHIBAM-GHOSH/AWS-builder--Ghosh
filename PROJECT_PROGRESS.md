# Andaaz Se — Project Progress

## Current state

- Frontend: complete demo UI in `frontend/`, running in mock mode by default.
- Backend: complete local FastAPI implementation in `backend/`.
- Cloud resources: **not created or deployed**.
- External services: **not called** during development or testing.

## Backend implemented

- FastAPI health, session, upload-target, processing-status, and recipe endpoints.
- Pydantic contracts compatible with `frontend/src/services/contract.ts`.
- Private S3 signed-upload/read adapter and DynamoDB session adapter.
- EventBridge processing event publisher and Lambda worker entry points.
- Amazon Transcribe, TwelveLabs Pegasus, Strands, and Nova integration adapters.
- Evidence-linked recipe schema with timestamp, confidence, and ambiguity handling.
- Local tests using fakes instead of AWS/third-party services.

## Verification

- `python -m compileall -q app` — passed.
- `python -m pytest -q` — 2 passed.

## Important constraints

- Do not commit `backend/.env`, AWS credentials, or TwelveLabs API keys.
- Real processing requires private S3 buckets, DynamoDB, EventBridge rules, Lambda roles,
  Transcribe access, Bedrock model access, and a TwelveLabs account.
- JWT authentication is intentionally out of scope for the private/demo release. Keep S3
  buckets private, session IDs unguessable, signed URLs short-lived, upload limits strict,
  and recordings subject to automatic deletion.
- Before a public launch with real family videos, add caller authentication and session
  authorization (JWT, Cognito, or an equivalent signed-session solution).

## Next task

Create reviewed infrastructure-as-code and deploy the private/demo release only after deciding
the AWS region, data retention period, TwelveLabs ingestion method, and budget limit.

## Last updated

2026-12-20 — Completed local backend implementation and offline test suite.
