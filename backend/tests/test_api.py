from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from app.db.base import Base
from app.db.session import create_sqlite_engine, get_db
from app.main import create_app
from app.models.booking import Booking
from app.models.listing import Amenity, Listing, ListingAmenity, ListingImage
from app.models.review import Review
from app.models.user import User
from app.seed import seed_database_if_empty
from app.services.dates import add_days_utc, get_today_utc


def login_as(client: TestClient, user_id: str) -> str:
    res = client.post("/api/v1/auth/demo-login", json={"userId": user_id})
    assert res.status_code == 200
    token = res.json()["token"]
    assert isinstance(token, str) and len(token) > 10
    return token


def test_swagger_docs_and_health(client: TestClient):
    docs_res = client.get("/docs")
    assert docs_res.status_code == 200
    assert "Swagger UI" in docs_res.text

    openapi_res = client.get("/openapi.json")
    assert openapi_res.status_code == 200
    assert "/api/v1/listings" in openapi_res.json()["paths"]

    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["database"] == "sqlite"


def test_seed_requirements_and_idempotency(client: TestClient, db_session_factory):
    with db_session_factory() as db:
        # Calling seed a second time must be a safe no-op
        assert seed_database_if_empty(db) is False

        users = list(db.scalars(select(User)).all())
        hosts = [u for u in users if u.role in ("host", "both")]
        guests = [u for u in users if u.role == "guest"]
        superhosts = [u for u in users if u.is_superhost]
        assert len(users) >= 6
        assert len(hosts) >= 4
        assert len(guests) >= 2
        assert len(superhosts) >= 1

        listings = list(db.scalars(select(Listing)).all())
        assert len(listings) >= 30

        # Verify normalized amenities & listing_amenities
        total_amenities = db.scalar(select(func.count(Amenity.id)))
        assert total_amenities >= 15
        for listing in listings:
            img_count = db.scalar(
                select(func.count(ListingImage.id)).where(ListingImage.listing_id == listing.id)
            )
            assert img_count >= 5

            am_count = db.scalar(
                select(func.count(ListingAmenity.amenity_id)).where(ListingAmenity.listing_id == listing.id)
            )
            assert 8 <= am_count <= 15

            rev_count = db.scalar(
                select(func.count(Review.id)).where(Review.listing_id == listing.id)
            )
            assert 5 <= rev_count <= 15

        bookings = list(db.scalars(select(Booking)).all())
        assert len(bookings) >= 15
        today = get_today_utc()
        past_bookings = [b for b in bookings if b.status == "confirmed" and b.check_out <= today]
        upcoming_bookings = [b for b in bookings if b.status == "confirmed" and b.check_out > today]
        cancelled_bookings = [b for b in bookings if b.status == "cancelled"]
        assert len(past_bookings) >= 1
        assert len(upcoming_bookings) >= 1
        assert len(cancelled_bookings) >= 1

    # Verify unique cover images across all listings via API
    p1 = client.get("/api/v1/listings?limit=100&page=1")
    p2 = client.get("/api/v1/listings?limit=100&page=2")
    assert p1.status_code == 200 and p2.status_code == 200
    items = p1.json()["listings"] + p2.json()["listings"]
    assert len(items) >= 80
    covers = [item["images"][0]["url"] for item in items]
    assert len(set(covers)) == len(items)


def test_demo_auth_and_unauthenticated_protection(client: TestClient):
    unauth = client.get("/api/v1/bookings/trips")
    assert unauth.status_code == 401

    users_res = client.get("/api/v1/auth/demo-users")
    assert users_res.status_code == 200
    assert users_res.json()["demoOnly"] is True
    assert len(users_res.json()["users"]) >= 6

    token = login_as(client, "usr_guest_maya")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["id"] == "usr_guest_maya"


