from pydantic import BaseModel, Field
from app.schemas.listing import ListingOut


class ToggleWishlistRequest(BaseModel):
    listingId: str = Field(min_length=1)
    collectionName: str = Field(default="Saved stays", min_length=1, max_length=80)


class WishlistToggleOut(BaseModel):
    saved: bool
    listingId: str
    collectionName: str | None = None


class WishlistItemOut(BaseModel):
    listing: ListingOut
    collectionName: str
    savedAt: str


class WishlistsResponse(BaseModel):
    items: list[WishlistItemOut]
    listingIds: list[str]
