import json
import math
from typing import Literal, cast
from sqlalchemy import Select, and_, exists, func, or_, select
from sqlalchemy.orm import Session, selectinload
from app.models.booking import BlockedDate, Booking
from app.models.listing import Amenity, Category, Listing, ListingAmenity, ListingCategory
from app.models.review import Review
from app.models.user import User
from app.models.wishlist import Wishlist
from app.schemas.listing import (
    AvailabilityOut,
    BlockedRangeOut,
    BookedRangeOut,
    DateRangeOut,
    DestinationSuggestionOut,
    HostSummaryOut,
    ListingDetailOut,
    ListingImageOut,
    ListingOut,
    ListingsCatalogMetaOut,
    ListingsMetaInfo,
    ListingsPageOut,
    ReviewOut,
    UnavailableRangeOut,
)
from app.services.dates import add_days_utc, diff_nights, get_today_utc, is_valid_iso_date
from app.services.pricing import cents_to_dollars


DESTINATION_ALIASES: dict[str, tuple[str, ...]] = {
    "bangalore": ("bengaluru", "bangalore"),
    "bengaluru": ("bengaluru", "bangalore"),
    "bombay": ("mumbai", "bombay"),
    "mumbai": ("mumbai", "bombay"),
    "gurgaon": ("gurugram", "gurgaon"),
    "gurugram": ("gurugram", "gurgaon"),
    "calcutta": ("kolkata", "calcutta"),
    "madras": ("chennai", "madras"),
    "pondy": ("puducherry", "pondicherry"),
    "pondicherry": ("puducherry", "pondicherry"),
    "puducherry": ("puducherry", "pondicherry"),
    "banaras": ("varanasi", "banaras", "kashi"),
    "kashi": ("varanasi", "kashi"),
    "varanasi": ("varanasi", "banaras", "kashi"),
    "simla": ("shimla",),
    "dharamsala": ("dharamshala",),
    "ootacamund": ("ooty",),
    "udhagamandalam": ("ooty",),
    "alleppey": ("alappuzha", "munnar"),
    "kodagu": ("coorg", "madikeri"),
    "coorg": ("coorg", "madikeri"),
    "madikeri": ("madikeri", "coorg"),
    "kashmir": ("srinagar", "gulmarg", "jammu & kashmir"),
    "ncr": ("delhi", "noida", "gurugram"),
    "new delhi": ("delhi", "new delhi"),
    "tricity": ("chandigarh", "mohali"),
    "uae": ("dubai", "uae"),
    "united arab emirates": ("dubai", "uae"),
    "uk": ("united kingdom", "london"),
    "england": ("united kingdom", "london"),
    "britain": ("united kingdom", "london"),
    "great britain": ("united kingdom", "london"),
    "usa": ("us", "new york", "california"),
    "united states": ("us",),
    "america": ("us",),
    "nyc": ("new york",),
    "manhattan": ("new york",),
    "swiss": ("switzerland",),
    "goa": ("goa", "assagao", "anjuna", "palolem"),
    "punjab": ("punjab", "chandigarh", "mohali", "amritsar", "ludhiana"),
    "cappadocia": ("göreme", "cappadocia", "turkey"),
    "goreme": ("göreme", "cappadocia"),
}


def _expand_search_terms(raw_search: str) -> list[str]:
    cleaned = raw_search.strip().lower()
    if not cleaned:
        return []
    primary = cleaned.split(",")[0].strip() if "," in cleaned else cleaned
    terms: list[str] = []
    for candidate in (primary, cleaned):
        if candidate and candidate not in terms:
            terms.append(candidate)
        for alias_key, targets in DESTINATION_ALIASES.items():
            if candidate == alias_key or (len(candidate) >= 3 and alias_key.startswith(candidate)):
                for t in targets:
                    if t not in terms:
                        terms.append(t)
    return terms


def _parse_json_list(raw: str) -> list[str]:
    try:
        parsed = json.loads(raw)
        return [str(x) for x in parsed] if isinstance(parsed, list) else []
    except Exception:
        return []


def format_location_label(city: str, state: str, country: str) -> str:
    return ", ".join(p.strip() for p in (city, state, country) if p and p.strip())


