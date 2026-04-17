"""
ТРСП КР3 — единое приложение, покрывающее задания 6.1 – 8.2.

Состав:
  6.1 / 6.2 — Basic-auth /auth/login-basic  (HTTPBasic, bcrypt, secrets)
  6.3       — Защита /docs в DEV, полное сокрытие в PROD
  6.4 / 6.5 — JWT /auth/login + /register + rate-limit + /protected_resource
  7.1       — RBAC: admin / user / guest, ресурсы для каждой роли
  8.1       — SQLite users(id, username, password)
  8.2       — CRUD /todos
"""

from __future__ import annotations

import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Annotated, Optional

import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import JSONResponse
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBasic,
    HTTPBasicCredentials,
    HTTPBearer,
)
from passlib.context import CryptContext
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from database import get_db_connection, init_db

# ─── Конфигурация окружения ─────────────────────────────────────────────────
load_dotenv()

MODE = os.getenv("MODE", "DEV").upper()
if MODE not in {"DEV", "PROD"}:
    raise RuntimeError(f"MODE должен быть DEV или PROD, получено: {MODE!r}")

DOCS_USER = os.getenv("DOCS_USER", "admin")
DOCS_PASSWORD = os.getenv("DOCS_PASSWORD", "supersecret")
JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 60

init_db()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
basic_auth = HTTPBasic(auto_error=False)
bearer_scheme = HTTPBearer(auto_error=False)
limiter = Limiter(key_func=get_remote_address)

# ─── FastAPI ────────────────────────────────────────────────────────────────
app = FastAPI(
    title="ТРСП КР3 — FastAPI Security Suite",
    description="6.1 … 8.2: Basic Auth, JWT, RBAC, SQLite CRUD, Rate-limit",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Too many requests"},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Pydantic-модели ────────────────────────────────────────────────────────
class UserBase(BaseModel):
    username: str = Field(min_length=2, max_length=32)


class User(UserBase):
    password: str = Field(min_length=4, max_length=128)


class UserInDB(UserBase):
    hashed_password: str
    role: str = "user"


class UserRegister(User):
    role: str = Field(default="user", pattern="^(admin|user|guest)$")


class UserPublic(BaseModel):
    id: int
    username: str
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TodoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)


class TodoUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    completed: bool


class Todo(BaseModel):
    id: int
    title: str
    description: str
    completed: bool
    owner_id: int


# ─── Вспомогательные функции ────────────────────────────────────────────────
def hash_password(raw: str) -> str:
    return pwd_context.hash(raw)


def verify_password(raw: str, hashed: str) -> bool:
    return pwd_context.verify(raw, hashed)


def find_user_constant_time(username: str) -> Optional[sqlite3.Row]:
    """Ищем пользователя, сравнивая имена через secrets.compare_digest()
    (защита от timing-атак по логину, задание 6.5)."""
    conn = get_db_connection()
    try:
        rows = conn.execute("SELECT * FROM users").fetchall()
    finally:
        conn.close()

    match: Optional[sqlite3.Row] = None
    target = username.encode()
    for row in rows:
        if secrets.compare_digest(row["username"].encode(), target):
            match = row
    return match


def create_access_token(username: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": username,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


# ─── Зависимости аутентификации ─────────────────────────────────────────────
def auth_user(
    credentials: Annotated[Optional[HTTPBasicCredentials], Depends(basic_auth)],
) -> UserPublic:
    """Basic-Auth зависимость (задания 6.1, 6.2)."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Basic"},
        )

    row = find_user_constant_time(credentials.username)
    if row is None or not verify_password(credentials.password, row["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Basic"},
        )
    return UserPublic(id=row["id"], username=row["username"], role=row["role"])


def current_user(
    credentials: Annotated[
        Optional[HTTPAuthorizationCredentials], Depends(bearer_scheme)
    ],
) -> UserPublic:
    """JWT-зависимость (задания 6.4, 6.5, 7.1)."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )
    try:
        payload = jwt.decode(
            credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM]
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    username = payload.get("sub")
    if not isinstance(username, str):
        raise HTTPException(status_code=401, detail="Invalid token payload")

    row = find_user_constant_time(username)
    if row is None:
        raise HTTPException(status_code=401, detail="User no longer exists")
    return UserPublic(id=row["id"], username=row["username"], role=row["role"])


def require_roles(*allowed: str):
    """Фабрика RBAC-зависимостей (задание 7.1)."""

    def checker(user: Annotated[UserPublic, Depends(current_user)]) -> UserPublic:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.role}' not allowed. Required: {', '.join(allowed)}",
            )
        return user

    return checker


