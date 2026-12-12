import os
from collections.abc import Generator
from contextlib import contextmanager
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from app.config import get_settings


def _configure_sqlite_connect(dbapi_connection, _connection_record) -> None:
    # Disable Python sqlite3's implicit transaction handling so SQLAlchemy controls BEGIN/COMMIT explicitly.
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")
    cursor.execute("PRAGMA busy_timeout = 10000;")
    try:
        cursor.execute("PRAGMA journal_mode = WAL;")
    except Exception:
        pass
    cursor.close()


def _configure_sqlite_begin(conn) -> None:
    if conn.get_execution_options().get("sqlite_immediate"):
        conn.exec_driver_sql("BEGIN IMMEDIATE")
    else:
        conn.exec_driver_sql("BEGIN")


def create_sqlite_engine(database_url: str) -> Engine:
    is_sqlite = database_url.startswith("sqlite")
    if is_sqlite and database_url != "sqlite:///:memory:":
        raw_path = database_url.replace("sqlite:///", "", 1)
        if raw_path and raw_path != ":memory:":
            parent_dir = os.path.dirname(raw_path)
            if parent_dir:
                os.makedirs(parent_dir, exist_ok=True)
    connect_args = {"check_same_thread": False, "timeout": 30.0} if is_sqlite else {}
    eng = create_engine(
        database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
    )
    if is_sqlite:
        event.listen(eng, "connect", _configure_sqlite_connect)
        event.listen(eng, "begin", _configure_sqlite_begin)
    return eng


_settings = get_settings()
engine: Engine = create_sqlite_engine(_settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def immediate_write_session(db: Session) -> Generator[Session, None, None]:
    """
    Opens a serialized SQLite BEGIN IMMEDIATE transaction bound to the same Engine.
    Prevents race conditions during concurrent booking creation.
    """
    bind_engine = db.get_bind()
    with bind_engine.connect().execution_options(sqlite_immediate=True) as conn:
        tx_session = Session(bind=conn, autoflush=False, autocommit=False, expire_on_commit=False)
        try:
            with tx_session.begin():
                yield tx_session
        finally:
            tx_session.close()