def test_at1_search_filters_amenities_and_live_count(client: TestClient):
    today = get_today_utc()
    check_in = add_days_utc(60, today)
    check_out = add_days_utc(64, today)

    params = {
        "search": "Joshua Tree",
        "checkIn": check_in,
        "checkOut": check_out,
        "adults": 2,
        "children": 1,
        "beds": 3,
        "bathrooms": 3,
        "amenities": "Pool,Wifi",
    }
    res = client.get("/api/v1/listings", params=params)
    assert res.status_code == 200
    body = res.json()
    assert body["meta"]["total"] == 1
    assert body["listings"][0]["id"] == "lst_desert_joshua"

    cnt = client.get("/api/v1/listings/count", params=params)
    assert cnt.status_code == 200
    assert cnt.json()["count"] == 1

    cat = client.get("/api/v1/listings", params={"category": "Arctic"})
    assert cat.status_code == 200
    assert any(l["id"] == "lst_mirror_norway" for l in cat.json()["listings"])

    room = client.get("/api/v1/listings", params={"roomType": "room"})
    assert room.status_code == 200
    assert len(room.json()["listings"]) >= 2
    assert all(l["roomType"] == "room" for l in room.json()["listings"])


def test_guest_capacity_rules(client: TestClient):
    token = login_as(client, "usr_guest_maya")
    today = get_today_utc()
    check_in = add_days_utc(70, today)
    check_out = add_days_utc(73, today)

    # lst_aframe_ohio: maxGuests=6, allowsPets=False, allowsInfants=True
    too_many = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_aframe_ohio", "checkIn": check_in, "checkOut": check_out, "adults": 4, "children": 3},
    )
    assert too_many.status_code == 400

    no_pets = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_aframe_ohio", "checkIn": check_in, "checkOut": check_out, "adults": 2, "pets": 1},
    )
    assert no_pets.status_code == 400

    # Infants do not count against maxGuests
    quote_infants = client.post(
        "/api/v1/bookings/quote",
        json={"listingId": "lst_aframe_ohio", "checkIn": check_in, "checkOut": check_out, "adults": 4, "children": 2, "infants": 2},
    )
    assert quote_infants.status_code == 200
    assert quote_infants.json()["available"] is True


def test_at2_authoritative_pricing_booking_and_trips(client: TestClient):
    token = login_as(client, "usr_guest_maya")
    today = get_today_utc()
    check_in = add_days_utc(80, today)
    check_out = add_days_utc(84, today)  # 4 nights

    quote = client.post(
        "/api/v1/bookings/quote",
        json={"listingId": "lst_mirror_norway", "checkIn": check_in, "checkOut": check_out, "adults": 2, "children": 1},
    )
    assert quote.status_code == 200
    q = quote.json()
    assert q["available"] is True
    # 340 * 4 = 1360 subtotal, cleaning 75, service 190.40, tax 143.50, total 1768.90
    assert q["breakdown"]["subtotal"] == 1360.0
    assert q["breakdown"]["cleaningFee"] == 75.0
    assert q["breakdown"]["serviceFee"] == 190.4
    assert q["breakdown"]["tax"] == 143.5
    assert q["breakdown"]["total"] == 1768.9

    book = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "listingId": "lst_mirror_norway",
            "checkIn": check_in,
            "checkOut": check_out,
            "adults": 2,
            "children": 1,
            "paymentPlan": "part_now",
            "total": 1.0,
            "nightlyPrice": 1.0,
        },
    )
    assert book.status_code == 201
    b = book.json()["booking"]
    assert b["pricing"]["total"] == 1768.9
    assert b["pricing"]["amountPaid"] == q["breakdown"]["payNow"]
    assert b["status"] == "confirmed"

    trips = client.get("/api/v1/bookings/trips", headers={"Authorization": f"Bearer {token}"})
    assert trips.status_code == 200
    assert any(t["id"] == b["id"] for t in trips.json()["upcoming"])


def test_at3_overlapping_dates_rejected_and_same_day_turnover_allowed(client: TestClient):
    token = login_as(client, "usr_guest_marcus")
    today = get_today_utc()

    # [80, 84) is already booked on lst_mirror_norway
    overlap = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "listingId": "lst_mirror_norway",
            "checkIn": add_days_utc(81, today),
            "checkOut": add_days_utc(85, today),
            "adults": 2,
        },
    )
    assert overlap.status_code == 409

    # Same-day turnover [84, 87) must succeed
    turnover = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "listingId": "lst_mirror_norway",
            "checkIn": add_days_utc(84, today),
            "checkOut": add_days_utc(87, today),
            "adults": 2,
        },
    )
    assert turnover.status_code == 201


