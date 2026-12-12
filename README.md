# ARCFRONT — Full-Stack Airbnb Clone

An educational, full-stack Airbnb-inspired accommodation marketplace built with **Next.js 14 (App Router, TypeScript, Tailwind CSS)** and **Python FastAPI (SQLAlchemy, Pydantic, SQLite)**. Features 188 seeded Indian and international stays across 18 browsable categories (`All stays` + 17 curated categories), OpenStreetMap / Leaflet interactive mapping with collision-aware spiderfy markers, backend-authoritative pricing and concurrency-safe SQLite reservations, English/Hindi localization, multi-currency conversion, wishlists, reviews, and a 4-step host onboarding + management dashboard.

> **Educational Purpose & Mocked Services Disclaimer:** This project was built as an engineering showcase and assignment. Authentication (6 seeded demo accounts via signed HMAC tokens), simulated checkout/payment confirmation, property inventory, and currency conversion rates (`USD: 1`, `INR: 84`, `EUR: 0.92`, `GBP: 0.79`) are **demonstration-only** and do not process real financial transactions or personal credentials.

---

## Visual Preview

| Desktop Homepage (`1327×766`) | Mobile Homepage (`390×844`) |
| --- | --- |
| ![Desktop Homepage](docs/screenshots/screenshot_1327x766.png) | ![Mobile Homepage](docs/screenshots/screenshot_390x844.png) |

| Expanded Search & Autocomplete | Property Details & Reservation |
| --- | --- |
| ![Search Panel](docs/screenshots/screenshot_search_panel_chandigarh.png) | ![Listing Detail](docs/screenshots/screenshot_listing_detail.png) |

| Simulated Checkout & Confirmation | Host Dashboard |
| --- | --- |
| ![Checkout](docs/screenshots/screenshot_checkout.png) | ![Host Dashboard](docs/screenshots/screenshot_host_dashboard.png) |

---

## Mandatory Technology Stack

- **Frontend (`airbnb-clone/frontend`)**: Next.js `14.2.25` (App Router), React 18, TypeScript, Tailwind CSS, Lucide React, Sonner, Leaflet / React Leaflet (`OpenStreetMap`)
- **Backend (`airbnb-clone/backend`)**: Python 3.11+, FastAPI, SQLAlchemy 2, Pydantic v2 (`pydantic-settings`), Uvicorn, SQLite (`WAL` + `BEGIN IMMEDIATE`)
- **Testing & Verification**: `pytest` (backend API & concurrency suite), TypeScript (`tsc --noEmit`), ESLint (`next lint`), Playwright end-to-end browser automation

---

## Architecture Overview

```text
airbnb-clone/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app factory, CORS, lifespan startup seeding, /docs
│   │   ├── config.py            # Environment settings (DATABASE_URL, AUTH_SECRET, CORS_ORIGINS)
│   │   ├── db/
│   │   │   ├── base.py          # SQLAlchemy declarative Base
│   │   │   └── session.py       # SQLite WAL engine, FK enforcement & BEGIN IMMEDIATE helper
│   │   ├── models/              # User, Listing, ListingImage, Amenity, ListingAmenity, Category,
│   │   │                        # ListingCategory, Booking, BlockedDate, Review, Wishlist
│   │   ├── schemas/             # Pydantic v2 request/response schemas
│   │   ├── routers/             # /api/v1/{health,auth,listings,bookings,wishlists,reviews,host}
│   │   ├── services/            # Authoritative USD-cent pricing, atomic bookings, search, host CRUD
│   │   └── seed/                # Idempotent startup seeding (6 users, 188 stays, 24 amenities,
│   │                            # 17 categories, 5 photos/stay, reviews, date-relative bookings)
│   ├── tests/                   # pytest suite covering AT1–AT10 + concurrency + persistence
│   ├── Dockerfile               # Container config for Render / Railway / Fly persistent disks
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/                 # /, /listings/[id], /checkout, /trips, /wishlists, /host, /host/onboarding
│   │   ├── components/          # Navbar, CategoryBar, HomeClient, ListingCard, PropertyImage,
│   │   │                        # DateRangeCalendar, FiltersModal, LeafletMapView, DemoAuthModal, etc.
│   │   ├── context/             # AuthContext, CurrencyContext, LanguageContext
│   │   ├── lib/                 # Typed API client, formatting, EN/HI i18n dictionary
│   │   └── types/               # Shared TypeScript interfaces
│   ├── public/images/           # Local SVG architectural fallback (property-fallback.svg)
│   ├── vercel.json
│   └── .env.example
├── docs/screenshots/            # Verified desktop, tablet, mobile, map, and Phase 3 screenshots
├── render.yaml                  # Render blueprint with 1GB persistent disk (/var/data/airbnb.db)
├── DEMO_GUIDE.md                # 3-minute evaluator walkthrough
└── PROGRESS.md                  # Phase-by-phase engineering and verification log
```

