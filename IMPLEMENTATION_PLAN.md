# Andaaz Se — Production AWS Implementation & Deployment Plan

This document turns the existing local code-level integrations in `backend/` into a deployed, secure, high-scale AWS system capable of serving thousands of requests per minute.

---

## 1. Current Baseline vs. Target State

| Component | Current Status (Code) | Cloud Status | Target Production State |
| --- | --- | --- | --- |
| **Amazon S3** (`s3_service.py`) | Implemented (private keys, presigned PUT/GET, JSON artifacts) | Not created | Private source & artifact buckets, encryption at rest, CORS, lifecycle deletion, presigned header/size enforcement |
| **Amazon DynamoDB** (`dynamodb_service.py`) | Implemented (session CRUD, status updates) | Not created | On-demand table (`sessionId` PK), TTL (`expiresAt`), conditional state transitions, bounded activity log |
| **Amazon EventBridge** (`eventbridge_service.py`) | Implemented (`ProcessingRequested` publisher) | Not created | Custom bus + rules routing upload/Transcribe/failure events through SQS + DLQs |
| **Amazon Transcribe** (`transcribe_service.py`) | Implemented (batch job start + parser) | Not enabled | Parallel job execution, S3 direct output read, segment-level chunking, failure event handling |
| **Amazon Bedrock — Nova 2 Lite** (`recipe_agent.py`) | Implemented (`strands-agents` `BedrockModel`) | Not enabled | Model access enabled in region, concurrency-capped worker, structured error/retry handling |
| **AWS Lambda** (`main.py`, `workers/processing.py`) | Implemented (`Mangum` + worker handlers) | Not deployed | Isolated Lambdas (API, media starter, recipe generator), least-privilege IAM, Provisioned Concurrency (or Fargate) |
| **TwelveLabs Pegasus 1.5** (`pegasus_service.py`) | Implemented (`urllib` sync call) | Key not stored | Pooled `httpx` client with retries/backoff, key in AWS Secrets Manager, parallel execution with Transcribe |
| **Auth / Security / Observability** | Not implemented | Not configured | Cognito/JWT + `ownerId` checks, API Gateway throttling + WAF, CloudWatch alarms, X-Ray tracing |

---

## 2. Phase 0 — Decisions & Prerequisites

Before writing infrastructure-as-code (IaC), lock down:

1. **AWS region** (default in `config.py`: `eu-west-2`; confirm Bedrock Nova 2 Lite & Transcribe availability for `en-IN`/`hi-IN` in the chosen region).
2. **IaC tool** (recommended: **AWS SAM** or **AWS CDK** in Python, stored under `infra/`).
3. **Retention policy** (e.g., delete raw videos & frames after 24–72 hours; keep recipes or expire via TTL).
4. **Budget & concurrency caps** (monthly spend alarm, max concurrent Transcribe/Pegasus/Bedrock jobs).
5. **External prerequisites:**
   - AWS account with IAM permissions to deploy IAM, S3, DynamoDB, EventBridge, SQS, Lambda, API Gateway, Secrets Manager, CloudWatch.
   - Amazon Bedrock model access enabled for `eu.amazon.nova-2-lite-v1:0` (or selected region profile).
   - TwelveLabs API key saved locally outside Git (to be uploaded to Secrets Manager).
   - Exact frontend origin URL(s) for CORS (no wildcards).

---

## 3. Phase 1 — Code-Level Hardening (Before First Deploy)

Fix the concrete bottlenecks and edge cases in `backend/app/` before deploying:

- [ ] **Singleton AWS clients (`services/*.py`, `routes/*.py`):** Reuse `boto3` clients/resources per warm container via module-level cache or `@lru_cache`, configured with `botocore.config.Config(max_pool_connections=50, connect_timeout=3, read_timeout=15, retries={"mode": "adaptive", "max_attempts": 5})`.
- [ ] **Presigned PUT header contract (`s3_service.py`):** Return `headers: {"Content-Type": "video/mp4"}` from `create_source_upload_target()` to match the signed `put_object` `ContentType` and prevent `403 SignatureDoesNotMatch`.
- [ ] **Publish error handling (`session_routes.py`):** Catch `ClientError` and `BotoCoreError` (not just `RuntimeError`) around `eventbridge.publish_processing_requested()`. Update stale docstring.
- [ ] **Conditional state transitions & idempotency (`dynamodb_service.py`, `workers/processing.py`):**
  - Guard `update_status()` with expected previous `#status` values.
  - Prevent duplicate `POST /sessions/{id}/process` calls from firing duplicate EventBridge/Pegasus/Transcribe jobs.
  - Support an `Idempotency-Key` header on mutating endpoints.
  - Cap or separate `activities` history to avoid hitting the 400 KB DynamoDB item limit.
  - Add `expiresAt` epoch timestamp attribute for DynamoDB TTL.
