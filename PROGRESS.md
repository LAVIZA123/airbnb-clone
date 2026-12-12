# ARCFRONT Airbnb Clone — Progress Log

## Phase 1: Python FastAPI + SQLAlchemy + SQLite Backend (Approved)

### Mandatory Stack Implemented
- **Backend**: Python 3.14.6 + FastAPI (`0.139.2`) + Uvicorn (`0.51.0`)
- **ORM**: SQLAlchemy (`2.0.51`)
- **Validation**: Pydantic (`2.13.4`) & Pydantic Settings (`2.14.2`)
- **Database**: SQLite (`backend/airbnb.db`) with WAL mode, foreign keys enabled, and `BEGIN IMMEDIATE` write locking for concurrent bookings
- **Testing**: pytest (`9.1.1`) + `httpx` (`0.28.1`)
- **API Prefix & Docs**: `/api/v1` with Swagger UI at `/docs`

### Seed Data Summary (`backend/airbnb.db`)
- **Users**: 6 (4 hosts including 3 Superhosts, 2 guests)
- **Listings**: 30 unique properties across 16 categories with 30 unique cover photos
- **Listing Images**: 150 verified Unsplash images (5 per listing)
- **Normalized Amenities**: 24 canonical amenities, 272 `listing_amenities` rows (8–11 amenities per listing)
- **Reviews**: 150 reviews (5–6 per listing) with aggregated `rating` and `review_count`
- **Bookings**: 18 date-relative bookings (past, check-in today, upcoming, and cancelled)
- **Blocked Dates**: 2 host-blocked date ranges
- **Wishlists**: 3 saved wishlist entries

### Backend Verification Results
- `python -m pytest -v`: **13 passed in 0.93s** (covers Swagger `/docs`, `/api/v1/health`, seed invariants & idempotency, demo auth & `401` checks, search/filters/live count, guest capacity validation, authoritative pricing & Trips, overlap `409` & same-day turnover, cancellation & date release, wishlist persistence, host CRUD & soft-delete booking preservation, cross-user `403` authorization, 8-thread concurrent booking race test with 1 `201` and 7 `409`, and persistence across restart).
- `HEAD` image check: 92 unique seeded image & avatar URLs verified (`92 OK, 0 failed`).

---

## Phase 2: Next.js 14 + TypeScript + Tailwind CSS Frontend (Completed)

### Mandatory Frontend Stack Implemented (`airbnb-clone/frontend/`)
- **Framework**: Next.js `14.2.25` (App Router)
- **Language**: TypeScript (`5.7.3`)
- **Styling**: Tailwind CSS (`3.4.17`)
- **Icons & Notifications**: `lucide-react` (`0.468.0`) & `sonner` (`1.7.4`)
- **Interactive Maps**: `leaflet` (`1.9.4`) & `react-leaflet` (`4.2.1`) with OpenStreetMap tiles (loaded dynamically on demand)

### Initial Phase 2 Components & Features
- **Typed API Client & Auth Context**: `src/lib/api.ts`, `src/types/api.ts`, `src/context/AuthContext.tsx` connected to `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1`.
- **Pixel-Faithful Homepage (`src/app/page.tsx`, `src/components/HomeClient.tsx`)**:
  - `PromoBanner.tsx` — Slim `#F7F7F7` announcement bar with interactive film/learn-more modal.
  - `Navbar.tsx` — Bélo logo + wordmark, compact search pill (`Anywhere | Any week | Add guests`) expanding into full 4-part search interface with SQLite-backed destination autocomplete (`/listings/destinations`), two-month `DateRangeCalendar.tsx`, Adults/Children/Infants/Pets guest counters, Globe modal, and Profile dropdown with mocked demo user switcher (`DemoAuthModal.tsx`).
  - `CategoryBar.tsx` — Horizontally scrollable outline-icon categories with active bottom underline, scroll arrows, and `Filters` button.
  - `FiltersModal.tsx` — Type of place (`Any type`, `Room`, `Entire home`), price histogram & min/max inputs, Bedrooms/Beds/Bathrooms pills, top-tier toggles, normalized amenity chips, and live matching count via `/listings/count`.
  - `ListingCard.tsx` & `ListingCardSkeleton.tsx` — 4-column desktop grid (`22px` gaps, `4.7%` horizontal padding), nearly square `12px`-rounded `object-cover` imagery, hover carousel chevrons & 5 dots, animated wishlist heart toggle, `Guest favorite` pill, rating, subtitle, date range, nightly price, pagination, empty/error states, `MapModal.tsx`, `ListingPreviewModal.tsx`, `Footer.tsx`, and `MobileBottomNav.tsx`.

