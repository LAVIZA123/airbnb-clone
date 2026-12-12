from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.db.base import Base
from app.db.session import SessionLocal, engine
import app.models  # noqa: F401 - register SQLAlchemy metadata models
from app.routers import auth, bookings, health, host, listings, reviews, wishlists
from app.seed import seed_database_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database_if_empty(db)
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Educational Airbnb clone backend built with FastAPI, SQLAlchemy, Pydantic, and SQLite.",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    prefix = settings.api_v1_prefix
    application.include_router(health.router, prefix=prefix)
    application.include_router(auth.router, prefix=prefix)
    application.include_router(listings.router, prefix=prefix)
    application.include_router(bookings.router, prefix=prefix)
    application.include_router(wishlists.router, prefix=prefix)
    application.include_router(reviews.router, prefix=prefix)
    application.include_router(host.router, prefix=prefix)

    return application


app = create_app()
