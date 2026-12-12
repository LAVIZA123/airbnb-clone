from typing import Literal
from pydantic import BaseModel, Field, HttpUrl
from app.schemas.listing import ListingOut


class ListingImageInput(BaseModel):
    url: HttpUrl
    caption: str = Field(default="", max_length=160)


class CreateListingRequest(BaseModel):
    title: str = Field(min_length=5, max_length=140)
    subtitle: str = Field(default="", max_length=160)
    description: str = Field(min_length=20, max_length=4000)
    propertyType: str = Field(min_length=2, max_length=60)
    roomType: Literal["entire_home", "room", "shared_room"]
    category: str = Field(min_length=2, max_length=60)
    categories: list[str] = Field(default_factory=list, max_length=8)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(default="", max_length=80)
    country: str = Field(min_length=2, max_length=80)
    address: str = Field(min_length=3, max_length=200)
    lat: float = Field(ge=-90.0, le=90.0)
    lng: float = Field(ge=-180.0, le=180.0)
    nightlyPrice: float = Field(gt=0.0, le=100000.0)
    cleaningFee: float = Field(default=0.0, ge=0.0, le=10000.0)
    maxGuests: int = Field(ge=1, le=30)
    bedrooms: int = Field(ge=0, le=20)
    beds: int = Field(ge=1, le=40)
    bathrooms: float = Field(ge=0.5, le=20.0)
    amenities: list[str] = Field(min_length=1, max_length=40)
    highlights: list[str] = Field(default_factory=list, max_length=10)
    allowsPets: bool = False
    allowsInfants: bool = True
    instantBook: bool = True
    minNights: int = Field(default=1, ge=1, le=30)
    maxNights: int = Field(default=30, ge=1, le=365)
    images: list[ListingImageInput] = Field(min_length=1, max_length=15)


class UpdateListingRequest(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=140)
    subtitle: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, min_length=20, max_length=4000)
    propertyType: str | None = Field(default=None, min_length=2, max_length=60)
    roomType: Literal["entire_home", "room", "shared_room"] | None = None
    category: str | None = Field(default=None, min_length=2, max_length=60)
    categories: list[str] | None = Field(default=None, max_length=8)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    state: str | None = Field(default=None, max_length=80)
    country: str | None = Field(default=None, min_length=2, max_length=80)
    address: str | None = Field(default=None, min_length=3, max_length=200)
    lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    lng: float | None = Field(default=None, ge=-180.0, le=180.0)
    nightlyPrice: float | None = Field(default=None, gt=0.0, le=100000.0)
    cleaningFee: float | None = Field(default=None, ge=0.0, le=10000.0)
    maxGuests: int | None = Field(default=None, ge=1, le=30)
    bedrooms: int | None = Field(default=None, ge=0, le=20)
    beds: int | None = Field(default=None, ge=1, le=40)
    bathrooms: float | None = Field(default=None, ge=0.5, le=20.0)
    amenities: list[str] | None = Field(default=None, min_length=1, max_length=40)
    highlights: list[str] | None = Field(default=None, max_length=10)
    allowsPets: bool | None = None
    allowsInfants: bool | None = None
    instantBook: bool | None = None
    minNights: int | None = Field(default=None, ge=1, le=30)
    maxNights: int | None = Field(default=None, ge=1, le=365)
    status: Literal["active", "unlisted"] | None = None
    images: list[ListingImageInput] | None = Field(default=None, min_length=1, max_length=15)


class BlockDatesRequest(BaseModel):
    startDate: str = Field(min_length=10, max_length=10)
    endDate: str = Field(min_length=10, max_length=10)
    reason: str = Field(default="Host blocked", max_length=140)


class HostListingResponse(BaseModel):
    listing: ListingOut


class HostListingsResponse(BaseModel):
    listings: list[ListingOut]


class DeleteListingResponse(BaseModel):
    deleted: bool
    softDeleted: bool
    listingId: str
    deletedAt: str


class HostDashboardSummary(BaseModel):
    totalListings: int
    activeListings: int
    overallRating: float
    totalReviews: int
    totalBookings: int
    bookings30d: int
    totalEarnings: float
    checkInsToday: int
    checkOutsToday: int
    tripsInProgress: int


class HostUpcomingReservationOut(BaseModel):
    id: str
    listingId: str
    listingTitle: str
    checkIn: str
    checkOut: str
    nights: int
    adults: int
    children: int
    status: str
    hostPayout: float
    guestId: str
    guestName: str
    guestAvatarUrl: str


class HostDashboardOut(BaseModel):
    summary: HostDashboardSummary
    upcomingReservations: list[HostUpcomingReservationOut]


class HostReservationOut(BaseModel):
    id: str
    listingId: str
    listingTitle: str
    listingLocation: str
    listingImage: str
    checkIn: str
    checkOut: str
    nights: int
    adults: int
    children: int
    infants: int
    pets: int
    hostPayout: float
    total: float
    status: str
    createdAt: str
    guestId: str
    guestName: str
    guestAvatarUrl: str
    guestEmail: str


class HostReservationsResponse(BaseModel):
    reservations: list[HostReservationOut]


class BlockDateItemOut(BaseModel):
    id: str
    listingId: str
    startDate: str
    endDate: str
    reason: str
    createdAt: str


class BlockDateResponse(BaseModel):
    blockedDate: BlockDateItemOut


class UnblockDateResponse(BaseModel):
    unblocked: bool
    blockId: str