---

## Phase 2 Improvements (Completed — Awaiting Approval)

### 1. Expanded Inventory & Multi-Category SQLite Schema (`backend/`)
- Added normalized `categories` (`Category`) and `listing_categories` (`ListingCategory`) tables with cascade foreign keys in `app/models/listing.py`, updated `app/services/listing_service.py` and `app/services/host_service.py`, and expanded seed data via `app/seed/extra_listings.py` + `app/seed/seed_data.py` while keeping startup seeding idempotent and non-destructive.
- **Verified SQLite Counts**:
  - `users`: 6 (4 hosts, 3 Superhosts, 2 guests)
  - `listings`: 117 unique properties across Indian (Goa, Udaipur, Manali, Alleppey, Coorg, Jaipur, Rishikesh, Munnar, Leh, Pondicherry, Darjeeling, Hampi, Andaman, Shillong, Kashmir, Kovalam, Chikmagalur, Varkala) & international destinations, **117/117 unique cover images**
  - `listing_images`: 585 (5 cohesive images per listing)
  - `categories`: 17; `listing_categories`: 282
  - `amenities`: 24; `listing_amenities`: 1,001
  - `reviews`: 585; `bookings`: 18
- **Per-Category Listing Counts (all ≥ 7 before additional filters)**:
  - `A-frames`: 14, `Arctic`: 15, `Beach`: 17, `Bed & breakfasts`: 13, `Castles`: 8, `Countryside`: 30, `Design`: 34, `Domes`: 7, `Lakefront`: 18, `Luxe`: 23, `National parks`: 28, `OMG!`: 16, `Shared homes`: 14, `Surfing`: 10, `Tiny homes`: 13, `Treehouses`: 10, `Vineyards`: 12.

### 2. Property Photography Quality & Optimization
- Replaced off-subject surfboard covers (`lst_surf_nosara`, `lst_surf_byron`) and duplicate cover (`lst_fr_annecy_bnb`) with curated accommodation exteriors/interiors.
- Verified **179/179 unique seeded image URLs** (`179 OK, 0 failed`).
- Configured optimized responsive image sizing (`w=800&q=80`), `priority` only on Row 1 covers, lazy loading on cards below, and on-demand rendering of only the active carousel slide per card.

### 3. Real Interactive Map (`LeafletMapView.tsx` + OpenStreetMap)
- Replaced the abstract SVG map with a dynamically imported (`ssr: false`) **Leaflet + React Leaflet + OpenStreetMap** map (`LeafletMapView.tsx`).
- Features white Airbnb-style price pills, black active selected pin, pixel-grid cluster pills (`N stays`) at coarse zoom levels (reducing global view from 100 overlapping pins to 38 clean clusters/pins), click-to-zoom clusters, property preview card with wishlist toggle, `ZoomControl`, `fitBounds`, OpenStreetMap attribution, offline tile fallback notice, and preserved search/filter state when toggling between list and map views.

### 4. Performance & State/Navigation Fixes
- **Backend Query Optimization**: Added `idx_listings_featured_sort` index; `query_listings()` now fetches only `(id, nightly_price_cents)` for filtering/histogram/count and eager-loads (`host`, `images`, `amenities`, `categories`) strictly for the 16 paged IDs.
- **Frontend Fetching & Caching**: Added `AbortController` cancellation on listing fetches, filter counts, and destination autocomplete; guarded against stale responses with `requestIdRef`; added 5-minute TTL client cache for `getCatalogMeta()` and `getDestinations()`; kept prior cards visible with subtle loading feedback while updating.
- **Navigation & URL Synchronization**: Switched filter/category/pagination/map/preview/wishlist-filter updates to `router.push(...)` so browser Back/Forward reliably restores filters, category, pagination, and scroll position (`window.scrollTo`), and clicking the Airbnb logo resets cleanly to the default homepage.
- **Show Map / Pagination Layout**: Moved `"Show map"` pill inside a sticky wrapper above the footer so it no longer overlaps card prices or pagination controls.
- **Before vs. After Measurements (Production Build `next start -p 3000` + FastAPI)**:
  - API `GET /api/v1/listings?limit=16`: `11.4ms` avg (30 listings before) -> **`15.3ms` avg** (117 listings with multi-category filtering & histogram after; `Arctic` category: **`14.6ms` avg**, `/listings/meta`: **`4.8ms` avg**, `/listings/count`: **`3.3ms` avg**).
  - Browser cold `networkidle` (30 listings before: `886ms`; 117 listings + Leaflet bundle on-demand after): `3775ms` cold / **`663ms` warm `networkidle`**; category switch: **`483ms`** (`478ms`–`483ms`).
  - Browser Back navigation: Before (`router.replace`) -> `about:blank` failure; After (`router.push`) -> restores prior URL query parameters, listings, and state cleanly.