- [ ] **Read-path optimization (`dynamodb_service.py`, `recipe_routes.py`, `recipe_service.py`):**
  - Use eventually consistent reads for `GET /sessions/{id}` and completed recipe fetches.
  - Pass the already-fetched `session` object into `get_final_recipe()` (eliminate the double DynamoDB read).
  - Add `Cache-Control` headers (`private, max-age=2` while processing; longer/immutable when `COMPLETED`) and `ETag` support.
- [ ] **Transcribe S3 direct read & chunking (`transcribe_service.py`):**
  - Read transcript JSON from `self.s3` (`OutputBucketName`/`OutputKey`) instead of `urlopen(TranscriptFileUri)`.
  - Group word-level pronunciation items into sentence/time-window segments so long videos do not blow up Bedrock token budgets.
- [ ] **Pooled HTTP with retries (`pegasus_service.py`):** Replace `urllib.request.urlopen` with `httpx.Client`, connection pooling, explicit timeouts, and exponential backoff with jitter on `429`/`5xx`.
- [ ] **Production API hardening (`main.py`):** Disable `/docs`, `/redoc`, and `/openapi.json` when `settings.environment == "production"`.
- [ ] **Server-side upload verification (`session_routes.py`, `s3_service.py`):** Verify actual `ContentLength` and `ContentType` via `head_object` before queuing processing.
- [ ] **Offline tests (`backend/tests/`):** Add unit tests covering conditional transitions, idempotent retries, `ClientError` rollback, presigned headers, recipe double-read elimination, and segment chunking.

---

## 4. Phase 2 — Infrastructure as Code & AWS Provisioning

Create `infra/` (AWS SAM `template.yaml` or CDK Python stack) defining all resources reproducibly across `staging` and `production`:

### Storage & Data
- [ ] **S3 — Source Video Bucket** (`<env>-andaaz-se-source-<account>-<region>`):
  - Block all public access, enforce SSE-S3 or SSE-KMS, TLS-only bucket policy.
  - Exact frontend origin CORS allowing `PUT`, `GET`, `HEAD` with `Content-Type`.
  - Lifecycle rule expiring `sessions/*/source/` after retention window.
- [ ] **S3 — Artifact Bucket** (`<env>-andaaz-se-artifacts-<account>-<region>`):
  - Block all public access, SSE encryption, TLS-only policy.
  - Lifecycle rule expiring intermediate `analysis/` and `transcript/` artifacts.
- [ ] **DynamoDB — Sessions Table** (`<env>-andaaz-se-sessions`):
  - Partition key: `sessionId` (String).
  - Billing mode: `PAY_PER_REQUEST` (On-Demand).
  - TTL enabled on `expiresAt`.
  - Point-in-time recovery (PITR) enabled in `production`.

### Messaging & Orchestration
- [ ] **EventBridge Custom Bus** (`<env>-andaaz-se-bus`) + rules:
  - `ProcessingRequested` -> SQS Media Jobs queue.
  - AWS Transcribe `Transcribe Job State Change` (`COMPLETED` / `FAILED`) -> SQS Recipe Generation queue.
- [ ] **SQS Queues + DLQs:**
  - `media-jobs-queue` + `media-jobs-dlq` (maxReceiveCount: 3).
  - `recipe-gen-queue` + `recipe-gen-dlq` (maxReceiveCount: 3).
- [ ] **Parallel Execution (recommended upgrade):** Replace serial Pegasus-then-Transcribe in `start_processing` with an **AWS Step Functions** state machine running Pegasus and Transcribe in parallel and fanning into `finish_processing` when both succeed.

### Compute (Isolated Functions & Least-Privilege IAM)
- [ ] **API Lambda** (`app.main.handler`):
  - IAM: DynamoDB CRUD on sessions table, S3 `PutObject`/`GetObject`/`HeadObject` on source & artifact prefixes (for presigning/verification), `events:PutEvents` on custom bus.
  - Memory/timeout tuned for low-latency HTTP; **Provisioned Concurrency** for production tail latency (or migrate to **ECS Fargate** for sustained high RPM).
