# Andaaz Se Backend Development Guide

## Goal

Build the backend that turns a cooking video into a trustworthy, first-timer-friendly recipe. It must connect narration with observable cooking actions, preserve timestamped evidence, and flag uncertainty rather than making up a quantity or cue.

## Recommended foundation

- Python 3.12+
- FastAPI for local development and HTTP API compatibility, or Lambda HTTP handlers for a Lambda-first implementation
- Boto3 for AWS integrations
- environment-based configuration with no secrets committed to source control
- Pydantic request and response schemas

## Project structure

```text
backend/
├── app/
│   ├── main.py
│   ├── config.py
│   │
│   ├── routes/
│   │   ├── session_routes.py
│   │   └── recipe_routes.py
│   │
│   ├── services/
│   │   ├── s3_service.py
│   │   ├── transcribe_service.py
│   │   ├── pegasus_service.py
│   │   ├── recipe_service.py
│   │   └── dynamodb_service.py
│   │
│   ├── agents/
│   │   ├── recipe_agent.py
│   │   ├── tools.py
│   │   └── prompts.py
│   │
│   ├── schemas/
│   │   ├── session.py
│   │   └── recipe.py
│   │
│   └── utils/
│       └── timestamps.py
│
├── requirements.txt
├── .env.example
└── README.md
```

Keep routes thin: validate request data and delegate to services. Keep AWS calls in services, agent orchestration in `agents/`, and shared request/response types in `schemas/`.

## Implementation sequence

### 1. Backend foundation

1. Create the `backend/` package and virtual environment for Python 3.12+.
2. Add configuration for AWS region, S3 bucket names, DynamoDB table name, allowed upload types and maximum upload size.
3. Load local values from `.env` only in development. Deploy secrets through Lambda environment configuration or a managed secret store.
4. Create `GET /health` and standard error responses without stack traces or sensitive details.
5. Add structured logging with a request/session correlation ID; never log recordings, transcript contents, signed URLs, or model reasoning.

### 2. Video upload and storage

1. Implement `POST /sessions` to validate metadata and create a server-owned opaque session ID.
2. Write session metadata and processing state to DynamoDB.
3. Implement `POST /sessions/{session_id}/upload-url` to issue a short-lived, single-object S3 presigned `PUT` URL for an MP4.
4. Limit the signed request by content type, file size policy, expiry, object key, and session ownership.
5. Save uploaded source videos in a private S3 prefix such as `sessions/{session_id}/source/`.
6. Extract frames only in trusted compute, store them in a private `frames/` prefix, and use server-issued signed reads when needed.
7. Verify file size, content type, duration, session state, and caller authorization again after upload. Do not trust browser-provided metadata alone.

### 3. Speech and video intelligence

1. Start Amazon Transcribe after a source-video upload is accepted and available.
2. Normalize Transcribe output into timestamped transcript segments with speaker text, start time, end time, confidence, and source reference.
3. Submit the video or suitable clips to TwelveLabs Pegasus 1.5 for visual observations.
4. Normalize visual results into timestamped observations: action, ingredients/tools, colour, texture, state change, confidence, and source reference.
5. Store normalized intermediate data under the session, keeping raw provider payloads private and access-controlled.

### 4. Agentic AI

Use a Strands Agent powered by Amazon Nova 2 Lite to assemble and validate a recipe. Give it narrow tools rather than unrestricted data access:

- **Transcript retrieval tool:** returns relevant transcript segments by time range or semantic query.
- **Video inspection tool:** returns visual observations and frame references for a time range.
- **Speech-visual alignment tool:** proposes links between an utterance and visible action, with timestamps, evidence IDs, and confidence.
- **Recipe validation tool:** verifies schema, ordering, timing, evidence references, contradictory claims, and unsupported quantities.

The agent must distinguish spoken facts from visual inference. For vague phrases such as “thoda sa”, preserve the phrase and evidence; mark the amount as uncertain unless a reliable amount can be confirmed.

