# Evaluator Demo Guide (3-Minute Walkthrough)

This guide walks through every core capability of the ARCFRONT Airbnb Clone using persisted SQLite data (`188` properties, `77` Indian + `111` international listings, `6` seeded demo accounts).

> **Educational Disclosure:** Authentication, payment confirmation, inventory, and currency conversion rates (`USD 1`, `INR 84`, `EUR 0.92`, `GBP 0.79`) are demonstration-only. No real payments or personal credentials are collected or transmitted.

---

## Pre-Flight URLs

- **Web App (Frontend):** `http://localhost:3000`
- **API & Swagger Docs (Backend):** `http://127.0.0.1:8000/docs`

---

## Minute 1: Global Search, Dates, Categories & Interactive Map

1. **Homepage Overview (`0:00 – 0:25`)**
   - Open `http://localhost:3000`. Note the slim promotional header, Airbnb-style compact search pill, horizontally scrollable categories (`All stays` + 17 curated categories), four-column property grid (`16` listings per page), and pagination.
2. **Destination Search, Calendar & Guests (`0:25 – 0:50`)**
   - Click **Anywhere** in the compact search pill. Type `Chandi` → verify live backend autocomplete (`Chandigarh, Chandigarh, India`).
   - Click the suggestion, select future check-in/check-out dates in the two-month calendar, open **Who** to select `2 Adults + 1 Child`, and click **Search**.
   - Repeat quickly with `Jaipur` or `Dubai`, then click a top-level category (for example, **Arctic**) to observe seamless **global category exploration** without getting stuck on `0` matches, plus the one-click `Filter Arctic in “Jaipur”` / `All stays` controls.
3. **Interactive Leaflet Map & Filters (`0:50 – 1:10`)**
   - Click **Show map** to open the Leaflet / OpenStreetMap view with currency-formatted price pins and close-zoom collision-aware clustering (`Chandigarh` / `Jaipur`). Click any marker to open its property preview card.
   - Open **Filters**, adjust price range or bedrooms/amenities, inspect the live `Show N places` count, and apply or clear filters.

---

## Minute 2: Demo Authentication, Property Details & Authoritative Checkout

1. **Switch Demo User (`1:10 – 1:25`)**
   - Click the top-right account menu → **Log in** (or **Switch demo user**) and select **Maya Lin** (`maya.lin@demo.arcfront.dev`, role: `guest`).
   - Click the globe icon next to the profile menu to switch currency (`USD $` ↔ `INR ₹` / `EUR €` / `GBP £`) or language (`English` ↔ `हिन्दी`) and verify consistent formatting across pages.
2. **Listing Detail & Live Quote (`1:25 – 1:45`)**
   - Open any Jaipur or Chandigarh property card to visit `/listings/[id]`.
   - Inspect the 5-photo mosaic + **Show all 5 photos** gallery, amenities modal, availability calendar (blocking already-booked/host-blocked dates), host profile, reviews, and live price breakdown (`POST /api/v1/bookings/quote`).
   - Click **Reserve** to proceed to `/checkout` with your dates, guests, and active currency preserved.
3. **Simulated Checkout, Overlap Rejection & Cancellation (`1:45 – 2:15`)**
   - On `/checkout`, review the backend-computed subtotal, cleaning fee, service fee, taxes, and total, then click **Confirm and pay (Demo)**.
   - Click **View My Trips** (`/trips`) to see the newly confirmed stay persisted in SQLite.
   - Attempt to book overlapping dates on that same listing — the backend `BEGIN IMMEDIATE` atomic check returns `409 Conflict` (`Selected dates overlap an existing confirmed reservation.`).
   - Return to `/trips`, click **Cancel reservation**, confirm cancellation, and verify those dates immediately become available again.

---

## Minute 3: Wishlists, Reviews & Host Platform

1. **Wishlists Persistence & Reviews (`2:15 – 2:30`)**
   - Click the heart icon on any card or inside `/listings/[id]`, then open `/wishlists` and refresh the browser to verify database persistence.
   - Submit a star rating + review on a property detail page and observe rating aggregation update cleanly.
2. **Authorization & Host Onboarding / Dashboard (`2:30 – 3:00`)**
   - While signed in as guest **Maya Lin**, visit `/host` to verify the host role guard prevents unauthorized host dashboard access.
   - Switch account via the top-right menu to **Alex Rivera** (`alex.rivera@demo.arcfront.dev`, Superhost, role: `both`).
   - Visit `/host/onboarding`, complete the 4-step property creation wizard (Space & Categories → Location → Capacity, Amenities & Photos → Pricing & Publish), and verify the newly created listing appears in public homepage search.
   - Open `/host` to inspect earnings/KPI cards, edit the listing, toggle publish/unpublish or block dates, inspect host reservations, and soft-delete the test listing (preserving past booking records).