### Guest Capacity & Pricing Rules
- **Authoritative Backend Calculations (`backend/app/services/pricing.py`)**: All prices are stored and calculated in integer USD cents on the FastAPI backend (`nightlySubtotal + cleaningFee + 14% serviceFee + 12% taxes`). Frontend totals are display-only conversions (`USD: 1`, `INR: 84`, `EUR: 0.92`, `GBP: 0.79`).
- **Guest Capacity (`backend/app/services/validation.py`)**: `adults + children` count toward `listing.max_guests`; `infants` do not count against `max_guests` (validated against `allows_infants`); `pets > 0` requires `listing.allows_pets == true`.
- **Concurrency Safety**: `POST /api/v1/bookings` executes inside an isolated SQLite `BEGIN IMMEDIATE` transaction (`immediate_write_session`) to serialize concurrent overlapping date checks and guarantee at most one winner (`409 Conflict` on overlap; same-day checkout/check-in turnover allowed).
- **Booking History Preservation**: Host deletion sets `listing.deleted_at` (soft delete), removing the property from public search while keeping historical reservations visible in `/trips`.

---

## Seeded Demo Users (Demo Auth Switcher)

Click the top-right account menu → **Log in** or **Switch demo user** (or open `/wishlists` / `/trips` / `/host` to switch directly):

| Name | Email | Role | Highlights |
| --- | --- | --- | --- |
| **Maya Lin** | `maya.lin@demo.arcfront.dev` | `guest` | Pre-seeded upcoming, completed & cancelled trips + wishlists |
| **Marcus Chen** | `marcus.chen@demo.arcfront.dev` | `guest` | Traveler account with saved trips and wishlist items |
| **Alex Rivera** | `alex.rivera@demo.arcfront.dev` | `both` | **Superhost** + guest; owns architectural cabins, Indian & global stays |
| **Elena Vance** | `elena.vance@demo.arcfront.dev` | `host` | **Superhost**; manages coastal villas, domes & treehouses |
| **Soren Lindqvist** | `soren.lindqvist@demo.arcfront.dev` | `host` | Nordic cabins & lakefront stays |
| **Camille Laurent** | `camille.laurent@demo.arcfront.dev` | `host` | **Superhost**; European châteaux & vineyard estates |

---

## Local Setup & Running

### 1. Backend (Python FastAPI)

```bash
cd backend
python -m pip install -r requirements.txt
copy .env.example .env   # On macOS/Linux: cp .env.example .env
python -m uvicorn app.main:app --reload --port 8000
```

- **API Base:** `http://127.0.0.1:8000/api/v1`
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/api/v1/health`

Run backend automated tests:

```bash
cd backend
python -m pytest -v
```

### 2. Frontend (Next.js 14)

```bash
cd frontend
npm install
copy .env.example .env.local   # On macOS/Linux: cp .env.example .env.local
npm run dev                    # Development server on http://localhost:3000
```

Or run the optimized production build:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
npm run start -- -p 3000
```

---

## REST API Surface (`/api/v1`)

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/v1/health` |
| **Demo Auth** | `GET /api/v1/auth/demo-users`, `POST /api/v1/auth/demo-login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` |
| **Listings & Search** | `GET /api/v1/listings`, `GET /api/v1/listings/count`, `GET /api/v1/listings/meta`, `GET /api/v1/listings/destinations`, `GET /api/v1/listings/{id}`, `GET /api/v1/listings/{id}/availability` |
| **Bookings & Trips** | `POST /api/v1/bookings/quote`, `POST /api/v1/bookings`, `GET /api/v1/bookings/trips`, `PATCH /api/v1/bookings/{id}/cancel` |
| **Wishlists & Reviews** | `GET /api/v1/wishlists`, `POST /api/v1/wishlists/toggle`, `POST /api/v1/listings/{id}/reviews` |
| **Host Portal** | `GET /api/v1/host/dashboard`, `GET /api/v1/host/listings`, `GET /api/v1/host/reservations`, `POST /api/v1/host/listings`, `PATCH /api/v1/host/listings/{id}`, `DELETE /api/v1/host/listings/{id}`, `POST /api/v1/host/listings/{id}/block-dates`, `DELETE /api/v1/host/listings/{id}/block-dates/{blockId}` |

---

## Production Deployment (Vercel + Render / Docker with Persistent SQLite)

### Backend on Render (`render.yaml`)
1. Push this repository to GitHub (`main` branch).
2. In Render, create a new **Blueprint** (or Web Service pointing to `airbnb-clone/backend`) using `render.yaml`.
3. Render mounts a **1 GB Persistent Disk** at `/var/data` and sets `DATABASE_URL=sqlite:////var/data/airbnb.db`, `ENVIRONMENT=production`, and auto-generates `AUTH_SECRET`.
4. Set `CORS_ORIGINS` to your deployed frontend URL (e.g., `https://arcfront-airbnb.vercel.app`).
5. Verify `/api/v1/health` and `/docs` respond on the public backend URL; verify SQLite data persists across service restarts.

### Frontend on Vercel (`frontend/vercel.json`)
1. Import the repository in Vercel with Root Directory set to `frontend`.
2. Add environment variable: `NEXT_PUBLIC_API_URL=https://<your-backend-host>/api/v1`.
3. Deploy and verify end-to-end flows against the public hosted URLs.
