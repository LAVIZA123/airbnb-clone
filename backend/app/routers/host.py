from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.schemas.host import (
    BlockDateResponse,
    BlockDatesRequest,
    CreateListingRequest,
    DeleteListingResponse,
    HostDashboardOut,
    HostListingResponse,
    HostListingsResponse,
    HostReservationsResponse,
    UnblockDateResponse,
    UpdateListingRequest,
)
from app.services.auth_service import get_current_user, require_host
from app.services.host_service import (
    block_listing_dates,
    create_host_listing,
    get_host_dashboard,
    get_host_listings,
    get_host_reservations,
    soft_delete_host_listing,
    unblock_listing_dates,
    update_host_listing,
)

router = APIRouter(prefix="/host", tags=["Host"])


@router.get("/dashboard", response_model=HostDashboardOut)
def host_dashboard(
    host: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    return get_host_dashboard(db, host)


@router.get("/listings", response_model=HostListingsResponse)
def host_listings(
    host: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    return HostListingsResponse(listings=get_host_listings(db, host))


@router.get("/reservations", response_model=HostReservationsResponse)
def host_reservations(
    host: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    return HostReservationsResponse(reservations=get_host_reservations(db, host))


@router.post("/listings", response_model=HostListingResponse, status_code=status.HTTP_201_CREATED)
def host_create_listing(
    payload: CreateListingRequest,
    host: User = Depends(require_host),
    db: Session = Depends(get_db),
):
    return HostListingResponse(listing=create_host_listing(db, host, payload))


@router.patch("/listings/{listing_id}", response_model=HostListingResponse)
def host_update_listing(
    listing_id: str,
    payload: UpdateListingRequest,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return HostListingResponse(listing=update_host_listing(db, listing_id, actor, payload))


@router.delete("/listings/{listing_id}", response_model=DeleteListingResponse)
def host_delete_listing(
    listing_id: str,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return soft_delete_host_listing(db, listing_id, actor)


@router.post(
    "/listings/{listing_id}/block-dates",
    response_model=BlockDateResponse,
    status_code=status.HTTP_201_CREATED,
)
def host_block_dates(
    listing_id: str,
    payload: BlockDatesRequest,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return block_listing_dates(db, listing_id, actor, payload)


@router.delete("/listings/{listing_id}/block-dates/{block_id}", response_model=UnblockDateResponse)
def host_unblock_dates(
    listing_id: str,
    block_id: str,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    unblock_listing_dates(db, listing_id, block_id, actor)
    return UnblockDateResponse(unblocked=True, blockId=block_id)
