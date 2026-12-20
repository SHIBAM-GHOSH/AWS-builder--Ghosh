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

## Definition of done

The backend is ready for an end-to-end flow when a user can create an authorized session, upload a supported MP4 through a presigned URL, process it asynchronously, retrieve reliable status, and receive a validated recipe whose steps link back to timestamped evidence. Unsupported or uncertain information must be clearly marked rather than guessed.
