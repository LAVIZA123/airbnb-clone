from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), nullable=False, unique=True, index=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # 'guest' | 'host' | 'both'
    avatar_url: Mapped[str] = mapped_column(Text, nullable=False)
    bio: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_superhost: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    joined_year: Mapped[int] = mapped_column(Integer, nullable=False, default=2021)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    listings = relationship("Listing", back_populates="host")
    bookings = relationship("Booking", back_populates="guest")
    wishlists = relationship("Wishlist", back_populates="user", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="author")
