import json
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.models.booking import BlockedDate, Booking
from app.models.listing import Amenity, Category, Listing, ListingAmenity, ListingCategory, ListingImage
from app.models.review import Review
from app.models.user import User
from app.models.wishlist import Wishlist
from app.seed.extra_listings import EXTRA_LISTING_DEFINITIONS
from app.seed.global_expansion import GLOBAL_EXPANSION_LISTINGS
from app.services.dates import add_days_utc, diff_nights, get_today_utc
from app.services.pricing import calculate_price_breakdown


def _u(base: str) -> str:
    return f"{base}?auto=format&fit=crop&w=800&q=80"


def _av(base: str) -> str:
    return f"{base}?auto=format&fit=crop&w=400&q=80"


AMENITY_CATALOG: list[tuple[str, str, str, str]] = [
    ("Wifi", "wifi", "wifi", "essentials"),
    ("Kitchen", "kitchen", "utensils", "dining"),
    ("Free parking on premises", "free-parking", "car", "parking"),
    ("Paid parking on premises", "paid-parking", "parking-circle", "parking"),
    ("Air conditioning", "air-conditioning", "snowflake", "climate"),
    ("Indoor fireplace", "indoor-fireplace", "flame", "heating"),
    ("Dedicated workspace", "dedicated-workspace", "laptop", "work"),
    ("TV", "tv", "tv", "entertainment"),
    ("Washing machine", "washing-machine", "shirt", "laundry"),
    ("Hot tub", "hot-tub", "sparkles", "outdoor"),
    ("Pool", "pool", "waves", "outdoor"),
    ("Patio", "patio", "sun", "outdoor"),
    ("Fire pit", "fire-pit", "flame", "outdoor"),
    ("Beach access", "beach-access", "umbrella", "location"),
    ("Lake access", "lake-access", "waves", "location"),
    ("Mountain view", "mountain-view", "mountain", "views"),
    ("Garden view", "garden-view", "trees", "views"),
    ("Ocean view", "ocean-view", "waves", "views"),
    ("Pets allowed", "pets-allowed", "paw-print", "policies"),
    ("Smoke alarm", "smoke-alarm", "shield-alert", "safety"),
    ("Carbon monoxide alarm", "carbon-monoxide-alarm", "shield-check", "safety"),
    ("Self check-in", "self-check-in", "key", "access"),
    ("EV charger", "ev-charger", "zap", "parking"),
    ("Sauna", "sauna", "thermometer", "wellness"),
]

SEED_USERS = [
    {
        "id": "usr_guest_maya",
        "name": "Maya Lin",
        "email": "maya.lin@demo.arcfront.dev",
        "role": "guest",
        "avatar_url": _av("https://images.unsplash.com/photo-1494790108377-be9c29b29330"),
        "bio": "Product designer who loves architectural cabins, coastal retreats, and slow mornings.",
        "is_superhost": False,
        "joined_year": 2022,
    },
    {
        "id": "usr_guest_marcus",
        "name": "Marcus Chen",
        "email": "marcus.chen@demo.arcfront.dev",
        "role": "guest",
        "avatar_url": _av("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d"),
        "bio": "Trail runner and architectural photographer exploring national parks and alpine lakes.",
        "is_superhost": False,
        "joined_year": 2023,
    },
    {
        "id": "usr_host_alex",
        "name": "Alex Rivera",
        "email": "alex.rivera@demo.arcfront.dev",
        "role": "both",
        "avatar_url": _av("https://images.unsplash.com/photo-1500648767791-00dcc994a43e"),
        "bio": "Architectural host curating forest A-frames, Nordic cabins, and desert retreats.",
        "is_superhost": True,
        "joined_year": 2018,
    },
    {
        "id": "usr_host_elena",
        "name": "Elena Vance",
        "email": "elena.vance@demo.arcfront.dev",
        "role": "host",
        "avatar_url": _av("https://images.unsplash.com/photo-1580489944761-15a19d654956"),
        "bio": "Hospitality designer welcoming travelers across coastal villas, domes, and treehouses.",
        "is_superhost": True,
        "joined_year": 2019,
    },
    {
        "id": "usr_host_soren",
        "name": "Soren Lindqvist",
        "email": "soren.lindqvist@demo.arcfront.dev",
        "role": "host",
        "avatar_url": _av("https://images.unsplash.com/photo-1651684215020-f7a5b6610f23"),
        "bio": "Nordic carpenter restoring timber boathouses, Arctic glass cabins, and loft studios.",
        "is_superhost": False,
        "joined_year": 2020,
    },
    {
        "id": "usr_host_camille",
        "name": "Camille Laurent",
        "email": "camille.laurent@demo.arcfront.dev",
        "role": "host",
        "avatar_url": _av("https://images.unsplash.com/photo-1607990283143-e81e7a2c9349"),
        "bio": "Curator of European countryside estates, vineyard farmhouses, and historic châteaux.",
        "is_superhost": True,
        "joined_year": 2017,
    },
]

# Shared verified interior/exterior pool used for secondary gallery slots (every listing keeps a 100% unique cover photo)
INT_CABIN_FIRE = _u("https://images.unsplash.com/photo-1696814543693-31fcf942ccb7")
INT_CABIN_STOVE = _u("https://images.unsplash.com/photo-1698933787104-3f91cf25909c")
INT_AFRAME_KITCHEN = _u("https://images.unsplash.com/photo-1761782623468-6374c2a887d1")
INT_AFRAME_LOFT = _u("https://images.unsplash.com/photo-1761783066826-689af9f13267")
INT_KITCHEN_WOOD = _u("https://images.unsplash.com/photo-1768413292488-221264f5f2fa")
INT_KITCHEN_BLUE = _u("https://images.unsplash.com/photo-1795180536929-e24553f1ceda")
INT_BED_FOREST = _u("https://images.unsplash.com/photo-1760067537376-265afef0f362")
INT_BED_CANOPY = _u("https://images.unsplash.com/photo-1760067537740-faa11f7bdf1e")
INT_BED_SNOW = _u("https://images.unsplash.com/photo-1771610947362-ade3a22642f2")
INT_BED_SUITE = _u("https://images.unsplash.com/photo-1758448755969-8791367cf5c5")
INT_BED_COZY = _u("https://images.unsplash.com/photo-1770941633927-b7a15557e0e1")
INT_BATH_TUB = _u("https://images.unsplash.com/photo-1507652313519-d4e9174996dd")
INT_BATH_SPA = _u("https://images.unsplash.com/photo-1521783593447-5702b9bfd267")
INT_BATH_PLANT = _u("https://images.unsplash.com/photo-1688786219616-598ed96aa19d")
INT_BATH_STONE = _u("https://images.unsplash.com/photo-1651065207820-0ffcdf46c6c6")
INT_LIVING_MOD = _u("https://images.unsplash.com/photo-1637649228998-6c78a67dfa6c")
INT_LIVING_GLASS = _u("https://images.unsplash.com/photo-1758565811176-ccd94357a844")
INT_DINING_GLASS = _u("https://images.unsplash.com/photo-1758565811272-e79917ca0adc")
INT_LOFT_OPEN = _u("https://images.unsplash.com/photo-1783990349147-906f62b882c1")
INT_LOFT_BRICK = _u("https://images.unsplash.com/photo-1773069459487-3d2d7bb4532e")
INT_SALON_BOOK = _u("https://images.unsplash.com/photo-1790910287338-5a82fedccc91")
INT_TEA_HEARTH = _u("https://images.unsplash.com/photo-1774175927647-6b0922d00755")
INT_POOL_INF = _u("https://images.unsplash.com/photo-1765999906700-2d4dfd392966")
INT_DECK_OCEAN = _u("https://images.unsplash.com/photo-1790276319526-24d1b1f5930f")
INT_PATIO_TERR = _u("https://images.unsplash.com/photo-1787868377879-98168d69cfe2")