def test_at4_cancel_booking_releases_dates(client: TestClient):
    token = login_as(client, "usr_guest_maya")
    today = get_today_utc()
    check_in = add_days_utc(95, today)
    check_out = add_days_utc(98, today)

    created = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_glass_brazil", "checkIn": check_in, "checkOut": check_out, "adults": 2},
    )
    assert created.status_code == 201
    booking_id = created.json()["booking"]["id"]

    cancel_res = client.patch(
        f"/api/v1/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["booking"]["status"] == "cancelled"

    rebook = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_glass_brazil", "checkIn": check_in, "checkOut": check_out, "adults": 2},
    )
    assert rebook.status_code == 201


def test_at5_wishlist_toggle_and_persistence(client: TestClient):
    token = login_as(client, "usr_guest_maya")

    save_res = client.post(
        "/api/v1/wishlists/toggle",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_beach_malibu"},
    )
    assert save_res.status_code == 201
    assert save_res.json()["saved"] is True

    list_res = client.get("/api/v1/wishlists", headers={"Authorization": f"Bearer {token}"})
    assert list_res.status_code == 200
    assert "lst_beach_malibu" in list_res.json()["listingIds"]

    detail_res = client.get("/api/v1/listings/lst_beach_malibu", headers={"Authorization": f"Bearer {token}"})
    assert detail_res.json()["listing"]["isWishlisted"] is True

    remove_res = client.post(
        "/api/v1/wishlists/toggle",
        headers={"Authorization": f"Bearer {token}"},
        json={"listingId": "lst_beach_malibu"},
    )
    assert remove_res.status_code == 200
    assert remove_res.json()["saved"] is False


def test_at6_at7_at8_host_crud_and_soft_delete_preserves_bookings(client: TestClient):
    host_token = login_as(client, "usr_host_alex")
    guest_token = login_as(client, "usr_guest_maya")

    create_res = client.post(
        "/api/v1/host/listings",
        headers={"Authorization": f"Bearer {host_token}"},
        json={
            "title": "Timber Ridge Architectural Cabin",
            "subtitle": "Cedar sanctuary in Asheville",
            "description": "A quiet architect-designed ridge cabin overlooking Blue Ridge misty valleys.",
            "propertyType": "Cabin",
            "roomType": "entire_home",
            "category": "Cabins",
            "city": "Asheville",
            "state": "North Carolina",
            "country": "US",
            "address": "101 Blue Ridge Overlook, Asheville, NC",
            "lat": 35.5951,
            "lng": -82.5515,
            "nightlyPrice": 310,
            "cleaningFee": 70,
            "maxGuests": 4,
            "bedrooms": 2,
            "beds": 2,
            "bathrooms": 2.0,
            "amenities": ["Wifi", "Kitchen", "Hot tub", "Mountain view"],
            "allowsPets": True,
            "images": [
                {
                    "url": "https://images.unsplash.com/photo-1703782997454-8eb0d4d94e9c?auto=format&fit=crop&w=1200&q=80",
                    "caption": "Cabin exterior",
                }
            ],
        },
    )
    assert create_res.status_code == 201
    created_id = create_res.json()["listing"]["id"]

    search = client.get("/api/v1/listings", params={"search": "Asheville"})
    assert any(l["id"] == created_id for l in search.json()["listings"])

    patch_res = client.patch(
        f"/api/v1/host/listings/{created_id}",
        headers={"Authorization": f"Bearer {host_token}"},
        json={"title": "Timber Ridge Architectural Cabin Updated", "nightlyPrice": 355, "beds": 3},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["listing"]["title"] == "Timber Ridge Architectural Cabin Updated"
    assert patch_res.json()["listing"]["nightlyPrice"] == 355.0
    assert patch_res.json()["listing"]["beds"] == 3

    today = get_today_utc()
    booking_res = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {guest_token}"},
        json={
            "listingId": created_id,
            "checkIn": add_days_utc(110, today),
            "checkOut": add_days_utc(113, today),
            "adults": 2,
        },
    )
    assert booking_res.status_code == 201
    booking_id = booking_res.json()["booking"]["id"]

    delete_res = client.delete(
        f"/api/v1/host/listings/{created_id}",
        headers={"Authorization": f"Bearer {host_token}"},
    )
    assert delete_res.status_code == 200
    assert delete_res.json()["softDeleted"] is True

    after_search = client.get("/api/v1/listings", params={"search": "Asheville"})
    assert not any(l["id"] == created_id for l in after_search.json()["listings"])
    assert client.get(f"/api/v1/listings/{created_id}").status_code == 404

    trips = client.get("/api/v1/bookings/trips", headers={"Authorization": f"Bearer {guest_token}"})
    preserved = [b for b in trips.json()["upcoming"] if b["id"] == booking_id]
    assert len(preserved) == 1
    assert preserved[0]["listingTitle"] == "Timber Ridge Architectural Cabin Updated"
    assert preserved[0]["listingAvailable"] is False