### 5. Verification Results (After Final Edit)
- **Backend `python -m pytest -v`**: **13 passed, 1 warning in 2.30s** (upstream Starlette `httpx` deprecation warning in `TestClient`).
- **Frontend `npm run typecheck`**: passed (`0` errors).
- **Frontend `npm run lint`**: `✔ No ESLint warnings or errors`.
- **Frontend `npm run build`**: compiled cleanly (`Route /`: `28.1 kB`, `125 kB` First Load JS).
- **Playwright Chromium E2E & Visual Verification**:
  - Screenshots captured at `1327×766`, `1440×900`, `768×1024`, `390×844`, filtered Goa map (`screenshot_map.png`), and clustered global map (`screenshot_map_global.png`) in `docs/screenshots/`.
  - Row 1 alignment (`1327×766`): `FIRST_ROW_TOPS = [234, 234, 234, 234]`.
  - Rendered images: `17` checked (`0` broken).
  - Mobile overflow (`390×844`): `scrollWidth = 390, clientWidth = 390`.
  - Pagination & category filter: Page 1 (`16`), Page 8 (`5`), `Arctic` (`15`), Back/Forward URL restoration, demo user switch (`Maya Lin`), wishlist persistence across reload, OpenStreetMap tiles (`24` rendered), global clustered markers (`38`), `0` console errors, `0` page errors.

---

## Final Phase 2 Update — Global Destination Search (Completed — Awaiting Approval)

### 1. Expanded Indian & International Inventory (`backend/app/seed/global_expansion.py`)
- Preserved all 117 existing properties, users, bookings, reviews, and wishlists while adding **71 curated properties** (58 Indian + 13 international), expanding total inventory to **188 listings** across **151 city/country pairs** with **940 images** (5 per listing, **188/188 unique cover URLs**):
  - **India (77 properties)**: Chandigarh (2 direct + 2 Tricity/Mohali), Mohali (2), Amritsar (2), Ludhiana (1), Delhi (2), Noida (2), Gurugram (2), Shimla (3 incl. Mashobra), Manali (2), Kasol (2), Dharamshala (2), Jaipur (2), Udaipur (2), Jaisalmer (2), Jodhpur (2), Goa (3: Assagao, Anjuna, Palolem), Mumbai (3), Pune (2), Lonavala (2), Bengaluru (3), Hyderabad (2), Chennai (2), Rishikesh (2), Mussoorie (2), Nainital (2 incl. Bhimtal), Munnar (2), Ooty (2), Coorg (2 incl. Madikeri), Srinagar (2), Gulmarg (2), Leh (2), Agra (2), Varanasi (2), plus Alibaug, Nashik, Kalpetta, Kodaikanal, Darjeeling, Puducherry, Varkala, and Swaraj Dweep.
  - **International (111 properties)**: Added **Dubai (2)**, **Paris (2)**, **London (2)**, **New York (+1 -> 2 city / 5 total US-NY matches)**, **Maldives (1)**, **Singapore (1)**, **Thailand (2: Koh Samui, Chiang Mai)**, and **Turkey (2: Göreme/Cappadocia, Bodrum)** alongside existing **Bali (2)**, **Switzerland (3)**, **Italy (4)**, **Japan (3)**, **Australia (4)**, France, UK, US, Nordic, and Latin American stays.
- Interleaved featured Indian & international stays into Page 1 (`created_at` slots) so the default homepage presents a balanced global mix while preserving Row 1 showcase design.

### 2. Airbnb-Style Global Search, Aliases & Currency Support
- **Backend Search & Autocomplete (`app/services/listing_service.py`)**:
  - Case-insensitive partial matching across `city`, `state`, `country`, `title`, `subtitle`, and `address`.
  - Destination alias expansion (`Bangalore`/`Bengaluru`, `Bombay`/`Mumbai`, `Gurgaon`/`Gurugram`, `Pondicherry`/`Puducherry`, `Banaras`/`Kashi`/`Varanasi`, `Tricity`, `NCR`, `UAE`, `UK`, `USA`, `NYC`, `Cappadocia`, etc.) in both `/api/v1/listings` and `/api/v1/listings/destinations`.
  - Country-level autocomplete option (e.g., `All of India — 78 stays`) alongside city suggestions.
