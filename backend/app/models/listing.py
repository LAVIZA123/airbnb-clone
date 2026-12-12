from sqlalchemy import Boolean, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    slug: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)

    listing_links = relationship("ListingCategory", back_populates="category", cascade="all, delete-orphan")


class ListingCategory(Base):
    __tablename__ = "listing_categories"

    listing_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True
    )
    category_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True, index=True
    )

    listing = relationship("Listing", back_populates="category_links")
    category = relationship("Category", back_populates="listing_links")


class Amenity(Base):
    __tablename__ = "amenities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    icon: Mapped[str] = mapped_column(String(60), nullable=False, default="check")
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="essentials")

    listing_links = relationship("ListingAmenity", back_populates="amenity", cascade="all, delete-orphan")


class ListingAmenity(Base):
    __tablename__ = "listing_amenities"

    listing_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True
    )
    amenity_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("amenities.id", ondelete="CASCADE"), primary_key=True
    )

    listing = relationship("Listing", back_populates="amenity_links")
    amenity = relationship("Amenity", back_populates="listing_links")


class Listing(Base):
    __tablename__ = "listings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    host_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    property_type: Mapped[str] = mapped_column(String(60), nullable=False)
    room_type: Mapped[str] = mapped_column(String(30), nullable=False)  # 'entire_home' | 'room' | 'shared_room'
    category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    country: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[str] = mapped_column(String(220), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    nightly_price_cents: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    cleaning_fee_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_guests: Mapped[int] = mapped_column(Integer, nullable=False)
    bedrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    beds: Mapped[int] = mapped_column(Integer, nullable=False)
    bathrooms: Mapped[float] = mapped_column(Float, nullable=False)
    highlights_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    allows_pets: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    allows_infants: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    instant_book: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_guest_favorite: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    min_nights: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    max_nights: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    rating: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    review_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")  # 'active' | 'unlisted' | 'deleted'
    deleted_at: Mapped[str | None] = mapped_column(String(40), nullable=True, default=None)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False)

    host = relationship("User", back_populates="listings")
    images = relationship(
        "ListingImage",
        back_populates="listing",
        cascade="all, delete-orphan",
        order_by="ListingImage.sort_order",
    )
    amenity_links = relationship(
        "ListingAmenity",
        back_populates="listing",
        cascade="all, delete-orphan",
    )
    amenities = relationship(
        "Amenity",
        secondary="listing_amenities",
        viewonly=True,
        order_by="Amenity.name",
    )
    category_links = relationship(
        "ListingCategory",
        back_populates="listing",
        cascade="all, delete-orphan",
    )
    categories = relationship(
        "Category",
        secondary="listing_categories",
        viewonly=True,
        order_by="Category.name",
    )
    bookings = relationship("Booking", back_populates="listing")
    blocked_dates = relationship(
        "BlockedDate",
        back_populates="listing",
        cascade="all, delete-orphan",
    )
    reviews = relationship(
        "Review",
        back_populates="listing",
        cascade="all, delete-orphan",
        order_by="Review.created_at.desc()",
    )
    wishlists = relationship(
        "Wishlist",
        back_populates="listing",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("idx_listings_status_deleted", "status", "deleted_at"),
        Index("idx_listings_featured_sort", "status", "deleted_at", "is_guest_favorite", "created_at"),
    )


class ListingImage(Base):
    __tablename__ = "listing_images"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    listing_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("listings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    url: Mapped[str] = mapped_column(Text, nullable=False)
    caption: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    listing = relationship("Listing", back_populates="images")
