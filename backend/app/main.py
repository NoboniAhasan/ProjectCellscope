"""CellScope research API."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import ai_measurements, analysis, experiments, outputs, reviews
from .auth import router as auth_router
from .database import DEFAULT_DB, local_signing_key, open_database

VERSION = "0.1.0"


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_dotenv(DEFAULT_DB.parent / ".env")
    key = os.environ.get("CELLSCOPE_JWT_SECRET")
    if key is not None and len(key.encode()) < 32:
        raise RuntimeError("Set CELLSCOPE_JWT_SECRET to a persistent random secret of at least 32 bytes.")
    app.state.db = open_database(Path(os.environ.get("CELLSCOPE_DB", DEFAULT_DB)))
    try:
        app.state.jwt_key = key or local_signing_key(app.state.db)
        yield
    finally:
        app.state.db.dispose()


app = FastAPI(title="CellScope API", version=VERSION, lifespan=lifespan)
for router in (
    auth_router,
    experiments.router,
    experiments.media,
    analysis.router,
    ai_measurements.router,
    reviews.router,
    outputs.router,
):
    app.include_router(router)

# The Vite dev server proxies /api to this app, so CORS is only needed if you call it directly.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health() -> dict:
    return {"status": "ok", "service": "cellscope-api", "version": VERSION}


@app.get("/")
def root() -> dict:
    return {"name": "CellScope API", "docs": "/docs", "health": "/api/v1/health"}
