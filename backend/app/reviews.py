from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import select

from .database import users
from .store import (
    DB,
    Actor,
    annotation_contours,
    annotations,
    comments,
    create,
    event,
    experiment_access,
    experiments,
    get,
    is_collaborator,
    measurements,
    now,
    public_experiment,
    reviews,
    run_access,
    runs,
)

router = APIRouter(prefix="/api/v1")
Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10000)]


class Assignment(BaseModel):
    reviewerEmail: EmailStr


class Comment(BaseModel):
    text: Message


class Region(BaseModel):
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    width: float = Field(gt=0)
    height: float = Field(gt=0)


class Suggestion(BaseModel):
    objectId: int | None = None
    region: Region | None = None
    contour: Annotated[list[tuple[float, float]], Field(min_length=3, max_length=256)] | None = None
    suggestion: Message


class Decision(BaseModel):
    decision: Literal["approved", "changes_requested"]
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)] | None = None


class Resolution(BaseModel):
    status: Literal["accepted", "rejected"]


def assignment(db, row):
    reviewer = get(db, users, row["reviewerId"])
    return dict(
        row,
        reviewerName=reviewer["name"],
        reviewerEmail=reviewer["email"],
        researcherName=get(db, users, row["researcherId"])["name"],
        experimentTitle=get(db, experiments, row["experimentId"])["title"],
        runVersion=get(db, runs, row["runId"])["version"],
    )


def review_access(db, user, key, role=None):
    row = get(db, reviews, key)
    allowed = user.id in (row["researcherId"], row["reviewerId"]) or (
        user.role == "researcher" and is_collaborator(db, user, row["experimentId"])
    )
    if not allowed or (role and role != user.role):
        raise HTTPException(403, "You do not have permission for this review.")
    return row


@router.get("/reviewers")
def list_reviewers(user: Actor, db: DB):
    if user.role != "researcher":
        raise HTTPException(403, "Only researchers can list eligible reviewers.")
    rows = db.execute(
        select(users.c.id, users.c.name, users.c.email)
        .where(users.c.role == "reviewer")
        .order_by(users.c.name, users.c.email)
    ).mappings()
    return [dict(row) for row in rows]


@router.post("/analysis/{rid}/review")
def assign(rid: int, body: Assignment, user: Actor, db: DB):
    run = run_access(db, user, rid, True)
    reviewer = db.scalar(
        select(users.c.id).where(users.c.email == str(body.reviewerEmail), users.c.role == "reviewer")
    )
    if not reviewer:
        raise HTTPException(404, "No reviewer account has that email.")
    existing = db.scalar(
        select(reviews.c.id).where(
            reviews.c.runId == rid, reviews.c.reviewerId == reviewer, reviews.c.status == "pending"
        )
    )
    if existing:
        return assignment(db, get(db, reviews, existing))
    row = create(
        db,
        reviews,
        experimentId=run["experimentId"],
        runId=rid,
        researcherId=user.id,
        reviewerId=reviewer,
        status="pending",
        assignedAt=now(),
    )
    event(
        db,
        user,
        run["experimentId"],
        "review_sent",
        f"Version {run['version']} sent for review",
        reviewId=row["id"],
        runId=rid,
    )
    return assignment(db, row)


@router.get("/reviews/assigned")
def assigned(user: Actor, db: DB):
    col = reviews.c.reviewerId if user.role == "reviewer" else reviews.c.researcherId
    rows = db.execute(select(reviews).where(col == user.id).order_by(reviews.c.id.desc())).mappings()
    return [
        dict(
            assignment(db, row), experiment=public_experiment(db, get(db, experiments, row["experimentId"]))
        )
        for row in rows
    ]


@router.get("/experiments/{eid}/reviews")
def for_experiment(eid: int, user: Actor, db: DB):
    experiment_access(db, user, eid)
    query = select(reviews).where(reviews.c.experimentId == eid)
    if user.role == "reviewer":
        query = query.where(reviews.c.reviewerId == user.id)
    return [assignment(db, row) for row in db.execute(query.order_by(reviews.c.id.desc())).mappings()]


@router.get("/reviews/{key}")
def detail(key: int, user: Actor, db: DB):
    row = review_access(db, user, key)

    def children(table):
        return (
            db.execute(select(table).where(table.c.reviewId == key).order_by(table.c.id)).mappings().all()
        )

    anns = [dict(row) for row in children(annotations)]
    if anns:
        contour_map = {
            r["annotationId"]: r["contour"]
            for r in db.execute(
                select(annotation_contours).where(
                    annotation_contours.c.annotationId.in_([a["id"] for a in anns])
                )
            ).mappings()
        }
        for a in anns:
            if a["id"] in contour_map:
                a["contour"] = contour_map[a["id"]]
    return dict(assignment=assignment(db, row), comments=children(comments), annotations=anns)


def add_comment(db, user, row, text):
    comment = create(
        db, comments, reviewId=row["id"], authorId=user.id, authorName=user.name, text=text, createdAt=now()
    )
    event(db, user, row["experimentId"], "comment", "Review comment", reviewId=row["id"], detail=text[:100])
    return comment


@router.post("/reviews/{key}/comments")
def comment(key: int, body: Comment, user: Actor, db: DB):
    return add_comment(db, user, review_access(db, user, key), body.text)


@router.post("/reviews/{key}/annotations")
def suggest(key: int, body: Suggestion, user: Actor, db: DB):
    row = review_access(db, user, key, "reviewer")
    if body.objectId is not None and not db.scalar(
        select(measurements.c.objectId).where(
            measurements.c.runId == row["runId"], measurements.c.objectId == body.objectId
        )
    ):
        raise HTTPException(422, "Unknown object in this run.")
    payload = body.model_dump(exclude={"contour"})
    item = create(
        db, annotations, reviewId=key, authorId=user.id, createdAt=now(), status="open", **payload
    )
    if body.contour is not None:
        contour_pts = [[float(x), float(y)] for x, y in body.contour]
        db.execute(annotation_contours.insert().values(annotationId=item["id"], contour=contour_pts))
        item = dict(item, contour=contour_pts)
    event(
        db,
        user,
        row["experimentId"],
        "suggestion",
        "Reviewer suggestion",
        reviewId=key,
        detail=body.suggestion[:100],
    )
    return item


@router.post("/reviews/{key}/decision")
def decide(key: int, body: Decision, user: Actor, db: DB):
    row = review_access(db, user, key, "reviewer")
    if row["status"] == body.decision and not body.comment:
        return assignment(db, row)
    db.execute(reviews.update().where(reviews.c.id == key).values(status=body.decision, decidedAt=now()))
    if body.comment:
        add_comment(db, user, row, body.comment)
    event(db, user, row["experimentId"], "decision", "Review decision", reviewId=key, detail=body.decision)
    return assignment(db, get(db, reviews, key))


@router.patch("/annotations/{key}")
def resolve(key: int, body: Resolution, user: Actor, db: DB):
    ann = get(db, annotations, key)
    review_access(db, user, ann["reviewId"], "researcher")
    db.execute(annotations.update().where(annotations.c.id == key).values(status=body.status))
    return dict(ann, status=body.status)
