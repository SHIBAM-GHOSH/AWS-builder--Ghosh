# AI-Assisted Development Guide

## Product context

**Andaaz Se** turns a home-cooking recording into a recipe a first-time cook can follow. The key challenge is aligning speech with visible cooking actions, including non-verbal cues such as texture, colour, consistency, and gestures behind phrases like “thoda sa”.

Current building blocks:

- transcription
- Strands Agents
- Amazon S3

When making product decisions, prioritise a trustworthy, simple recipe and clearly mark anything the system cannot infer with confidence. Do not invent quantities or visual cues.

## Working agreement for AI-assisted changes

1. Inspect the relevant code and existing tests before changing files.
2. Keep each change small, scoped, and compatible with the documented API contract.
3. Preserve privacy: recordings, transcripts, signed URLs, and private model reasoning must not be put into logs, analytics, client storage, or error messages.
4. Validate inputs at the boundary. Treat uploads, transcripts, agent output, and API responses as untrusted.
5. Run the narrowest relevant checks first, then the full project checks when the change warrants it.
6. Report what changed, which checks ran, and any assumptions or remaining limitations.

## Reusable prompts

### Refactor safely

> Refactor this function to `async/await` with error handling and keep its existing signature. Preserve its observable behaviour, update related tests if needed, and run the relevant checks.

### Add tests

> Write unit tests for this module covering happy paths, edge cases, and invalid inputs. Follow the existing test style and do not change production behaviour unless a test reveals a clear bug.

### Explain and audit

> Explain how this file works and list security risks, privacy concerns, and missing validation. Do not edit files. Pay special attention to user video uploads, transcripts, signed S3 URLs, and agent-generated data.

### Plan a feature

> Create a step-by-step plan for adding [feature] before editing any files. Identify affected UI, API contracts, data flow, validation, privacy, tests, and rollout risks. Wait for approval before implementation.

### Fix a bug

> Fix the failing test or error above. Explain only the root cause and changes made. Keep the fix minimal, add a regression test where appropriate, and run the relevant checks.

## Feature-specific prompts

### Align narration to cooking actions

> Implement [or design] narration-to-action alignment for a cooking recording. Map transcript segments to timestamped visual evidence, retain confidence and source timestamps, and surface uncertainty instead of guessing. Make the output useful to a first-time cook by preserving observable cues such as colour, texture, bubbling, and thickness.

### Handle vague quantities and gestures

> Add a safe flow for ambiguous instructions such as “thoda sa”. Capture the original phrase and timestamp, distinguish spoken from visually inferred evidence, request a user confirmation when confidence is low, and never present an inferred amount as certain.

### Process an uploaded recording

> Add the upload-to-recipe flow using private S3 objects and short-lived signed URLs. Validate file type, size, duration, ownership, and session state server-side. Ensure the frontend never receives storage credentials and that errors disclose no sensitive implementation details.

## Definition of done

A change is ready when it:

- satisfies the requested user outcome;
- keeps recipe steps ordered, timestamped, and understandable for beginners;
- handles uncertain evidence honestly;
- has appropriate validation and tests;
- passes relevant type, lint, test, and build checks; and
- documents any API-contract or environment-variable change.
