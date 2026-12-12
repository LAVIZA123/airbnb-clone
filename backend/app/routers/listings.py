from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.schemas.listing import (
    AvailabilityOut,
    DestinationsResponse,
    ListingDetailOut,
    ListingsCatalogMetaOut,
    ListingsCountOut,
    ListingsPageOut,
)
from app.services.auth_service import get_optional_user
from app.services.listing_service import (
    count_listings,
    get_catalog_meta,
    get_destination_suggestions,
    get_listing_availability,
    get_listing_detail,
    query_listings,
)

router = APIRouter(prefix="/listings", tags=["Listings"])


def _parse_amenities(amenities: list[str] | None) -> list[str]:
    if not amenities:
        return []
    parsed: list[str] = []
    for item in amenities:
        for part in item.split(","):
            clean = part.strip()
            if clean:
                parsed.append(clean)
    return parsed


@router.get("/meta", response_model=ListingsCatalogMetaOut)
def listings_meta(db: Session = Depends(get_db)):
    return get_catalog_meta(db)


@router.get("/destinations", response_model=DestinationsResponse)
def listing_destinations(q: str | None = None, db: Session = Depends(get_db)):
    return DestinationsResponse(destinations=get_destination_suggestions(db, q))


@router.get("/count", response_model=ListingsCountOut)
def listings_count(
    search: str | None = None,
    location: str | None = None,
    category: str | None = None,
    checkIn: str | None = None,
    checkOut: str | None = None,
    guests: int | None = Query(default=None, ge=0),
    adults: int | None = Query(default=None, ge=0),
    children: int = Query(default=0, ge=0),
    infants: int = Query(default=0, ge=0),
    pets: int = Query(default=0, ge=0),
    minPrice: float | None = Query(default=None, ge=0),
    maxPrice: float | None = Query(default=None, ge=0),
    roomType: str | None = None,
    propertyType: str | None = None,
    bedrooms: int | None = Query(default=None, ge=0),
    beds: int | None = Query(default=None, ge=0),
    bathrooms: float | None = Query(default=None, ge=0),
    amenities: list[str] | None = Query(default=None),
    instantBook: bool = False,
    superhost: bool = False,
    guestFavorite: bool = False,
    allowsPets: bool = False,
    db: Session = Depends(get_db),
):
    cnt = count_listings(
        db,
        search=search or location,
        category=category,
        check_in=checkIn,
        check_out=checkOut,
        guests=guests,
        adults=adults,
        children=children,
        infants=infants,
        pets=pets,
        min_price=minPrice,
        max_price=maxPrice,
        room_type=roomType,
        property_type=propertyType,
        bedrooms=bedrooms,
        beds=beds,
        bathrooms=bathrooms,
        amenities=_parse_amenities(amenities),
        instant_book=instantBook,
        superhost=superhost,
        guest_favorite=guestFavorite,
        allows_pets=allowsPets,
    )
    return ListingsCountOut(count=cnt)


@router.get("", response_model=ListingsPageOut)
def list_listings(
    search: str | None = None,
    location: str | None = None,
    category: str | None = None,
    checkIn: str | None = None,
    checkOut: str | None = None,
    guests: int | None = Query(default=None, ge=0),
    adults: int | None = Query(default=None, ge=0),
    children: int = Query(default=0, ge=0),
    infants: int = Query(default=0, ge=0),
    pets: int = Query(default=0, ge=0),
    minPrice: float | None = Query(default=None, ge=0),
    maxPrice: float | None = Query(default=None, ge=0),
    roomType: str | None = None,
    propertyType: str | None = None,
    bedrooms: int | None = Query(default=None, ge=0),
    beds: int | None = Query(default=None, ge=0),
    bathrooms: float | None = Query(default=None, ge=0),
    amenities: list[str] | None = Query(default=None),
    instantBook: bool = False,
    superhost: bool = False,
    guestFavorite: bool = False,
    allowsPets: bool = False,
    sort: str = "featured",
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=24, ge=1, le=100),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return query_listings(
        db,
        current_user_id=current_user.id if current_user else None,
        sort=sort,
        page=page,
        limit=limit,
        search=search or location,
        category=category,
        check_in=checkIn,
        check_out=checkOut,
        guests=guests,
        adults=adults,
        children=children,
        infants=infants,
        pets=pets,
        min_price=minPrice,
        max_price=maxPrice,
        room_type=roomType,
        property_type=propertyType,
        bedrooms=bedrooms,
        beds=beds,
        bathrooms=bathrooms,
        amenities=_parse_amenities(amenities),
        instant_book=instantBook,
        superhost=superhost,
        guest_favorite=guestFavorite,
        allows_pets=allowsPets,
    )


@router.get("/{listing_id}/availability", response_model=AvailabilityOut)
def listing_availability(listing_id: str, db: Session = Depends(get_db)):
    result = get_listing_availability(db, listing_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    return result


@router.get("/{listing_id}", response_model=ListingDetailOut)
def listing_detail(
    listing_id: str,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    result = get_listing_detail(db, listing_id, current_user.id if current_user else None)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found.")
    return result
