from math import isfinite
from statistics import fmean
from typing import Annotated, Literal

import cv2
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, select

from . import vision
from .store import (
    DB,
    Actor,
    create,
    event,
    experiment_access,
    experiments,
    files,
    get,
    measurements,
    now,
    objects,
    public_run,
    run_access,
    runs,
    save_bytes,
)

router = APIRouter(prefix="/api/v1/analysis")


class ImageRef(BaseModel):
    experimentId: int
    fileId: int


class Parameters(BaseModel):
    preset: Literal["fluorescence", "low_contrast", "dark_stained"]
    polarity: Literal["bright_on_dark", "dark_on_bright"]
    blurSigma: float = Field(ge=0, le=32)
    thresholdMethod: Literal["manual", "otsu"]
    thresholdValue: float | None = Field(default=None, ge=0, le=255)
    minArea: float = Field(ge=0, allow_inf_nan=False)
    maxArea: float = Field(gt=0, allow_inf_nan=False)
    morphRadius: int = Field(default=1, ge=0, le=32)
    splitTouching: bool = True
    splitSensitivity: float = Field(default=60, ge=0, le=100)

    @model_validator(mode="after")
    def validate_ranges(self):
        if self.minArea > self.maxArea:
            raise ValueError("Minimum area exceeds maximum area.")
        if self.thresholdMethod == "manual" and self.thresholdValue is None:
            raise ValueError("Enter a manual threshold.")
        return self


class AnalysisInput(ImageRef):
    parameters: Parameters


class Polygon(BaseModel):
    contour: Annotated[list[tuple[float, float]], Field(min_length=3)]


class Adjustment(Polygon):
    objectId: int


class Correction(BaseModel):
    deleteObjectIds: list[int]
    addObjects: list[Polygon]
    adjusted: list[Adjustment]
    changeNote: str | None = None


class Compare(BaseModel):
    runIds: list[int]


def image_for(body, user, db):
    experiment_access(db, user, body.experimentId, True)
    file = get(db, files, body.fileId)
    if file["experimentId"] != body.experimentId:
        raise HTTPException(404, "Image not found in this experiment.")
    return file


@router.post("/quality-report")
def assess(body: ImageRef, user: Actor, db: DB):
    image = vision.load_image(image_for(body, user, db))
    return vision.quality(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY))


@router.post("/quality")
def preflight(body: ImageRef, user: Actor, db: DB):
    return assess(body, user, db)["warnings"]


def save_run(
    db,
    user,
    file,
    params,
    image,
    items,
    warnings,
    parent=None,
    note=None,
    pipeline=None,
    segmented_mask=None,
    kind=None,
    algorithm="cellscope-cv-1",
):
    eid = file["experimentId"]
    latest = db.scalar(select(func.max(runs.c.version)).where(runs.c.experimentId == eid)) or 0
    annotated, mask = vision.render(image, items, segmented_mask)
    row = create(
        db,
        runs,
        experimentId=eid,
        fileId=file["id"],
        version=latest + 1,
        parentRunId=parent,
        kind=kind or ("corrected" if parent else "automated"),
        parameters=params,
        algorithmVersion=algorithm,
        objectCount=len(items),
        createdAt=now(),
        createdBy=user.id,
        changeNote=note,
        pipeline=pipeline,
        warnings=warnings,
        annotated=save_bytes(db, "runs", ".png", annotated),
        mask=save_bytes(db, "runs", ".png", mask),
    )
    if items:
        db.execute(
            measurements.insert(),
            [
                dict(
                    runId=row["id"],
                    objectId=m["id"],
                    values={k: v for k, v in m.items() if k not in ("id", "runId")},
                )
                for m in items
            ],
        )
    event(
        db,
        user,
        eid,
        "correction" if parent else "analysis",
        f"Version {latest + 1} saved",
        runId=row["id"],
    )
    return public_run(row)


@router.post("/run")
def analyze(body: AnalysisInput, user: Actor, db: DB):
    file = image_for(body, user, db)
    image, items, summary, warnings, mask = vision.segment(file, body.parameters)
    return save_run(
        db,
        user,
        file,
        body.parameters.model_dump(exclude_none=True),
        image,
        items,
        warnings,
        pipeline=summary,
        segmented_mask=mask,
    )


@router.get("/{rid}")
def read_run(rid: int, user: Actor, db: DB):
    return public_run(run_access(db, user, rid))


@router.get("/{rid}/measurements")
def read_objects(rid: int, user: Actor, db: DB):
    run_access(db, user, rid)
    return objects(db, rid)


@router.get("/{rid}/quality")
def read_quality(rid: int, user: Actor, db: DB):
    return run_access(db, user, rid)["warnings"]


def corrected_object(polygon, oid, source, file):
    if not all(
        isfinite(x) and isfinite(y) and 0 <= x <= file["width"] and 0 <= y <= file["height"]
        for x, y in polygon.contour
    ):
        raise HTTPException(422, "Contour extends outside the image.")
    return dict(vision.measure(polygon.contour, source), id=oid)


@router.post("/{rid}/corrections")
def correct(rid: int, body: Correction, user: Actor, db: DB):
    parent = run_access(db, user, rid, True)
    file = get(db, files, parent["fileId"])
    base = objects(db, rid)
    by_id = {m["id"]: m for m in base}
    edits = body.deleteObjectIds + [a.objectId for a in body.adjusted]
    if len(set(edits)) != len(edits) or set(edits) - by_id.keys():
        raise HTTPException(422, "A correction references an unknown or repeated object.")
    next_id = max(by_id, default=0) + 1
    for oid in body.deleteObjectIds:
        del by_id[oid]
    for a in body.adjusted:
        by_id[a.objectId] = corrected_object(a, a.objectId, "adjusted", file)
    for oid, polygon in enumerate(body.addObjects, next_id):
        by_id[oid] = corrected_object(polygon, oid, "added", file)
    warnings = [w for w in parent["warnings"] if w["code"] != "NO_OBJECTS"]
    if not by_id:
        warnings.append(vision.no_objects())
    return save_run(
        db,
        user,
        file,
        parent["parameters"],
        vision.load_image(file),
        list(by_id.values()),
        warnings,
        parent=rid,
        note=body.changeNote or "Manual correction",
        algorithm=parent["algorithmVersion"],
        pipeline=parent["pipeline"] if parent["algorithmVersion"] == "vision-polygons-v1" else None,
    )


def summary(items):
    def mean(key):
        return fmean(m[key] for m in items) if items else 0

    return dict(
        objectCount=len(items),
        meanArea=mean("area"),
        meanPerimeter=mean("perimeter"),
        meanCircularity=mean("circularity"),
    )


@router.post("/compare")
def compare(body: Compare, user: Actor, db: DB):
    rows = []
    for rid in body.runIds:
        run = run_access(db, user, rid)
        title = get(db, experiments, run["experimentId"])["title"]
        items = objects(db, rid)
        areas = [m["area"] for m in items]
        rows.append(
            dict(
                runId=rid,
                label=f"{title} · v{run['version']}",
                parameters=run["parameters"],
                warnings=run["warnings"],
                sizeDistribution=areas,
                **summary(items),
            )
        )
    return {"runs": rows}
