# Andaaz Se

A Vite and React frontend for AWS Winter Hacks. The default demo needs no backend, sign-in, AWS account or network connection after installation. Start at `/recipe/demo?t=24` to see how a phrase about roasting lines up with a change in texture.

## Run locally

Use Node 22.18 or newer in the Node 22 line. Node 22.17.1 also passed the local checks but reports engine warnings for two transitive ESLint dependencies. From the workspace root run

```sh
cd frontend
npm ci
npm run dev
```

Open the local address Vite prints, normally [localhost:5173](http://localhost:5173). In Windows PowerShell, use `npm.cmd` if the npm script is blocked by your execution policy.

1. Choose **Explore sample recipe**. Use a chapter number, timestamp, sentence or step title to seek. Clicking **Watch this step** plays only that step. **Follow step** opts into page scrolling.
2. Switch to **Dadi Mode** during playback, check ingredients and correct an uncertain amount. **Cooking mode** shows one step at a time. Use **Print / PDF** and select the browser’s Save as PDF destination.
3. **Save** adds a local bookmark under **My recipes**. Only the session ID, title, optional cook name and date are stored. The recording, recipe, edits, checkmarks, transcript and signed URLs are never saved to localStorage. A bookmark cannot restore an expired server session. Avoid saving identifying names on shared devices.
4. **Upload video** accepts a local MP4 for preview. **Try a sample video** skips selection. In demo mode the browser simulates progress and opens the same six-step recipe every time. Refreshing a processing link resumes the timeline. A local video preview is lost on refresh.

The [sample walkthrough](public/videos/walkthrough.mp4) is a silent slideshow of representative images. All sample speech, measurements, activity and evidence are illustrative. There is no synthetic voice. Live Dadi Mode uses the original recording. See [asset sources, licensing and generation prompts](ASSETS.md).

## Build and verify

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm run preview
```

The production output is `dist/`. Playwright uses installed Chrome by default. Set `BROWSER_CHANNEL=msedge` to use Edge. Tests launch local Vite servers on ports 4173 and 4174 and use a loopback HTTP receiver for a byte-for-byte upload check. They never send a recording to an AWS account. Screenshots are in [screenshots](screenshots).

## Environment

Copy `.env.example` to `.env.local` for local overrides. Restart Vite after changes. Set these variables before building in Amplify and rebuild after edits. All Vite variables are public. Keep credentials, signing secrets and private API keys on the server.

| Variable | Default | Purpose |
| --- | --- | --- |
| VITE_USE_MOCK | true | Set exactly `false` to use the live service. The sample remains available. |
| VITE_API_BASE_URL | http://localhost:8000 | API Gateway origin with any stage prefix, using HTTPS for deployed builds. |
| VITE_MAX_UPLOAD_MB | 100 | Decimal MB for one MP4. Match the backend limit. |
| VITE_MAX_VIDEO_SECONDS | 600 | Maximum recording duration in seconds. |
| VITE_GITHUB_URL | empty | Optional HTTPS GitHub repository link. |
| VITE_TEAM_CREDITS | empty | Optional footer credit. |
| VITE_HINDI_OUTPUT | false | Enable the Hindi output choice only when supported in live mode. |

## Backend handoff

The proposed interfaces and runtime validation live in [contract.ts](src/services/contract.ts). Adjust those schemas for changed responses, and change paths or authentication in [liveApi.ts](src/services/liveApi.ts). [api.ts](src/services/api.ts) selects the implementation. The UI has no AWS SDK or region dependency. The planned service region is eu-west-2.

| Call | Contract |
| --- | --- |
| POST /sessions | Accept recipeName, cookName, spokenLanguage (auto, hi or en), outputLanguage (en or hi), fileName, contentType and fileSize. Return sessionId and CREATED status. |
| POST /sessions/{id}/upload-url | Return uploadUrl, method PUT and a headers object containing the required signed request headers. |
| PUT to uploadUrl | The dedicated Axios client sends the raw MP4 bytes directly to storage, with upload progress and cancellation. |
| POST /sessions/{id}/process | Start processing and return sessionId and status. Support safe retries for FAILED sessions and deduplicate concurrent starts on the server. |
| GET /sessions/{id} | Return sessionId, status, optional progress from 0 to 100, recipeName, thumbnailUrl, activity summaries in activities, and error. Send only public summaries in activity messages. |
| GET /sessions/{id}/recipe | Return COMPLETED, sessionId, a fresh signed videoUrl and recipe with title and timed steps. Supply optional ingredients, transcript, unresolvedQuestions, prepTime, cookTime, servings and media when available. |

Use non-secret opaque session IDs containing 1–128 letters, digits, underscores or hyphens. Reserve `demo` and `sample-<base36 timestamp>` for the demo. Authenticate and authorize each session at the API. A login provider and account library are outside the supplied contract. If authentication is required, configure it on the API client only. Use short-lived signed storage URLs. Check file size, type and duration server-side too.

Timestamps are seconds from the start of the original video. Give each ingredient, transcript line and step a unique ID. Provide ordered positive step numbers and non-overlapping intervals. A missing quantity stays unspecified. An absent image falls back to a timestamp link. The UI polls live status every four seconds until completion, failure or expiry. Return HTTP 404 or 410 for missing or expired sessions. On playback errors, a retry fetches the recipe again to renew the media URL. Enable media range requests for seeking. Do not send stack traces or private model reasoning.

### Cross-origin access

Allow the exact production site origin and any intended development origins in [API Gateway CORS](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-cors.html). Allow GET, POST and OPTIONS, including Content-Type and any authentication headers required by the API. Answer preflight without authentication. Include CORS headers on errors.

Configure [S3 CORS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ManageCorsUsing.html) for the same origins, covering signed headers and media playback. Replace the example origin and narrow the header list to match the signer.

```json
[
  {
    "AllowedOrigins": ["https://your-app.example", "http://localhost:5173"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type", "x-amz-*", "Range"],
    "ExposeHeaders": ["ETag", "Accept-Ranges", "Content-Range"],
    "MaxAgeSeconds": 600
  }
]
```

## AWS Amplify Hosting

1. Connect the Git branch in Amplify Hosting. When the repository contains `frontend/`, select the [monorepo configuration](https://docs.aws.amazon.com/amplify/hosting/userguide/monorepo-configuration.html) and set the app root and `AMPLIFY_MONOREPO_APP_ROOT` to `frontend`.
2. Paste [amplify.yml](amplify.yml) into the console build settings or place it at the repository root. Amplify reads the root buildspec. If the repository contains only the frontend at its root, use the nested frontend build section directly under version 1 and omit applications and appRoot. Use a Node 22 build image. Install with `npm ci`, build with `npm run build` and publish `dist`.
3. Configure the variables above. Leave demo mode enabled until the API and storage CORS rules are ready.
4. In **Rewrites and redirects**, add the rule in [amplify-rewrites.json](amplify-rewrites.json) before broad redirects. This [SPA rewrite](https://docs.aws.amazon.com/amplify/hosting/userguide/redirect-rewrite-examples.html) serves `/index.html` with status 200 for extensionless paths and leaves MP4, WebP, JS, CSS and font files untouched.
5. After an authorized deployment, refresh `/recipe/demo` directly, seek through the walkthrough, and verify the API and storage origins using a permitted recording. No AWS resources are provisioned by this project.