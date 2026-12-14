# Phase 2 — Backend Roadmap (Low-Spec / Potato-PC Friendly)

A practical, phase-by-phase guide to implementing the CellScope FastAPI backend defined in [API_CONTRACT.md](./API_CONTRACT.md) without heavy local tooling (no Docker, no PostgreSQL, no Redis/Celery, no local ML models).

---

## Why This Runs Well on a Low-Spec PC

- **No deep learning / GPU required:** The 9-step CV pipeline uses classical image processing (`opencv-python-headless`, `numpy`, `scipy`, `scikit-image`), which runs on CPU in tens to hundreds of milliseconds per image.
- **SQLite instead of PostgreSQL:** Single-file database (`backend/cellscope.db`) with near-zero memory overhead.
- **Local disk storage:** Uploaded, mask, and annotated images are saved under `backend/storage/` and served via FastAPI `StaticFiles` at `/files/...`.
- **No `pandas` needed:** Python's built-in `csv` + `io.StringIO` handles measurement and summary CSV exports cleanly.
- **Cloud AI offload:** The bilingual Guide (`/assistant/explain`) calls the Gemini API over HTTPS—zero local AI compute.
- **Sequential processing:** Batch uploads run one image at a time—no background worker queues needed.

### RAM & CPU Guardrails
- Install `opencv-python-headless` instead of `opencv-python` (avoids GUI/Qt dependencies).
- Enforce the **20 MB** upload limit and cap or downscale oversized dimensions (e.g., reject or resize images larger than `4000×4000` before `distanceTransform` and `watershed`).
- When testing or demoing, run Uvicorn **without `--reload`** (`python -m uvicorn app.main:app --port 8000`) to avoid file-watcher CPU overhead.
- While building backend routes, test with FastAPI Swagger UI (`/docs`) or `pytest` + `httpx` instead of running Vite at the same time.
- When testing the full stack, use `npm run build` + `npm --prefix frontend run preview` instead of `npm run dev` to save RAM.

---

## Phase 0 — Minimal Environment Setup

**Goal:** Get a clean, lightweight Python virtual environment running `/api/v1/health`.

1. Create and activate the virtual environment:
   ```bash
   python3 -m venv backend/.venv
   source backend/.venv/bin/activate
   ```
2. Install only the base packages first (add CV/PDF/Gemini packages in later phases):
   ```bash
   pip install fastapi "uvicorn[standard]" sqlalchemy pydantic python-multipart passlib[bcrypt] pyjwt pytest httpx
   ```
3. Verify the existing skeleton in `backend/app/main.py`:
   ```bash
   python -m uvicorn app.main:app --port 8000 --app-dir backend
   # Visit http://localhost:8000/api/v1/health -> {"status":"ok",...}
   ```

**Done when:** `/api/v1/health` returns `200 OK` and `pytest` runs cleanly.

---

## Phase 1 — Database & Authentication (`/auth/*`)

**Goal:** Persistent users in SQLite and JWT authentication so login/register works with `VITE_USE_MOCK=false`.

### Scope
- SQLAlchemy setup (`database.py`, `models.py`) pointing to `sqlite:///./cellscope.db`.
- `User` model (`id`, `name`, `email`, `password_hash`, `role`: `'researcher' | 'reviewer'`, `created_at`).
- Password hashing and JWT bearer token utilities.
- Routes:
  - `POST /api/v1/auth/register` → `{ user, token }`
  - `POST /api/v1/auth/login` → `{ user, token }`
  - `GET /api/v1/auth/me` → `User`
- Auth dependency (`get_current_user`) + role guard (`require_researcher`, `require_reviewer`).

**Done when:** You can register a researcher and a reviewer, log in, hit `/auth/me` with a Bearer token, and get `401` on invalid credentials or missing tokens.

---

## Phase 2 — Experiments & Image Upload (`/experiments/*`)

**Goal:** Researchers can create/manage experiments and upload microscopy images to local disk.

### Scope
- SQLAlchemy models: `Experiment` and `ExperimentFile`.
- Local file storage helper saving uploads to `backend/storage/uploads/` and mounting `/files` via `StaticFiles`.
- Validation: `png`/`jpg`/`jpeg`/`tiff`, `≤ 20 MB`, valid image decode.
- Routes:
  - `POST /api/v1/experiments` / `GET /api/v1/experiments?search=`
  - `GET / PATCH / DELETE /api/v1/experiments/{id}` (owner check: researcher only)
  - `POST /api/v1/experiments/{id}/images` (multipart `file`)
  - `GET /api/v1/experiments/{id}/runs`
  - `GET /api/v1/experiments/{id}/reviews`
  - `GET /api/v1/activity?experimentId=`

**Done when:** A researcher can create an experiment, upload an image, retrieve it via `/files/...`, search experiments, and delete their own experiment (while a reviewer gets `403`).

---

## Phase 3 — Core 9-Step CV Pipeline & Analysis (`/analysis/*`)

**Goal:** Real automated segmentation, measurements, and image-quality warnings.

### Install CV dependencies
```bash
pip install opencv-python-headless numpy scipy scikit-image
```

