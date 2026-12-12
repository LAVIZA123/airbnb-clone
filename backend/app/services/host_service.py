from datetime import datetime, timezone
import json
import re
import uuid
from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, selectinload
from app.models.booking import BlockedDate, Booking
from app.models.listing import Amenity, Category, Listing, ListingAmenity, ListingCategory, ListingImage
from app.models.user import User
from app.models.wishlist import Wishlist
from app.schemas.host import (
    BlockDateItemOut,
    BlockDateResponse,
    BlockDatesRequest,
    CreateListingRequest,
    DeleteListingResponse,
    HostDashboardOut,
    HostDashboardSummary,
    HostReservationOut,
    HostUpcomingReservationOut,
    UpdateListingRequest,
)
from app.schemas.listing import ListingOut
from app.services.dates import add_days_utc, diff_nights, get_today_utc, is_valid_iso_date
from app.services.listing_service import hydrate_listings
from app.services.pricing import cents_to_dollars


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "amenity"


def resolve_amenities(db: Session, names: list[str]) -> list[Amenity]:
    seen_slugs: set[str] = set()
    resolved: list[Amenity] = []
    for raw in names:
        clean = raw.strip()
        if not clean:
            continue
        slug = _slugify(clean)
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)

        existing = db.scalar(
            select(Amenity).where(
                (func.lower(Amenity.name) == clean.lower()) | (Amenity.slug == slug)
            )
        )
        if not existing:
            existing = Amenity(name=clean, slug=slug, icon="check", category="general")
            db.add(existing)
            db.flush()
        resolved.append(existing)
    return resolved


def resolve_categories(db: Session, names: list[str]) -> list[Category]:
    seen_slugs: set[str] = set()
    resolved: list[Category] = []
    for raw in names:
        clean = raw.strip()
        if not clean:
            continue
        slug = _slugify(clean)
        if slug in seen_slugs:
            continue
        seen_slugs.add(slug)

        existing = db.scalar(
            select(Category).where(
                (func.lower(Category.name) == clean.lower()) | (Category.slug == slug)
            )
        )
        if not existing:
            existing = Category(name=clean, slug=slug)
            db.add(existing)
            db.flush()
        resolved.append(existing)
    return resolved


def get_host_dashboard(db: Session, host: User) -> HostDashboardOut:
    today = get_today_utc()
    thirty_days_ago = add_days_utc(-30, today)

    listings = list(
        db.scalars(
            select(Listing).where(Listing.host_id == host.id, Listing.deleted_at.is_(None))
        ).all()
    )
    total_listings = len(listings)
    active_listings = sum(1 for l in listings if l.status == "active")
    rated = [l.rating for l in listings if l.review_count > 0]
    overall_rating = round(sum(rated) / len(rated), 2) if rated else 0.0
    total_reviews = sum(l.review_count for l in listings)

    booking_rows = db.execute(
        select(Booking, User)
        .join(Listing, Listing.id == Booking.listing_id)
        .join(User, User.id == Booking.guest_id)
        .where(Listing.host_id == host.id)
        .order_by(Booking.check_in.asc())
    ).all()

    total_bookings = len(booking_rows)
    bookings_30d = sum(1 for b, _ in booking_rows if b.created_at[:10] >= thirty_days_ago)
    confirmed = [(b, g) for b, g in booking_rows if b.status == "confirmed"]
    total_earnings_cents = sum(b.subtotal_cents + b.cleaning_fee_cents for b, _ in confirmed)
    check_ins_today = sum(1 for b, _ in confirmed if b.check_in == today)
    check_outs_today = sum(1 for b, _ in confirmed if b.check_out == today)
    in_progress = sum(1 for b, _ in confirmed if b.check_in <= today < b.check_out)

    upcoming = [
        HostUpcomingReservationOut(
            id=b.id,
            listingId=b.listing_id,
            listingTitle=b.listing_title_snapshot,
            checkIn=b.check_in,
            checkOut=b.check_out,
            nights=b.nights,
            adults=b.adults,
            children=b.children,
            status=b.status,
            hostPayout=cents_to_dollars(b.subtotal_cents + b.cleaning_fee_cents),
            guestId=g.id,
            guestName=g.name,
            guestAvatarUrl=g.avatar_url,
        )
        for b, g in confirmed
        if b.check_out >= today
    ][:10]

    return HostDashboardOut(
        summary=HostDashboardSummary(
            totalListings=total_listings,
            activeListings=active_listings,
            overallRating=overall_rating,
            totalReviews=total_reviews,
            totalBookings=total_bookings,
            bookings30d=bookings_30d,
            totalEarnings=cents_to_dollars(total_earnings_cents),
            checkInsToday=check_ins_today,
            checkOutsToday=check_outs_today,
            tripsInProgress=in_progress,
        ),
        upcomingReservations=upcoming,
    )


def get_host_listings(db: Session, host: User) -> list[ListingOut]:
    rows = list(
        db.scalars(
            select(Listing)
            .options(
                selectinload(Listing.host),
                selectinload(Listing.images),
                selectinload(Listing.amenities),
                selectinload(Listing.categories),
            )
            .where(Listing.host_id == host.id, Listing.deleted_at.is_(None))
            .order_by(Listing.updated_at.desc())
        ).all()
    )
    return hydrate_listings(db, rows, host.id)


