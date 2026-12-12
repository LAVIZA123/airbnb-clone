export type UserRole = 'guest' | 'host' | 'both';

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  bio: string;
  isSuperhost: boolean;
  joinedYear: number;
}

export interface ListingImage {
  id: string;
  url: string;
  caption: string;
  sortOrder: number;
}

export interface HostSummary {
  id: string;
  name: string;
  avatarUrl: string;
  bio: string;
  isSuperhost: boolean;
  joinedYear: number;
}

export interface DateRange {
  checkIn: string;
  checkOut: string;
}

export interface Listing {
  id: string;
  hostId: string;
  title: string;
  subtitle: string;
  description: string;
  propertyType: string;
  roomType: 'entire_home' | 'room' | 'shared_room';
  category: string;
  categories?: string[];
  city: string;
  state: string;
  country: string;
  address: string;
  locationLabel: string;
  lat: number;
  lng: number;
  nightlyPrice: number;
  nightlyPriceCents: number;
  cleaningFee: number;
  cleaningFeeCents: number;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  amenities: string[];
  highlights: string[];
  allowsPets: boolean;
  allowsInfants: boolean;
  instantBook: boolean;
  isGuestFavorite: boolean;
  minNights: number;
  maxNights: number;
  rating: number;
  reviewCount: number;
  status: 'active' | 'unlisted' | 'deleted';
  images: ListingImage[];
  isWishlisted: boolean;
  nextAvailableRange: DateRange;
  host?: HostSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListingsMetaInfo {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  minAvailablePrice: number;
  maxAvailablePrice: number;
  priceHistogram: number[];
}

export interface ListingsPageResponse {
  listings: Listing[];
  meta: ListingsMetaInfo;
}

export interface ListingsCatalogMetaResponse {
  categories: string[];
  propertyTypes: string[];
  amenities: string[];
  minPrice: number;
  maxPrice: number;
  priceHistogram: number[];
}

export interface DestinationSuggestion {
  label: string;
  city: string;
  state: string;
  country: string;
  listingCount: number;
}

export interface ListingFiltersState {
  search: string;
  category: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  infants: number;
  pets: number;
  minPrice?: number;
  maxPrice?: number;
  roomType: 'any' | 'room' | 'entire_home';
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  amenities: string[];
  instantBook: boolean;
  superhost: boolean;
  guestFavorite: boolean;
  allowsPets: boolean;
  sort: string;
  page: number;
}

export interface WishlistToggleResponse {
  saved: boolean;
  listingId: string;
  collectionName?: string | null;
}

export interface WishlistItem {
  listing: Listing;
  collectionName: string;
  savedAt: string;
}

export interface WishlistsResponse {
  items: WishlistItem[];
  listingIds: string[];
}

export interface Booking {
  id: string;
  listingId: string;
  guestId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: {
    adults: number;
    children: number;
    infants: number;
    pets: number;
    totalCounted: number;
  };
  pricing: {
    nightlyPrice: number;
    subtotal: number;
    cleaningFee: number;
    serviceFee: number;
    tax: number;
    total: number;
    totalCents: number;
    amountPaid: number;
    amountPaidCents: number;
    paymentPlan: 'full' | 'part_now';
  };
  paymentStatus: string;
  status: 'confirmed' | 'cancelled';
  tripState: 'upcoming' | 'check_in_today' | 'past' | 'cancelled';
  listingTitle: string;
  listingLocation: string;
  listingImage: string;
  listingAvailable: boolean;
  hostName?: string | null;
  createdAt: string;
}

export interface TripsResponse {
  bookings: Booking[];
  upcoming: Booking[];
  past: Booking[];
  cancelled: Booking[];
}

export interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string;
}

export interface BookedRange {
  startDate: string;
  endDate: string;
}

export interface BlockedRange {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface UnavailableRange {
  startDate: string;
  endDate: string;
  type: 'booked' | 'blocked';
}

export interface ListingDetailResponse {
  listing: Listing;
  reviews: ReviewItem[];
  bookedRanges: BookedRange[];
  blockedRanges: BlockedRange[];
}

export interface ListingAvailabilityResponse {
  listingId: string;
  minNights: number;
  maxNights: number;
  bookedRanges: BookedRange[];
  blockedRanges: BlockedRange[];
  unavailableRanges: UnavailableRange[];
}

export interface PriceBreakdown {
  nightlyPriceCents: number;
  nightlyPrice: number;
  nights: number;
  subtotalCents: number;
  subtotal: number;
  cleaningFeeCents: number;
  cleaningFee: number;
  serviceFeeCents: number;
  serviceFee: number;
  taxCents: number;
  tax: number;
  totalCents: number;
  total: number;
  payNowCents: number;
  payNow: number;
  payLaterCents: number;
  payLater: number;
}

export interface QuoteRequestPayload {
  listingId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  infants: number;
  pets: number;
}

export interface QuoteResponse {
  available: boolean;
  conflictReason?: string | null;
  breakdown: PriceBreakdown;
  guestCapacityRules: {
    maxInfants: number;
    maxPets: number;
    description: string;
  };
}

export interface CreateBookingPayload extends QuoteRequestPayload {
  paymentPlan: 'full' | 'part_now';
}

export interface HostListingPayload {
  title: string;
  subtitle: string;
  description: string;
  propertyType: string;
  roomType: 'entire_home' | 'room' | 'shared_room';
  category: string;
  categories: string[];
  city: string;
  state: string;
  country: string;
  address: string;
  lat: number;
  lng: number;
  nightlyPrice: number;
  cleaningFee: number;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  amenities: string[];
  highlights: string[];
  allowsPets: boolean;
  allowsInfants: boolean;
  instantBook: boolean;
  minNights: number;
  maxNights: number;
  images: Array<{ url: string; caption: string }>;
}

export interface HostDashboardResponse {
  summary: {
    totalListings: number;
    activeListings: number;
    overallRating: number;
    totalReviews: number;
    totalBookings: number;
    bookings30d: number;
    totalEarnings: number;
    checkInsToday: number;
    checkOutsToday: number;
    tripsInProgress: number;
  };
  upcomingReservations: Array<{
    id: string;
    listingId: string;
    listingTitle: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    adults: number;
    children: number;
    status: string;
    hostPayout: number;
    guestId: string;
    guestName: string;
    guestAvatarUrl: string;
  }>;
}

export interface HostReservation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingLocation: string;
  listingImage: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  infants: number;
  pets: number;
  hostPayout: number;
  total: number;
  status: string;
  createdAt: string;
  guestId: string;
  guestName: string;
  guestAvatarUrl: string;
  guestEmail: string;
}