### 5. Recipe generation

Generate validated structured JSON, not free-form text as the source of truth. A final recipe should include:

- title and optional servings/preparation/cook time;
- ingredients, each with an explicit or unspecified quantity;
- ordered, timestamped steps written for a first-time cook;
- observable cues such as colour, texture, bubbling, thickness, or reduced volume;
- evidence links for each instruction (transcript/visual evidence IDs and timestamps);
- an uncertainty list with question text, reason, evidence, and confidence;
- schema version and creation metadata.

Save the validated final JSON to a private S3 path such as `sessions/{session_id}/recipe/final.json`. Store its location, version, status, and summary metadata in DynamoDB.

### 6. AWS deployment and orchestration

| Service | Responsibility |
| --- | --- |
| API Gateway | Authenticated HTTPS API, CORS, request routing and throttling |
| Lambda | Session APIs, upload URL creation, orchestration handlers and recipe retrieval |
| S3 | Private source videos, frames, intermediate artifacts and final recipe JSON |
| DynamoDB | Session state, ownership, timestamps, job status and recipe pointers |
| EventBridge | Decoupled events for upload completion, transcription, video analysis, alignment, recipe generation and failures |

Use idempotent handlers: every event should be safe to retry. Record status transitions such as `CREATED`, `UPLOADED`, `TRANSCRIBING`, `ANALYZING`, `GENERATING`, `COMPLETED`, and `FAILED`. Protect against duplicate concurrent processing with conditional DynamoDB writes.

## Suggested API surface

| Method and path | Purpose |
| --- | --- |
| `POST /sessions` | Create a session and store validated metadata |
| `POST /sessions/{id}/upload-url` | Return a short-lived URL for the source MP4 upload |
| `POST /sessions/{id}/process` | Start or safely retry processing |
| `GET /sessions/{id}` | Return public session status and progress |
| `GET /sessions/{id}/recipe` | Return completed recipe JSON and fresh signed media URLs if permitted |

## Security and privacy requirements

- Use private S3 buckets; do not make recordings, frames, transcripts, or recipes public.
- Issue short-lived presigned URLs only after authenticating and authorizing the session owner.
- Enforce least-privilege IAM roles per Lambda and service.
- Encrypt S3 and DynamoDB data at rest; use TLS in transit.
- Validate all API inputs and all generated JSON against Pydantic schemas.
- Keep raw provider responses and any model reasoning out of client responses and logs.
- Define retention and deletion policies for recordings, frames, transcripts, and recipes.
- Configure API Gateway and S3 CORS with exact allowed frontend origins only.

## Scaling to thousands of requests per minute (RPM)

Thousands of RPM (roughly 17–167+ sustained RPS, with higher bursts) changes the backend requirements from "works for a demo" to connection reuse, backpressure, idempotency, read-path optimization, and cost/quota protection. Below are the concrete gaps in the current implementation and what is required before high-traffic production launch.

### 1. Reuse AWS and HTTP clients (eliminate per-request overhead)

- **Current gap:** `session_routes.py` and `recipe_routes.py` construct fresh `DynamoDBService`, `S3Service`, and `EventBridgeService` objects on every request, calling `boto3.resource(...)` / `boto3.client(...)` each time. That reloads botocore service models and discards TLS connection pools on every request.
- **Required change:**
  - Create singleton AWS clients once per process/warm Lambda container (module scope or `@lru_cache`).
  - Configure `botocore.config.Config` with larger `max_pool_connections` (e.g., `50`–`100`), explicit `connect_timeout` / `read_timeout`, and adaptive retries (`retries={"mode": "adaptive", "max_attempts": 5}`).
  - Replace `urllib.request.urlopen` in `pegasus_service.py` and `transcribe_service.py` with a pooled `httpx.Client` with exponential backoff, jitter, and `429`/`5xx` retry handling.

### 2. Optimize the read path and polling load