def compute_next_available_range(
    occupied_ranges: list[tuple[str, str]],
    min_nights: int,
    preferred_start: str | None = None,
) -> DateRangeOut:
    stay_nights = max(5, min_nights)
    today = get_today_utc()
    anchor = (
        preferred_start
        if preferred_start and is_valid_iso_date(preferred_start) and preferred_start >= today
        else today
    )
    start_offset = 0 if anchor != today else 1
    for offset in range(start_offset, 121):
        start = add_days_utc(offset, anchor)
        end = add_days_utc(offset + stay_nights, anchor)
        if not any(start < occ_end and end > occ_start for occ_start, occ_end in occupied_ranges):
            return DateRangeOut(checkIn=start, checkOut=end)
    fallback_offset = 0 if anchor != today else 3
    return DateRangeOut(
        checkIn=add_days_utc(fallback_offset, anchor),
        checkOut=add_days_utc(fallback_offset + stay_nights, anchor),
    )


def build_price_histogram(prices_dollars: list[float], buckets: int = 24) -> list[int]:
    if not prices_dollars:
        return [0] * buckets
    low = min(prices_dollars)
    high = max(prices_dollars)
    span = max(1.0, high - low)
    hist = [0] * buckets
    for p in prices_dollars:
        idx = min(buckets - 1, int(((p - low) / span) * buckets))
        hist[idx] += 1
    return hist


def hydrate_listings(
    db: Session,
    listings: list[Listing],
    current_user_id: str | None = None,
    preferred_check_in: str | None = None,
    preferred_check_out: str | None = None,
) -> list[ListingOut]:
    if not listings:
        return []

    listing_ids = [l.id for l in listings]
    wishlisted_ids: set[str] = set()
    if current_user_id:
        wish_rows = db.scalars(
            select(Wishlist.listing_id).where(
                Wishlist.user_id == current_user_id,
                Wishlist.listing_id.in_(listing_ids),
            )
        ).all()
        wishlisted_ids = set(wish_rows)

    today = get_today_utc()
    booked_rows = db.execute(
        select(Booking.listing_id, Booking.check_in, Booking.check_out).where(
            Booking.listing_id.in_(listing_ids),
            Booking.status == "confirmed",
            Booking.check_out >= today,
        )
    ).all()

    blocked_rows = db.execute(
        select(BlockedDate.listing_id, BlockedDate.start_date, BlockedDate.end_date).where(
            BlockedDate.listing_id.in_(listing_ids),
            BlockedDate.end_date >= today,
        )
    ).all()

    occupied_map: dict[str, list[tuple[str, str]]] = {}
    for lid, s, e in [*booked_rows, *blocked_rows]:
        occupied_map.setdefault(lid, []).append((s, e))

    results: list[ListingOut] = []
    for l in listings:
        host_dto = (
            HostSummaryOut(
                id=l.host.id,
                name=l.host.name,
                avatarUrl=l.host.avatar_url,
                bio=l.host.bio,
                isSuperhost=bool(l.host.is_superhost),
                joinedYear=l.host.joined_year,
            )
            if l.host is not None
            else None
        )
        results.append(
            ListingOut(
                id=l.id,
                hostId=l.host_id,
                title=l.title,
                subtitle=l.subtitle,
                description=l.description,
                propertyType=l.property_type,
                roomType=cast(Literal["entire_home", "room", "shared_room"], l.room_type),
                category=l.category,
                categories=sorted({l.category, *(c.name for c in l.categories)}),
                city=l.city,
                state=l.state,
                country=l.country,
                address=l.address,
                locationLabel=format_location_label(l.city, l.state, l.country),
                lat=l.lat,
                lng=l.lng,
                nightlyPrice=cents_to_dollars(l.nightly_price_cents),
                nightlyPriceCents=l.nightly_price_cents,
                cleaningFee=cents_to_dollars(l.cleaning_fee_cents),
                cleaningFeeCents=l.cleaning_fee_cents,
                maxGuests=l.max_guests,
                bedrooms=l.bedrooms,
                beds=l.beds,
                bathrooms=l.bathrooms,
                amenities=[a.name for a in l.amenities],
                highlights=_parse_json_list(l.highlights_json),
                allowsPets=bool(l.allows_pets),
                allowsInfants=bool(l.allows_infants),
                instantBook=bool(l.instant_book),
                isGuestFavorite=bool(l.is_guest_favorite),
                minNights=l.min_nights,
                maxNights=l.max_nights,
                rating=l.rating,
                reviewCount=l.review_count,
                status=cast(Literal["active", "unlisted", "deleted"], l.status),
                images=[
                    ListingImageOut(
                        id=img.id,
                        url=img.url,
                        caption=img.caption,
                        sortOrder=img.sort_order,
                    )
                    for img in l.images
                ],
                isWishlisted=l.id in wishlisted_ids,
                nextAvailableRange=(
                    DateRangeOut(checkIn=preferred_check_in, checkOut=preferred_check_out)
                    if preferred_check_in
                    and preferred_check_out
                    and is_valid_iso_date(preferred_check_in)
                    and is_valid_iso_date(preferred_check_out)
                    and diff_nights(preferred_check_in, preferred_check_out) >= 1
                    else compute_next_available_range(
                        occupied_map.get(l.id, []),
                        l.min_nights,
                        preferred_start=preferred_check_in,
                    )
                ),
                host=host_dto,
                createdAt=l.created_at,
                updatedAt=l.updated_at,
            )
        )
    return results