- **Frontend Search & Currency (`Navbar.tsx`, `HomeClient.tsx`, `Footer.tsx`, `CurrencyContext.tsx`, `FiltersModal.tsx`)**:
  - Searching a new destination automatically clears any previously selected category restriction so matching stays are never unintentionally hidden.
  - Added removable active filter chips (`Destination`, `Category`, `Dates`, `Guests`) and popular available destination recovery buttons on zero-match searches (never fabricating properties).
  - Added `USD ($)` / `INR (₹)` display currency switcher in both the Globe modal (`Language and currency`) and bottom-right Footer using a documented demo rate (`1 USD = ₹84`), persisting to `localStorage` while keeping backend calculations in USD cents.

### 3. Verification Results (After Final Edit)
- **Backend `python -m pytest -v`**: **14 passed, 1 warning in 3.06s** (added `test_global_destination_search_and_aliases` verifying Indian/international queries, `Bangalore`/`Bombay` aliases, autocomplete, and zero-match unsupported queries).
- **Image URL Audit**: Checked **227 unique seeded image URLs** via HTTP `HEAD` (`227 OK, 0 failed`).
- **Frontend Checks**: `npm run typecheck` (`0` errors), `npm run lint` (`✔ No ESLint warnings or errors`), `npm run build` (`Route /`: `29.1 kB`, `126 kB` First Load JS).
- **Playwright Live Browser Search & Responsive Verification**:
  - Live searches verified: `Chandigarh` (`4` Tricity matches, autocomplete & category-reset verified), `Mohali` (`2`), `Delhi` (`2`), `Goa` (`3`), `Manali` (`2`), `Jaipur` (`2`), `India` (`16` on Page 1 / `78` total), `Bangalore` alias (`3`), `Bombay` alias (`4`), `Dubai` (`2`), `Paris` (`2`), `London` (`2`), `New York` (`5`), and unsupported query `AtlantisNonExistent` (`0` listings + recovery chips).
  - Row 1 alignment (`1327×766`): `FIRST_ROW_TOPS = [234, 234, 234, 234]`.
  - Currency switching (`USD -> INR -> USD`): Verified `₹` card pricing (`₹13,860 night`) and synced footer indicator (`English (IN) ₹ INR`).
  - Mobile (`390×844`): `scrollWidth = 390, clientWidth = 390` (`0` overflow), `0` broken images, `0` console errors, `0` page errors.
  - Updated screenshots saved to `docs/screenshots/`.

---

## Final Phase 2 Fixes Before Phase 3 (Completed — Awaiting Approval)

### 1. Date Selection & Availability Synchronization
- **Backend (`backend/app/services/listing_service.py`)**:
  - Updated `compute_next_available_range` to accept `preferred_start`, anchoring computed availability windows on or after the user's chosen `check_in` date (`Jan 15 – 20, 2027`) rather than resetting to `today` (`Dec 13 – 18`).
  - Updated `_build_filtered_stmt` to filter single-night availability (`Booking` & `BlockedDate`) even when an incomplete date range (`checkIn` without `checkOut`) is supplied, and passed `preferred_check_in` / `preferred_check_out` to `hydrate_listings`.
- **Frontend (`format.ts`, `DateRangeCalendar.tsx`, `Navbar.tsx`, `ListingCard.tsx`, `HomeClient.tsx`, `MapModal.tsx`, `LeafletMapView.tsx`)**:
  - Fixed `datePillLabel` and `ListingCard` date rendering so incomplete ranges (`?search=Jaipur&checkIn=2027-01-15`) show `Jan 15, 2027 – Add checkout` in the header pill and `Jan 15, 2027 · Jan 15 – 20, 2027` on property cards instead of `"Any week"` and `Dec 13 – 18`.
  - Synced `DateRangeCalendar` active month via `useEffect` whenever `checkIn` changes and auto-advanced focus from `Check in` to `Check out` on date selection.

### 2. Map Auto-Zoom, Clustering & Non-Overlapping `"Show map"` Layout
- **Leaflet Auto-Zoom & Preview Positioning (`LeafletMapView.tsx`, `MapModal.tsx`)**:
  - Computed initial map `center` & `zoom` directly from filtered results (`computeInitialView`) and added `map.invalidateSize({ animate: false })` + deferred `fitBounds` (`maxZoom: 12`) so searching `Jaipur` or `Chandigarh` zooms tightly onto matching city stays instead of world view.
  - Added smart `panBy` adjustment when clicking markers in the lower viewport so the property preview card never covers the active black price pin, plus a `Recenter pins` button and synchronized filter/date header summary.
