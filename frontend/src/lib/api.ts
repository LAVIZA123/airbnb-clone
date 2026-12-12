import type {
  Booking,
  CreateBookingPayload,
  DemoUser,
  DestinationSuggestion,
  HostDashboardResponse,
  HostListingPayload,
  HostReservation,
  Listing,
  ListingAvailabilityResponse,
  ListingDetailResponse,
  ListingFiltersState,
  ListingsCatalogMetaResponse,
  ListingsPageResponse,
  QuoteRequestPayload,
  QuoteResponse,
  ReviewItem,
  TripsResponse,
  WishlistsResponse,
  WishlistToggleResponse,
} from '@/types/api';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8000/api/v1';

const TOKEN_STORAGE_KEY = 'arcfront_demo_token';

// Lightweight client-side cache for stable metadata and destination suggestions
let cachedCatalogMeta: { data: ListingsCatalogMetaResponse; ts: number } | null = null;
const cachedDestinations = new Map<string, { data: DestinationSuggestion[]; ts: number }>();
const META_TTL_MS = 5 * 60 * 1000;

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') {
        message = data.detail;
      } else if (typeof data?.error?.message === 'string') {
        message = data.error.message;
      }
    } catch {
      // ignore non-json body
    }
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

export function buildListingsQueryParams(
  filters: Partial<ListingFiltersState>,
  limit = 16
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.category?.trim()) params.set('category', filters.category.trim());
  if (filters.checkIn) params.set('checkIn', filters.checkIn);
  if (filters.checkOut) params.set('checkOut', filters.checkOut);
  if (filters.adults && filters.adults > 0) params.set('adults', String(filters.adults));
  if (filters.children && filters.children > 0) params.set('children', String(filters.children));
  if (filters.infants && filters.infants > 0) params.set('infants', String(filters.infants));
  if (filters.pets && filters.pets > 0) params.set('pets', String(filters.pets));
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
  if (filters.roomType && filters.roomType !== 'any') params.set('roomType', filters.roomType);
  if (filters.bedrooms && filters.bedrooms > 0) params.set('bedrooms', String(filters.bedrooms));
  if (filters.beds && filters.beds > 0) params.set('beds', String(filters.beds));
  if (filters.bathrooms && filters.bathrooms > 0) params.set('bathrooms', String(filters.bathrooms));
  if (filters.amenities && filters.amenities.length > 0) {
    params.set('amenities', filters.amenities.join(','));
  }
  if (filters.instantBook) params.set('instantBook', 'true');
  if (filters.superhost) params.set('superhost', 'true');
  if (filters.guestFavorite) params.set('guestFavorite', 'true');
  if (filters.allowsPets) params.set('allowsPets', 'true');
  if (filters.sort && filters.sort !== 'featured') params.set('sort', filters.sort);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  params.set('limit', String(limit));
  return params;
}