def _build_filtered_stmt(
    *,
    search: str | None = None,
    category: str | None = None,
    check_in: str | None = None,
    check_out: str | None = None,
    guests: int | None = None,
    adults: int | None = None,
    children: int = 0,
    infants: int = 0,
    pets: int = 0,
    min_price: float | None = None,
    max_price: float | None = None,
    room_type: str | None = None,
    property_type: str | None = None,
    bedrooms: int | None = None,
    beds: int | None = None,
    bathrooms: float | None = None,
    amenities: list[str] | None = None,
    instant_book: bool = False,
    superhost: bool = False,
    guest_favorite: bool = False,
    allows_pets: bool = False,
) -> Select[tuple[Listing]]:
    stmt = (
        select(Listing)
        .join(User, User.id == Listing.host_id)
        .where(Listing.status == "active", Listing.deleted_at.is_(None))
    )

    if search and search.strip():
        terms = _expand_search_terms(search)
        clauses = []
        for term in terms:
            pattern = f"%{term}%"
            clauses.extend(
                [
                    Listing.city.ilike(pattern),
                    Listing.state.ilike(pattern),
                    Listing.country.ilike(pattern),
                    Listing.title.ilike(pattern),
                    Listing.subtitle.ilike(pattern),
                    Listing.address.ilike(pattern),
                ]
            )
        if clauses:
            stmt = stmt.where(or_(*clauses))

    if category and category.strip() and category.strip().lower() != "all":
        clean_cat = category.strip().lower()
        stmt = stmt.where(
            or_(
                func.lower(Listing.category) == clean_cat,
                exists(
                    select(ListingCategory.listing_id)
                    .join(Category, Category.id == ListingCategory.category_id)
                    .where(
                        ListingCategory.listing_id == Listing.id,
                        func.lower(Category.name) == clean_cat,
                    )
                ),
            )
        )

    if room_type and room_type.strip() and room_type.strip().lower() not in ("any", "any type"):
        stmt = stmt.where(Listing.room_type == room_type.strip())

    if property_type and property_type.strip():
        stmt = stmt.where(func.lower(Listing.property_type) == property_type.strip().lower())

    counted_guests = (adults if adults is not None else (guests or 0)) + (children if adults is not None else 0)
    if counted_guests > 0:
        stmt = stmt.where(Listing.max_guests >= counted_guests)

    if infants > 0:
        stmt = stmt.where(Listing.allows_infants.is_(True))

    if allows_pets or pets > 0:
        stmt = stmt.where(Listing.allows_pets.is_(True))

    if min_price is not None:
        stmt = stmt.where(Listing.nightly_price_cents >= round(min_price * 100))

    if max_price is not None:
        stmt = stmt.where(Listing.nightly_price_cents <= round(max_price * 100))

    if bedrooms is not None and bedrooms > 0:
        stmt = stmt.where(Listing.bedrooms >= bedrooms)

    if beds is not None and beds > 0:
        stmt = stmt.where(Listing.beds >= beds)

    if bathrooms is not None and bathrooms > 0:
        stmt = stmt.where(Listing.bathrooms >= bathrooms)

    if instant_book:
        stmt = stmt.where(Listing.instant_book.is_(True))

    if superhost:
        stmt = stmt.where(User.is_superhost.is_(True))

    if guest_favorite:
        stmt = stmt.where(Listing.is_guest_favorite.is_(True))

    if amenities:
        for req_amenity in amenities:
            clean = req_amenity.strip()
            if not clean:
                continue
            stmt = stmt.where(
                exists(
                    select(ListingAmenity.listing_id)
                    .join(Amenity, Amenity.id == ListingAmenity.amenity_id)
                    .where(
                        ListingAmenity.listing_id == Listing.id,
                        or_(
                            func.lower(Amenity.name) == clean.lower(),
                            func.lower(Amenity.slug) == clean.lower(),
                        ),
                    )
                )
            )

    if check_in and check_out and is_valid_iso_date(check_in) and is_valid_iso_date(check_out):
        nights = diff_nights(check_in, check_out)
        if nights >= 1:
            stmt = stmt.where(Listing.min_nights <= nights, Listing.max_nights >= nights)
            stmt = stmt.where(
                ~exists(
                    select(Booking.id).where(
                        Booking.listing_id == Listing.id,
                        Booking.status == "confirmed",
                        Booking.check_in < check_out,
                        Booking.check_out > check_in,
                    )
                )
            )
            stmt = stmt.where(
                ~exists(
                    select(BlockedDate.id).where(
                        BlockedDate.listing_id == Listing.id,
                        BlockedDate.start_date < check_out,
                        BlockedDate.end_date > check_in,
                    )
                )
            )
    elif check_in and is_valid_iso_date(check_in):
        # Incomplete date range (check-in selected without check-out): exclude listings occupied on check-in date
        stmt = stmt.where(
            ~exists(
                select(Booking.id).where(
                    Booking.listing_id == Listing.id,
                    Booking.status == "confirmed",
                    Booking.check_in <= check_in,
                    Booking.check_out > check_in,
                )
            )
        )
        stmt = stmt.where(
            ~exists(
                select(BlockedDate.id).where(
                    BlockedDate.listing_id == Listing.id,
                    BlockedDate.start_date <= check_in,
                    BlockedDate.end_date > check_in,
                )
            )
        )

    return stmt