def get_host_reservations(db: Session, host: User) -> list[HostReservationOut]:
    rows = db.execute(
        select(Booking, User)
        .join(Listing, Listing.id == Booking.listing_id)
        .join(User, User.id == Booking.guest_id)
        .where(Listing.host_id == host.id)
        .order_by(Booking.check_in.desc(), Booking.created_at.desc())
    ).all()

    return [
        HostReservationOut(
            id=b.id,
            listingId=b.listing_id,
            listingTitle=b.listing_title_snapshot,
            listingLocation=b.listing_location_snapshot,
            listingImage=b.listing_image_snapshot,
            checkIn=b.check_in,
            checkOut=b.check_out,
            nights=b.nights,
            adults=b.adults,
            children=b.children,
            infants=b.infants,
            pets=b.pets,
            hostPayout=cents_to_dollars(b.subtotal_cents + b.cleaning_fee_cents),
            total=cents_to_dollars(b.total_cents),
            status=b.status,
            createdAt=b.created_at,
            guestId=g.id,
            guestName=g.name,
            guestAvatarUrl=g.avatar_url,
            guestEmail=g.email,
        )
        for b, g in rows
    ]


def create_host_listing(db: Session, host: User, payload: CreateListingRequest) -> ListingOut:
    listing_id = f"lst_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc).isoformat()

    listing = Listing(
        id=listing_id,
        host_id=host.id,
        title=payload.title.strip(),
        subtitle=(payload.subtitle or f"{payload.propertyType} in {payload.city}").strip(),
        description=payload.description.strip(),
        property_type=payload.propertyType.strip(),
        room_type=payload.roomType,
        category=payload.category.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        country=payload.country.strip(),
        address=payload.address.strip(),
        lat=payload.lat,
        lng=payload.lng,
        nightly_price_cents=round(payload.nightlyPrice * 100),
        cleaning_fee_cents=round(payload.cleaningFee * 100),
        max_guests=payload.maxGuests,
        bedrooms=payload.bedrooms,
        beds=payload.beds,
        bathrooms=payload.bathrooms,
        highlights_json=json.dumps(payload.highlights),
        allows_pets=payload.allowsPets,
        allows_infants=payload.allowsInfants,
        instant_book=payload.instantBook,
        is_guest_favorite=False,
        min_nights=payload.minNights,
        max_nights=payload.maxNights,
        rating=0.0,
        review_count=0,
        status="active",
        deleted_at=None,
        created_at=now,
        updated_at=now,
    )
    db.add(listing)
    db.flush()

    for idx, img in enumerate(payload.images):
        db.add(
            ListingImage(
                id=f"img_{uuid.uuid4().hex[:12]}",
                listing_id=listing_id,
                url=str(img.url),
                caption=img.caption,
                sort_order=idx,
            )
        )

    amenities = resolve_amenities(db, payload.amenities)
    for amenity in amenities:
        db.add(ListingAmenity(listing_id=listing_id, amenity_id=amenity.id))

    cat_names = [payload.category, *payload.categories]
    for cat in resolve_categories(db, cat_names):
        db.add(ListingCategory(listing_id=listing_id, category_id=cat.id))

    db.commit()

    hydrated = db.scalar(
        select(Listing)
        .options(
            selectinload(Listing.host),
            selectinload(Listing.images),
            selectinload(Listing.amenities),
            selectinload(Listing.categories),
        )
        .where(Listing.id == listing_id)
    )
    return hydrate_listings(db, [hydrated], host.id)[0]


def _get_owned_listing_or_403(db: Session, listing_id: str, actor: User, action_label: str) -> Listing:
    listing = db.scalar(
        select(Listing)
        .options(
            selectinload(Listing.host),
            selectinload(Listing.images),
            selectinload(Listing.amenities),
        )
        .where(Listing.id == listing_id, Listing.deleted_at.is_(None))
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    if listing.host_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You do not have permission to {action_label} another host’s listing.",
        )
    return listing


