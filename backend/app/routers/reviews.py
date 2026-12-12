from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.listing import Listing
from app.models.review import Review
from app.models.user import User
from app.schemas.listing import ReviewOut
from app.schemas.review import CreateReviewRequest, CreateReviewResponse, ReviewsListResponse
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/listings/{listing_id}/reviews", tags=["Reviews"])


@router.get("", response_model=ReviewsListResponse)
def list_reviews(listing_id: str, db: Session = Depends(get_db)):
    listing = db.scalar(
        select(Listing).where(Listing.id == listing_id, Listing.deleted_at.is_(None))
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")

    rows = db.execute(
        select(Review, User)
        .join(User, User.id == Review.author_id)
        .where(Review.listing_id == listing_id)
        .order_by(Review.created_at.desc())
    ).all()

    return ReviewsListResponse(
        reviews=[
            ReviewOut(
                id=r.id,
                rating=r.rating,
                comment=r.comment,
                createdAt=r.created_at,
                authorId=u.id,
                authorName=u.name,
                authorAvatarUrl=u.avatar_url,
            )
            for r, u in rows
        ]
    )


@router.post("", response_model=CreateReviewResponse, status_code=status.HTTP_201_CREATED)
def create_review(
    listing_id: str,
    payload: CreateReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = db.scalar(
        select(Listing).where(
            Listing.id == listing_id,
            Listing.status == "active",
            Listing.deleted_at.is_(None),
        )
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")

    now = datetime.now(timezone.utc).isoformat()
    review = Review(
        id=f"rev_{uuid.uuid4().hex[:12]}",
        listing_id=listing_id,
        author_id=current_user.id,
        rating=payload.rating,
        comment=payload.comment.strip(),
        created_at=now,
    )
    db.add(review)
    db.flush()

    cnt, avg_rating = db.execute(
        select(func.count(Review.id), func.avg(Review.rating)).where(Review.listing_id == listing_id)
    ).one()

    listing.review_count = int(cnt or 0)
    listing.rating = round(float(avg_rating or 0.0), 2)
    listing.updated_at = now
    db.commit()

    return CreateReviewResponse(
        review=ReviewOut(
            id=review.id,
            rating=review.rating,
            comment=review.comment,
            createdAt=review.created_at,
            authorId=current_user.id,
            authorName=current_user.name,
            authorAvatarUrl=current_user.avatar_url,
        ),
        rating=listing.rating,
        reviewCount=listing.review_count,
    )
