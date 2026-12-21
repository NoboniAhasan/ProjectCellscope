"""Research records, access checks and transaction-scoped image storage."""

import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, HTTPException, Request
from sqlalchemy import (
    JSON,
    Column,
    ForeignKey,
    Integer,
    String,
    Table,
    UniqueConstraint,
    func,
    or_,
    select,
)
from sqlalchemy.engine import Connection

from .auth import User, get_current_user
from .database import DEFAULT_DB, metadata


def pk():
    return Column("id", Integer, primary_key=True)


def ref(name, target):
    return Column(name, ForeignKey(f"{target}.id", ondelete="CASCADE"), nullable=False, index=True)


def field(name, kind=String, optional=False):
    return Column(name, kind, nullable=optional)


experiments = Table(
    "experiments",
    metadata,
    pk(),
    ref("ownerId", "users"),
    field("title"),
    field("description", optional=True),
    field("sampleReference", optional=True),
    field("createdAt"),
    field("updatedAt"),
)
files = Table(
    "files",
    metadata,
    pk(),
    ref("experimentId", "experiments"),
    field("filename"),
    field("fileType"),
    field("width", Integer),
    field("height", Integer),
    field("sizeBytes", Integer),
    field("uploadedAt"),
    field("original"),
    field("preview"),
)
runs = Table(
    "runs",
    metadata,
    pk(),
    ref("experimentId", "experiments"),
    ref("fileId", "files"),
    field("version", Integer),
    field("parentRunId", Integer, True),
    field("kind"),
    field("parameters", JSON),
    field("algorithmVersion"),
    field("objectCount", Integer),
    field("createdAt"),
    ref("createdBy", "users"),
    field("changeNote", optional=True),
    field("pipeline", JSON, True),
    field("warnings", JSON),
    field("annotated"),
    field("mask"),
    UniqueConstraint("experimentId", "version"),
)
image_assessments = Table(
    "image_assessments",
    metadata,
    Column("runId", ForeignKey("runs.id", ondelete="CASCADE"), primary_key=True),
    field("answer"),
    field("provider"),
    field("createdAt"),
)
image_analytics = Table(
    "image_analytics",
    metadata,
    Column("runId", ForeignKey("runs.id", ondelete="CASCADE"), primary_key=True),
    field("data", JSON),
    field("createdAt"),
)
measurements = Table(
    "measurements",
    metadata,
    ref("runId", "runs"),
    field("objectId", Integer),
    field("values", JSON),
    UniqueConstraint("runId", "objectId"),
)
reviews = Table(
    "reviews",
    metadata,
    pk(),
    ref("experimentId", "experiments"),
    ref("runId", "runs"),
    ref("researcherId", "users"),
    ref("reviewerId", "users"),
    field("status"),
    field("assignedAt"),
    field("decidedAt", optional=True),
)
comments = Table(
    "comments",
    metadata,
    pk(),
    ref("reviewId", "reviews"),
    ref("authorId", "users"),
    field("authorName"),
    field("text"),
    field("createdAt"),
)
annotations = Table(
    "annotations",
    metadata,
    pk(),
    ref("reviewId", "reviews"),
    ref("authorId", "users"),
    field("objectId", Integer, True),
    field("region", JSON, True),
    field("suggestion"),
    field("status"),
    field("createdAt"),
)
annotation_contours = Table(
    "annotation_contours",
    metadata,
    Column("annotationId", ForeignKey("annotations.id", ondelete="CASCADE"), primary_key=True),
    field("contour", JSON),
)
collaborators = Table(
    "collaborators",
    metadata,
    pk(),
    ref("experimentId", "experiments"),
    ref("userId", "users"),
    ref("addedBy", "users"),
    field("addedAt"),
    UniqueConstraint("experimentId", "userId"),
)
activity = Table(
    "activity",
    metadata,
    pk(),
    ref("experimentId", "experiments"),
    field("type"),
    field("at"),
    field("actor"),
    field("title"),
    field("runId", Integer, True),
    field("reviewId", Integer, True),
    field("detail", optional=True),
)


def now():
    return datetime.now(timezone.utc).isoformat()


def storage_dir():
    return Path(os.environ.get("CELLSCOPE_STORAGE", DEFAULT_DB.parent / "storage"))


def transaction(request: Request):
    with request.app.state.db.connect() as conn:
        # Reserve the writer before reading the latest version or review state.
        write = request.method in {"POST", "PATCH", "DELETE"}
        conn.exec_driver_sql("BEGIN IMMEDIATE" if write else "BEGIN")
        conn.info["created_files"] = []
        conn.info["removed_files"] = []
        try:
            yield conn
            conn.commit()
        except BaseException:
            conn.rollback()
            for path in conn.info["created_files"]:
                path.unlink(missing_ok=True)
            raise
        else:
            for path in conn.info["removed_files"]:
                path.unlink(missing_ok=True)
        finally:
            conn.info.pop("created_files")
            conn.info.pop("removed_files")


DB = Annotated[Connection, Depends(transaction, scope="function")]
Actor = Annotated[User, Depends(get_current_user)]