- **Zero-Overlap `"Show map"` Controls (`CategoryBar.tsx`, `HomeClient.tsx`)**:
  - Added a `"Show map"` button beside `"Filters"` in `CategoryBar` and moved the grid `"Show map"` button from a floating `sticky` overlay into a dedicated centered row below the grid and above pagination (`SHOW_MAP_OVERLAP = []`).

### 3. Language (English / Hindi) & 4 Currencies (`INR`, `USD`, `EUR`, `GBP`)
- Added documented demonstration exchange rates relative to `1 USD` (`INR: ₹84`, `USD: $1`, `EUR: €0.92`, `GBP: £0.79`) in `src/lib/format.ts` and `src/context/CurrencyContext.tsx` (persisted in `localStorage`, consistent across cards, `FiltersModal`, `LeafletMapView`, `ListingPreviewModal`, and `Footer`, while keeping backend pricing authoritative in USD cents).
- Created `src/lib/i18n.ts`, `src/context/LanguageContext.tsx`, and two-tab Airbnb-inspired `src/components/LanguageCurrencyModal.tsx` supporting **English (India)**, **English (US)**, and **हिन्दी (Hindi)** UI translations across header, categories, filters, cards, empty states, and footer.

### 4. Airbnb-Inspired Profile Menu & Demo Auth Modal
- Upgraded `DemoAuthModal.tsx` (`Log in or sign up` / `Welcome to Airbnb`, `Demo Auth` badge, `All accounts (6)` / `Travelers` / `Hosts` filters, active checkmarks, and log-out action) while preserving existing mocked demo authentication.
- Upgraded `Navbar.tsx` Profile dropdown with grouped sections (`Log in`, `Sign up`, `Switch demo user`, `Wishlists`, `Trips` modal querying persisted SQLite bookings via `/api/v1/bookings/trips`, `Language and currency`, `Airbnb your home`, `Help Center`, `Log out`).

### 5. Verification Results (After Final Edits)
- **Backend `python -m pytest -v`**: **14 passed, 1 warning in 1.94s** (includes incomplete & full `2027-01-15` date-sync API checks).
- **Frontend Checks**: `npm run typecheck` (`0` errors), `npm run lint` (`✔ No ESLint warnings or errors`), `npm run build` (`Route /`: `29.5 kB`, `131 kB` First Load JS).
- **Playwright `verify_final_fixes.py` & `verify_global_search.py`**:
  - Incomplete `checkIn=2027-01-15` & full `2027-01-15..2027-01-20` on `Jaipur` verified synchronized across header, cards, and Map preview (`Jan 15 – 20, 2027`).
  - `Jaipur` & `Chandigarh` maps verified zoomed into local city coordinates (`.leaflet-control-zoom-out` enabled, zoom `> 2`).
  - `"Show map"` overlap check: `overlaps: []` (0 card/price/pagination overlaps).
  - Currencies (`INR ₹`, `USD $`, `EUR €`, `GBP £`) & Hindi (`हिन्दी`) verified across cards and browser reload persistence.
  - Profile -> Demo Auth login (`Maya Lin`) -> `Trips` modal verified loading SQLite bookings (`Trips — Maya Lin`).
  - Regression checks: `DB_COUNTS total=188 india=77 international=111`, `IMAGE_URL_AUDIT checked=227 ok=227 failed=0`, `FIRST_ROW_TOPS=[234, 234, 234, 234]`, `TABLET_OVERFLOW={'scrollWidth':768,'clientWidth':768}`, `MOBILE_OVERFLOW={'scrollWidth':390,'clientWidth':390}`, `CONSOLE_ERRORS=[]`, `PAGE_ERRORS=[]`.
  - Updated screenshots saved in `docs/screenshots/`.

## Phase 3: Full Booking, Trips, Wishlists & Host Platform (Completed — Awaiting Approval)

### 1. Property Details Page (`/listings/[id]`, `ListingDetailClient.tsx`)
- Implemented dedicated `/listings/[id]` route preserving incoming `checkIn`, `checkOut`, `adults`, `children`, `infants`, `pets`, active language (`en`/`hi`), and currency (`INR`/`USD`/`EUR`/`GBP`) across navigation from homepage search and map previews.
- Features 5-photo mosaic gallery + fullscreen `"Show all photos"` lightbox, property highlights, description, amenities + full amenities modal, Superhost/host bio, two-month `DateRangeCalendar` blocking booked/host-blocked dates, interactive review feed + authenticated `"Post review"` submission (`POST /api/v1/listings/{id}/reviews`), single-listing Leaflet/OpenStreetMap location map, and a sticky reservation box calling `POST /api/v1/bookings/quote` live.