def query_listings(
    db: Session,
    *,
    current_user_id: str | None = None,
    sort: str = "featured",
    page: int = 1,
    limit: int = 24,
    **filter_kwargs,
) -> ListingsPageOut:
    base_stmt = _build_filtered_stmt(**filter_kwargs)

    order_cols = {
        "price_asc": (Listing.nightly_price_cents.asc(), Listing.rating.desc()),
        "price_desc": (Listing.nightly_price_cents.desc(), Listing.rating.desc()),
        "rating_desc": (Listing.rating.desc(), Listing.review_count.desc()),
        "newest": (Listing.created_at.desc(),),
    }.get(sort, (Listing.created_at.asc(), Listing.is_guest_favorite.desc(), Listing.rating.desc()))

    # Query only lightweight (id, price_cents) tuples across matching rows before slicing page
    light_stmt = base_stmt.with_only_columns(Listing.id, Listing.nightly_price_cents).order_by(*order_cols)
    matched_rows = db.execute(light_stmt).all()

    total = len(matched_rows)
    safe_limit = min(100, max(1, limit))
    safe_page = max(1, page)
    total_pages = max(1, math.ceil(total / safe_limit))
    offset = (safe_page - 1) * safe_limit
    paged_ids = [r[0] for r in matched_rows[offset : offset + safe_limit]]

    prices = [cents_to_dollars(r[1]) for r in matched_rows]

    if paged_ids:
        loaded_rows = list(
            db.scalars(
                select(Listing)
                .options(
                    selectinload(Listing.host),
                    selectinload(Listing.images),
                    selectinload(Listing.amenities),
                    selectinload(Listing.categories),
                )
                .where(Listing.id.in_(paged_ids))
            ).all()
        )
        by_id = {l.id: l for l in loaded_rows}
        paged = [by_id[lid] for lid in paged_ids if lid in by_id]
    else:
        paged = []

    hydrated = hydrate_listings(
        db,
        paged,
        current_user_id,
        preferred_check_in=filter_kwargs.get("check_in"),
        preferred_check_out=filter_kwargs.get("check_out"),
    )

    return ListingsPageOut(
        listings=hydrated,
        meta=ListingsMetaInfo(
            total=total,
            page=safe_page,
            limit=safe_limit,
            totalPages=total_pages,
            minAvailablePrice=min(prices) if prices else 0.0,
            maxAvailablePrice=max(prices) if prices else 0.0,
            priceHistogram=build_price_histogram(prices),
        ),
    )