def test_at9_authorization_prevents_cross_user_modifications(client: TestClient):
    maya_token = login_as(client, "usr_guest_maya")
    elena_token = login_as(client, "usr_host_elena")
    marcus_token = login_as(client, "usr_guest_marcus")

    # Guest-only account cannot create host listing
    guest_create = client.post(
        "/api/v1/host/listings",
        headers={"Authorization": f"Bearer {maya_token}"},
        json={"title": "Unauthorized"},
    )
    assert guest_create.status_code == 403

    # Elena cannot edit, delete, or block dates on Alex's listing
    assert (
        client.patch(
            "/api/v1/host/listings/lst_aframe_ohio",
            headers={"Authorization": f"Bearer {elena_token}"},
            json={"nightlyPrice": 10},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            "/api/v1/host/listings/lst_aframe_ohio",
            headers={"Authorization": f"Bearer {elena_token}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/host/listings/lst_aframe_ohio/block-dates",
            headers={"Authorization": f"Bearer {elena_token}"},
            json={"startDate": add_days_utc(140), "endDate": add_days_utc(142)},
        ).status_code
        == 403
    )

    # Marcus cannot view or cancel Maya's seeded booking
    assert (
        client.get(
            "/api/v1/bookings/bkg_upcoming_1",
            headers={"Authorization": f"Bearer {marcus_token}"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/v1/bookings/bkg_upcoming_1/cancel",
            headers={"Authorization": f"Bearer {marcus_token}"},
        ).status_code
        == 403
    )


def test_at10_concurrent_overlapping_bookings_allow_only_one_winner(client: TestClient):
    maya_token = login_as(client, "usr_guest_maya")
    marcus_token = login_as(client, "usr_guest_marcus")
    today = get_today_utc()
    check_in = add_days_utc(150, today)
    check_out = add_days_utc(154, today)

    tokens = [maya_token, marcus_token] * 4

    def attempt(token: str) -> int:
        res = client.post(
            "/api/v1/bookings",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "listingId": "lst_dome_patagonia",
                "checkIn": check_in,
                "checkOut": check_out,
                "adults": 2,
            },
        )
        return res.status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        statuses = list(pool.map(attempt, tokens))

    assert statuses.count(201) == 1
    assert statuses.count(409) == 7


def test_host_block_dates_reviews_and_persistence_across_restart(
    client: TestClient, db_file_path: Path
):
    alex_token = login_as(client, "usr_host_alex")
    maya_token = login_as(client, "usr_guest_maya")
    today = get_today_utc()
    start_date = add_days_utc(165, today)
    end_date = add_days_utc(168, today)

    block_res = client.post(
        "/api/v1/host/listings/lst_tiny_vermont/block-dates",
        headers={"Authorization": f"Bearer {alex_token}"},
        json={"startDate": start_date, "endDate": end_date, "reason": "Owner weekend"},
    )
    assert block_res.status_code == 201
    block_id = block_res.json()["blockedDate"]["id"]

    blocked_attempt = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {maya_token}"},
        json={"listingId": "lst_tiny_vermont", "checkIn": start_date, "checkOut": end_date, "adults": 2},
    )
    assert blocked_attempt.status_code == 409

    unblock_res = client.delete(
        f"/api/v1/host/listings/lst_tiny_vermont/block-dates/{block_id}",
        headers={"Authorization": f"Bearer {alex_token}"},
    )
    assert unblock_res.status_code == 200

    rebook_res = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {maya_token}"},
        json={"listingId": "lst_tiny_vermont", "checkIn": start_date, "checkOut": end_date, "adults": 2},
    )
    assert rebook_res.status_code == 201
    booking_id = rebook_res.json()["booking"]["id"]

    review_res = client.post(
        "/api/v1/listings/lst_tiny_vermont/reviews",
        headers={"Authorization": f"Bearer {maya_token}"},
        json={"rating": 5.0, "comment": "Immaculate solar tiny home in the birch forest!"},
    )
    assert review_res.status_code == 201

    # Simulate backend restart with a brand new Engine + FastAPI app instance against the same SQLite DB
    restarted_engine = create_sqlite_engine(f"sqlite:///{db_file_path}")
    Base.metadata.create_all(bind=restarted_engine)
    RestartedSession = sessionmaker(bind=restarted_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    restarted_app = create_app()

    def override_restarted_db():
        db = RestartedSession()
        try:
            yield db
        finally:
            db.close()

    restarted_app.dependency_overrides[get_db] = override_restarted_db
    with TestClient(restarted_app) as restarted_client:
        trips = restarted_client.get(
            "/api/v1/bookings/trips",
            headers={"Authorization": f"Bearer {maya_token}"},
        )
        assert trips.status_code == 200
        assert any(b["id"] == booking_id for b in trips.json()["upcoming"])
    restarted_engine.dispose()


def test_global_destination_search_and_aliases(client: TestClient):
    # Indian destinations & country search
    for query in ("Chandigarh", "Mohali", "Delhi", "Goa", "Manali", "Jaipur", "India"):
        res = client.get(f"/api/v1/listings?search={query}&limit=100")
        assert res.status_code == 200
        assert res.json()["meta"]["total"] >= 1, f"Expected matches for {query}"

    india_res = client.get("/api/v1/listings?search=India&limit=100")
    assert india_res.json()["meta"]["total"] >= 70

    # Aliases: Bangalore -> Bengaluru, Bombay -> Mumbai
    blr_alias = client.get("/api/v1/listings?search=Bangalore")
    blr_canon = client.get("/api/v1/listings?search=Bengaluru")
    assert blr_alias.status_code == 200 and blr_alias.json()["meta"]["total"] == blr_canon.json()["meta"]["total"] >= 3

    bom_alias = client.get("/api/v1/listings?search=Bombay")
    bom_canon = client.get("/api/v1/listings?search=Mumbai")
    assert bom_alias.status_code == 200 and bom_alias.json()["meta"]["total"] == bom_canon.json()["meta"]["total"] >= 3

    # Autocomplete resolves Chandigarh & Bangalore alias
    ac_chd = client.get("/api/v1/listings/destinations?q=Chandigarh")
    assert ac_chd.status_code == 200
    assert any(d["city"] == "Chandigarh" for d in ac_chd.json()["destinations"])

    ac_blr = client.get("/api/v1/listings/destinations?q=Bangalore")
    assert ac_blr.status_code == 200
    assert any(d["city"] == "Bengaluru" for d in ac_blr.json()["destinations"])

    # International destinations
    for intl in ("Dubai", "Paris", "London", "New York"):
        res = client.get(f"/api/v1/listings?search={intl}")
        assert res.status_code == 200
        assert res.json()["meta"]["total"] >= 2, f"Expected matches for {intl}"

    # Unsupported destination must return 0 listings cleanly
    none_res = client.get("/api/v1/listings?search=AtlantisNonExistentCity")
    assert none_res.status_code == 200
    assert none_res.json()["meta"]["total"] == 0
    assert none_res.json()["listings"] == []

    # Check-in date synchronization (both incomplete and full date ranges)
    ci_only = client.get("/api/v1/listings?search=Jaipur&checkIn=2027-01-15")
    assert ci_only.status_code == 200
    assert len(ci_only.json()["listings"]) >= 2
    for item in ci_only.json()["listings"]:
        assert item["nextAvailableRange"]["checkIn"] >= "2027-01-15"

    full_dates = client.get("/api/v1/listings?search=Jaipur&checkIn=2027-01-15&checkOut=2027-01-20")
    assert full_dates.status_code == 200
    for item in full_dates.json()["listings"]:
        assert item["nextAvailableRange"]["checkIn"] == "2027-01-15"
        assert item["nextAvailableRange"]["checkOut"] == "2027-01-20"