### 2. Booking & Simulated Checkout (`/checkout`, `CheckoutClient.tsx`)
- Full reservation flow validating dates, availability, and guest capacity on the FastAPI backend (`POST /api/v1/bookings/quote` & atomic `POST /api/v1/bookings` with SQLite `BEGIN IMMEDIATE` transaction).
- Displays authoritative backend nightly subtotal, cleaning fee, Airbnb service fee, taxes, and final total in the selected currency with clear demonstration exchange rate and simulated-checkout disclosures.
- Supports `Pay in full` vs `Pay part now` (50% today), disables submission while confirming to prevent duplicate reservations, handles `409 Conflict` overlap errors gracefully, and renders a booking confirmation view with reference ID and `/trips` navigation.

### 3. My Trips & Wishlists (`/trips`, `/wishlists`, `TripsClient.tsx`, `WishlistsClient.tsx`)
- **`/trips`**: Displays user-scoped Upcoming, Completed, and Cancelled reservations from `GET /api/v1/bookings/trips`, with booking status badges, guest breakdown, currency-consistent totals, property links, and confirmation-guarded cancellation (`PATCH /api/v1/bookings/{id}/cancel`) that immediately releases booked dates.
- **`/wishlists`**: Dedicated wishlists grid backed by `GET /api/v1/wishlists` and `POST /api/v1/wishlists/toggle`, synchronized across homepage cards, map previews, and `/listings/[id]`.
- Updated `Navbar.tsx`, `SubpageHeader.tsx`, `MobileBottomNav.tsx`, `HomeClient.tsx`, and `ListingPreviewModal.tsx` so every navigation link routes cleanly to live pages.

### 4. Host Onboarding & Host Dashboard (`/host/onboarding`, `/host`, `HostOnboardingClient.tsx`, `HostDashboardClient.tsx`)
- **`/host/onboarding`**: 4-step Airbnb-inspired split-screen gradient wizard (Space & Categories, Location & City Presets/Coordinates, Capacity/Amenities/Photos, Pricing & Publish) backed by `POST /api/v1/host/listings`, plus 1-click host-demo account switching when accessed by a guest-only account (`403` role enforcement preserved).
- **`/host`**: Role-protected dashboard showing KPI cards (Active/Total listings, Total Earnings, Check-ins Today, Overall Rating), `My Listings` management (`Edit` modal via `PATCH`, `Publish`/`Unpublish` toggle, `Block dates` modal via `POST /block-dates`, soft `Delete` with confirmation preserving booking history), and `Reservations` tab (`GET /api/v1/host/reservations`).

### 5. Remaining Phase 2 Improvements Included
- **Close-Zoom Map Spiderfy (`LeafletMapView.tsx`)**: Added pixel-space collision resolution (`76×32px` footprint) at close zoom (`zoom >= 10` or `<= 10` items) so closely spaced properties (e.g., Chandigarh) fan out cleanly with `0` overlapping markers and remain individually clickable.
- **No Duplicated Dates (`ListingCard.tsx`)**: Fixed `"Jan 15, 2027 · Jan 15–20, 2027"` duplication on single check-in queries; cards now clearly show `"Suggested: ..."` when checkout isn't chosen yet.
- **Indian Catalog Photography & Pricing Tiers (`extra_listings.py`, `global_expansion.py`, `airbnb.db`)**: Upgraded Indian exterior photography and balanced Indian pricing across budget (`$28–$52`), mid-range (`$65–$148`), and luxury (`$215–$460`) tiers while preserving all 188 listings (`77` India / `111` International).