def update_host_listing(
    db: Session, listing_id: str, actor: User, payload: UpdateListingRequest
) -> ListingOut:
    listing = _get_owned_listing_or_403(db, listing_id, actor, "edit")

    if payload.title is not None:
        listing.title = payload.title.strip()
    if payload.subtitle is not None:
        listing.subtitle = payload.subtitle.strip()
    if payload.description is not None:
        listing.description = payload.description.strip()
    if payload.propertyType is not None:
        listing.property_type = payload.propertyType.strip()
    if payload.roomType is not None:
        listing.room_type = payload.roomType
    if payload.category is not None:
        listing.category = payload.category.strip()
    if payload.city is not None:
        listing.city = payload.city.strip()
    if payload.state is not None:
        listing.state = payload.state.strip()
    if payload.country is not None:
        listing.country = payload.country.strip()
    if payload.address is not None:
        listing.address = payload.address.strip()
    if payload.lat is not None:
        listing.lat = payload.lat
    if payload.lng is not None:
        listing.lng = payload.lng
    if payload.nightlyPrice is not None:
        listing.nightly_price_cents = round(payload.nightlyPrice * 100)
    if payload.cleaningFee is not None:
        listing.cleaning_fee_cents = round(payload.cleaningFee * 100)
    if payload.maxGuests is not None:
        listing.max_guests = payload.maxGuests
    if payload.bedrooms is not None:
        listing.bedrooms = payload.bedrooms
    if payload.beds is not None:
        listing.beds = payload.beds
    if payload.bathrooms is not None:
        listing.bathrooms = payload.bathrooms
    if payload.highlights is not None:
        listing.highlights_json = json.dumps(payload.highlights)
    if payload.allowsPets is not None:
        listing.allows_pets = payload.allowsPets
    if payload.allowsInfants is not None:
        listing.allows_infants = payload.allowsInfants
    if payload.instantBook is not None:
        listing.instant_book = payload.instantBook
    if payload.minNights is not None:
        listing.min_nights = payload.minNights
    if payload.maxNights is not None:
        listing.max_nights = payload.maxNights
    if payload.status is not None:
        listing.status = payload.status

    if payload.images is not None:
        db.execute(delete(ListingImage).where(ListingImage.listing_id == listing_id))
        for idx, img in enumerate(payload.images):
            db.add(
                ListingImage(
                    id=f"img_{uuid.uuid4().hex[:12]}",
                    listing_id=listing_id,
                    url=str(img.url),
                    caption=img.caption,
                    sort_order=idx,
                )
            )

    if payload.amenities is not None:
        db.execute(delete(ListingAmenity).where(ListingAmenity.listing_id == listing_id))
        amenities = resolve_amenities(db, payload.amenities)
        for amenity in amenities:
            db.add(ListingAmenity(listing_id=listing_id, amenity_id=amenity.id))

    if payload.category is not None or payload.categories is not None:
        db.execute(delete(ListingCategory).where(ListingCategory.listing_id == listing_id))
        cat_names = [payload.category or listing.category, *(payload.categories or [])]
        for cat in resolve_categories(db, cat_names):
            db.add(ListingCategory(listing_id=listing_id, category_id=cat.id))

    listing.updated_at = datetime.now(timezone.utc).isoformat()
    db.commit()
    db.expire(listing)

    refreshed = db.scalar(
        select(Listing)
        .options(
            selectinload(Listing.host),
            selectinload(Listing.images),
            selectinload(Listing.amenities),
            selectinload(Listing.categories),
        )
        .where(Listing.id == listing_id)
    )
    return hydrate_listings(db, [refreshed], actor.id)[0]


def soft_delete_host_listing(db: Session, listing_id: str, actor: User) -> DeleteListingResponse:
    listing = _get_owned_listing_or_403(db, listing_id, actor, "delete")
    now = datetime.now(timezone.utc).isoformat()
    listing.status = "deleted"
    listing.deleted_at = now
    listing.updated_at = now
    db.execute(delete(Wishlist).where(Wishlist.listing_id == listing_id))
    db.commit()
    return DeleteListingResponse(
        deleted=True,
        softDeleted=True,
        listingId=listing_id,
        deletedAt=now,
    )


def block_listing_dates(
    db: Session, listing_id: str, actor: User, payload: BlockDatesRequest
) -> BlockDateResponse:
    _get_owned_listing_or_403(db, listing_id, actor, "block dates on")

    if (
        not is_valid_iso_date(payload.startDate)
        or not is_valid_iso_date(payload.endDate)
        or diff_nights(payload.startDate, payload.endDate) < 1
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="startDate and endDate must be valid YYYY-MM-DD dates with endDate > startDate.",
        )

    overlap = db.scalar(
        select(Booking.id).where(
            Booking.listing_id == listing_id,
            Booking.status == "confirmed",
            Booking.check_in < payload.endDate,
            Booking.check_out > payload.startDate,
        ).limit(1)
    )
    if overlap:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot block dates that overlap a confirmed guest booking.",
        )

    now = datetime.now(timezone.utc).isoformat()
    block = BlockedDate(
        id=f"blk_{uuid.uuid4().hex[:12]}",
        listing_id=listing_id,
        start_date=payload.startDate,
        end_date=payload.endDate,
        reason=payload.reason.strip() or "Host blocked",
        created_at=now,
    )
    db.add(block)
    db.commit()

    return BlockDateResponse(
        blockedDate=BlockDateItemOut(
            id=block.id,
            listingId=listing_id,
            startDate=block.start_date,
            endDate=block.end_date,
            reason=block.reason,
            createdAt=block.created_at,
        )
    )


def unblock_listing_dates(db: Session, listing_id: str, block_id: str, actor: User) -> None:
    _get_owned_listing_or_403(db, listing_id, actor, "unblock dates on")
    db.execute(
        delete(BlockedDate).where(BlockedDate.id == block_id, BlockedDate.listing_id == listing_id)
    )
    db.commit()
