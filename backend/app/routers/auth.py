from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.config import get_settings
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import AuthMeResponse, DemoLoginRequest, DemoLoginResponse, DemoUsersResponse
from app.services.auth_service import (
    DEMO_SESSION_COOKIE,
    TOKEN_TTL_SECONDS,
    get_optional_user,
    map_user_out,
    sign_demo_token,
)

router = APIRouter(prefix="/auth", tags=["Authentication (Demo Only)"])


@router.get("/demo-users", response_model=DemoUsersResponse)
def list_demo_users(db: Session = Depends(get_db)):
    users = list(db.scalars(select(User).order_by(User.id.asc())).all())
    return DemoUsersResponse(
        demoOnly=True,
        notice="Authentication is demonstration-only for this educational Airbnb clone.",
        users=[map_user_out(u) for u in users],
    )


@router.post("/demo-login", response_model=DemoLoginResponse)
def demo_login(
    payload: DemoLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    if payload.userId:
        user = db.get(User, payload.userId)
    else:
        user = db.scalar(select(User).where(User.email == payload.email))

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demo user not found.")

    token = sign_demo_token(user.id)
    is_prod = get_settings().environment.lower() == "production"
    response.set_cookie(
        key=DEMO_SESSION_COOKIE,
        value=token,
        httponly=True,
        secure=is_prod,
        samesite="none" if is_prod else "lax",
        path="/",
        max_age=TOKEN_TTL_SECONDS,
    )
    return DemoLoginResponse(demoOnly=True, user=map_user_out(user), token=token)


@router.post("/logout")
def logout(response: Response):
    is_prod = get_settings().environment.lower() == "production"
    response.delete_cookie(
        key=DEMO_SESSION_COOKIE,
        path="/",
        secure=is_prod,
        samesite="none" if is_prod else "lax",
    )
    return {"ok": True}


@router.get("/me", response_model=AuthMeResponse)
def auth_me(user: User | None = Depends(get_optional_user)):
    return AuthMeResponse(demoOnly=True, user=map_user_out(user) if user else None)