### 6. Phase 3 Verification Results (After Final Edits)
- **Backend `python -m pytest -v`**: **14 passed, 1 warning in 2.46s** (upstream Starlette `httpx` deprecation warning in `TestClient`).
- **Frontend Checks**: `npm run typecheck` (`0` errors), `npm run lint` (`✔ No ESLint warnings or errors`), `npm run build` compiled all 10 routes (`/`, `/checkout`, `/host`, `/host/onboarding`, `/listings/[id]`, `/trips`, `/wishlists`).
- **Playwright End-to-End Verification (`verify_phase3_e2e.py`)**:
  - Chandigarh close-zoom map spiderfy: `MAP_SPIDERFY = {'count': 4, 'overlaps': 0}`.
  - Full workflow: Search Jaipur + Dates (`Mar 10 – 14, 2027`) → `/listings/[id]` (`INR` preserved) → Maya Lin Demo Login → Save Wishlist → Reserve → `/checkout` → `"Confirm and pay (Demo)"` → Booking Confirmation → `/trips` → Overlapping dates rejected (`Selected dates overlap an existing confirmed reservation.`) → Cancel reservation → Dates released and available again → `/wishlists` reload persistence → Guest `/host` authorization gate → Host (`Alex Rivera`) `/host/onboarding` publish → Public search verification → `/host` Edit & Delete → Mobile `/listings/[id]` (`390×844` `scrollWidth=390`, `0` overflow), `0` console errors, `0` page errors.
  - Screenshots saved in `docs/screenshots/`.

### 7. Category Navigation, Global Exploration & Image Reliability Fixes
- **`All stays` Category & Independent Category Exploration (`CategoryBar.tsx`, `CategoryIcon.tsx`, `HomeClient.tsx`, `i18n.ts`)**:
  - Added `All stays` (`category = ''`) as the first category item with a 2×2 outline icon (`en`: `All stays`, `hi`: `सभी स्टे`) to return immediately to general worldwide browsing.
  - Made every homepage category independently browsable: clicking a top-level category (e.g. `Arctic`, `Design`, `Treehouses`, `Beach`, `OMG!`) after searching a destination (`Jaipur`, `Chandigarh`, `Dubai`) switches cleanly into global category exploration (`search`, `checkIn`, `checkOut` cleared; URL `scope` unset) with a clear toast and inline notice (`Cleared “<Destination>” & dates`) plus 1-click **`Filter <Category> in “<Destination>”`** (`?scope=destination`) and **`All stays in “<Destination>”`** actions.
  - Added an explicit `[<Category> worldwide | Within “<Destination>”]` scope toggle pill in the summary bar and 1-click **`Explore <Category> worldwide`** + **`View all stays in “<Destination>”`** recovery buttons in empty states when a destination-scoped category returns `0` matches.
  - Audited all 17 categories in SQLite (`188` active stays: `77` India, `111` International): every category already contains 10–73 geographically accurate stays (`Domes=10`, `Vineyards=13`, `Castles=14`, `Surfing=14`, `Treehouses=14`, `A-frames=18`, `Tiny homes=20`, `Arctic=22`, `Shared homes=23`, `OMG!=25`, `Beach=26`, `Lakefront=27`, `Bed & breakfasts=31`, `National parks=47`, `Countryside=48`, `Luxe=49`, `Design=73`).
- **Sticky Search Summary Overlap Fix (`HomeClient.tsx`, `Navbar.tsx`, `CategoryBar.tsx`)**:
  - Unified `Navbar` (`sticky={false}`) and `CategoryBar` (`relative z-10`) inside one `sticky top-0 z-40 bg-white` wrapper so `CategoryBar` can never overlap `[data-testid="search-summary-bar"]` at desktop, tablet, or mobile widths.
- **Image Loading Reliability & Local Fallback (`next.config.mjs`, `PropertyImage.tsx`, `public/images/property-fallback.svg`)**:
  - Enabled `images.unoptimized: true` in `next.config.mjs` to eliminate `/_next/image` Node proxy bottlenecks on remote Unsplash assets.
  - Added `PropertyImage.tsx` (cache-aware load detection, shimmer placeholder, `onError` + 8s timeout fallback to local `/images/property-fallback.svg`) and card hover next-slide preloading in `ListingCard.tsx`; wired across `ListingCard`, `ListingDetailClient`, `CheckoutClient`, `TripsClient`, `HostDashboardClient`, `LeafletMapView`, `ListingPreviewModal`, `DemoAuthModal`, `Navbar`, `SubpageHeader`, and `PromoBanner`.
- **Verification Results (After Final Edits)**:
  - **Image Payload Audit**: `GET_IMAGE_AUDIT: total=238 ok=238 bad=0` (every catalog and avatar URL verified HTTP 200 with valid image payload).
  - **Backend `python -m pytest -v`**: `14 passed, 1 warning in 1.58s`.
  - **Frontend Checks**: `npm run typecheck` (`0` errors), `npm run lint` (`✔ No ESLint warnings or errors`), `npm run build` compiled all 10 routes cleanly.
