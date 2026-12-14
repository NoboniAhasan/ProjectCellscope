# CellScope backend

From the repository root on Linux or macOS, start the API with:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
backend/.venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000
```

On Windows, use `backend\.venv\Scripts\python.exe` for the last two commands.

Open http://localhost:8000/docs. Register a researcher or reviewer using
`POST /api/v1/auth/register`. Copy the returned token into **Authorize** and
try `GET /api/v1/auth/me`. Returning users can use `POST /api/v1/auth/login`.

Accounts and the local signing key persist in `backend/cellscope.db`. Set
`CELLSCOPE_DB` to use a different database path. An optional
`CELLSCOPE_JWT_SECRET` of at least 32 random bytes overrides the stored key.
Bearer tokens expire after 24 hours.

## Run the live workspace

From the repository root, start Vite in a second terminal:

```bash
VITE_USE_MOCK=false npm run dev
```

On Windows set `VITE_USE_MOCK=false` in `frontend/.env.local` and run `npm run dev`.
Register separate researcher and reviewer accounts. As a researcher, create an experiment,
upload an image and run an analysis. Save a correction to create a new version. Send that
version to the registered reviewer's email. Each version has its own measurements, quality
warnings, annotated PNG, mask, CSV and PDF report.

## Processing and storage

SQLite stores metadata, measurements and review history. Uploaded bytes, full-resolution
display PNGs, masks and annotations are saved under `backend/storage`. Set
`CELLSCOPE_STORAGE` to choose another directory. Keep the database and storage directory
together when backing up or moving a workspace.

The CPU pipeline accepts single-plane PNG, JPEG and TIFF images up to 20 MiB,
4 million pixels and 4000 pixels per side. It preserves original pixel coordinates
and normalizes higher-bit-depth inputs to 8 bits for processing. Runs with more
than 20,000 retained objects return a validation error. Automated areas count pixels.
Manual contours use polygon area. Measurements describe candidate cells for educational
and research use.

## CellScope Guide

For the live app, enter provider keys in the **Live API** settings popup in the
sidebar. Keys are held only for the browser session and sent only with AI requests;
they are not stored in the database or `.env`. The provider can be selected
automatically, or explicitly set to Gemini or OpenRouter. OpenRouter model is
optional and defaults to the account's default model.

For direct server deployments, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`,
`GUIDE_PROVIDER`, and `OPENROUTER_MODEL` environment variables remain supported.
[OpenRouter API reference](https://openrouter.ai/docs/api/reference/overview)

Opening live Results generates a visual assessment with the configured image-capable model.
The backend sends a JPEG comparison of the original preview and the selected version's
annotated field, plus saved run measurements and warnings. The assessment is stored per
run and reused on later visits. Guide questions use the saved measurements and available
visual observations. Missing credentials return HTTP 503. Quota and timeout errors
return 429 and 504.

**Measure with AI** on Results sends the original field to the configured vision model for candidate outlines.
CellScope maps normalized vertices into original-image pixels, calculates the geometry, and saves an AI-assisted
child version. The size histogram, scatter plot, measurements table, overlay and exports all use its saved records.
These outlines are visual estimates that can be inspected and corrected.

## Tests

From the repository root:

```bash
PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests
npm run typecheck && npm test
```

Backend tests create temporary databases and image directories. Provider responses
are simulated in tests.
