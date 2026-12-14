# CellScope

**An Intelligent Microscopy Image Analysis and Research Collaboration Platform** — Team Pacifista · CSE 3422.

> **Research & Educational Use Only:** CellScope detects *candidate cells* and computes pixel-space (`px²`) measurements for academic and laboratory workflows. It is **not** a clinical diagnostic system and must not be used for medical diagnosis.

---

## Overview

CellScope combines classical computer-vision microscopy segmentation, human-in-the-loop boundary correction, immutable version history, experiment comparison, two-role collaborative review, and AI-assisted visual & bilingual explanations in a single web application.

### Key Capabilities

- **9-Step Classical CV Pipeline:** Upload `PNG`, `JPEG`, or `TIFF` microscopy images (up to 20 MiB, 4M pixels, 4000 px per side) and run automated segmentation:
  1. Input decoding & validation
  2. Grayscale conversion
  3. Gaussian blur
  4. Thresholding (Otsu or manual) with explicit foreground polarity (`bright_on_dark` / `dark_on_bright`)
  5. Morphological opening & hole filling
  6. Distance-transform watershed separation for touching objects
  7. Area filtering (`minArea`–`maxArea` px²)
  8. Geometric measurements (count, area `px²`, perimeter `px`, circularity `4πA/P²`, centroid, bounding box, contour polygons)
  9. Annotated red-outline PNG & binary mask generation
- **Beginner-Friendly Controls & Quality Guardrails:**
  - Three presets: **Fluorescence**, **Dark-stained cells**, and **Low contrast**.
  - Pre-run and post-run image quality reports (`contrast`, `sharpness`, `noise`, `exposure`) with actionable warnings.
  - Interactive **Pipeline Lab** (`/lab` and `/experiments/:id/lab`) to inspect every stage live without mutating saved runs.
- **Human-in-the-Loop Correction & Immutable Versioning:**
  - Interactive Konva.js canvas to inspect, select, delete false positives, add missed objects, undo/redo, and save as a new immutable version (`version + 1`, linked via `parentRunId`) while keeping automated runs intact.
- **AI Visual Assessment, AI Outlines & Bilingual Guide:**
  - **AI Image Assessment** (`POST /api/v1/analysis/{id}/image-assessment`): inspects the original vs. outlined image pair and combines deterministic quantitative population/image analytics (field coverage, spatial density, area spread, shape circularity breakdown, signal metrics) with structured AI visual observations.
  - **AI Outline Measurements** (`POST /api/v1/analysis/{id}/ai-measurements`): traces candidate cell polygons via the configured vision model and saves them as an immutable `ai-assisted` run, viewable directly on the Results page alongside or compared against automated CV runs.
  - **CellScope Guide** (`POST /api/v1/assistant/explain`): bilingual (**English** and **Bangla**) assistant grounded in the saved run's real measurements and warnings. Supports **Google Gemini** and **OpenRouter**.
- **Two-Role Research Collaboration:**
  - **Researcher:** creates experiments, uploads images, runs analyses, corrects segmentations, compares runs, exports reports, and assigns experiments for review.
  - **Reviewer:** sees only assigned experiments (`403` otherwise), inspects read-only images/measurements, adds comments and object/region suggestions, and approves or requests changes.
- **Scientific Exports & Reproducibility:**
  - Download per-version **CSV** measurements, **annotated PNG** images, **PDF** research reports (ReportLab), plus auto-generated methods paragraphs and SHA-256 image provenance JSON.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Konva.js (`react-konva`), Recharts, React Hook Form + Zod, Framer Motion, jsPDF |
| **Frontend Testing** | Vitest, React Testing Library, jsdom |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic v2 |
| **Database & Auth** | SQLite + SQLAlchemy Core (WAL mode, foreign keys), PyJWT (24h Bearer tokens), `pwdlib[argon2]` |
| **Computer Vision** | OpenCV (`opencv-python-headless`), NumPy, SciPy, scikit-image, Pillow |
| **AI & Reporting** | Google Gemini API / OpenRouter API (`httpx`), ReportLab (PDF), Python `csv` |

---

## Repository Structure

```text
cellscope/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, lifespan, CORS, router wiring, /health
│   │   ├── database.py          # SQLite engine (WAL + FK), users, app_settings, JWT key
│   │   ├── store.py             # Tables, transaction-scoped file storage, access helpers
│   │   ├── auth.py              # /auth/register, /auth/login, /auth/me, JWT + Argon2
│   │   ├── experiments.py       # /experiments CRUD, image upload, /files media serving
│   │   ├── vision.py            # 9-step OpenCV/watershed CV engine & image quality scoring
│   │   ├── analysis.py          # /analysis/run, quality, immutable corrections, compare
│   │   ├── ai_measurements.py   # /analysis/{id}/ai-measurements (vision polygon tracing)
│   │   ├── reviews.py           # /reviews/* assignments, comments, annotations, decisions
│   │   └── outputs.py           # CSV/PNG/PDF exports, /image-assessment, /assistant/explain
│   ├── tests/                   # Backend workflow & auth tests (pytest + httpx)
│   ├── requirements.txt         # Python dependencies
│   └── README.md                # Backend-specific operational notes
├── frontend/
│   ├── src/
│   │   ├── pages/               # Landing, Auth, Dashboard, Experiments, Results, Lab, Compare, Reviews, Reports, Project
│   │   ├── features/            # Modular UI (analysis, assistant, comparison, dashboard, image-editor, pipeline, reviews)
│   │   ├── services/
│   │   │   ├── api.ts           # CellScopeApi interface
│   │   │   ├── http/httpApi.ts  # Live FastAPI Axios adapter
│   │   │   └── mock/            # In-browser demo/mock adapter & sample data
│   │   ├── lib/                 # Geometry, confidence scoring, pipeline info, presets, exports
│   │   └── types/index.ts       # Shared TypeScript contract
│   ├── .env.example             # Frontend env template
│   └── package.json
├── docs/
│   ├── API_CONTRACT.md          # Single source of truth for frontend ⇄ backend REST API
│   ├── PHASE1_MILESTONES.md     # Frontend milestone playbook (M0–M7)
│   ├── PHASE2_BACKEND_ROADMAP.md# Low-spec PC backend implementation guide
│   └── CellScope_Complete_Project_Documentation.docx
├── CellScope_Feature_Review_and_Final_Plan.pdf
├── AGENTS.md                    # Engineering & agent rules
└── package.json                 # Root workspace scripts
```

