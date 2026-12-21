# CellScope API contract (frontend ⇄ backend)

**Source of truth for shapes:** `frontend/src/types/index.ts`.
**Source of truth for method names:** the `CellScopeApi` interface in `frontend/src/services/api.ts`.
**Reference behaviour:** `frontend/src/services/mock/` (it enforces every rule below and is covered by tests).
**Real adapter (already written):** `frontend/src/services/http/httpApi.ts` — switch on with `VITE_USE_MOCK=false`.

Base path `/api/v1`. All routes except `/auth/register`, `/auth/login` and `/health` need `Authorization: Bearer <token>`.
JSON is camelCase. Errors: HTTP status + `{ "detail": "human message", "code": "OPTIONAL_CODE" }` (FastAPI's default `detail` is understood).

## Routes

| Method | Route | Body / params | Returns |
|---|---|---|---|
| GET | `/health` | — | `{status:"ok", version}` |
| POST | `/auth/register` | `{name,email,password,role}` | `AuthResponse` |
| POST | `/auth/login` | `{email,password}` | `AuthResponse` |
| GET | `/auth/me` | — | `User` |
| POST / GET | `/experiments` | `{title,description?,sampleReference?}` / `?search=` | `Experiment` / `Experiment[]` |
| GET / PATCH / DELETE | `/experiments/{id}` | partial fields | `Experiment` for reads and edits, 204 on delete |
| POST | `/experiments/{id}/images` | multipart `file` (png/jpg/tiff, ≤ 20 MB) | `ExperimentFile` |
| GET | `/experiments/{id}/runs` | — | `AnalysisRun[]` (version history) |
| GET | `/researchers` | — | `CollaboratorSummary[]` (researcher only: other registered researchers) |
| GET / POST | `/experiments/{id}/collaborators` | `{email}` (owner only for POST) | `ExperimentCollaborator[]` / `ExperimentCollaborator` |
| DELETE | `/experiments/{id}/collaborators/{userId}` | — (owner only) | `204` |
| GET | `/experiments/{id}/reviews` | — | `ReviewAssignment[]` |
| POST | `/analysis/run` | `{experimentId,fileId,parameters}` | `AnalysisRun` |
| GET | `/analysis/{id}` | — | `AnalysisRun` |
| GET | `/analysis/{id}/measurements` | — | `CellMeasurement[]` |
| GET | `/analysis/{id}/quality` | — | `QualityWarning[]` |
| POST | `/analysis/quality` | `{experimentId,fileId}` | `QualityWarning[]` (pre-run) |
| POST | `/analysis/quality-report` | `{experimentId,fileId}` | `QualityReport` (score + metrics + warnings) |
| POST | `/analysis/{parentRunId}/corrections` | `{deleteObjectIds,addObjects,adjusted,changeNote?}` | **new** `AnalysisRun` |
| POST | `/analysis/{id}/ai-measurements` | owner only | `AnalysisRun` with AI-estimated outlines, polygon metrics and processing times; reuses the AI child of this version |
| POST | `/analysis/{id}/image-assessment` | — | `ImageAssessment` (saved visual interpretation for this run) |
| POST | `/analysis/compare` | `{runIds}` | `RunComparison` |
| GET | `/analysis/{id}/export/csv` · `/export/annotated` · `/report/pdf` | — | file (blob) |
| GET | `/reviewers` | — | `ReviewerSummary[]` (researcher only: eligible reviewer accounts) |
| POST | `/analysis/{id}/review` | `{reviewerEmail}` | `ReviewAssignment` |
| GET | `/reviews/assigned` | — | assignments (+ `experiment`) for the caller |
| GET | `/reviews/{id}` | — | `{assignment, comments, annotations}` |
| POST | `/reviews/{id}/annotations` · `/comments` · `/decision` | see types | `ReviewAnnotation` · `ReviewComment` · `ReviewAssignment` |
| PATCH | `/annotations/{id}` | `{status:"accepted"\|"rejected"}` | `ReviewAnnotation` |
| POST | `/analysis/{id}/image-assessment` | — | `ImageAssessment` (narrative + quantitative/visual `analytics`) |
| POST | `/analysis/{id}/ai-measurements` | — | **new** `AnalysisRun` (`kind: "ai-assisted"`) |
| POST | `/assistant/explain` | `{analysisId,question,language:"en"\|"bn"}` | `{answer,language}` |
| GET | `/activity` | `?experimentId=` | `ActivityEvent[]` |

AI routes (`/assistant/explain`, `/analysis/{id}/image-assessment`, and
`/analysis/{id}/ai-measurements`) accept optional `X-CellScope-Guide-Provider`,
`X-CellScope-Gemini-Api-Key`, `X-CellScope-Openrouter-Api-Key`, and
`X-CellScope-Openrouter-Model` headers. The frontend settings popup sends
configured values only with these requests. Keys are held in browser session
storage, are not returned by the API, and are not persisted by the backend. Use
HTTPS when sending them over a network.

Live uploads accept single-plane images up to 20 MiB, 4 million pixels and 4000 pixels per side. Image routes under `/files` require the same bearer token and experiment access as the JSON endpoints. `originalUrl` serves the full-resolution display PNG. `sourceUrl` preserves the uploaded bytes for fingerprinting. Run image URLs serve the saved annotation and mask for that version. The HTTP adapter resolves relative URLs and `readImage` fetches the protected bytes.

Comparison rows include saved parameters, warnings, summary measurements and `sizeDistribution` (individual candidate-cell areas in px²). Demo seeding and reset are browser-only controls.

## Rules the backend must enforce (all already enforced by the mock)

1. **Roles.** Only researchers create experiments, upload, analyse, correct and send for review.
2. **Reviewer visibility.** A reviewer sees only experiments with a review assigned to them; anything else is `403`.
3. **Immutable versions.** A correction never edits a run — it creates run `version+1` with `parentRunId`. Version numbers are linear per experiment (v1, v2, v3 …), including re-runs with new settings.
4. **Only the reviewer** adds suggestions and decides; **only the researcher** accepts/declines suggestions.
5. **Measurements.** `area` = number of pixels inside the object (original resolution); `circularity = min(1, 4πA/P²)`; objects added manually use polygon area.
6. **Quality warnings** use the codes in `WarningCode`; `NO_OBJECTS` and `POSSIBLE_INCOMPLETE_SEGMENTATION` are computed after the run.
7. **Candidate language.** Objects are *candidate cells*; never label results as confirmed. Mock/demo output carries `isDemo: true`.

## The nine-step pipeline (what the CV engine should implement)

Parameters (`AnalysisParameters`): `preset, polarity, blurSigma, thresholdMethod ('otsu'|'manual'), thresholdValue?, minArea, maxArea, morphRadius?, splitTouching?, splitSensitivity?`.

| # | Step | OpenCV / library call |
|---|---|---|
| 01 | Input image | `cv2.imdecode` |
| 02 | Validation | type, size, decode, dimensions, dynamic range |
| 03 | Grayscale | `cv2.cvtColor(..., COLOR_BGR2GRAY)` |
| 04 | Gaussian blur | `cv2.GaussianBlur(gray, (k,k), sigma)` |
| 05 | Thresholding | `cv2.threshold(..., THRESH_OTSU)` (invert for dark-on-bright) |
| 06 | Morphology | `cv2.morphologyEx(mask, MORPH_OPEN, kernel)` + fill holes |
| 07 | Watershed | `cv2.distanceTransform` + `skimage.segmentation.watershed` |
| 08 | Object filtering | keep `minArea ≤ A ≤ maxArea` |
| 09 | Measurements | `cv2.contourArea`, `cv2.arcLength`, `cv2.moments` |

`AnalysisRun.pipeline` holds per-stage timings and statistics for automated runs. The Pipeline Lab renders previews locally. Edits to its controls take effect on saved data only when the user runs a new analysis.
