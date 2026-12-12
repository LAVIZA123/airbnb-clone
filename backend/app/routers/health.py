from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.db.session import get_db

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
def health_check(db: Session = Depends(get_db)):
    row = db.execute(text("SELECT 1")).scalar()
    return {
        "status": "ok" if row == 1 else "degraded",
        "database": "sqlite",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