---

## Getting Started

### Option 1: Run the full app with Docker

Install Docker Desktop (Windows or macOS) or Docker Engine with the Compose plugin
(Linux), then from the repository folder run:

```bash
docker compose up --build
```

Open `http://localhost:8080`. The first run builds both containers and may take a
few minutes; later runs can use `docker compose up`. The SQLite database, accounts,
and uploaded images are kept in a Docker volume when the containers stop or are
recreated. To stop the app, press `Ctrl+C` and run `docker compose down`.

The app works without AI credentials. To enable AI features, click the settings
gear beside **Live API** in the sidebar and enter your Gemini or OpenRouter details.
Keys stay in that browser session and are not written to `.env` or the database.
They remain available through app restarts while the browser tab stays open.

### Option 2: Frontend Only (Offline Demo Mode)

No Python backend or API keys required—runs on the in-browser mock data layer:

```bash
npm run setup
npm run dev
```

Open `http://localhost:5173`. The top-bar status chip displays **Demo mode**.

---

### Option 3: Run without Docker (Live FastAPI + SQLite + AI)

#### 1. Install dependencies

**Linux / macOS:**
```bash
npm run setup
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
```

**Windows (PowerShell):**
```powershell
npm run setup
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

#### 2. Configure the frontend

**Frontend (`frontend/.env`):**
Copy `frontend/.env.example` to `frontend/.env` and switch off mock mode:
```env
VITE_USE_MOCK=false
VITE_API_URL=/api/v1
```

AI provider keys are entered in the **Live API** settings popup in the sidebar; no
backend `.env` file is needed. Keys are kept for the current browser session and
sent only with AI requests. Use HTTPS when accessing the live app over a network.

#### 3. Run the live stack

Start the backend (terminal 1):
```bash
backend/.venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000
```

Start the frontend (terminal 2):
```bash
npm run dev
```

Or run both together from the root:
```bash
npm run dev:all
```

> **Low-spec PC tip:** To save RAM/CPU, omit `--reload` on Uvicorn and serve a built frontend (`npm run build && npm --prefix frontend run preview`) instead of the Vite dev server.

- Web app: `http://localhost:5173` (or `:4173` in preview)
- FastAPI Swagger docs: `http://localhost:8000/docs`
- Vite proxies `/api` and `/files` to `http://localhost:8000` in development.
- The top-bar indicator shows **Live API** (green), **Demo mode** (amber), or **API offline** (red).

---

## Available Scripts (Repository Root)

| Command | Description |
|---|---|
| `npm run setup` | Install root and frontend npm dependencies |
| `npm run dev` | Start Vite frontend dev server (`:5173`) |
| `npm run dev:api` | Start FastAPI with auto-reload (`:8000`) |
| `npm run dev:all` | Run frontend and backend concurrently |
| `npm run typecheck` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run build` | Typecheck and build production frontend bundle |
| `npm test` | Run frontend Vitest suite |

### Running Tests

**Frontend:**
```bash
npm run typecheck && npm test
```

**Backend (with `pytest` installed in `backend/.venv`):**
```bash
backend/.venv/bin/python -m pytest backend/tests/ -v
```

---

## Documentation

- [API Contract](file:///home/urayan8/4me/shithousery/cellscope/docs/API_CONTRACT.md) — REST endpoints, role rules, versioning, and 9-step CV specification
- [Backend Notes](file:///home/urayan8/4me/shithousery/cellscope/backend/README.md) — SQLite storage, image limits, and AI provider configuration
- [Phase 1 Milestones](file:///home/urayan8/4me/shithousery/cellscope/docs/PHASE1_MILESTONES.md) — Frontend milestone breakdown
- [Phase 2 Backend Roadmap](file:///home/urayan8/4me/shithousery/cellscope/docs/PHASE2_BACKEND_ROADMAP.md) — Low-spec PC backend implementation guide
- [Feature Review & Final Plan (PDF)](file:///home/urayan8/4me/shithousery/cellscope/CellScope_Feature_Review_and_Final_Plan.pdf)

---

## Team

- **Noboni Ahasan** — Frontend & UI/UX
- **Umme Qulsum Afifa** — Computer Vision
- **Shahriar Kabir** — Backend
- **Baijid Salah Monmoy** — Database & Workflow
- **Sabiha Akter** — API & Integration (Testing & Deployment in the final phase)
- **Advisor:** Mr. Ashraful Islam Paran
