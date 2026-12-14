from pathlib import Path
from secrets import token_hex

from sqlalchemy import (
    Column,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
    event,
    select,
)
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.engine import Engine

DEFAULT_DB = Path(__file__).resolve().parents[1] / "cellscope.db"
metadata = MetaData()
users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String(collation="NOCASE"), nullable=False, unique=True),
    Column("password_hash", String, nullable=False),
    Column("role", String, nullable=False),
    Column("createdAt", String, nullable=False),
)


settings = Table(
    "app_settings",
    metadata,
    Column("name", String, primary_key=True),
    Column("value", String, nullable=False),
)


def local_signing_key(engine: Engine) -> str:
    with engine.begin() as conn:
        conn.execute(insert(settings).values(name="jwt_key", value=token_hex(32)).on_conflict_do_nothing())
        return conn.execute(select(settings.c.value).where(settings.c.name == "jwt_key")).scalar_one()


def open_database(path: Path) -> Engine:
    engine = create_engine(f"sqlite:///{path}", connect_args={"timeout": 55})

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    with engine.connect() as conn:
        conn.exec_driver_sql("PRAGMA journal_mode=WAL")
    metadata.create_all(engine)
    return engine