def count_listings(db: Session, **filter_kwargs) -> int:
    stmt = _build_filtered_stmt(**filter_kwargs).with_only_columns(func.count(Listing.id))
    return int(db.scalar(stmt) or 0)


def get_catalog_meta(db: Session) -> ListingsCatalogMetaOut:
    active_rows = db.execute(
        select(Listing.category, Listing.property_type, Listing.nightly_price_cents).where(
            Listing.status == "active", Listing.deleted_at.is_(None)
        )
    ).all()

    categories = sorted({r[0] for r in active_rows})
    property_types = sorted({r[1] for r in active_rows})
    prices = [cents_to_dollars(r[2]) for r in active_rows]

    amenity_names = list(
        db.scalars(
            select(Amenity.name)
            .join(ListingAmenity, ListingAmenity.amenity_id == Amenity.id)
            .join(Listing, Listing.id == ListingAmenity.listing_id)
            .where(Listing.status == "active", Listing.deleted_at.is_(None))
            .distinct()
            .order_by(Amenity.name.asc())
        ).all()
    )

    category_names = sorted(
        {
            *(r[0] for r in active_rows),
            *db.scalars(
                select(Category.name)
                .join(ListingCategory, ListingCategory.category_id == Category.id)
                .join(Listing, Listing.id == ListingCategory.listing_id)
                .where(Listing.status == "active", Listing.deleted_at.is_(None))
                .distinct()
            ).all(),
        }
    )

    return ListingsCatalogMetaOut(
        categories=category_names,
        propertyTypes=property_types,
        amenities=amenity_names,
        minPrice=min(prices) if prices else 0.0,
        maxPrice=max(prices) if prices else 1000.0,
        priceHistogram=build_price_histogram(prices),
    )


def get_destination_suggestions(db: Session, query: str | None = None) -> list[DestinationSuggestionOut]:
    base_where = [Listing.status == "active", Listing.deleted_at.is_(None)]
    terms = _expand_search_terms(query) if query and query.strip() else []

    stmt = (
        select(Listing.city, Listing.state, Listing.country, func.count(Listing.id))
        .where(*base_where)
        .group_by(Listing.city, Listing.state, Listing.country)
        .order_by(func.count(Listing.id).desc(), Listing.city.asc())
    )
    if terms:
        clauses = []
        for term in terms:
            pattern = f"%{term}%"
            clauses.extend(
                [
                    Listing.city.ilike(pattern),
                    Listing.state.ilike(pattern),
                    Listing.country.ilike(pattern),
                ]
            )
        stmt = stmt.where(or_(*clauses))

    rows = db.execute(stmt).all()
    results: list[DestinationSuggestionOut] = []

    # When querying a country/region (e.g., "India", "Switzerland", "Thailand"), surface an all-region option first
    if terms:
        country_stmt = (
            select(Listing.country, func.count(Listing.id))
            .where(*base_where)
            .where(or_(*(Listing.country.ilike(f"%{t}%") for t in terms)))
            .group_by(Listing.country)
            .order_by(func.count(Listing.id).desc())
        )
        for country_name, cnt in db.execute(country_stmt).all():
            if int(cnt) > 1 and not any(c == country_name and s == "" for _, s, c, _ in rows):
                results.append(
                    DestinationSuggestionOut(
                        label=f"All of {country_name}",
                        city=country_name,
                        state="",
                        country=country_name,
                        listingCount=int(cnt),
                    )
                )

    results.extend(
        DestinationSuggestionOut(
            label=format_location_label(city, state, country),
            city=city,
            state=state,
            country=country,
            listingCount=int(cnt),
        )
        for city, state, country, cnt in rows
    )
    return results