### Build order (standalone first)
1. **Write & test the CV engine as a standalone Python module** (e.g., `backend/app/cv/pipeline.py`) on a single sample image from the CLI before wiring it to FastAPI:
   1. Input image (`cv2.imdecode`)
   2. Validation (type, size, decode, dimensions, dynamic range)
   3. Grayscale (`cv2.cvtColor(..., COLOR_BGR2GRAY)`)
   4. Gaussian blur (`cv2.GaussianBlur`)
   5. Thresholding (`THRESH_OTSU` or manual, inverted when `polarity == 'dark-on-bright'`)
   6. Morphology (`MORPH_OPEN` + fill holes)
   7. Watershed (`cv2.distanceTransform` + `skimage.segmentation.watershed`)
   8. Object filtering (`minArea <= area <= maxArea`)
   9. Measurements (`area`, `perimeter`, `circularity = min(1, 4*pi*A/P^2)`, `centroid`, `bbox`, contour polygon) + red-outline annotated image & mask saved to `backend/storage/`.
2. **Wire the routes:**
   - `POST /api/v1/analysis/quality` (pre-run warnings)
   - `POST /api/v1/analysis/quality-report` (score + metrics + warnings)
   - `POST /api/v1/analysis/run` → creates `AnalysisRun` (`version = 1`) + `CellMeasurement` rows
   - `GET /api/v1/analysis/{id}`
   - `GET /api/v1/analysis/{id}/measurements`
   - `GET /api/v1/analysis/{id}/quality`
   - Optional: `GET /api/v1/analysis/{id}/pipeline` (per-stage views/timings for Pipeline Lab)

**Done when:** Uploading an image and running analysis returns real candidate-cell contours, annotated image, measurements, and quality warnings matching `docs/API_CONTRACT.md`.

---

## Phase 4 — Immutable Corrections & Comparison

**Goal:** Human-in-the-loop editing that preserves original automated runs and supports run comparison.

### Scope
- `POST /api/v1/analysis/{parentRunId}/corrections`:
  - Applies `deleteObjectIds`, `addObjects` (polygon area/perimeter/circularity/centroid/bbox), and `adjusted` boundaries.
  - Never mutates `parentRunId`; creates a **new** `AnalysisRun` with `version = latest + 1`, `parentRunId`, `createdBy`, and `changeNote`.
- `POST /api/v1/analysis/compare`:
  - Accepts `{ runIds }` and returns count, mean area, mean circularity, size distribution, parameters, and quality indicators across runs.

**Done when:** Editing an analysis creates `v2` with updated measurements while `v1` remains identical, and comparison returns accurate diffs.

---

## Phase 5 — Two-Role Reviewer Workflow (`/reviews/*`)

**Goal:** Researchers can assign experiments to reviewers, and reviewers can inspect, comment, suggest corrections, and approve/request changes.

### Scope
- SQLAlchemy models: `ReviewAssignment`, `ReviewComment`, `ReviewAnnotation`.
- Strict backend permission enforcement:
  - Reviewers can **only** view experiments assigned to them (`403` otherwise).
  - Only reviewers can add suggestions/annotations and submit decisions (`approved` / `changes_requested`).
  - Only researchers can send for review and accept/reject suggested annotations.
- Routes:
  - `POST /api/v1/analysis/{id}/review` (`{ reviewerEmail }`)
  - `GET /api/v1/reviews/assigned`
  - `GET /api/v1/reviews/{id}`
  - `POST /api/v1/reviews/{id}/annotations`, `/comments`, `/decision`
  - `PATCH /api/v1/annotations/{id}` (`{ status: "accepted" | "rejected" }`)

**Done when:** Two users (researcher + reviewer) can complete the full review loop and unassigned access returns `403`.

---

## Phase 6 — Exports & Bilingual Gemini Guide

**Goal:** Scientific outputs (CSV, PNG, PDF) and English/Bangla AI explanations.

### Install remaining dependencies
```bash
pip install reportlab google-genai
```

### Scope
- **Exports:**
  - `GET /api/v1/analysis/{id}/export/csv` (built-in `csv` module)
  - `GET /api/v1/analysis/{id}/export/annotated` (annotated PNG file)
  - `GET /api/v1/analysis/{id}/report/pdf` (ReportLab PDF with experiment metadata, parameters, warnings, summary stats, annotated image, and non-diagnostic disclaimer)
- **Gemini Guide:**
  - `POST /api/v1/assistant/explain` (`{ analysisId, question, language: "en" | "bn" }`)
  - Reads the saved `AnalysisRun` metrics, warnings, and parameters from SQLite and passes them as grounded context to Gemini (API key stored in `backend/.env`, never exposed to frontend).
  - Graceful fallback error handling if the API key is missing or Gemini times out.

**Done when:** All exports download valid files matching the selected run version, and the Guide answers in both English and Bangla using real saved run data.

---

## Phase 7 — Frontend Integration & Optional Cloud Offload

### Local full-stack check
1. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_USE_MOCK=false`.
2. Build and preview the frontend to keep RAM low:
   ```bash
   npm run build
   npm --prefix frontend run preview
   ```
3. Run the backend without `--reload`:
   ```bash
   python -m uvicorn app.main:app --port 8000 --app-dir backend
   ```

### Optional: Offload hosting for the final demo
If your PC struggles during a live presentation, deploy `backend/` to a free-tier host and point the frontend at it:
- **Hugging Face Spaces (Docker SDK):** 2 vCPU / 16 GB RAM free tier—plenty of headroom for OpenCV + scikit-image. (Note: free Spaces sleep when idle and reset local disk on restart unless backed by an external DB.)
- **Render (Free Web Service):** Simple FastAPI deploy (512 MB RAM—keep image dimension caps strict and avoid `pandas`).
