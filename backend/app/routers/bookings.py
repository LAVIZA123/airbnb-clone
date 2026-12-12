from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.schemas.booking import (
    BookingSingleResponse,
    CancelBookingResponse,
    CreateBookingRequest,
    CreateBookingResponse,
    QuoteRequest,
    QuoteResponse,
    TripsResponse,
)
from app.services.auth_service import get_current_user
from app.services.booking_service import (
    build_quote,
    cancel_booking_for_actor,
    create_booking_atomic,
    get_booking_for_actor,
    get_user_trips,
)

router = APIRouter(prefix="/bookings", tags=["Bookings"])


@router.post("/quote", response_model=QuoteResponse)
def quote_post(payload: QuoteRequest, db: Session = Depends(get_db)):
    return build_quote(db, payload)


@router.get("/quote", response_model=QuoteResponse)
def quote_get(
    listingId: str = Query(..., min_length=1),
    checkIn: str = Query(..., min_length=10, max_length=10),
    checkOut: str = Query(..., min_length=10, max_length=10),
    adults: int = Query(default=1, ge=1, le=20),
    children: int = Query(default=0, ge=0, le=20),
    infants: int = Query(default=0, ge=0, le=5),
    pets: int = Query(default=0, ge=0, le=5),
    db: Session = Depends(get_db),
):
    payload = QuoteRequest(
        listingId=listingId,
        checkIn=checkIn,
        checkOut=checkOut,
        adults=adults,
        children=children,
        infants=infants,
        pets=pets,
    )
    return build_quote(db, payload)


@router.get("/trips", response_model=TripsResponse)
def list_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_user_trips(db, current_user.id)


@router.get("/{booking_id}", response_model=BookingSingleResponse)
def get_booking(
    booking_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingSingleResponse(booking=get_booking_for_actor(db, booking_id, current_user.id))


@router.post("", response_model=CreateBookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: CreateBookingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_booking_atomic(db, current_user, payload)


@router.patch("/{booking_id}/cancel", response_model=CancelBookingResponse)
def cancel_booking(
    booking_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return cancel_booking_for_actor(db, booking_id, current_user.id)
