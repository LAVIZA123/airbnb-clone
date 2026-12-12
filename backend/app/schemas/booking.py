from typing import Literal
from pydantic import BaseModel, Field


class PriceBreakdownOut(BaseModel):
    nightlyPriceCents: int
    nightlyPrice: float
    nights: int
    subtotalCents: int
    subtotal: float
    cleaningFeeCents: int
    cleaningFee: float
    serviceFeeCents: int
    serviceFee: float
    taxCents: int
    tax: float
    totalCents: int
    total: float
    payNowCents: int
    payNow: float
    payLaterCents: int
    payLater: float


class GuestCapacityRulesOut(BaseModel):
    maxInfants: int
    maxPets: int
    description: str


class QuoteRequest(BaseModel):
    listingId: str = Field(min_length=1)
    checkIn: str = Field(min_length=10, max_length=10)
    checkOut: str = Field(min_length=10, max_length=10)
    adults: int = Field(default=1, ge=1, le=20)
    children: int = Field(default=0, ge=0, le=20)
    infants: int = Field(default=0, ge=0, le=5)
    pets: int = Field(default=0, ge=0, le=5)


class QuoteResponse(BaseModel):
    available: bool
    conflictReason: str | None = None
    breakdown: PriceBreakdownOut
    guestCapacityRules: GuestCapacityRulesOut


class CreateBookingRequest(BaseModel):
    listingId: str = Field(min_length=1)
    checkIn: str = Field(min_length=10, max_length=10)
    checkOut: str = Field(min_length=10, max_length=10)
    adults: int = Field(default=1, ge=1, le=20)
    children: int = Field(default=0, ge=0, le=20)
    infants: int = Field(default=0, ge=0, le=5)
    pets: int = Field(default=0, ge=0, le=5)
    paymentPlan: Literal["full", "part_now"] = "full"


class BookingGuestsOut(BaseModel):
    adults: int
    children: int
    infants: int
    pets: int
    totalCounted: int


class BookingPricingOut(BaseModel):
    nightlyPrice: float
    subtotal: float
    cleaningFee: float
    serviceFee: float
    tax: float
    total: float
    totalCents: int
    amountPaid: float
    amountPaidCents: int
    paymentPlan: Literal["full", "part_now"]


class BookingOut(BaseModel):
    id: str
    listingId: str
    guestId: str
    checkIn: str
    checkOut: str
    nights: int
    guests: BookingGuestsOut
    pricing: BookingPricingOut
    paymentStatus: str
    status: Literal["confirmed", "cancelled"]
    tripState: Literal["upcoming", "check_in_today", "past", "cancelled"]
    cancelledAt: str | None = None
    listingTitle: str
    listingLocation: str
    listingImage: str
    listingAvailable: bool
    hostName: str | None = None
    createdAt: str


class CreateBookingResponse(BaseModel):
    demoPaymentNotice: str
    booking: BookingOut


class BookingSingleResponse(BaseModel):
    booking: BookingOut


class CancelBookingResponse(BaseModel):
    message: str
    booking: BookingOut


class TripsResponse(BaseModel):
    bookings: list[BookingOut]
    upcoming: list[BookingOut]
    past: list[BookingOut]
    cancelled: list[BookingOut]