- **Playwright Verification (`verify_search_panel_fix.py`, `verify_category_nav_images.py`, `verify_phase3_e2e.py`)**:
  - **Expanded Search Panel Stacking Fix (`Navbar.tsx`)**: Fixed CSS stacking-context regression where passing `sticky={false}` lowered `<header>` to `z-20` inside `HomeClient`'s `sticky top-0 z-40` wrapper, placing the sibling `fixed inset-0 z-30` backdrop above the expanded search panel. Elevated `<header>` to `relative z-40` and `[data-testid="search-expanded-panel"]` to `relative z-40` (`max-h-[calc(100vh-76px)] overflow-y-auto` on mobile), verified via real DOM `document.elementFromPoint` hit-testing, real clicks, and real typing for **Chandigarh**, **Jaipur**, **Dubai**, and **Paris** across desktop (`1327×840`) and mobile (`390×844`) — including autocomplete, two-month calendar date selection, guest counters, `Search`, `Apply`, `Cancel`, `Clear search`, and outside-backdrop dismissal.
  - Verified `search-summary-bar` visibility (`summaryTop >= headerBottom`, `0` horizontal overflow) across `1327×766`, `1440×900`, `768×1024`, `390×844`; verified `Jaipur→Arctic`, `Chandigarh→Design`, `Dubai→Treehouses`, `Jaipur→Beach`, `Dubai→OMG!`; verified destination-scoped empty state & 1-click recovery; clicked all 18 category buttons (`All stays` + 17 categories) with `>0` results and loaded images; verified card carousel navigation, map markers, filters modal, listing details, and full Phase 3 E2E regression (`CONSOLE_ERRORS=[]`, `PAGE_ERRORS=[]`).

## Phase 4 / Final Delivery Polish (Completed)
- **Final Fixes Verified**:
  - `backend/app/schemas/review.py` & `backend/app/routers/reviews.py` & `ListingDetailClient.tsx`: Added `rating` and `reviewCount` to `CreateReviewResponse` so submitting a review immediately updates the listing header rating and review count without undefined values.
  - `ListingDetailClient.tsx`: Added `Escape`-key dismissal to both the fullscreen Photo Gallery and All Amenities modals.
  - `LeafletMapView.tsx`: Added `map.stop()` unmount cleanup and disabled Leaflet transition races (`zoomAnimation={false}`, `fadeAnimation={false}`, `markerZoomAnimation={false}`, non-animated `panBy`/`fitBounds`) to eliminate `_leaflet_pos` unmount errors.
  - `backend/app/db/session.py` & `backend/app/routers/auth.py`: Auto-create parent directory for file-backed SQLite persistent disks (`DATABASE_URL=sqlite:////var/data/airbnb.db`) and configure `SameSite=None; Secure` cookies when `ENVIRONMENT=production`.
- **Documentation & Deployment Artifacts**:
  - Added [README.md](README.md), [DEMO_GUIDE.md](DEMO_GUIDE.md), [render.yaml](render.yaml), [backend/Dockerfile](backend/Dockerfile), [backend/.dockerignore](backend/.dockerignore), and [frontend/vercel.json](frontend/vercel.json).
- **Final Verification Results (After Final Code Edits)**:
  - `python -m pytest -v`: **14 passed, 1 warning in 1.79s** (Starlette `httpx` deprecation warning in `TestClient`).
  - `npm run typecheck`: `0` errors; `npm run lint`: `✔ No ESLint warnings or errors`; `npm run build`: compiled all 10 Next.js routes cleanly.
  - `verify_complete_submission.py`: `ALL_FINAL_SUBMISSION_E2E_CHECKS_PASSED` (Swagger `/docs` + `/api/v1/health`, Jaipur search/dates/guests, category exploration & recovery, Filters, `INR ₹` + `हिन्दी` i18n, Leaflet map, Demo Auth, wishlist persistence, `/listings/[id]` gallery/calendar/review, `/checkout` demo reservation, `/trips` cancel & calendar blocking, `/host` authorization gate, 4-step `/host/onboarding`, `/host` Edit & Delete, `390×844` zero mobile overflow, `0` console errors, `0` page errors).
  - `verify_search_panel_fix.py`: `ALL_REAL_USER_SEARCH_PANEL_TESTS_PASSED`.
  - `verify_category_nav_images.py`: `ALL_CATEGORY_NAV_AND_IMAGE_CHECKS_PASSED`.
  - `verify_phase3_e2e.py`: `MAP_SPIDERFY={'count': 4, 'overlaps': 0}`, `MOBILE_DETAIL_OVERFLOW={'scrollWidth': 390, 'clientWidth': 390}`, `CONSOLE_ERRORS=[]`, `PAGE_ERRORS=[]`.