# 30 unique listings with 30 unique cover photos and 5 relevant images each
LISTING_DEFINITIONS = [
    {
        "id": "lst_aframe_ohio",
        "host_id": "usr_host_alex",
        "title": "Architectural A-Frame in Hocking Hills",
        "subtitle": "Designed by Meredith Higgins & Bryant",
        "description": "Floor-to-ceiling triangular glazing frames five private acres of hemlocks and sandstone cliffs. Features a suspended fireplace, chef kitchen, cedar soaking tub, and wrap-around deck.",
        "property_type": "A-frame",
        "room_type": "entire_home",
        "category": "Design",
        "city": "Rockbridge",
        "state": "Ohio",
        "country": "US",
        "address": "418 Whispering Pine Ridge, Rockbridge, OH",
        "lat": 39.5781,
        "lng": -82.5238,
        "price": 425,
        "cleaning": 95,
        "guests": 6,
        "bedrooms": 3,
        "beds": 4,
        "baths": 2.5,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Hot tub", "Air conditioning", "Dedicated workspace", "Indoor fireplace", "Self check-in", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Designed by renowned architects", "Private cedar hot tub", "Self check-in with smart lock"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1785960184129-e70f4eaa8fd2"), INT_AFRAME_KITCHEN, INT_AFRAME_LOFT, INT_BED_FOREST, INT_BATH_TUB],
    },
    {
        "id": "lst_glass_brazil",
        "host_id": "usr_host_elena",
        "title": "Pavilion of Glass & Tropical Canopy",
        "subtitle": "Designed by Atelier Marko Brajovic",
        "description": "Set along a serene Atlantic rainforest stream outside Paraty, this curved-steel and glass pavilion dissolves the boundary between lush jungle and calm modernist living.",
        "property_type": "House",
        "room_type": "entire_home",
        "category": "Design",
        "categories": ["Design", "National parks"],
        "city": "Paraty",
        "state": "RJ",
        "country": "Brazil",
        "address": "Estrada da Cachoeira 19, Paraty",
        "lat": -23.2178,
        "lng": -44.7131,
        "price": 290,
        "cleaning": 65,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Patio", "Mountain view", "Garden view", "Dedicated workspace", "Pets allowed", "Smoke alarm"],
        "highlights": ["Featured in architectural journals", "Private rainforest creek trail", "Fast fiber Wifi"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1771065999704-e133689927d0"), INT_LIVING_GLASS, INT_DINING_GLASS, INT_BED_CANOPY, INT_BATH_PLANT],
    },
    {
        "id": "lst_desert_joshua",
        "host_id": "usr_host_alex",
        "title": "Organic Desert Sculpture Villa",
        "subtitle": "Designed by Ken Kellogg, John Vugrin",
        "description": "Cantilevered concrete ribs anchor this landmark desert residence into Mojave boulders. Enjoy a heated saltwater plunge pool, sculptural dining room, and unobstructed Milky Way skies.",
        "property_type": "Villa",
        "room_type": "entire_home",
        "category": "OMG!",
        "city": "Joshua Tree",
        "state": "California",
        "country": "US",
        "address": "8901 Boulder Crest Way, Joshua Tree, CA",
        "lat": 34.1347,
        "lng": -116.3131,
        "price": 890,
        "cleaning": 180,
        "guests": 6,
        "bedrooms": 3,
        "beds": 3,
        "baths": 3.0,
        "amenities": ["Wifi", "Kitchen", "Pool", "Free parking on premises", "Air conditioning", "TV", "Fire pit", "Patio", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Iconic desert organic architecture", "Heated saltwater courtyard pool", "Private 10-acre boulder preserve"],
        "pets": False,
        "infants": True,
        "instant": False,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1790198576345-f1f1af9d458b"), _u("https://images.unsplash.com/photo-1760261799672-2469a6c4c6f3"), INT_LIVING_MOD, INT_BED_SUITE, INT_BATH_STONE],
    },
    {
        "id": "lst_mirror_norway",
        "host_id": "usr_host_soren",
        "title": "Nordic Mirror Cabin by the Fjord",
        "subtitle": "Featured in Venuereport",
        "description": "A reflective timber-and-glass sanctuary perched above Øyeren lake and pine woodland just 25 minutes from Oslo. Heated floors, wood-burning stove, and private cedar deck.",
        "property_type": "Cabin",
        "room_type": "entire_home",
        "category": "Arctic",
        "categories": ["Arctic", "Design", "Lakefront"],
        "city": "Rælingen",
        "state": "Viken",
        "country": "Norway",
        "address": "Nordlysveien 14, Rælingen",
        "lat": 59.9142,
        "lng": 11.0844,
        "price": 340,
        "cleaning": 75,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 1.5,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Indoor fireplace", "Lake access", "Mountain view", "Dedicated workspace", "Pets allowed", "Self check-in", "Smoke alarm"],
        "highlights": ["Panoramic mirror-glass facade", "Wood-burning Nordic stove", "Direct forest trail access"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1640716526229-80f73608109d"), INT_CABIN_STOVE, _u("https://images.unsplash.com/photo-1773579089983-50348cc9abd0"), INT_BED_SNOW, INT_BATH_SPA],
    },
    {
        "id": "lst_aframe_catskills",
        "host_id": "usr_host_alex",
        "title": "Black Timber A-Frame Retreat",
        "subtitle": "Mountain views & cedar barrel sauna",
        "description": "Restored 1970s Catskills A-frame clad in charred cedar with a radiant hearth, vinyl listening corner, and outdoor fire pit overlooking Overlook Mountain.",
        "property_type": "A-frame",
        "room_type": "entire_home",
        "category": "A-frames",
        "city": "Woodstock",
        "state": "New York",
        "country": "US",
        "address": "72 Mead Mountain Rd, Woodstock, NY",
        "lat": 42.0409,
        "lng": -74.1182,
        "price": 315,
        "cleaning": 85,
        "guests": 6,
        "bedrooms": 3,
        "beds": 4,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Indoor fireplace", "Fire pit", "Pets allowed", "Washing machine", "Sauna", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Private cedar barrel sauna", "Pet-friendly fenced meadow", "10 mins to Woodstock village"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1782226829785-0a7f9568c5ac"), _u("https://images.unsplash.com/photo-1762544968153-b9b47435fefd"), INT_KITCHEN_BLUE, INT_BED_COZY, INT_BATH_TUB],
    },
    {
        "id": "lst_treehouse_oregon",
        "host_id": "usr_host_elena",
        "title": "Canopy Cedar Treehouse & Bridge",
        "subtitle": "Suspended 25 feet in old-growth firs",
        "description": "Cross a handcrafted suspension bridge into a cedar sanctuary nestled high among Douglas firs in the Columbia River Gorge.",
        "property_type": "Treehouse",
        "room_type": "entire_home",
        "category": "Treehouses",
        "city": "Hood River",
        "state": "Oregon",
        "country": "US",
        "address": "305 Fir Canopy Trail, Hood River, OR",
        "lat": 45.7054,
        "lng": -121.5215,
        "price": 275,
        "cleaning": 60,
        "guests": 3,
        "bedrooms": 1,
        "beds": 2,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Hot tub", "Patio", "Mountain view", "Self check-in", "Smoke alarm"],
        "highlights": ["Handbuilt suspension bridge entry", "Outdoor cedar soaking tub", "Views of Mount Hood"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": True,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1764362863452-ccaf60ac1513"), _u("https://images.unsplash.com/photo-1781991173914-1e8369b5c373"), INT_CABIN_FIRE, INT_BED_FOREST, _u("https://images.unsplash.com/photo-1795460027526-dbcf2da00c63")],
    },
    {
        "id": "lst_beach_malibu",
        "host_id": "usr_host_elena",
        "title": "Oceanfront Glass & Cedar Beach House",
        "subtitle": "Direct private stairs to sandy cove",
        "description": "Step from the whitewashed cedar living deck straight onto the shoreline with floor-to-ceiling Pacific views and sunset fire lounge.",
        "property_type": "House",
        "room_type": "entire_home",
        "category": "Beach",
        "city": "Malibu",
        "state": "California",
        "country": "US",
        "address": "24110 Pacific Coast Hwy, Malibu, CA",
        "lat": 34.0259,
        "lng": -118.7798,
        "price": 680,
        "cleaning": 140,
        "guests": 6,
        "bedrooms": 3,
        "beds": 3,
        "baths": 2.5,
        "amenities": ["Wifi", "Kitchen", "Beach access", "Ocean view", "Free parking on premises", "Air conditioning", "TV", "Washing machine", "Patio", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Direct private beach staircase", "Panoramic oceanfront terrace", "Outdoor warm surf shower"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1790875620808-5581c995c406"), INT_DECK_OCEAN, _u("https://images.unsplash.com/photo-1790276319687-504122852b32"), INT_BED_SUITE, INT_BATH_SPA],
    },
    {
        "id": "lst_dome_patagonia",
        "host_id": "usr_host_elena",
        "title": "Stargazer Geodesic Dome Camp",
        "subtitle": "Unobstructed Fitz Roy mountain views",
        "description": "Insulated architectural geodesic dome perched on a private alpine ridge with panoramic skylight windows, wood stove warmth, and organic linens.",
        "property_type": "Dome",
        "room_type": "entire_home",
        "category": "Domes",
        "city": "El Chaltén",
        "state": "Santa Cruz",
        "country": "Argentina",
        "address": "Ruta 41 Km 7, El Chaltén",
        "lat": -49.3315,
        "lng": -72.8863,
        "price": 210,
        "cleaning": 40,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Indoor fireplace", "Mountain view", "Free parking on premises", "Patio", "Self check-in", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Transparent stargazing roof panels", "Guided trailhead access", "Locally roasted espresso bar"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": False,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1786126224759-542c5fab3174"), _u("https://images.unsplash.com/photo-1783696521772-e3ba2c4ef0b5"), _u("https://images.unsplash.com/photo-1762255107395-bcb83548e83f"), _u("https://images.unsplash.com/photo-1769293633424-98f906e125e4"), INT_BED_COZY],
    },
    {
        "id": "lst_tiny_vermont",
        "host_id": "usr_host_alex",
        "title": "Solar-Powered Meadow Tiny Home",
        "subtitle": "Off-grid luxury on 12 birch acres",
        "description": "Custom cedar tiny home crafted by Vermont woodworkers with solar power, induction kitchenette, lofted queen bed, and private fire pit.",
        "property_type": "Tiny home",
        "room_type": "entire_home",
        "category": "Tiny homes",
        "city": "Stowe",
        "state": "Vermont",
        "country": "US",
        "address": "119 Birch Meadow Ln, Stowe, VT",
        "lat": 44.4654,
        "lng": -72.6874,
        "price": 175,
        "cleaning": 45,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Fire pit", "Pets allowed", "Dedicated workspace", "EV charger", "Self check-in", "Smoke alarm"],
        "highlights": ["100% solar powered off-grid design", "Ski trailhead 8 mins away", "Pet-friendly meadow"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1643494837039-a8240d7e069b"), _u("https://images.unsplash.com/photo-1646327708664-a1a93c2c66de"), INT_KITCHEN_WOOD, _u("https://images.unsplash.com/photo-1768578927102-81af7c7fcd40"), INT_BATH_PLANT],
    },
    {
        "id": "lst_lakefront_tahoe",
        "host_id": "usr_host_alex",
        "title": "Pine Shore Lakefront Lodge & Pier",
        "subtitle": "Private deep-water dock & kayaks",
        "description": "Classic alpine timber lodge sitting right at the water’s edge on Lake Tahoe’s quiet west shore with private wooden pier and tandem kayaks.",
        "property_type": "Cabin",
        "room_type": "entire_home",
        "category": "Lakefront",
        "city": "South Lake Tahoe",
        "state": "California",
        "country": "US",
        "address": "820 Emerald Bay Rd, South Lake Tahoe, CA",
        "lat": 38.9399,
        "lng": -119.9772,
        "price": 540,
        "cleaning": 120,
        "guests": 8,
        "bedrooms": 4,
        "beds": 5,
        "baths": 3.0,
        "amenities": ["Wifi", "Kitchen", "Lake access", "Free parking on premises", "Indoor fireplace", "Washing machine", "TV", "Patio", "Pets allowed", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Private lakefront dock with kayaks", "4 spacious bedrooms for groups", "Stone fireplace living hall"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1787111324000-ba13fa601e68"), _u("https://images.unsplash.com/photo-1796389186245-f4de9178d3f4"), _u("https://images.unsplash.com/photo-1777994808483-76b0048ef19e"), INT_CABIN_FIRE, INT_BED_COZY],
    },
    {
        "id": "lst_bnb_cotswolds",
        "host_id": "usr_host_camille",
        "title": "Honey-Stone Garden Suite & Breakfast",
        "subtitle": "17th-century Cotswold cottage wing",
        "description": "A private wing inside a storybook limestone cottage in Bibury, complete with garden conservatory, linen bedding, and warm homemade scones each morning.",
        "property_type": "Bed & breakfast",
        "room_type": "room",
        "category": "Bed & breakfasts",
        "city": "Bibury",
        "state": "Gloucestershire",
        "country": "United Kingdom",
        "address": "12 Arlington Row, Bibury",
        "lat": 51.7582,
        "lng": -1.8343,
        "price": 195,
        "cleaning": 30,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Garden view", "Free parking on premises", "Indoor fireplace", "Dedicated workspace", "Patio", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Daily homemade Cotswold breakfast", "Private garden entrance", "Walkable riverside village"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1775744244614-beb197cfac53"), INT_TEA_HEARTH, INT_SALON_BOOK, _u("https://images.unsplash.com/photo-1788927783390-326c75c0265e"), INT_BATH_SPA],
    },
    {
        "id": "lst_surf_nosara",
        "host_id": "usr_host_elena",
        "title": "Guiones Surf Bungalow & Quiver Deck",
        "subtitle": "200m jungle path to Playa Guiones break",
        "description": "Open-air teak surf pavilion tucked inside tropical palms with a shaded surfboard rack, plunge shower, outdoor yoga deck, and fiber workspace.",
        "property_type": "House",
        "room_type": "entire_home",
        "category": "Surfing",
        "city": "Nosara",
        "state": "Guanacaste",
        "country": "Costa Rica",
        "address": "Calle Pelada Sur, Nosara",
        "lat": 9.9756,
        "lng": -85.6531,
        "price": 235,
        "cleaning": 55,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Beach access", "Air conditioning", "Dedicated workspace", "Patio", "Free parking on premises", "Pets allowed", "Smoke alarm"],
        "highlights": ["Complimentary longboards & wax", "3-minute walk to surf break", "Dedicated fiber workspace"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1788863948634-b7a5041b3ce9"), _u("https://images.unsplash.com/photo-1785245647399-5d8433af442e"), INT_DECK_OCEAN, INT_BED_CANOPY, INT_BATH_PLANT],
    },
    {
        "id": "lst_castle_loire",
        "host_id": "usr_host_camille",
        "title": "Restored Loire Valley Stone Château",
        "subtitle": "Private turret suites & vineyard grounds",
        "description": "A 16th-century limestone manor and turret estate surrounded by manicured gardens and Loire vineyards, with heated courtyard pool.",
        "property_type": "Castle",
        "room_type": "entire_home",
        "category": "Castles",
        "city": "Amboise",
        "state": "Centre-Val de Loire",
        "country": "France",
        "address": "Domaine de la Loire, Amboise",
        "lat": 47.4126,
        "lng": 0.9827,
        "price": 760,
        "cleaning": 160,
        "guests": 10,
        "bedrooms": 5,
        "beds": 6,
        "baths": 4.0,
        "amenities": ["Wifi", "Kitchen", "Pool", "Free parking on premises", "Indoor fireplace", "Washing machine", "Garden view", "Patio", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Authentic 16th-century stone estate", "Heated courtyard pool", "Private vineyard walking paths"],
        "pets": False,
        "infants": True,
        "instant": False,
        "fav": True,
        "min_n": 3,
        "images": [_u("https://images.unsplash.com/photo-1760439616940-2bfc532136a3"), _u("https://images.unsplash.com/photo-1783066232761-b68438c0d9a6"), INT_PATIO_TERR, INT_SALON_BOOK, INT_BED_SUITE],
    },
    {
        "id": "lst_national_zion",
        "host_id": "usr_host_alex",
        "title": "Red Rock Canyon Rim Modern Cabin",
        "subtitle": "5 mins from Zion National Park gate",
        "description": "Minimalist timber-and-steel basecamp facing glowing red sandstone cliffs with outdoor fire bowl, gear mudroom, and dark-sky terrace.",
        "property_type": "Cabin",
        "room_type": "entire_home",
        "category": "National parks",
        "city": "Springdale",
        "state": "Utah",
        "country": "US",
        "address": "540 Canyon Rim Dr, Springdale, UT",
        "lat": 37.1889,
        "lng": -112.9986,
        "price": 365,
        "cleaning": 80,
        "guests": 6,
        "bedrooms": 2,
        "beds": 3,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Air conditioning", "Fire pit", "Mountain view", "Patio", "Pets allowed", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Direct canyon rim sunrise views", "5 mins to Zion shuttle", "Pet-friendly fenced patio"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1698917831779-d9bc5c4a2a11"), _u("https://images.unsplash.com/photo-1762545078318-8443881c2d83"), INT_KITCHEN_WOOD, INT_BED_SUITE, INT_BATH_STONE],
    },
    {
        "id": "lst_shared_kyoto",
        "host_id": "usr_host_elena",
        "title": "Machiya Cedar Room & Tea Courtyard",
        "subtitle": "Private tatami suite in shared townhouse",
        "description": "Authentic restored Kyoto machiya offering a serene private cedar bedroom with shared access to the moss garden tea room and artisan kitchen.",
        "property_type": "House",
        "room_type": "room",
        "category": "Shared homes",
        "city": "Kyoto",
        "state": "Kyoto",
        "country": "Japan",
        "address": "Higashiyama-ku, Kyoto",
        "lat": 35.0037,
        "lng": 135.7785,
        "price": 135,
        "cleaning": 25,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Air conditioning", "Garden view", "Dedicated workspace", "Washing machine", "Self check-in", "Smoke alarm"],
        "highlights": ["Historic Higashiyama neighborhood", "Shared moss courtyard tea lounge", "Curated Kyoto neighborhood guide"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": False,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1790793206908-e44cc8d0dd5d"), _u("https://images.unsplash.com/photo-1784029474729-e7c27bb25546"), INT_SALON_BOOK, INT_KITCHEN_WOOD, INT_BATH_TUB],
    },
    {
        "id": "lst_luxe_amalfi",
        "host_id": "usr_host_camille",
        "title": "Cliffside Infinity Villa above Positano",
        "subtitle": "Private infinity pool & lemon terrace",
        "description": "Perched high above the Tyrrhenian Sea, this Mediterranean white-stone villa pairs vaulted arches with an infinity plunge pool and shaded pergola dining.",
        "property_type": "Villa",
        "room_type": "entire_home",
        "category": "Luxe",
        "city": "Positano",
        "state": "Campania",
        "country": "Italy",
        "address": "Via Laurito 44, Positano",
        "lat": 40.6281,
        "lng": 14.485,
        "price": 940,
        "cleaning": 190,
        "guests": 8,
        "bedrooms": 4,
        "beds": 4,
        "baths": 4.0,
        "amenities": ["Wifi", "Kitchen", "Pool", "Ocean view", "Air conditioning", "Patio", "TV", "Washing machine", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Infinity pool overlooking the sea", "Concierge boat transfer available", "Private lemon grove terrace"],
        "pets": False,
        "infants": True,
        "instant": False,
        "fav": True,
        "min_n": 3,
        "images": [_u("https://images.unsplash.com/photo-1600596542815-ffad4c1539a9"), INT_POOL_INF, _u("https://images.unsplash.com/photo-1790939038591-9705af9434aa"), INT_BED_SUITE, _u("https://images.unsplash.com/photo-1690832307571-d78b5d346651")],
    },
    {
        "id": "lst_cycladic_santorini",
        "host_id": "usr_host_camille",
        "title": "Whitewashed Caldera Cliff Cave Villa",
        "subtitle": "Private plunge terrace above Aegean",
        "description": "Carved into volcanic cliffside in Oia, this sunlit Cycladic residence opens onto a private terrace overlooking the blue domes and endless Aegean horizon.",
        "property_type": "Cycladic home",
        "room_type": "entire_home",
        "category": "Design",
        "city": "Oia",
        "state": "South Aegean",
        "country": "Greece",
        "address": "Nik. Nomikou 88, Oia, Santorini",
        "lat": 36.4618,
        "lng": 25.3753,
        "price": 620,
        "cleaning": 110,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Ocean view", "Air conditioning", "Patio", "Hot tub", "Self check-in", "Smoke alarm"],
        "highlights": ["Iconic caldera sunset views", "Private heated cliffside plunge", "Daily fresh bakery delivery"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1781455495690-7f9a9c48e9c7"), _u("https://images.unsplash.com/photo-1665513845285-4aca4789b50e"), INT_DECK_OCEAN, INT_BED_SUITE, INT_BATH_STONE],
    },
    {
        "id": "lst_tuscan_vineyard",
        "host_id": "usr_host_camille",
        "title": "Stone Farmhouse & Sangiovese Vineyard",
        "subtitle": "Olive grove pool in Val d'Orcia",
        "description": "Restored 18th-century Tuscan stone podere surrounded by cypress alleys, private organic vineyards, and a panoramic saltwater lap pool.",
        "property_type": "Villa",
        "room_type": "entire_home",
        "category": "Vineyards",
        "city": "Montalcino",
        "state": "Tuscany",
        "country": "Italy",
        "address": "Strada del Brunello 21, Montalcino",
        "lat": 43.0586,
        "lng": 11.4892,
        "price": 495,
        "cleaning": 115,
        "guests": 8,
        "bedrooms": 4,
        "beds": 5,
        "baths": 3.5,
        "amenities": ["Wifi", "Kitchen", "Pool", "Free parking on premises", "Indoor fireplace", "Garden view", "Patio", "Washing machine", "Smoke alarm"],
        "highlights": ["Private estate wine tasting", "Panoramic cypress hill views", "Wood-fired pizza oven"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 3,
        "images": [_u("https://images.unsplash.com/photo-1782070308404-785b60a9d75e"), _u("https://images.unsplash.com/photo-1795517030525-fe2f6253aaa8"), INT_PATIO_TERR, INT_KITCHEN_WOOD, INT_BED_COZY],
    },
    {
        "id": "lst_barn_cotswolds",
        "host_id": "usr_host_camille",
        "title": "Modern Timber Barn in Wildflower Meadow",
        "subtitle": "Vaulted oak beams & meadow sauna",
        "description": "Converted agricultural timber barn reimagined with triple-glazed steel doors, underfloor heating, wood-fired hot tub, and wildflower pastures.",
        "property_type": "Barn",
        "room_type": "entire_home",
        "category": "Countryside",
        "city": "Stroud",
        "state": "Gloucestershire",
        "country": "United Kingdom",
        "address": "33 Meadow Brook Ln, Stroud",
        "lat": 51.7457,
        "lng": -2.2178,
        "price": 285,
        "cleaning": 70,
        "guests": 6,
        "bedrooms": 3,
        "beds": 3,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Hot tub", "Garden view", "Indoor fireplace", "Pets allowed", "Washing machine", "Smoke alarm"],
        "highlights": ["Exposed 200-year oak rafters", "Wood-fired outdoor hot tub", "Direct countryside footpaths"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1770243173805-33cffca0c173"), _u("https://images.unsplash.com/photo-1793362584700-57e1bb2d8bbe"), INT_KITCHEN_WOOD, INT_BED_COZY, INT_BATH_TUB],
    },
    {
        "id": "lst_loft_nyc",
        "host_id": "usr_host_alex",
        "title": "SoHo Cast-Iron Penthouse Loft",
        "subtitle": "14-ft ceilings & private roof terrace",
        "description": "Sun-drenched industrial loft with exposed brick arches, chef’s stainless kitchen, curated art collection, and private landscaped rooftop overlooking lower Manhattan.",
        "property_type": "Flat/apartment",
        "room_type": "entire_home",
        "category": "Design",
        "city": "New York",
        "state": "New York",
        "country": "US",
        "address": "142 Mercer St, New York, NY",
        "lat": 40.7248,
        "lng": -73.9987,
        "price": 560,
        "cleaning": 125,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Paid parking on premises", "Air conditioning", "Dedicated workspace", "TV", "Washing machine", "Patio", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Historic cast-iron architecture", "Private rooftop dining deck", "Steps from SoHo galleries"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1783990349147-906f62b882c1"), INT_LOFT_BRICK, _u("https://images.unsplash.com/photo-1768413292179-d958b344f1d4"), INT_BED_SUITE, INT_BATH_STONE],
    },
    {
        "id": "lst_arctic_lapland",
        "host_id": "usr_host_soren",
        "title": "Aurora Glass Dome Igloo in Lapland",
        "subtitle": "Heated panorama dome under Northern Lights",
        "description": "Sleep beneath the Arctic Aurora Borealis inside a frost-free heated glass dome surrounded by silent snow-laden spruce forest and private wood-fired sauna.",
        "property_type": "Dome",
        "room_type": "entire_home",
        "category": "Arctic",
        "city": "Rovaniemi",
        "state": "Lapland",
        "country": "Finland",
        "address": "Revontulentie 9, Rovaniemi",
        "lat": 66.5039,
        "lng": 25.7294,
        "price": 460,
        "cleaning": 80,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Sauna", "Free parking on premises", "Indoor fireplace", "Mountain view", "Self check-in", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["360° heated Aurora glass roof", "Private Finnish wood sauna", "Snowshoes included"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1794304146851-ba3ead0363e5"), _u("https://images.unsplash.com/photo-1794304146822-5975ca99314d"), INT_CABIN_STOVE, INT_BED_SNOW, INT_BATH_SPA],
    },
    {
        "id": "lst_lake_fjord_boathouse",
        "host_id": "usr_host_soren",
        "title": "Stilt Boathouse over Aurlandsfjord",
        "subtitle": "Waterfront timber pier & mountain views",
        "description": "Converted fisherman’s boathouse suspended on stilts directly over emerald fjord waters beneath towering cliffs, with sauna and electric skiff.",
        "property_type": "Boat",
        "room_type": "entire_home",
        "category": "Lakefront",
        "city": "Flåm",
        "state": "Vestland",
        "country": "Norway",
        "address": "Fjordkaien 4, Flåm",
        "lat": 60.8607,
        "lng": 7.1135,
        "price": 385,
        "cleaning": 75,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 1.5,
        "amenities": ["Wifi", "Kitchen", "Lake access", "Mountain view", "Sauna", "Free parking on premises", "Patio", "Smoke alarm"],
        "highlights": ["Swim straight from private pier", "Fjord-view cedar sauna", "Steps from Flåm railway"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1790162832554-938e852c96bf"), _u("https://images.unsplash.com/photo-1795464579418-c994fd93c56a"), INT_CABIN_STOVE, INT_BED_SNOW, INT_BATH_SPA],
    },
    {
        "id": "lst_beach_tulum",
        "host_id": "usr_host_elena",
        "title": "Riviera White Villa & Palm Courtyard",
        "subtitle": "Steps to turquoise Caribbean shore",
        "description": "Sunlit white stucco beach villa framed by swaying coconut palms, breezy linen terraces, plunge pool, and outdoor dining pergola.",
        "property_type": "Villa",
        "room_type": "entire_home",
        "category": "Beach",
        "city": "Tulum",
        "state": "Quintana Roo",
        "country": "Mexico",
        "address": "Carretera Tulum-Boca Paila Km 6, Tulum",
        "lat": 20.1657,
        "lng": -87.4562,
        "price": 470,
        "cleaning": 95,
        "guests": 6,
        "bedrooms": 3,
        "beds": 3,
        "baths": 3.0,
        "amenities": ["Wifi", "Kitchen", "Beach access", "Pool", "Air conditioning", "Ocean view", "Patio", "Free parking on premises", "Smoke alarm"],
        "highlights": ["Private sandy beach loungers", "Rooftop sunset plunge pool", "Complimentary cruiser bikes"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1790276319296-1a47fce989ff"), _u("https://images.unsplash.com/photo-1793891703750-e289659d9ff0"), INT_DECK_OCEAN, INT_BED_SUITE, INT_BATH_PLANT],
    },
    {
        "id": "lst_treehouse_costa_rica",
        "host_id": "usr_host_elena",
        "title": "Cloud Forest Elevated Treehouse",
        "subtitle": "Cliffside canopy views & toucans",
        "description": "Sustainably milled hardwood treehouse perched on a lush cloud-forest ridge overlooking Pacific mist and emerald valleys.",
        "property_type": "Treehouse",
        "room_type": "entire_home",
        "category": "Treehouses",
        "city": "Monteverde",
        "state": "Puntarenas",
        "country": "Costa Rica",
        "address": "Camino al Bosque Nuboso, Monteverde",
        "lat": 10.3009,
        "lng": -84.8087,
        "price": 225,
        "cleaning": 50,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Patio", "Mountain view", "Garden view", "Dedicated workspace", "Free parking on premises", "Smoke alarm"],
        "highlights": ["Private cloud-forest birdwatching deck", "Handmade teak interiors", "High-speed Starlink Wifi"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1762067412033-83b4420574a3"), _u("https://images.unsplash.com/photo-1693678028299-4e2fda2dc990"), INT_LIVING_GLASS, INT_BED_CANOPY, INT_BATH_PLANT],
    },
    {
        "id": "lst_aframe_colorado",
        "host_id": "usr_host_alex",
        "title": "Alpine Pine A-Frame & Hot Tub",
        "subtitle": "10 mins to Breckenridge slopes",
        "description": "Classic snowy mountain A-frame cabin surrounded by towering ponderosa pines, equipped with ski boot warmers, cedar hot tub, and crackling hearth.",
        "property_type": "A-frame",
        "room_type": "entire_home",
        "category": "A-frames",
        "city": "Breckenridge",
        "state": "Colorado",
        "country": "US",
        "address": "290 Boreas Pass Rd, Breckenridge, CO",
        "lat": 39.4817,
        "lng": -106.0384,
        "price": 410,
        "cleaning": 95,
        "guests": 6,
        "bedrooms": 3,
        "beds": 4,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Hot tub", "Indoor fireplace", "Mountain view", "Free parking on premises", "Washing machine", "Pets allowed", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Private outdoor hot tub in snow", "Gear room with boot dryers", "10 mins to Peak 8 lifts"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1758983065414-0dcda592dcb2"), INT_CABIN_FIRE, INT_KITCHEN_BLUE, INT_BED_SNOW, INT_BATH_TUB],
    },
    {
        "id": "lst_tiny_portland",
        "host_id": "usr_host_alex",
        "title": "Cedar Forest Prefab Tiny Sanctuary",
        "subtitle": "Quiet woodland deck & skylight loft",
        "description": "Crisp Nordic-inspired cedar tiny house tucked behind mossy oaks with skylights over the bed, radiant floors, and espresso bar.",
        "property_type": "Tiny home",
        "room_type": "entire_home",
        "category": "Tiny homes",
        "city": "Hood River",
        "state": "Oregon",
        "country": "US",
        "address": "94 Oak Hollow Rd, Hood River, OR",
        "lat": 45.7112,
        "lng": -121.5398,
        "price": 165,
        "cleaning": 40,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Air conditioning", "Dedicated workspace", "Patio", "Self check-in", "Smoke alarm"],
        "highlights": ["Stargazing roof skylight", "Radiant heated oak floors", "EV Level-2 charger"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1668015642451-a3bb11afb441"), _u("https://images.unsplash.com/photo-1583197704647-dd2aca85a361"), INT_KITCHEN_WOOD, INT_BED_FOREST, INT_BATH_SPA],
    },
    {
        "id": "lst_omg_atacama",
        "host_id": "usr_host_elena",
        "title": "Monolith Adobe Desert Sanctuary",
        "subtitle": "Sculpted earth architecture in dunes",
        "description": "Half-buried minimalist earth-and-stucco pavilion sculpted into desert dunes for zero thermal footprint and surreal horizon views.",
        "property_type": "Villa",
        "room_type": "entire_home",
        "category": "OMG!",
        "city": "San Pedro de Atacama",
        "state": "Antofagasta",
        "country": "Chile",
        "address": "Ayllu de Coyo, San Pedro de Atacama",
        "lat": -22.9087,
        "lng": -68.1997,
        "price": 520,
        "cleaning": 90,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 2.0,
        "amenities": ["Wifi", "Kitchen", "Pool", "Free parking on premises", "Patio", "Mountain view", "Dedicated workspace", "Smoke alarm"],
        "highlights": ["World’s clearest dark-sky desert", "Sculptural adobe courtyard", "Private telescope included"],
        "pets": False,
        "infants": True,
        "instant": False,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1780303135589-5d7c170b2f9d"), _u("https://images.unsplash.com/photo-1775809679501-de5d1499ebf7"), INT_LIVING_MOD, INT_BED_SUITE, INT_BATH_STONE],
    },
    {
        "id": "lst_surf_byron",
        "host_id": "usr_host_elena",
        "title": "Wategos Palm Surf Shack & Veranda",
        "subtitle": "Steps to iconic right-hand point break",
        "description": "Sun-bleached timber beach bungalow surrounded by pandanus palms with shaded surfboards, outdoor copper shower, and coastal breeze deck.",
        "property_type": "House",
        "room_type": "entire_home",
        "category": "Surfing",
        "city": "Byron Bay",
        "state": "NSW",
        "country": "Australia",
        "address": "18 Marine Parade, Byron Bay",
        "lat": -28.6365,
        "lng": 153.6305,
        "price": 350,
        "cleaning": 75,
        "guests": 4,
        "bedrooms": 2,
        "beds": 2,
        "baths": 1.5,
        "amenities": ["Wifi", "Kitchen", "Beach access", "Ocean view", "Patio", "Free parking on premises", "Washing machine", "Smoke alarm"],
        "highlights": ["150m walk to Wategos surf break", "Copper outdoor beach shower", "Curated surfboard quiver"],
        "pets": False,
        "infants": True,
        "instant": True,
        "fav": False,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1776619316276-b1b461af9f15"), _u("https://images.unsplash.com/photo-1688601836068-69b3afed487d"), INT_DECK_OCEAN, INT_BED_COZY, INT_BATH_PLANT],
    },
    {
        "id": "lst_national_banff",
        "host_id": "usr_host_soren",
        "title": "Bow Valley Timber Lodge & Mountain Deck",
        "subtitle": "Edge of Banff wilderness trails",
        "description": "Hand-hewn log and glass mountain lodge facing jagged Rockies peaks with stone hearth, cedar sauna, and wildlife-spotting balcony.",
        "property_type": "Cabin",
        "room_type": "entire_home",
        "category": "National parks",
        "city": "Canmore",
        "state": "Alberta",
        "country": "Canada",
        "address": "742 Three Sisters Pkwy, Canmore, AB",
        "lat": 51.0884,
        "lng": -115.3479,
        "price": 430,
        "cleaning": 100,
        "guests": 6,
        "bedrooms": 3,
        "beds": 4,
        "baths": 2.5,
        "amenities": ["Wifi", "Kitchen", "Free parking on premises", "Indoor fireplace", "Mountain view", "Sauna", "Hot tub", "Washing machine", "Smoke alarm", "Carbon monoxide alarm"],
        "highlights": ["Unobstructed Three Sisters views", "Private barrel sauna & hot tub", "10 mins to Banff park gate"],
        "pets": True,
        "infants": True,
        "instant": True,
        "fav": True,
        "min_n": 2,
        "images": [_u("https://images.unsplash.com/photo-1726096523674-2b62dea123d8"), INT_CABIN_FIRE, INT_KITCHEN_WOOD, INT_BED_SNOW, INT_BATH_TUB],
    },
    {
        "id": "lst_shared_lisbon",
        "host_id": "usr_host_camille",
        "title": "Sunlit Alfama Loft Room & Shared Salon",
        "subtitle": "Private suite in designer townhouse",
        "description": "Bright private bedroom with tall French windows inside a curated 19th-century Lisbon townhouse featuring shared art salon, kitchen, and tiled balcony.",
        "property_type": "Flat/apartment",
        "room_type": "room",
        "category": "Shared homes",
        "city": "Lisbon",
        "state": "Lisbon",
        "country": "Portugal",
        "address": "Rua de São Miguel 22, Lisbon",
        "lat": 38.7117,
        "lng": -9.1292,
        "price": 120,
        "cleaning": 25,
        "guests": 2,
        "bedrooms": 1,
        "beds": 1,
        "baths": 1.0,
        "amenities": ["Wifi", "Kitchen", "Air conditioning", "Dedicated workspace", "Washing machine", "Patio", "Self check-in", "Smoke alarm"],
        "highlights": ["Walkable historic Alfama district", "Fast 1Gbps fiber for remote work", "Shared espresso & pastel bar"],
        "pets": False,
        "infants": False,
        "instant": True,
        "fav": False,
        "min_n": 1,
        "images": [_u("https://images.unsplash.com/photo-1783667440357-bf89d00c2077"), INT_SALON_BOOK, INT_LOFT_OPEN, INT_BED_COZY, INT_BATH_SPA],
    },
]


def _slugify(name: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in name.lower()).strip("-")


def seed_database_if_empty(db: Session) -> bool:
    """
    Idempotently seeds or upgrades the SQLite database on startup without overwriting existing
    users, bookings, or wishlists. Creates 6+ users, 84 unique listings with 5+ photos each,
    normalized amenities & categories, 5-6 reviews per listing, and 18+ date-relative bookings.
    """
    all_listings = LISTING_DEFINITIONS + EXTRA_LISTING_DEFINITIONS + GLOBAL_EXPANSION_LISTINGS
    existing_listing_ids = set(db.scalars(select(Listing.id)).all())
    existing_category_links = db.scalar(select(func.count(ListingCategory.listing_id))) or 0

    if all(item["id"] in existing_listing_ids for item in all_listings) and existing_category_links > 0:
        return False

    today = get_today_utc()
    now_iso = f"{today}T12:00:00+00:00"

    # 1. Seed Users (idempotent)
    existing_user_ids = set(db.scalars(select(User.id)).all())
    for u in SEED_USERS:
        if u["id"] not in existing_user_ids:
            db.add(User(**u, created_at=now_iso))
    db.flush()

    # 2. Seed Normalized Amenities Catalog (idempotent)
    amenity_map: dict[str, Amenity] = {
        a.name: a for a in db.scalars(select(Amenity)).all()
    }
    for name, slug, icon, cat in AMENITY_CATALOG:
        if name not in amenity_map:
            am = Amenity(name=name, slug=slug, icon=icon, category=cat)
            db.add(am)
            db.flush()
            amenity_map[name] = am

    # 2b. Seed Normalized Categories Catalog (idempotent)
    category_map: dict[str, Category] = {
        c.name: c for c in db.scalars(select(Category)).all()
    }
    all_cat_names = sorted(
        {
            item["category"]
            for item in all_listings
        }
        | {
            cat_name
            for item in all_listings
            for cat_name in item.get("categories", [])
        }
    )
    for cat_name in all_cat_names:
        if cat_name not in category_map:
            c_row = Category(name=cat_name, slug=_slugify(cat_name))
            db.add(c_row)
            db.flush()
            category_map[cat_name] = c_row

    review_templates = [
        ("usr_guest_maya", 5.0, "Spotless design and peaceful atmosphere. Every detail felt thoughtfully curated."),
        ("usr_guest_marcus", 4.9, "Seamless self check-in, incredible natural light, and fast WiFi throughout our stay."),
        ("usr_host_alex", 4.95, "One of the finest architectural stays we have experienced—photos barely do it justice."),
        ("usr_host_elena", 4.85, "Warm hospitality, super comfortable beds, and a kitchen stocked for real cooking."),
        ("usr_host_soren", 4.9, "Immaculate craftsmanship and quiet surroundings. Would gladly return next season."),
        ("usr_host_camille", 5.0, "Memorable morning views and effortless communication with the host."),
    ]

    featured_interleave_slots = {
        "lst_in_chandigarh_villa": "12:00:04.500000",
        "lst_in_goa_anjuna": "12:00:05.500000",
        "lst_intl_paris_marais": "12:00:06.500000",
        "lst_in_jaipur_haveli": "12:00:07.500000",
        "lst_intl_dubai_palm": "12:00:08.500000",
        "lst_in_manali_riverside": "12:00:09.500000",
    }

    # 3. Seed Listings, Images, Normalized ListingAmenities, ListingCategories, and Reviews
    listing_lookup: dict[str, dict] = {}
    added_any = False
    for idx, item in enumerate(all_listings):
        listing_lookup[item["id"]] = item
        cat_names = list(dict.fromkeys([item["category"], *item.get("categories", [])]))

        if item["id"] in existing_listing_ids:
            # Ensure normalized category links exist for pre-existing listings
            existing_links = set(
                db.scalars(
                    select(ListingCategory.category_id).where(
                        ListingCategory.listing_id == item["id"]
                    )
                ).all()
            )
            for cn in cat_names:
                c_row = category_map[cn]
                if c_row.id not in existing_links:
                    db.add(ListingCategory(listing_id=item["id"], category_id=c_row.id))
            continue

        added_any = True
        candidate_reviews = [rt for rt in review_templates if rt[0] != item["host_id"]]
        selected_reviews = candidate_reviews[: 5 + (idx % 2)]
        avg_rating = round(sum(r[1] for r in selected_reviews) / len(selected_reviews), 2)
        slot_time = featured_interleave_slots.get(item["id"])
        item_created_at = (
            f"{today}T{slot_time}+00:00"
            if slot_time
            else f"{today}T12:{idx // 60:02d}:{idx % 60:02d}+00:00"
        )

        listing = Listing(
            id=item["id"],
            host_id=item["host_id"],
            title=item["title"],
            subtitle=item["subtitle"],
            description=item["description"],
            property_type=item["property_type"],
            room_type=item["room_type"],
            category=item["category"],
            city=item["city"],
            state=item["state"],
            country=item["country"],
            address=item["address"],
            lat=item["lat"],
            lng=item["lng"],
            nightly_price_cents=item["price"] * 100,
            cleaning_fee_cents=item["cleaning"] * 100,
            max_guests=item["guests"],
            bedrooms=item["bedrooms"],
            beds=item["beds"],
            bathrooms=item["baths"],
            highlights_json=json.dumps(item["highlights"]),
            allows_pets=item["pets"],
            allows_infants=item["infants"],
            instant_book=item["instant"],
            is_guest_favorite=item["fav"],
            min_nights=item["min_n"],
            max_nights=30,
            rating=avg_rating,
            review_count=len(selected_reviews),
            status="active",
            deleted_at=None,
            created_at=item_created_at,
            updated_at=item_created_at,
        )
        db.add(listing)
        db.flush()

        for sort_idx, img_url in enumerate(item["images"]):
            db.add(
                ListingImage(
                    id=f"img_{item['id']}_{sort_idx + 1}",
                    listing_id=item["id"],
                    url=img_url,
                    caption=f"{item['title']} — view {sort_idx + 1}",
                    sort_order=sort_idx,
                )
            )

        for am_name in dict.fromkeys(item["amenities"]):
            am_row = amenity_map[am_name]
            db.add(ListingAmenity(listing_id=item["id"], amenity_id=am_row.id))

        for cn in cat_names:
            c_row = category_map[cn]
            db.add(ListingCategory(listing_id=item["id"], category_id=c_row.id))

        for rev_idx, (author_id, rating_val, comment) in enumerate(selected_reviews):
            rev_date = f"{add_days_utc(-(10 + rev_idx * 9 + (idx % 30)), today)}T14:00:00+00:00"
            db.add(
                Review(
                    id=f"rev_{item['id']}_{rev_idx + 1}",
                    listing_id=item["id"],
                    author_id=author_id,
                    rating=rating_val,
                    comment=comment,
                    created_at=rev_date,
                )
            )

    # 4. Seed 18 Date-Relative Bookings only if bookings table is empty (preserves user bookings!)
    existing_bookings = db.scalar(select(func.count(Booking.id))) or 0
    if existing_bookings == 0:
        booking_specs = [
            # Past (6)
            ("bkg_past_1", "lst_treehouse_oregon", "usr_guest_maya", -50, -45, 2, 0, "confirmed"),
            ("bkg_past_2", "lst_bnb_cotswolds", "usr_guest_maya", -34, -31, 2, 0, "confirmed"),
            ("bkg_past_3", "lst_shared_kyoto", "usr_guest_marcus", -28, -24, 1, 0, "confirmed"),
            ("bkg_past_4", "lst_national_zion", "usr_guest_marcus", -20, -16, 4, 1, "confirmed"),
            ("bkg_past_5", "lst_loft_nyc", "usr_guest_maya", -14, -11, 2, 0, "confirmed"),
            ("bkg_past_6", "lst_barn_cotswolds", "usr_guest_marcus", -9, -6, 3, 1, "confirmed"),
            # Check-in Today & Upcoming (8)
            ("bkg_today_1", "lst_tiny_vermont", "usr_guest_marcus", 0, 3, 2, 0, "confirmed"),
            ("bkg_upcoming_1", "lst_luxe_amalfi", "usr_guest_maya", 14, 18, 2, 0, "confirmed"),
            ("bkg_upcoming_2", "lst_lakefront_tahoe", "usr_guest_marcus", 7, 11, 4, 2, "confirmed"),
            ("bkg_upcoming_3", "lst_cycladic_santorini", "usr_guest_maya", 25, 29, 2, 0, "confirmed"),
            ("bkg_upcoming_4", "lst_tuscan_vineyard", "usr_guest_marcus", 32, 37, 4, 1, "confirmed"),
            ("bkg_upcoming_5", "lst_arctic_lapland", "usr_guest_maya", 42, 45, 2, 0, "confirmed"),
            ("bkg_upcoming_6", "lst_surf_byron", "usr_guest_marcus", 19, 23, 2, 0, "confirmed"),
            ("bkg_upcoming_7", "lst_aframe_colorado", "usr_guest_maya", 52, 56, 4, 0, "confirmed"),
            # Cancelled (4)
            ("bkg_cancel_1", "lst_glass_brazil", "usr_guest_maya", 12, 15, 2, 0, "cancelled"),
            ("bkg_cancel_2", "lst_beach_malibu", "usr_guest_marcus", 21, 24, 4, 0, "cancelled"),
            ("bkg_cancel_3", "lst_castle_loire", "usr_guest_maya", -18, -15, 6, 0, "cancelled"),
            ("bkg_cancel_4", "lst_dome_patagonia", "usr_guest_marcus", 29, 32, 2, 0, "cancelled"),
        ]

        for b_id, lid, gid, start_off, end_off, adults, children, b_status in booking_specs:
            l_item = listing_lookup[lid]
            c_in = add_days_utc(start_off, today)
            c_out = add_days_utc(end_off, today)
            nights = diff_nights(c_in, c_out)
            bd = calculate_price_breakdown(l_item["price"] * 100, l_item["cleaning"] * 100, nights)
            loc_snap = ", ".join(p for p in (l_item["city"], l_item["state"], l_item["country"]) if p)

            db.add(
                Booking(
                    id=b_id,
                    listing_id=lid,
                    guest_id=gid,
                    check_in=c_in,
                    check_out=c_out,
                    nights=nights,
                    adults=adults,
                    children=children,
                    infants=0,
                    pets=0,
                    nightly_price_cents=bd.nightlyPriceCents,
                    subtotal_cents=bd.subtotalCents,
                    cleaning_fee_cents=bd.cleaningFeeCents,
                    service_fee_cents=bd.serviceFeeCents,
                    tax_cents=bd.taxCents,
                    total_cents=bd.totalCents,
                    payment_plan="full",
                    amount_paid_cents=bd.totalCents,
                    payment_status="demo_paid",
                    status=b_status,
                    cancelled_at=now_iso if b_status == "cancelled" else None,
                    listing_title_snapshot=l_item["title"],
                    listing_location_snapshot=loc_snap,
                    listing_image_snapshot=l_item["images"][0],
                    created_at=now_iso,
                )
            )

    # 5. Seed Blocked Dates & Wishlists only when empty (preserves user wishlists!)
    if (db.scalar(select(func.count(BlockedDate.id))) or 0) == 0:
        db.add(
            BlockedDate(
                id="blk_seed_1",
                listing_id="lst_aframe_ohio",
                start_date=add_days_utc(35, today),
                end_date=add_days_utc(38, today),
                reason="Seasonal architectural maintenance",
                created_at=now_iso,
            )
        )
        db.add(
            BlockedDate(
                id="blk_seed_2",
                listing_id="lst_desert_joshua",
                start_date=add_days_utc(40, today),
                end_date=add_days_utc(43, today),
                reason="Architectural photoshoot",
                created_at=now_iso,
            )
        )

    if (db.scalar(select(func.count(Wishlist.id))) or 0) == 0:
        db.add(
            Wishlist(
                id="wsh_seed_1",
                user_id="usr_guest_maya",
                listing_id="lst_aframe_ohio",
                collection_name="Architecture escapes",
                created_at=now_iso,
            )
        )
        db.add(
            Wishlist(
                id="wsh_seed_2",
                user_id="usr_guest_maya",
                listing_id="lst_mirror_norway",
                collection_name="Nordic winter",
                created_at=now_iso,
            )
        )
        db.add(
            Wishlist(
                id="wsh_seed_3",
                user_id="usr_guest_marcus",
                listing_id="lst_national_banff",
                collection_name="Mountain trails",
                created_at=now_iso,
            )
        )

    db.commit()
    return added_any or len(existing_listing_ids) == 0
