from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, StringConstraints
from sqlalchemy import or_, select

from .store import (
    DB,
    Actor,
    activity,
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


@router.patch("/experiments/{eid}")
def edit(eid: int, body: ExperimentChanges, user: Actor, db: DB):
    experiment_access(db, user, eid, True)
    values = body.model_dump(exclude_unset=True)
    if "title" in values and values["title"] is None:
        raise HTTPException(422, "Title is required.")
    db.execute(experiments.update().where(experiments.c.id == eid).values(**values, updatedAt=now()))
    return detail(eid, user, db)


@router.delete("/experiments/{eid}", status_code=204)
def remove(eid: int, user: Actor, db: DB):
    experiment_access(db, user, eid, True)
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
    return [
        public_run(row)
        for row in db.execute(
            select(runs).where(runs.c.experimentId == eid).order_by(runs.c.version)
        ).mappings()
    ]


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
