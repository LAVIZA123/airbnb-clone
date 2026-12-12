from datetime import datetime, timezone
from typing import Literal, cast
import uuid
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from app.db.session import immediate_write_session
from app.models.booking import BlockedDate, Booking
from app.models.listing import Listing
from app.models.user import User
from app.schemas.booking import (
    BookingGuestsOut,
    BookingOut,
    BookingPricingOut,
    CancelBookingResponse,
    CreateBookingRequest,
    CreateBookingResponse,
    QuoteRequest,
    QuoteResponse,
    TripsResponse,
)
from app.services.dates import get_today_utc
from app.services.listing_service import format_location_label
from app.services.pricing import calculate_price_breakdown, cents_to_dollars
from app.services.validation import GUEST_CAPACITY_RULES, validate_dates_and_guests


def map_booking_out(booking: Booking, listing: Listing | None, host: User | None) -> BookingOut:
    today = get_today_utc()
    trip_state: Literal["upcoming", "check_in_today", "past", "cancelled"] = "upcoming"
    if booking.status == "cancelled":
        trip_state = "cancelled"
    elif booking.check_out <= today:
        trip_state = "past"
    elif booking.check_in == today:
        trip_state = "check_in_today"

    listing_available = bool(listing and listing.status == "active" and listing.deleted_at is None)

    return BookingOut(
        id=booking.id,
        listingId=booking.listing_id,
        guestId=booking.guest_id,
        checkIn=booking.check_in,
        checkOut=booking.check_out,
        nights=booking.nights,
        guests=BookingGuestsOut(
            adults=booking.adults,
            children=booking.children,
            infants=booking.infants,
            pets=booking.pets,
            totalCounted=booking.adults + booking.children,
        ),
        pricing=BookingPricingOut(
            nightlyPrice=cents_to_dollars(booking.nightly_price_cents),
            subtotal=cents_to_dollars(booking.subtotal_cents),
            cleaningFee=cents_to_dollars(booking.cleaning_fee_cents),
            serviceFee=cents_to_dollars(booking.service_fee_cents),
            tax=cents_to_dollars(booking.tax_cents),
            total=cents_to_dollars(booking.total_cents),
            totalCents=booking.total_cents,
            amountPaid=cents_to_dollars(booking.amount_paid_cents),
            amountPaidCents=booking.amount_paid_cents,
            paymentPlan=cast(Literal["full", "part_now"], booking.payment_plan),
        ),
        paymentStatus=booking.payment_status,
        status=cast(Literal["confirmed", "cancelled"], booking.status),
        tripState=trip_state,
        cancelledAt=booking.cancelled_at,
        listingTitle=booking.listing_title_snapshot,
        listingLocation=booking.listing_location_snapshot,
        listingImage=booking.listing_image_snapshot,
        listingAvailable=listing_available,
        hostName=host.name if host else None,
        createdAt=booking.created_at,
    )


def build_quote(db: Session, payload: QuoteRequest) -> QuoteResponse:
    listing = db.scalar(
        select(Listing).where(
            Listing.id == payload.listingId,
            Listing.status == "active",
            Listing.deleted_at.is_(None),
        )
    )
    if not listing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listing not found or unavailable.")

    ok, nights, err = validate_dates_and_guests(
        payload.checkIn,
        payload.checkOut,
        payload.adults,
        payload.children,
        payload.infants,
        payload.pets,
        listing,
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err)

    booking_conflict = db.scalar(
        select(Booking.id).where(
            Booking.listing_id == payload.listingId,
            Booking.status == "confirmed",
            Booking.check_in < payload.checkOut,
            Booking.check_out > payload.checkIn,
        ).limit(1)
    )

    blocked_conflict = db.scalar(
        select(BlockedDate.id).where(
            BlockedDate.listing_id == payload.listingId,
            BlockedDate.start_date < payload.checkOut,
            BlockedDate.end_date > payload.checkIn,
        ).limit(1)
    )

    available = not booking_conflict and not blocked_conflict
    conflict_reason = None
    if not available:
        conflict_reason = (
            "Selected dates overlap an existing confirmed reservation."
            if booking_conflict
            else "Selected dates are blocked by the host."
        )

    breakdown = calculate_price_breakdown(
        listing.nightly_price_cents,
        listing.cleaning_fee_cents,
        nights,
    )
    return QuoteResponse(
        available=available,
        conflictReason=conflict_reason,
        breakdown=breakdown,
        guestCapacityRules=GUEST_CAPACITY_RULES,
    )