export const apiClient = {
  getDemoUsers: () =>
    apiFetch<{ demoOnly: boolean; notice: string; users: DemoUser[] }>('/auth/demo-users'),

  demoLogin: async (userId: string) => {
    const res = await apiFetch<{ demoOnly: boolean; user: DemoUser; token: string }>(
      '/auth/demo-login',
      {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }
    );
    setStoredToken(res.token);
    return res;
  },

  logout: async () => {
    try {
      await apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
    }
  },

  getMe: () => apiFetch<{ demoOnly: boolean; user: DemoUser | null }>('/auth/me'),

  getListings: (filters: Partial<ListingFiltersState>, limit = 16, signal?: AbortSignal) => {
    const qs = buildListingsQueryParams(filters, limit).toString();
    return apiFetch<ListingsPageResponse>(`/listings?${qs}`, { signal });
  },

  getListingsCount: (filters: Partial<ListingFiltersState>, signal?: AbortSignal) => {
    const params = buildListingsQueryParams(filters, 16);
    params.delete('page');
    params.delete('limit');
    return apiFetch<{ count: number }>(`/listings/count?${params.toString()}`, { signal });
  },

  getCatalogMeta: async () => {
    if (cachedCatalogMeta && Date.now() - cachedCatalogMeta.ts < META_TTL_MS) {
      return cachedCatalogMeta.data;
    }
    const data = await apiFetch<ListingsCatalogMetaResponse>('/listings/meta');
    cachedCatalogMeta = { data, ts: Date.now() };
    return data;
  },

  getDestinations: async (query?: string, signal?: AbortSignal) => {
    const key = (query ?? '').trim().toLowerCase();
    const cached = cachedDestinations.get(key);
    if (cached && Date.now() - cached.ts < META_TTL_MS) {
      return { destinations: cached.data };
    }
    const qs = key ? `?q=${encodeURIComponent(key)}` : '';
    const res = await apiFetch<{ destinations: DestinationSuggestion[] }>(
      `/listings/destinations${qs}`,
      { signal }
    );
    cachedDestinations.set(key, { data: res.destinations, ts: Date.now() });
    return res;
  },

  getWishlists: (signal?: AbortSignal) => apiFetch<WishlistsResponse>('/wishlists', { signal }),

  getTrips: (signal?: AbortSignal) => apiFetch<TripsResponse>('/bookings/trips', { signal }),

  getBooking: (bookingId: string) => apiFetch<{ booking: Booking }>(`/bookings/${bookingId}`),

  getListingDetail: (listingId: string, signal?: AbortSignal) =>
    apiFetch<ListingDetailResponse>(`/listings/${listingId}`, { signal }),

  getListingAvailability: (listingId: string, signal?: AbortSignal) =>
    apiFetch<ListingAvailabilityResponse>(`/listings/${listingId}/availability`, { signal }),

  createReview: (listingId: string, rating: number, comment: string) =>
    apiFetch<{ review: ReviewItem; rating: number; reviewCount: number }>(
      `/listings/${listingId}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      }
    ),

  getQuote: (payload: QuoteRequestPayload, signal?: AbortSignal) =>
    apiFetch<QuoteResponse>('/bookings/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),

  createBooking: (payload: CreateBookingPayload) =>
    apiFetch<{ demoPaymentNotice: string; booking: Booking }>('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (bookingId: string) =>
    apiFetch<{ message: string; booking: Booking }>(`/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
    }),

  toggleWishlist: (listingId: string, collectionName = 'Saved stays') =>
    apiFetch<WishlistToggleResponse>('/wishlists/toggle', {
      method: 'POST',
      body: JSON.stringify({ listingId, collectionName }),
    }),

  getHostDashboard: () => apiFetch<HostDashboardResponse>('/host/dashboard'),

  getHostListings: () => apiFetch<{ listings: Listing[] }>('/host/listings'),

  getHostReservations: () => apiFetch<{ reservations: HostReservation[] }>('/host/reservations'),

  createHostListing: (payload: HostListingPayload) =>
    apiFetch<{ listing: Listing }>('/host/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateHostListing: (
    listingId: string,
    payload: Partial<HostListingPayload> & { status?: 'active' | 'unlisted' }
  ) =>
    apiFetch<{ listing: Listing }>(`/host/listings/${listingId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteHostListing: (listingId: string) =>
    apiFetch<{ deleted: boolean; softDeleted: boolean; listingId: string; deletedAt: string }>(
      `/host/listings/${listingId}`,
      { method: 'DELETE' }
    ),

  blockHostDates: (listingId: string, startDate: string, endDate: string, reason = 'Host blocked') =>
    apiFetch<{ blockedDate: { id: string; startDate: string; endDate: string; reason: string } }>(
      `/host/listings/${listingId}/block-dates`,
      {
        method: 'POST',
        body: JSON.stringify({ startDate, endDate, reason }),
      }
    ),

  unblockHostDates: (listingId: string, blockId: string) =>
    apiFetch<{ unblocked: boolean; blockId: string }>(
      `/host/listings/${listingId}/block-dates/${blockId}`,
      { method: 'DELETE' }
    ),
};
