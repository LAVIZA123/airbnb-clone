from app.models.listing import Listing
from app.schemas.booking import GuestCapacityRulesOut
from app.services.dates import diff_nights, get_today_utc, is_valid_iso_date

MAX_INFANTS = 5
MAX_PETS = 5

GUEST_CAPACITY_RULES = GuestCapacityRulesOut(
    maxInfants=MAX_INFANTS,
    maxPets=MAX_PETS,
    description=(
        "Adults and children count toward the property maxGuests limit. "
        "Infants (under 2) do not count toward maxGuests (up to 5). "
        "Pets do not count toward maxGuests, but require allowsPets = true (up to 5)."
    ),
)


def validate_dates_and_guests(
    check_in: str,
    check_out: str,
    adults: int,
    children: int,
    infants: int,
    pets: int,
    listing: Listing,
    *,
    allow_past_check_in: bool = False,
) -> tuple[bool, int, str | None]:
    if not is_valid_iso_date(check_in) or not is_valid_iso_date(check_out):
        return False, 0, "Check-in and check-out must be valid YYYY-MM-DD dates."

    today = get_today_utc()
    if not allow_past_check_in and check_in < today:
        return False, 0, "Check-in date cannot be in the past."

    nights = diff_nights(check_in, check_out)
    if nights < 1:
        return False, 0, "Check-out date must be after check-in date."
    if nights < listing.min_nights:
        return False, 0, f"Minimum stay for this property is {listing.min_nights} night(s)."
    if nights > listing.max_nights:
        return False, 0, f"Maximum stay for this property is {listing.max_nights} night(s)."

    if adults < 1:
        return False, 0, "At least 1 adult is required."
    if children < 0 or infants < 0 or pets < 0:
        return False, 0, "Guest counts cannot be negative."

    counted_guests = adults + children
    if counted_guests > listing.max_guests:
        return (
            False,
            0,
            f"This property accommodates up to {listing.max_guests} guests (adults + children). You selected {counted_guests}.",
        )

    if infants > 0 and not listing.allows_infants:
        return False, 0, "This property does not accommodate infants."
    if infants > MAX_INFANTS:
        return False, 0, f"A maximum of {MAX_INFANTS} infants is permitted per booking."

    if pets > 0 and not listing.allows_pets:
        return False, 0, "Pets are not allowed at this property."
    if pets > MAX_PETS:
        return False, 0, f"A maximum of {MAX_PETS} pets is permitted per booking."

    return True, nights, None