def create_booking_atomic(db: Session, guest: User, payload: CreateBookingRequest) -> CreateBookingResponse:
    with immediate_write_session(db) as tx:
        listing = tx.scalar(
            select(Listing)
            .options(selectinload(Listing.host), selectinload(Listing.images))
            .where(
                Listing.id == payload.listingId,
                Listing.status == "active",
                Listing.deleted_at.is_(None),
            )
        )
        if not listing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Listing not found or unavailable for booking.",
            )

        ok, nights, err = validate_dates_and_guests(
            payload.checkIn,
            payload.checkOut,
            payload.adults,
            payload.children,
            payload.infants,
            payload.pets,
            listing,
        )
        if not ok:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err)

        booking_conflict = tx.scalar(
            select(Booking.id).where(
                Booking.listing_id == payload.listingId,
                Booking.status == "confirmed",
                Booking.check_in < payload.checkOut,
                Booking.check_out > payload.checkIn,
            ).limit(1)
        )
        if booking_conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Selected dates are no longer available because they overlap an existing reservation.",
            )

        blocked_conflict = tx.scalar(
            select(BlockedDate.id).where(
                BlockedDate.listing_id == payload.listingId,
                BlockedDate.start_date < payload.checkOut,
                BlockedDate.end_date > payload.checkIn,
            ).limit(1)
        )
        if blocked_conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Selected dates are blocked by the host.",
            )

        breakdown = calculate_price_breakdown(
            listing.nightly_price_cents,
            listing.cleaning_fee_cents,
            nights,
        )
        amount_paid_cents = (
            breakdown.payNowCents if payload.paymentPlan == "part_now" else breakdown.totalCents
        )

        booking_id = f"bkg_{uuid.uuid4().hex[:12]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        cover_img = listing.images[0].url if listing.images else ""
        location_snapshot = format_location_label(listing.city, listing.state, listing.country)

        booking = Booking(
            id=booking_id,
            listing_id=listing.id,
            guest_id=guest.id,
            check_in=payload.checkIn,
            check_out=payload.checkOut,
            nights=nights,
            adults=payload.adults,
            children=payload.children,
            infants=payload.infants,
            pets=payload.pets,
            nightly_price_cents=breakdown.nightlyPriceCents,
            subtotal_cents=breakdown.subtotalCents,
            cleaning_fee_cents=breakdown.cleaningFeeCents,
            service_fee_cents=breakdown.serviceFeeCents,
            tax_cents=breakdown.taxCents,
            total_cents=breakdown.totalCents,
            payment_plan=payload.paymentPlan,
            amount_paid_cents=amount_paid_cents,
            payment_status="demo_paid",
            status="confirmed",
            cancelled_at=None,
            listing_title_snapshot=listing.title,
            listing_location_snapshot=location_snapshot,
            listing_image_snapshot=cover_img,
            created_at=now_iso,
        )
        tx.add(booking)
        tx.flush()

        booking_out = map_booking_out(booking, listing, listing.host)

    return CreateBookingResponse(
        demoPaymentNotice="Demonstration payment processed only. No real charge occurred.",
        booking=booking_out,
    )


def get_user_trips(db: Session, user_id: str) -> TripsResponse:
    rows = db.scalars(
        select(Booking)
        .options(selectinload(Booking.listing).selectinload(Listing.host))
        .where(Booking.guest_id == user_id)
        .order_by(Booking.check_in.asc(), Booking.created_at.desc())
    ).all()

    mapped = [map_booking_out(b, b.listing, b.listing.host if b.listing else None) for b in rows]
    return TripsResponse(
        bookings=mapped,
        upcoming=[b for b in mapped if b.tripState in ("upcoming", "check_in_today")],
        past=[b for b in mapped if b.tripState == "past"],
        cancelled=[b for b in mapped if b.tripState == "cancelled"],
    )


def get_booking_for_actor(db: Session, booking_id: str, actor_id: str) -> BookingOut:
    booking = db.scalar(
        select(Booking)
        .options(selectinload(Booking.listing).selectinload(Listing.host))
        .where(Booking.id == booking_id)
    )
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    host_id = booking.listing.host_id if booking.listing else None
    if booking.guest_id != actor_id and host_id != actor_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not authorized to view this booking.")

    return map_booking_out(booking, booking.listing, booking.listing.host if booking.listing else None)


def cancel_booking_for_actor(db: Session, booking_id: str, actor_id: str) -> CancelBookingResponse:
    booking = db.scalar(
        select(Booking)
        .options(selectinload(Booking.listing).selectinload(Listing.host))
        .where(Booking.id == booking_id)
    )
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    host_id = booking.listing.host_id if booking.listing else None
    if booking.guest_id != actor_id and host_id != actor_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not authorized to cancel this booking.")

    if booking.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Booking is already cancelled.")

    booking.status = "cancelled"
    booking.cancelled_at = datetime.now(timezone.utc).isoformat()
    db.commit()
    db.refresh(booking)

    return CancelBookingResponse(
        message="Booking cancelled and dates released.",
        booking=map_booking_out(booking, booking.listing, booking.listing.host if booking.listing else None),
    )
