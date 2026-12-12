from typing import Literal
from pydantic import BaseModel


class ListingImageOut(BaseModel):
    id: str
    url: str
    caption: str
    sortOrder: int


class HostSummaryOut(BaseModel):
    id: str
    name: str
    avatarUrl: str
    bio: str
    isSuperhost: bool
    joinedYear: int


class DateRangeOut(BaseModel):
    checkIn: str
    checkOut: str


class ListingOut(BaseModel):
    id: str
    hostId: str
    title: str
    subtitle: str
    description: str
    propertyType: str
    roomType: Literal["entire_home", "room", "shared_room"]
    category: str
    categories: list[str] = []
    city: str
    state: str
    country: str
    address: str
    locationLabel: str
    lat: float
    lng: float
    nightlyPrice: float
    nightlyPriceCents: int
    cleaningFee: float
    cleaningFeeCents: int
    maxGuests: int
    bedrooms: int
    beds: int
    bathrooms: float
    amenities: list[str]
    highlights: list[str]
    allowsPets: bool
    allowsInfants: bool
    instantBook: bool
    isGuestFavorite: bool
    minNights: int
    maxNights: int
    rating: float
    reviewCount: int
    status: Literal["active", "unlisted", "deleted"]
    images: list[ListingImageOut]
    isWishlisted: bool
    nextAvailableRange: DateRangeOut
    host: HostSummaryOut | None = None
    createdAt: str
    updatedAt: str


class ReviewOut(BaseModel):
    id: str
    rating: float
    comment: str
    createdAt: str
    authorId: str
    authorName: str
    authorAvatarUrl: str


class BookedRangeOut(BaseModel):
    startDate: str
    endDate: str


class BlockedRangeOut(BaseModel):
    id: str
    startDate: str
    endDate: str
    reason: str


class UnavailableRangeOut(BaseModel):
    startDate: str
    endDate: str
    type: Literal["booked", "blocked"]


class ListingDetailOut(BaseModel):
    listing: ListingOut
    reviews: list[ReviewOut]
    bookedRanges: list[BookedRangeOut]
    blockedRanges: list[BlockedRangeOut]


class AvailabilityOut(BaseModel):
    listingId: str
    minNights: int
    maxNights: int
    bookedRanges: list[BookedRangeOut]
    blockedRanges: list[BlockedRangeOut]
    unavailableRanges: list[UnavailableRangeOut]


class ListingsMetaInfo(BaseModel):
    total: int
    page: int
    limit: int
    totalPages: int
    minAvailablePrice: float
    maxAvailablePrice: float
    priceHistogram: list[int]


class ListingsPageOut(BaseModel):
    listings: list[ListingOut]
    meta: ListingsMetaInfo


class ListingsCatalogMetaOut(BaseModel):
    categories: list[str]
    propertyTypes: list[str]
    amenities: list[str]
    minPrice: float
    maxPrice: float
    priceHistogram: list[int]


class ListingsCountOut(BaseModel):
    count: int


class DestinationSuggestionOut(BaseModel):
    label: str
    city: str
    state: str
    country: str
    listingCount: int


class DestinationsResponse(BaseModel):
    destinations: list[DestinationSuggestionOut]
