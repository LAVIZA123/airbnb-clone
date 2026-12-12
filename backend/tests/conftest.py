from collections.abc import Generator
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import sessionmaker

from app.db.base import Base
from app.db.session import create_sqlite_engine, get_db
from app.main import create_app
from app.seed import seed_database_if_empty


@pytest.fixture(scope="module")
def db_file_path(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tmp_path_factory.mktemp("sqlite_data") / "test_airbnb.db"


@pytest.fixture(scope="module")
def test_engine(db_file_path: Path):
    eng = create_sqlite_engine(f"sqlite:///{db_file_path}")
    Base.metadata.create_all(bind=eng)
    TestSession = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)
    with TestSession() as db:
        seed_database_if_empty(db)
    yield eng
    eng.dispose()


@pytest.fixture(scope="module")
def client(test_engine) -> Generator[TestClient, None, None]:
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    application = create_app()

    def override_get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    application.dependency_overrides[get_db] = override_get_db
    with TestClient(application) as c:
        yield c
    application.dependency_overrides.clear()


@pytest.fixture(scope="module")
def db_session_factory(test_engine):
    return sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