# ─── 6.3: защита документации ───────────────────────────────────────────────
def docs_guard(
    credentials: Annotated[Optional[HTTPBasicCredentials], Depends(basic_auth)],
) -> None:
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Docs require authentication",
            headers={"WWW-Authenticate": "Basic"},
        )
    user_ok = secrets.compare_digest(
        credentials.username.encode(), DOCS_USER.encode()
    )
    pass_ok = secrets.compare_digest(
        credentials.password.encode(), DOCS_PASSWORD.encode()
    )
    if not (user_ok and pass_ok):
        raise HTTPException(
            status_code=401,
            detail="Invalid docs credentials",
            headers={"WWW-Authenticate": "Basic"},
        )


if MODE == "DEV":

    @app.get("/openapi.json", include_in_schema=False)
    async def custom_openapi(_: Annotated[None, Depends(docs_guard)]):
        return app.openapi()

    @app.get("/docs", include_in_schema=False)
    async def custom_docs(_: Annotated[None, Depends(docs_guard)]):
        return get_swagger_ui_html(
            openapi_url="/openapi.json",
            title=f"{app.title} — Swagger UI",
        )

    # /redoc остаётся скрытым (404) — задание 6.3


# ─── 6.1 / 6.2: Basic-auth логин ────────────────────────────────────────────
@app.get("/auth/login-basic", tags=["auth-basic"])
def basic_login(user: Annotated[UserPublic, Depends(auth_user)]):
    """Задания 6.1 и 6.2 — Basic-Auth защита. Возвращает приветствие."""
    return {"message": f"Welcome, {user.username}!", "secret": "You got my secret, welcome"}


# ─── 6.5: регистрация и логин с JWT ─────────────────────────────────────────
@app.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    tags=["auth"],
)
@limiter.limit("1/minute")
def register(request: Request, body: UserRegister):
    existing = find_user_constant_time(body.username)
    if existing is not None:
        raise HTTPException(status_code=409, detail="User already exists")

    hashed = hash_password(body.password)
    conn = get_db_connection()
    try:
        conn.execute(
            "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
            (body.username, hashed, body.role),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="User already exists")
    finally:
        conn.close()

    return {"message": "New user created", "username": body.username, "role": body.role}


@app.post("/login", response_model=TokenResponse, tags=["auth"])
@limiter.limit("5/minute")
def login(request: Request, body: User):
    row = find_user_constant_time(body.username)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    if not verify_password(body.password, row["password"]):
        raise HTTPException(status_code=401, detail="Authorization failed")

    token = create_access_token(row["username"], row["role"])
    return TokenResponse(access_token=token)


# ─── 6.4: защищённый ресурс ─────────────────────────────────────────────────
@app.get("/protected_resource", tags=["protected"])
def protected_resource(user: Annotated[UserPublic, Depends(current_user)]):
    return {
        "message": "Access granted",
        "user": user.model_dump(),
    }


@app.get("/me", response_model=UserPublic, tags=["protected"])
def me(user: Annotated[UserPublic, Depends(current_user)]):
    return user


# ─── 7.1: RBAC ──────────────────────────────────────────────────────────────
@app.get("/admin/stats", tags=["rbac"])
def admin_stats(user: Annotated[UserPublic, Depends(require_roles("admin"))]):
    conn = get_db_connection()
    try:
        total_users = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"]
        total_todos = conn.execute("SELECT COUNT(*) AS c FROM todos").fetchone()["c"]
        by_role = {
            r["role"]: r["c"]
            for r in conn.execute(
                "SELECT role, COUNT(*) AS c FROM users GROUP BY role"
            ).fetchall()
        }
    finally:
        conn.close()
    return {
        "admin": user.username,
        "total_users": total_users,
        "total_todos": total_todos,
        "users_by_role": by_role,
    }


