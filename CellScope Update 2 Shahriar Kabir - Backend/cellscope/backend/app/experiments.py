from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, EmailStr, StringConstraints
from sqlalchemy import or_, select

from .database import users
from .store import (
    DB,
    Actor,
    activity,
    collaborators,
    create,
    event,
    experiment_access,
    experiments,
    files,
    get,
    now,
    public_experiment,
    public_file,
    public_run,
    reviews,
    reviewer_allowed_run_ids,
    run_access,
    runs,
    save_bytes,
    storage_dir,
    visible,
)
from .vision import MAX_BYTES, decode_upload, png

router = APIRouter(prefix="/api/v1")
media = APIRouter(prefix="/files")
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class ExperimentChanges(BaseModel):
    title: Text | None = None
    description: str | None = None
    sampleReference: str | None = None


class NewExperiment(ExperimentChanges):
    title: Text


@router.post("/experiments")
def new_experiment(body: NewExperiment, user: Actor, db: DB):
    if user.role != "researcher":
        raise HTTPException(403, "Only researchers can create experiments.")
    stamp = now()
    row = create(db, experiments, **body.model_dump(), ownerId=user.id, createdAt=stamp, updatedAt=stamp)
    event(db, user, row["id"], "created", "Experiment created")
    return public_experiment(db, get(db, experiments, row["id"]))


@router.get("/experiments")
def list_experiments(user: Actor, db: DB, search: str = ""):
    query = select(experiments).where(visible(user))
    if search.strip():
        query = query.where(
            or_(
                *(
                    col.icontains(search.strip(), autoescape=True)
                    for col in (
                        experiments.c.title,
                        experiments.c.description,
                        experiments.c.sampleReference,
                    )
                )
            )
        )
    rows = db.execute(query.order_by(experiments.c.updatedAt.desc())).mappings()
    return [public_experiment(db, row) for row in rows]


@router.get("/experiments/{eid}")
def detail(eid: int, user: Actor, db: DB):
    return public_experiment(db, experiment_access(db, user, eid))


class CollaboratorInput(BaseModel):
    email: EmailStr


@router.get("/researchers")
def list_researchers(user: Actor, db: DB):
    if user.role != "researcher":
        raise HTTPException(403, "Only researchers can list collaborators.")
    rows = db.execute(
        select(users.c.id, users.c.name, users.c.email, users.c.role)
        .where(users.c.role == "researcher", users.c.id != user.id)
        .order_by(users.c.name, users.c.email)
    ).mappings()
    return [dict(row) for row in rows]


def public_collaborator(db, row):
    account = get(db, users, row["userId"])
    return dict(
        id=row["id"],
        experimentId=row["experimentId"],
        userId=row["userId"],
        name=account["name"],
        email=account["email"],
        addedAt=row["addedAt"],
    )


@router.get("/experiments/{eid}/collaborators")
def list_collaborators(eid: int, user: Actor, db: DB):
    experiment_access(db, user, eid)
    rows = db.execute(
        select(collaborators).where(collaborators.c.experimentId == eid).order_by(collaborators.c.id)
    ).mappings()
    return [public_collaborator(db, row) for row in rows]


@router.post("/experiments/{eid}/collaborators")
def add_collaborator(eid: int, body: CollaboratorInput, user: Actor, db: DB):
    experiment_access(db, user, eid, True, owner_only=True)
    target = (
        db.execute(
            select(users.c.id, users.c.name, users.c.email, users.c.role).where(
                users.c.email == str(body.email).lower(), users.c.role == "researcher"
            )
        )
        .mappings()
        .first()
    )
    if not target:
        raise HTTPException(404, "No researcher account has that email.")
    if target["id"] == user.id:
        raise HTTPException(422, "You already own this experiment.")
    existing = (
        db.execute(
            select(collaborators).where(
                collaborators.c.experimentId == eid, collaborators.c.userId == target["id"]
            )
        )
        .mappings()
        .first()
    )
    if existing:
        return public_collaborator(db, existing)
    row = create(
        db,
        collaborators,
        experimentId=eid,
        userId=target["id"],
        addedBy=user.id,
        addedAt=now(),
    )
    event(db, user, eid, "collaborator", f"Added collaborator {target['name']}", detail=target["email"])
    return public_collaborator(db, row)


