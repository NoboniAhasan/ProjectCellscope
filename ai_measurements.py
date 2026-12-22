"""Map visual outline estimates to measurable polygons on an immutable run."""

from time import perf_counter
from typing import Annotated

import cv2
from fastapi import APIRouter, HTTPException, Request
from PIL import Image
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import func, select

from . import vision
from .analysis import save_run
from .outputs import encode_jpeg, guide_model, guide_provider, request_answer
from .store import Actor, DB, files, get, measurements, public_run, run_access, runs, storage_dir

router = APIRouter(prefix="/api/v1/analysis")
Coord = Annotated[float, Field(ge=0, le=1000, strict=True)]
Ring = Annotated[list[tuple[Coord, Coord]], Field(min_length=3, max_length=128)]


class OutlineResponse(BaseModel):
    contours: list[Ring] = Field(max_length=2000)


def is_simple(points):
    """Reject duplicate vertices and crossings between non-adjacent edges."""
    if len(set(points)) != len(points):
        return False

    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    edges = list(zip(points, points[1:] + points[:1]))
    for i, (a, b) in enumerate(edges):
        for j in range(i + 2, len(edges)):
            if i == 0 and j == len(edges) - 1:
                continue
            c, d = edges[j]
            if any(max(a[k], b[k]) < min(c[k], d[k]) or max(c[k], d[k]) < min(a[k], b[k]) for k in (0, 1)):
                continue
            if cross(a, b, c) * cross(a, b, d) <= 0 and cross(c, d, a) * cross(c, d, b) <= 0:
                return False
    return True


def measure_response(text, width, height, first_id):
    try:
        if text.startswith("```") and text.endswith("```"):
            text = text.partition("\n")[2][:-3]
        outlines = OutlineResponse.model_validate_json(text)
        items = []
        seen = set()
        for points in outlines.contours:
            if points[-1] == points[0]:
                points = points[:-1]
            if len(points) < 3 or not is_simple(points):
                raise ValueError
            signature = frozenset(points)
            if signature in seen:
                continue
            seen.add(signature)
            contour = [(x * (width - 1) / 1000, y * (height - 1) / 1000) for x, y in points]
            item = vision.measure(contour, "ai")
            if item["area"] <= 0:
                raise ValueError
            items.append(dict(item, id=first_id + len(items)))
        return items
    except (ValidationError, ValueError, HTTPException):
        raise HTTPException(
            502, "The model returned an unusable outline. Retry the AI measurement."
        ) from None


def existing_child(db, rid):
    row = (
        db.execute(select(runs).where(runs.c.parentRunId == rid, runs.c.kind == "ai-assisted"))
        .mappings()
        .first()
    )
    return public_run(row) if row else None


@router.post("/{rid}/ai-measurements")
def ai_measurements(rid: int, request: Request, user: Actor, db: DB):
    parent = run_access(db, user, rid, True)
    if parent["kind"] == "ai-assisted":
        return public_run(parent)
    saved = existing_child(db, rid)
    if saved:
        return saved
    provider, key = guide_provider(request)
    model = guide_model(request, provider)
    file = get(db, files, parent["fileId"])
    started = perf_counter()
    with Image.open(storage_dir() / file["preview"]) as preview:
        preview.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        image = encode_jpeg(preview.convert("RGB"))
    ready = perf_counter()
    db.commit()
    instruction = (
        "You are tracing candidate cells in a research microscopy image. Inspect the image itself. "
        "Trace a separate polygon around each clearly bounded cell-like object, even if they vary in shape "
        "or color. Exclude the microscope field rim, background, grid lines, obvious debris and bubbles. "
        "Do not identify species or make diagnoses. Return only JSON of the form "
        '{"contours":[[[x,y],[x,y],[x,y]]]} with one ring per candidate. '
        "Coordinates are relative to the ENTIRE image including margins: x increases left to right from "
        "0 to 1000, y increases top to bottom from 0 to 1000. Follow each visible boundary in clockwise "
        "order with 8–24 vertices where appropriate. Do not repeat the first point. "
        'If no candidates are discernible return {"contours":[]}. Never invent measurements or shapes.'
    )
    answer = request_answer(
        provider, key, instruction, "Trace the visible candidate-cell outlines.", image, model
    )
    traced = perf_counter()
    db.exec_driver_sql("BEGIN IMMEDIATE")
    current = run_access(db, user, rid, True)
    if current["createdAt"] != parent["createdAt"]:
        raise HTTPException(409, "The run changed. Reload Results.")
    saved = existing_child(db, rid)
    if saved:
        return saved
    first_id = 1 + (
        db.scalar(select(func.max(measurements.c.objectId)).where(measurements.c.runId == rid)) or 0
    )
    items = measure_response(answer, file["width"], file["height"], first_id)
    measured = perf_counter()
    original = vision.load_image(file)
    warnings = vision.quality(cv2.cvtColor(original, cv2.COLOR_BGR2GRAY))["warnings"]
    if not items:
        warnings.append(vision.no_objects())
    model = model or "account default"
    processing = dict(
        provider=provider,
        model=model,
        imageMs=round((ready - started) * 1000),
        outlineMs=round((traced - ready) * 1000),
        geometryMs=round((measured - traced) * 1000),
    )
    return save_run(
        db,
        user,
        file,
        parent["parameters"],
        original,
        items,
        warnings,
        parent=rid,     //HGHIHFF
        note=f"AI-estimated candidate outlines from {provider} ({model}).",
        kind="ai-assisted",
        algorithm="vision-polygons-v1",
        pipeline=processing,
    )