@app.delete("/admin/users/{user_id}", tags=["rbac"])
def admin_delete_user(
    user_id: int, user: Annotated[UserPublic, Depends(require_roles("admin"))]
):
    if user_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    conn = get_db_connection()
    try:
        cur = conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="User not found")
    finally:
        conn.close()
    return {"message": f"User {user_id} deleted"}


@app.get("/user/area", tags=["rbac"])
def user_area(user: Annotated[UserPublic, Depends(require_roles("admin", "user"))]):
    return {"message": f"Hello {user.username}, this area is for admins and users"}


@app.get("/guest/area", tags=["rbac"])
def guest_area(
    user: Annotated[UserPublic, Depends(require_roles("admin", "user", "guest"))]
):
    return {"message": f"Hi {user.username} ({user.role}), read-only content here"}


# ─── 8.2: CRUD todos ────────────────────────────────────────────────────────
def _todo_from_row(row: sqlite3.Row) -> Todo:
    return Todo(
        id=row["id"],
        title=row["title"],
        description=row["description"] or "",
        completed=bool(row["completed"]),
        owner_id=row["owner_id"],
    )


@app.post(
    "/todos",
    response_model=Todo,
    status_code=status.HTTP_201_CREATED,
    tags=["todos"],
)
def create_todo(
    body: TodoCreate,
    user: Annotated[UserPublic, Depends(require_roles("admin", "user"))],
):
    conn = get_db_connection()
    try:
        cur = conn.execute(
            "INSERT INTO todos (title, description, owner_id) VALUES (?, ?, ?)",
            (body.title, body.description, user.id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (cur.lastrowid,)).fetchone()
    finally:
        conn.close()
    return _todo_from_row(row)


@app.get("/todos", response_model=list[Todo], tags=["todos"])
def list_todos(user: Annotated[UserPublic, Depends(current_user)]):
    conn = get_db_connection()
    try:
        if user.role == "admin":
            rows = conn.execute("SELECT * FROM todos ORDER BY id DESC").fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM todos WHERE owner_id = ? ORDER BY id DESC",
                (user.id,),
            ).fetchall()
    finally:
        conn.close()
    return [_todo_from_row(r) for r in rows]


@app.get("/todos/{todo_id}", response_model=Todo, tags=["todos"])
def get_todo(todo_id: int, user: Annotated[UserPublic, Depends(current_user)]):
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)).fetchone()
    finally:
        conn.close()
    if row is None:
        raise HTTPException(status_code=404, detail="Todo not found")
    if user.role != "admin" and row["owner_id"] != user.id:
        raise HTTPException(status_code=403, detail="Not your todo")
    return _todo_from_row(row)


@app.put("/todos/{todo_id}", response_model=Todo, tags=["todos"])
def update_todo(
    todo_id: int,
    body: TodoUpdate,
    user: Annotated[UserPublic, Depends(require_roles("admin", "user"))],
):
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Todo not found")
        if user.role != "admin" and row["owner_id"] != user.id:
            raise HTTPException(status_code=403, detail="Not your todo")
        conn.execute(
            "UPDATE todos SET title = ?, description = ?, completed = ? WHERE id = ?",
            (body.title, body.description, int(body.completed), todo_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)).fetchone()
    finally:
        conn.close()
    return _todo_from_row(row)


@app.delete("/todos/{todo_id}", tags=["todos"])
def delete_todo(
    todo_id: int,
    user: Annotated[UserPublic, Depends(require_roles("admin", "user"))],
):
    conn = get_db_connection()
    try:
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Todo not found")
        if user.role != "admin" and row["owner_id"] != user.id:
            raise HTTPException(status_code=403, detail="Not your todo")
        conn.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
        conn.commit()
    finally:
        conn.close()
    return {"message": f"Todo {todo_id} deleted"}


# ─── Служебное ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["meta"])
def health():
    return {
        "status": "ok",
        "mode": MODE,
        "docs_enabled": MODE == "DEV",
        "time": datetime.now(timezone.utc).isoformat(),
    }
