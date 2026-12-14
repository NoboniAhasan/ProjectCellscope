from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from .database import users

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash("invalid-account")
bearer = HTTPBearer(auto_error=False)
Role = Literal["researcher", "reviewer"]


class Login(BaseModel):
    email: EmailStr
    password: str


class Registration(Login):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2)]
    password: str = Field(min_length=6)
    role: Role


class User(BaseModel):
    id: int
    name: str
    email: str
    role: Role
    createdAt: str


class AuthResponse(BaseModel):
    user: User
    token: str


def session(request: Request, user: User) -> AuthResponse:
    expiry = datetime.now(timezone.utc) + timedelta(hours=24)
    token = jwt.encode({"sub": str(user.id), "exp": expiry}, request.app.state.jwt_key, algorithm="HS256")
    return AuthResponse(user=user, token=token)


@router.post("/register")
def register(body: Registration, request: Request) -> AuthResponse:
    statement = insert(users).values(
        name=body.name,
        email=str(body.email).lower(),
        password_hash=passwords.hash(body.password),
        role=body.role,
        createdAt=datetime.now(timezone.utc).isoformat(),
    )
    try:
        with request.app.state.db.begin() as conn:
            user = conn.execute(statement.returning(users)).mappings().one()
    except IntegrityError:
        raise HTTPException(409, "An account with this email already exists.") from None
    return session(request, User.model_validate(user))


@router.post("/login")
def login(body: Login, request: Request) -> AuthResponse:
    with request.app.state.db.connect() as conn:
        row = conn.execute(select(users).where(users.c.email == str(body.email).lower())).mappings().first()
    valid = passwords.verify(body.password, row["password_hash"] if row else dummy_hash)
    if not row or not valid:
        raise HTTPException(401, "Incorrect email or password.")
    return session(request, User.model_validate(row))


def get_current_user(
    request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)
) -> User:
    unauthorized = HTTPException(401, "Sign in with a valid token.", headers={"WWW-Authenticate": "Bearer"})
    if credentials is None:
        raise unauthorized
    try:
        claims = jwt.decode(
            credentials.credentials,
            request.app.state.jwt_key,
            algorithms=["HS256"],
            options={"require": ["exp", "sub"]},
        )
        user_id = int(claims["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise unauthorized from None
    with request.app.state.db.connect() as conn:
        row = conn.execute(select(users).where(users.c.id == user_id)).mappings().first()
    if not row:
        raise unauthorized
    return User.model_validate(row)


@router.get("/me")
def me(user: User = Depends(get_current_user)) -> User:
    return user
