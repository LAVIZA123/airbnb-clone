import base64
import hashlib
import hmac
import json
import time
from typing import Literal, cast
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from app.config import get_settings
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import DemoUserOut

DEMO_SESSION_COOKIE = "arcfront_demo_session"
TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    pad = "=" * (-len(val) % 4)
    return base64.urlsafe_b64decode(val + pad)


def sign_demo_token(user_id: str) -> str:
    secret = get_settings().auth_secret.encode("utf-8")
    now = int(time.time())
    payload = {"userId": user_id, "iat": now, "exp": now + TOKEN_TTL_SECONDS}
    encoded = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(secret, encoded.encode("ascii"), hashlib.sha256).digest())
    return f"{encoded}.{sig}"


def verify_demo_token(token: str) -> str | None:
    parts = token.split(".")
    if len(parts) != 2:
        return None
    encoded, sig = parts
    secret = get_settings().auth_secret.encode("utf-8")
    expected_sig = _b64url_encode(hmac.new(secret, encoded.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected_sig):
        return None

    try:
        payload = json.loads(_b64url_decode(encoded).decode("utf-8"))
        user_id = payload.get("userId")
        exp = payload.get("exp")
        if not isinstance(user_id, str) or not isinstance(exp, int) or exp < int(time.time()):
            return None
        return user_id
    except Exception:
        return None


def _extract_token(request: Request) -> str | None:
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    cookie_val = request.cookies.get(DEMO_SESSION_COOKIE)
    if cookie_val:
        return cookie_val
    return None


def map_user_out(user: User) -> DemoUserOut:
    return DemoUserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=cast(Literal["guest", "host", "both"], user.role),
        avatarUrl=user.avatar_url,
        bio=user.bio,
        isSuperhost=bool(user.is_superhost),
        joinedYear=user.joined_year,
    )


def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User | None:
    token = _extract_token(request)
    if not token:
        return None
    user_id = verify_demo_token(token)
    if not user_id:
        return None
    return db.get(User, user_id)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    token = _extract_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in as a demo user.",
        )
    user_id = verify_demo_token(token)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired demo session token.",
        )
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Demo user account not found.",
        )
    return user


def require_host(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in ("host", "both"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Host account required. Switch to a host demo profile to manage listings.",
        )
    return current_user