def save_bytes(db, folder, suffix, data):
    name = f"{folder}/{uuid4().hex}{suffix}"
    path = storage_dir() / name
    path.parent.mkdir(parents=True, exist_ok=True)
    db.info["created_files"].append(path)
    path.write_bytes(data)
    return name


def get(db, table, key):
    row = db.execute(select(table).where(table.c.id == key)).mappings().first()
    if row is None:
        raise HTTPException(404, "Record not found.")
    return dict(row)


def create(db, table, **values):
    return dict(db.execute(table.insert().values(**values).returning(table)).mappings().one())


def visible(user):
    if user.role == "researcher":
        shared = select(collaborators.c.experimentId).where(collaborators.c.userId == user.id)
        return or_(experiments.c.ownerId == user.id, experiments.c.id.in_(shared))
    assigned = select(reviews.c.experimentId).where(reviews.c.reviewerId == user.id)
    return experiments.c.id.in_(assigned)


def is_collaborator(db, user, eid):
    if user.role != "researcher":
        return False
    return bool(
        db.scalar(
            select(collaborators.c.id).where(
                collaborators.c.experimentId == eid, collaborators.c.userId == user.id
            )
        )
    )


def experiment_access(db, user, eid, edit=False, owner_only=False):
    exp = get(db, experiments, eid)
    if exp["ownerId"] == user.id and user.role == "researcher":
        return exp
    if owner_only:
        raise HTTPException(403, "Only the experiment owner can perform this action.")
    if user.role == "researcher" and is_collaborator(db, user, eid):
        return exp
    if not edit and db.scalar(select(experiments.c.id).where(experiments.c.id == eid, visible(user))):
        return exp
    raise HTTPException(403, "You do not have access to this experiment.")


def reviewer_allowed_run_ids(db, reviewer_id, experiment_id):
    """Return runs assigned to a reviewer in an experiment plus their parentRunId ancestors."""
    assigned = list(
        db.scalars(
            select(reviews.c.runId).where(
                reviews.c.experimentId == experiment_id,
                reviews.c.reviewerId == reviewer_id,
            )
        )
    )
    if not assigned:
        return set()
    parent_map = {
        row["id"]: row["parentRunId"]
        for row in db.execute(
            select(runs.c.id, runs.c.parentRunId).where(runs.c.experimentId == experiment_id)
        ).mappings()
    }
    allowed = set()
    stack = list(assigned)
    while stack:
        current = stack.pop()
        if current in allowed or current not in parent_map:
            continue
        allowed.add(current)
        parent_id = parent_map[current]
        if parent_id is not None and parent_id not in allowed:
            stack.append(parent_id)
    return allowed


def run_access(db, user, rid, edit=False):
    run = get(db, runs, rid)
    experiment_access(db, user, run["experimentId"], edit)
    if user.role == "reviewer":
        if rid not in reviewer_allowed_run_ids(db, user.id, run["experimentId"]):
            raise HTTPException(403, "You do not have access to this analysis version.")
    return run


def objects(db, rid):
    rows = db.execute(
        select(measurements).where(measurements.c.runId == rid).order_by(measurements.c.objectId)
    )
    return [dict(row["values"], id=row["objectId"], runId=rid) for row in rows.mappings()]


def event(db, user, eid, kind, title, **details):
    stamp = now()
    db.execute(
        activity.insert().values(
            experimentId=eid, type=kind, actor=user.name, title=title, at=stamp, **details
        )
    )
    db.execute(experiments.update().where(experiments.c.id == eid).values(updatedAt=stamp))


def public_file(row):
    return {
        **{k: v for k, v in row.items() if k not in ("original", "preview")},
        "sourceUrl": f"/files/images/{row['id']}/original",
        "originalUrl": f"/files/images/{row['id']}",
    }


def public_run(row):
    row = dict(row)
    if row["algorithmVersion"] == "vision-polygons-v1":
        row["outlineProcessing"] = row.pop("pipeline")
    return {
        **{k: v for k, v in row.items() if k not in ("annotated", "mask", "warnings") and v is not None},
        "isDemo": False,
        "status": "completed",
        "annotatedImageUrl": f"/files/runs/{row['id']}/annotated",
        "maskUrl": f"/files/runs/{row['id']}/mask",
    }


def public_experiment(db, row):
    eid = row["id"]
    images = db.execute(select(files).where(files.c.experimentId == eid).order_by(files.c.id)).mappings()
    latest = db.scalar(
        select(runs.c.id).where(runs.c.experimentId == eid).order_by(runs.c.version.desc()).limit(1)
    )
    status = db.scalar(
        select(reviews.c.status).where(reviews.c.experimentId == eid).order_by(reviews.c.id.desc()).limit(1)
    )
    collab_count = db.scalar(
        select(func.count(collaborators.c.id)).where(collaborators.c.experimentId == eid)
    ) or 0
    result = dict(
        row,
        isDemo=False,
        files=[public_file(f) for f in images],
        collaboratorCount=collab_count,
    )
    if latest:
        result["latestRunId"] = latest
    if status:
        result["reviewStatus"] = status
    return result