At scale, status polling (`GET /sessions/{id}`) and recipe reads (`GET /sessions/{id}/recipe`) usually dominate total RPM.

- **Current gap:**
  - `DynamoDBService.get_session()` always sets `ConsistentRead=True`, doubling RCU cost and adding latency for read-heavy polling.
  - `GET /sessions/{id}/recipe` calls `dynamodb.get_session()` **twice** (once in `recipe_routes.py` and again in `recipe_service.get_final_recipe()`) and downloads the recipe JSON from S3 on every request.
- **Required change:**
  - Default to eventually consistent reads for `GET /sessions/{id}` and completed-recipe reads; use `ConsistentRead=True` only when guarding state transitions.
  - Reuse the already-loaded session object instead of double-reading DynamoDB.
  - Add `Cache-Control` headers (`private, max-age=2` while processing; longer/immutable once `COMPLETED`) and support `ETag` / `If-None-Match` (`304 Not Modified`).
  - Cache immutable completed recipe JSON in memory (bounded LRU) or Redis/ElastiCache, or serve recipes via short-lived CloudFront signed URLs.
  - Move active progress updates away from tight client polling by enforcing exponential backoff on the client or adding API Gateway WebSockets / Server-Sent Events (SSE).

### 3. Decouple and parallelize the async AI pipeline with backpressure

- **Current gap:** `app/workers/processing.py` calls TwelveLabs Pegasus **synchronously** (up to 120s blocking `urlopen`) inside `start_processing` *before* starting Amazon Transcribe. Under burst load, slow or rate-limited provider calls block workers, burn Lambda duration, delay transcription, and trigger duplicate paid calls on retry.
- **Required change:**
  - Place **Amazon SQS queues with Dead-Letter Queues (DLQs)** between EventBridge and workers so spikes buffer cleanly and failures are recoverable.
  - Run **Transcribe and Pegasus in parallel** (e.g., AWS Step Functions workflow or separate SQS/EventBridge branches) and fan-in only when both complete.
  - Enforce **reserved concurrency / rate-limiting workers** to respect downstream quotas (TwelveLabs API RPM, Amazon Transcribe concurrent job limits, Amazon Bedrock Nova RPM/TPM).
  - Read completed Transcribe JSON directly from the configured S3 `OutputBucketName`/`OutputKey` instead of calling `urlopen(TranscriptFileUri)`.
  - Chunk/summarize transcript segments (not raw word-level items) before sending them to Bedrock so long videos do not exceed context/token budgets or spike latency.

```mermaid
flowchart LR
  C["Client"] --> W["WAF + API Gateway<br/>(Auth, Throttling, CORS)"]
  W --> API["Stateless API<br/>(Lambda w/ Provisioned Concurrency<br/>or ECS Fargate)"]
  API --> DDB[("DynamoDB<br/>On-Demand + TTL")]
  API --> S3[("Private S3<br/>+ Presigned URLs")]
  API --> EB["EventBridge"]
  EB --> Q1["SQS: Media Jobs<br/>(+ DLQ)"]
  Q1 --> SF["Step Functions /<br/>Parallel Workers"]
  SF --> TR["Amazon Transcribe"]
  SF --> PG["TwelveLabs Pegasus"]
  TR --> Q2["SQS: Recipe Gen<br/>(+ DLQ)"]
  PG --> Q2
  Q2 --> AG["Strands + Bedrock Nova<br/>(Concurrency-capped)"]
  AG --> S3
  AG --> DDB
```

### 4. Enforce idempotency and strict state transitions

- **Current gap:**
  - `DynamoDBService.update_status()` only checks `attribute_exists(sessionId)` and unconditionally appends to `activities` with `list_append`, risking unbounded item growth and race conditions on concurrent retries.
  - `POST /sessions/{id}/process` sets status to `TRANSCRIBING` *before* `eventbridge.publish_processing_requested()` and only catches `RuntimeError` (leaving sessions stuck if boto3 raises `ClientError`).
  - Worker handlers (`start_processing`, `finish_processing`) do not guard against duplicate delivery, so retries can double-bill Pegasus or fail with duplicate Transcribe job names.
