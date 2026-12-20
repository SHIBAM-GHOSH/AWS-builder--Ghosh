# Andaaz Se — Project Progress

## Current state

- Frontend: complete demo UI in `frontend/`, running in mock mode by default.
- Backend: complete local FastAPI implementation in `backend/`.
- Cloud resources: **not created or deployed**.
- External services: **not called** during development or testing.

## Backend implemented (code-level integrations)

Project V2 contains local, tested code-level integrations for **6 AWS services** plus **TwelveLabs Pegasus 1.5**:

- **Amazon S3** (`backend/app/services/s3_service.py`) — private keys, presigned PUT/GET URLs, JSON artifacts.
- **Amazon DynamoDB** (`backend/app/services/dynamodb_service.py`) — session persistence & status updates.
- **Amazon EventBridge** (`backend/app/services/eventbridge_service.py`, `backend/app/workers/processing.py`) — `ProcessingRequested` & Transcribe completion event handlers.
- **Amazon Transcribe** (`backend/app/services/transcribe_service.py`) — batch transcription start + transcript parser.
- **Amazon Bedrock (Nova 2 Lite)** (`backend/app/agents/recipe_agent.py`) — via `strands-agents` `BedrockModel`.
- **AWS Lambda** (`backend/app/main.py` `Mangum` handler + `start_processing` / `finish_processing` worker handlers).
- **TwelveLabs Pegasus 1.5** (`backend/app/services/pegasus_service.py`) — timestamped visual observations (non-AWS API).
- Pydantic contracts compatible with `frontend/src/services/contract.ts`, plus offline tests using fakes.

## Verification

- `python -m compileall -q backend\app` — passed.
- `python -m pytest -q` (in `backend/`) — 4 passed.

## Completed

- [x] Frontend demo UI in `frontend/` (mock mode by default).
- [x] Local FastAPI backend + Pydantic contracts + offline test suite (`4 passed`).
- [x] Code-level integrations for S3, DynamoDB, EventBridge, Transcribe, Bedrock (Nova 2 Lite), Lambda (`Mangum` + workers), and TwelveLabs Pegasus 1.5.
- [x] Uploaded project to GitHub (`SHIBAM-GHOSH/AWS-builder--Ghosh`).
- [x] Documented high-scale architecture in [BACKEND_DEVELOPMENT.md](BACKEND_DEVELOPMENT.md) and full rollout plan in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
- [x] Applied hackathon demo backend fixes:
  - `s3_service.py`: presigned `PUT` now returns `headers: {"Content-Type": "video/mp4"}`.
  - `session_routes.py` & `recipe_routes.py`: cached AWS service clients with `@lru_cache(maxsize=1)`.
  - `session_routes.py`: `start_processing` catches `RuntimeError`, `BotoCoreError`, and `ClientError` to avoid stranding sessions.
- [x] Installed AWS CLI v2.

## Remains (Hackathon Demo Deployment)

- [ ] Install AWS SAM CLI (`Amazon.SAM-CLI`) and optionally Docker Desktop (`Docker.DockerDesktop`), then restart PowerShell.
- [ ] Run `aws configure` and verify `aws sts get-caller-identity`.
- [ ] Enable Amazon Bedrock model access (`eu.amazon.nova-2-lite-v1:0`) and set a \$5 AWS Budgets alert.
- [ ] Create lean `infra/template.yaml` (1 private S3 bucket w/ 1-day auto-delete, 1 DynamoDB table, 1 EventBridge bus + rules, 3 Lambdas, HTTP API Gateway).
- [ ] Deploy stack with `sam build` + `sam deploy` and configure `TWELVELABS_API_KEY`.
- [ ] Point `frontend/.env` (`VITE_API_BASE_URL`, `VITE_USE_MOCK_API=false`) to the deployed API URL and test end-to-end.

## Important constraints

- Do not commit `backend/.env`, AWS credentials, or TwelveLabs API keys.
- Cloud resources are **not yet created or deployed**; external services are not called during offline tests.
- Real processing requires private S3 buckets, DynamoDB, EventBridge rules, SQS/DLQs, Lambda roles, Secrets Manager, Transcribe access, Bedrock model access, and a TwelveLabs account.
- JWT/Cognito authentication is **not yet implemented** (required before public launch with real user videos).

## Roadmap & Documentation

- [BACKEND_DEVELOPMENT.md](BACKEND_DEVELOPMENT.md) — backend design, API contracts, and high-scale (thousands of RPM) production guidance.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — phased execution checklist to harden code, provision all 6 AWS services via IaC, add auth/observability, and deploy `staging` -> `production`.

## Next task

1. Complete **Phase 1 (Code-Level Hardening)** in `IMPLEMENTATION_PLAN.md` (singleton AWS clients, presigned header fix, conditional DynamoDB transitions, `ClientError` handling, recipe double-read fix, Transcribe S3 direct read + chunking, pooled `httpx` client).
2. Confirm AWS region, IaC tool (SAM or CDK), retention period, and budget cap (**Phase 0**).
3. Create `infra/` IaC templates and deploy the `staging` environment (**Phase 2**).

## Last updated

2026-12-20 — Added high-scale guidance and full AWS production `IMPLEMENTATION_PLAN.md`.
