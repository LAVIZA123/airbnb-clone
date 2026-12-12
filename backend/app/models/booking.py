from sqlalchemy import ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    listing_id: Mapped[str] = mapped_column(String(64), ForeignKey("listings.id"), nullable=False)
    guest_id: Mapped[str] = mapped_column(String(64), ForeignKey("users.id"), nullable=False, index=True)
    check_in: Mapped[str] = mapped_column(String(10), nullable=False)
    check_out: Mapped[str] = mapped_column(String(10), nullable=False)
    nights: Mapped[int] = mapped_column(Integer, nullable=False)
    adults: Mapped[int] = mapped_column(Integer, nullable=False)
    children: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    infants: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pets: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    nightly_price_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    subtotal_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    cleaning_fee_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    service_fee_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    tax_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    total_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    payment_plan: Mapped[str] = mapped_column(String(20), nullable=False, default="full")
    amount_paid_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    payment_status: Mapped[str] = mapped_column(String(30), nullable=False, default="demo_paid")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="confirmed")  # 'confirmed' | 'cancelled'
    cancelled_at: Mapped[str | None] = mapped_column(String(40), nullable=True, default=None)
    listing_title_snapshot: Mapped[str] = mapped_column(String(160), nullable=False)
    listing_location_snapshot: Mapped[str] = mapped_column(String(180), nullable=False)
    listing_image_snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    listing = relationship("Listing", back_populates="bookings")
    guest = relationship("User", back_populates="bookings")

    __table_args__ = (
        Index("idx_bookings_listing_status_dates", "listing_id", "status", "check_in", "check_out"),
    )


class BlockedDate(Base):
    __tablename__ = "blocked_dates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    listing_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("listings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    start_date: Mapped[str] = mapped_column(String(10), nullable=False)
    end_date: Mapped[str] = mapped_column(String(10), nullable=False)
    reason: Mapped[str] = mapped_column(String(140), nullable=False, default="Host blocked")
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    listing = relationship("Listing", back_populates="blocked_dates")