- **Required change:**
  - Use conditional DynamoDB state transitions (e.g., `attribute_exists(sessionId) AND #status = :expected`) and support an `Idempotency-Key` header on mutating endpoints.
  - Catch all publish errors (`ClientError` / `BotoCoreError`) or use a transactional outbox / Step Functions start so sessions never strand in an intermediate state.
  - Check existing artifact keys / completed statuses before calling Pegasus, Transcribe, or Bedrock so every step is safe to retry.
  - Cap or move detailed activity logs to a separate DynamoDB sort-key item pattern (or dedicated logs table) to avoid hitting the 400 KB DynamoDB item limit.
  - Add a **DynamoDB TTL** attribute (`expiresAt`) and S3 Lifecycle rules to automatically purge expired sessions, source videos, and intermediate artifacts.

### 5. Separate compute pools and right-size runtime

- **Current gap:** All endpoints share a single Mangum-wrapped Lambda handler with no compute isolation between hot read APIs and heavy processing tasks.
- **Required change:**
  - Split deployables into: (1) lightweight HTTP API, (2) media analysis/transcription triggers, and (3) AI recipe generation workers — each with its own IAM role, memory, timeout, and concurrency cap.
  - For bursty serverless traffic, enable **Provisioned Concurrency** on the API Lambda to avoid cold-start tail latency. For sustained high RPM, run FastAPI on **ECS Fargate / App Runner** behind an ALB with multiple workers and auto-scaling.
  - Disable `/docs` and `/redoc` when `environment == "production"`.

### 6. Authentication, rate limiting, and upload abuse protection

Without auth and quotas, a single abusive client at thousands of RPM can drain AWS Transcribe, TwelveLabs, and Bedrock budgets within minutes.

- **Authentication & authorization:** Add JWT / Amazon Cognito auth, store `ownerId` on every DynamoDB session, and verify ownership on every endpoint.
- **Throttling & WAF:** Configure API Gateway route-level throttling, per-user usage quotas, and AWS WAF rate-based rules.
- **Strict upload validation:** Use S3 presigned **POST policies** (with `content-length-range`) or re-verify `ContentLength`, `ContentType`, and media duration server-side via `head_object` + media probe before queuing AI jobs.
- **Presigned header contract:** Ensure `create_source_upload_target()` returns required `headers` (e.g., `{"Content-Type": "video/mp4"}`) matching the signed `put_object` params so uploads do not fail with `403 SignatureDoesNotMatch`.
- **Secrets management:** Store `TWELVELABS_API_KEY` and other secrets in AWS Secrets Manager or SSM Parameter Store, fetched and cached at startup.

### 7. Observability, SLOs, and load testing

- **Structured logging:** Emit JSON logs (e.g., `structlog` or AWS Lambda Powertools) with `requestId`, `sessionId`, route, latency, and status code — never log video URLs, transcripts, or secrets.
- **Metrics & alarms:** Track p50/p95/p99 latency, 4xx/5xx error rate, DynamoDB `ThrottledRequests`, SQS DLQ depth, Transcribe/Pegasus/Bedrock throttle counts, and cost per processed video.
- **Distributed tracing:** Enable AWS X-Ray or OpenTelemetry across API Gateway, Lambda/Fargate, DynamoDB, S3, EventBridge, and outbound HTTP calls.
- **Load testing:** Benchmark read, create, and process flows with `k6` or `Locust` against mocked/stubbed AI providers before launch to validate pool sizes, concurrency limits, DynamoDB scaling, and error budgets.

## Definition of done

The backend is ready for an end-to-end flow when a user can create an authorized session, upload a supported MP4 through a presigned URL, process it asynchronously, retrieve reliable status, and receive a validated recipe whose steps link back to timestamped evidence. Unsupported or uncertain information must be clearly marked rather than guessed.