- [ ] **Media Starter Worker Lambda** (`app.workers.processing.start_processing`):
  - IAM: DynamoDB update, S3 `GetObject` (presign) & `PutObject` (`analysis/`), `transcribe:StartTranscriptionJob`, `secretsmanager:GetSecretValue` (TwelveLabs key).
  - Reserved concurrency capped to TwelveLabs/Transcribe quotas.
- [ ] **Recipe Worker Lambda** (`app.workers.processing.finish_processing`):
  - IAM: DynamoDB update, S3 `GetObject` (`analysis/`, `transcript/`) & `PutObject` (`recipe/`), `transcribe:GetTranscriptionJob`, `bedrock:InvokeModel` scoped to the Nova 2 Lite model/inference profile.
  - Reserved concurrency capped to Bedrock RPM/TPM quotas.
- [ ] **Secrets Manager:** Store `TWELVELABS_API_KEY` (fetch and cache at cold start; never inject plaintext secrets in Git or templates).

### Edge & API Gateway
- [ ] **API Gateway HTTP API** (custom domain optional, e.g., `api.<your-domain>`):
  - Route-level throttling (burst & steady-state RPM limits).
  - Exact CORS origins matching `ALLOWED_FRONTEND_ORIGINS`.
  - Access logs forwarded to CloudWatch Logs.

---

## 5. Phase 3 — Authentication, Quotas & Abuse Prevention

- [ ] **Amazon Cognito User Pool** (or JWT issuer) + API Gateway JWT authorizer.
- [ ] Persist `ownerId` (JWT `sub`) on every DynamoDB session record; reject access if caller `sub != ownerId`.
- [ ] Per-user quotas (max concurrent active sessions, daily upload limit) to protect AI API budgets.
- [ ] **AWS WAF** rate-based rule in front of API Gateway for DDoS/bot protection.
- [ ] Upgrade `POST /sessions/{id}/upload-url` to S3 presigned **POST policy** with `content-length-range` condition so clients cannot upload oversized files.

---

## 6. Phase 4 — High-Scale Hardening, Observability & Load Testing

- [ ] **Structured JSON logging** (`structlog` or AWS Lambda Powertools) with `requestId`, `sessionId`, route, latency, and status code. Never log presigned URLs, transcripts, video content, or API keys.
- [ ] **Distributed tracing:** Enable AWS X-Ray / OpenTelemetry across API Gateway, Lambdas, DynamoDB, S3, EventBridge, SQS, and outbound HTTP calls.
- [ ] **CloudWatch Alarms:**
  - API 5xx error rate and p95/p99 latency.
  - DynamoDB `ThrottledRequests`.
  - SQS DLQ `ApproximateNumberOfMessagesVisible > 0`.
  - Lambda errors/throttles/timeouts.
  - AWS Budgets alert (e.g., 50%, 80%, 100%).
- [ ] **Read-path caching:** Cache immutable completed recipes in warm memory (bounded LRU), ElastiCache/Redis, or CloudFront signed URLs.
- [ ] **Load testing:** Run `k6` or `Locust` against `staging` (stubbed AI workers) to verify target RPM, connection pool sizing, DynamoDB auto-scaling, and error budgets.

---

## 7. Phase 5 — End-to-End Integration & Rollout

- [ ] Deploy `staging` stack via IaC.
- [ ] Populate Secrets Manager with `TWELVELABS_API_KEY`.
- [ ] Verify full end-to-end flow:
  1. `GET /health` returns `200 OK`.
  2. `POST /sessions` -> `POST /sessions/{id}/upload-url` -> MP4 `PUT` succeeds with `Content-Type: video/mp4`.
  3. `POST /sessions/{id}/process` queues EventBridge -> SQS -> parallel Transcribe & Pegasus -> Bedrock recipe generation.
  4. `GET /sessions/{id}` transitions cleanly to `COMPLETED` (`progress: 100`).
  5. `GET /sessions/{id}/recipe` returns valid Pydantic-checked recipe JSON with working presigned playback URL.
  6. Duplicate `POST /process` and retried worker events are idempotent and do not double-bill.
  7. DLQ stays empty.
- [ ] Point `frontend/.env` (`VITE_API_BASE_URL`, `VITE_USE_MOCK_API=false`) at the deployed staging URL and run Playwright `tests/live.spec.ts`.
- [ ] Promote to `production` with custom domain, WAF, alarms, and PITR enabled.
- [ ] Document rollback procedure and stack teardown command.