@router.delete("/experiments/{eid}/collaborators/{user_id}", status_code=204)
def remove_collaborator(eid: int, user_id: int, user: Actor, db: DB):
    experiment_access(db, user, eid, True, owner_only=True)
    target = (
        db.execute(
            select(collaborators).where(
                collaborators.c.experimentId == eid, collaborators.c.userId == user_id
            )
        )
        .mappings()
        .first()
    )
    if not target:
        raise HTTPException(404, "Collaborator not found on this experiment.")
    account = get(db, users, user_id)
    db.execute(collaborators.delete().where(collaborators.c.id == target["id"]))
    event(db, user, eid, "collaborator", f"Removed collaborator {account['name']}", detail=account["email"])


@router.patch("/experiments/{eid}")
def edit(eid: int, body: ExperimentChanges, user: Actor, db: DB):
    experiment_access(db, user, eid, True, owner_only=True)
    values = body.model_dump(exclude_unset=True)
    if "title" in values and values["title"] is None:
        raise HTTPException(422, "Title is required.")
    db.execute(experiments.update().where(experiments.c.id == eid).values(**values, updatedAt=now()))
    return detail(eid, user, db)


@router.delete("/experiments/{eid}", status_code=204)
def remove(eid: int, user: Actor, db: DB):
    experiment_access(db, user, eid, True, owner_only=True)
    paths = set()
    for table, cols in [
        (files, (files.c.original, files.c.preview)),
        (runs, (runs.c.annotated, runs.c.mask)),
    ]:
        for row in db.execute(select(*cols).where(table.c.experimentId == eid)):
            paths.update(row)
    db.info["removed_files"].extend(storage_dir() / name for name in paths)
    db.execute(experiments.delete().where(experiments.c.id == eid))


@router.post("/experiments/{eid}/images")
def upload(eid: int, file: UploadFile, user: Actor, db: DB):
    experiment_access(db, user, eid, True)
    data = file.file.read(MAX_BYTES + 1)
    image, (mime, suffix) = decode_upload(data)
    name = Path((file.filename or "image").replace("\\", "/")).name
    if Path(name).suffix.lower() not in (".png", ".jpg", ".jpeg", ".tiff", ".tif"):
        raise HTTPException(415, "Use a PNG, JPEG or TIFF filename.")
    original = save_bytes(db, "uploads", suffix, data)
    preview = save_bytes(db, "previews", ".png", png(image))
    row = create(
        db,
        files,
        experimentId=eid,
        filename=name,
        fileType=mime,
        width=image.shape[1],
        height=image.shape[0],
        sizeBytes=len(data),
        uploadedAt=now(),
        original=original,
        preview=preview,
    )
    event(db, user, eid, "upload", "Image uploaded", detail=name)
    return public_file(row)


@router.get("/experiments/{eid}/runs")
def history(eid: int, user: Actor, db: DB):
    experiment_access(db, user, eid)
    query = select(runs).where(runs.c.experimentId == eid).order_by(runs.c.version)
    if user.role == "reviewer":
        allowed = reviewer_allowed_run_ids(db, user.id, eid)
        if not allowed:
            return []
        query = query.where(runs.c.id.in_(allowed))
    return [public_run(row) for row in db.execute(query).mappings()]


@router.get("/activity")
def feed(user: Actor, db: DB, experimentId: int | None = None):
    query = (
        select(activity, experiments.c.title.label("experimentTitle"))
        .join(experiments)
        .where(visible(user))
    )
    if user.role == "reviewer":
        mine = select(reviews.c.id).where(reviews.c.reviewerId == user.id)
        query = query.where(or_(activity.c.reviewId.is_(None), activity.c.reviewId.in_(mine)))
    if experimentId is not None:
        experiment_access(db, user, experimentId)
        query = query.where(activity.c.experimentId == experimentId)
    return [
        dict(row, id=str(row["id"]))
        for row in db.execute(query.order_by(activity.c.id.desc()).limit(60)).mappings()
    ]


def media_response(name, mime="image/png"):
    return Response(
        (storage_dir() / name).read_bytes(), media_type=mime, headers={"Cache-Control": "private, no-store"}
    )


@media.get("/images/{fid}")
def image_preview(fid: int, user: Actor, db: DB):
    file = get(db, files, fid)
    experiment_access(db, user, file["experimentId"])
    return media_response(file["preview"])


@media.get("/images/{fid}/original")
def image_original(fid: int, user: Actor, db: DB):
    file = get(db, files, fid)
    experiment_access(db, user, file["experimentId"])
    return media_response(file["original"], file["fileType"])


@media.get("/runs/{rid}/{kind}")
def run_image(rid: int, kind: Literal["annotated", "mask"], user: Actor, db: DB):
    return media_response(run_access(db, user, rid)[kind])
