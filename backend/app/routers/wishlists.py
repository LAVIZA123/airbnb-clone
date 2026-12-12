from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload
from app.db.session import get_db
from app.models.listing import Listing
from app.models.user import User
from app.models.wishlist import Wishlist
from app.schemas.wishlist import (
    ToggleWishlistRequest,
    WishlistItemOut,
    WishlistsResponse,
    WishlistToggleOut,
)
from app.services.auth_service import get_current_user
from app.services.listing_service import hydrate_listings

router = APIRouter(prefix="/wishlists", tags=["Wishlists"])


@router.get("", response_model=WishlistsResponse)
def get_wishlists(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(Wishlist, Listing)
        .join(Listing, Listing.id == Wishlist.listing_id)
        .options(
            selectinload(Listing.host),
            selectinload(Listing.images),
            selectinload(Listing.amenities),
        )
        .where(
            Wishlist.user_id == current_user.id,
            Listing.status == "active",
            Listing.deleted_at.is_(None),
        )
        .order_by(Wishlist.created_at.desc())
    ).all()

    listings = [l for _, l in rows]
    hydrated = hydrate_listings(db, listings, current_user.id)
    items = [
        WishlistItemOut(
            listing=hydrated[idx],
            collectionName=rows[idx][0].collection_name,
            savedAt=rows[idx][0].created_at,
        )
        for idx in range(len(rows))
    ]
    return WishlistsResponse(items=items, listingIds=[l.id for l in hydrated])


@router.post("/toggle", response_model=WishlistToggleOut)
def toggle_wishlist(
    payload: ToggleWishlistRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    listing = db.scalar(
        select(Listing).where(
            Listing.id == payload.listingId,
            Listing.status == "active",
            Listing.deleted_at.is_(None),
        )
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")

    existing = db.scalar(
        select(Wishlist).where(
            Wishlist.user_id == current_user.id,
            Wishlist.listing_id == payload.listingId,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()
        response.status_code = status.HTTP_200_OK
        return WishlistToggleOut(saved=False, listingId=payload.listingId)

    wish = Wishlist(
        id=f"wsh_{uuid.uuid4().hex[:12]}",
        user_id=current_user.id,
        listing_id=payload.listingId,
        collection_name=payload.collectionName.strip(),
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    db.add(wish)
    db.commit()
    response.status_code = status.HTTP_201_CREATED
    return WishlistToggleOut(
        saved=True,
        listingId=payload.listingId,
        collectionName=wish.collection_name,
    )


@router.delete("/{listing_id}", response_model=WishlistToggleOut)
def remove_wishlist(
    listing_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.execute(
        delete(Wishlist).where(
            Wishlist.user_id == current_user.id,
            Wishlist.listing_id == listing_id,
        )
    )
    db.commit()
    return WishlistToggleOut(saved=False, listingId=listing_id)