def get_listing_detail(
    db: Session,
    listing_id: str,
    current_user_id: str | None = None,
) -> ListingDetailOut | None:
    listing = db.scalar(
        select(Listing)
        .options(
            selectinload(Listing.host),
            selectinload(Listing.images),
            selectinload(Listing.amenities),
            selectinload(Listing.categories),
        )
        .where(Listing.id == listing_id, Listing.deleted_at.is_(None))
    )
    if not listing:
        return None
    if listing.status != "active" and listing.host_id != current_user_id:
        return None

    hydrated = hydrate_listings(db, [listing], current_user_id)[0]
    today = get_today_utc()

    review_rows = db.execute(
        select(Review, User)
        .join(User, User.id == Review.author_id)
        .where(Review.listing_id == listing_id)
        .order_by(Review.created_at.desc())
    ).all()

    reviews = [
        ReviewOut(
            id=r.id,
            rating=r.rating,
            comment=r.comment,
            createdAt=r.created_at,
            authorId=u.id,
            authorName=u.name,
            authorAvatarUrl=u.avatar_url,
        )
        for r, u in review_rows
    ]

    booked = db.execute(
        select(Booking.check_in, Booking.check_out)
        .where(
            Booking.listing_id == listing_id,
            Booking.status == "confirmed",
            Booking.check_out >= today,
        )
        .order_by(Booking.check_in.asc())
    ).all()

    blocked = db.scalars(
        select(BlockedDate)
        .where(BlockedDate.listing_id == listing_id, BlockedDate.end_date >= today)
        .order_by(BlockedDate.start_date.asc())
    ).all()

    return ListingDetailOut(
        listing=hydrated,
        reviews=reviews,
        bookedRanges=[BookedRangeOut(startDate=s, endDate=e) for s, e in booked],
        blockedRanges=[
            BlockedRangeOut(id=b.id, startDate=b.start_date, endDate=b.end_date, reason=b.reason)
            for b in blocked
        ],
    )


def get_listing_availability(db: Session, listing_id: str) -> AvailabilityOut | None:
    listing = db.scalar(
        select(Listing).where(
            Listing.id == listing_id,
            Listing.status == "active",
            Listing.deleted_at.is_(None),
        )
    )
    if not listing:
        return None

    today = get_today_utc()
    booked = db.execute(
        select(Booking.check_in, Booking.check_out)
        .where(
            Booking.listing_id == listing_id,
            Booking.status == "confirmed",
            Booking.check_out >= today,
        )
        .order_by(Booking.check_in.asc())
    ).all()

    blocked = db.scalars(
        select(BlockedDate)
        .where(BlockedDate.listing_id == listing_id, BlockedDate.end_date >= today)
        .order_by(BlockedDate.start_date.asc())
    ).all()

    booked_out = [BookedRangeOut(startDate=s, endDate=e) for s, e in booked]
    blocked_out = [
        BlockedRangeOut(id=b.id, startDate=b.start_date, endDate=b.end_date, reason=b.reason)
        for b in blocked
    ]
    unavailable = [
        *[UnavailableRangeOut(startDate=s, endDate=e, type="booked") for s, e in booked],
        *[UnavailableRangeOut(startDate=b.start_date, endDate=b.end_date, type="blocked") for b in blocked],
    ]

    return AvailabilityOut(
        listingId=listing_id,
        minNights=listing.min_nights,
        maxNights=listing.max_nights,
        bookedRanges=booked_out,
        blockedRanges=blocked_out,
        unavailableRanges=unavailable,
    )
