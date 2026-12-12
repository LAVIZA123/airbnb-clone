'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ChevronLeft, ChevronRight, Globe, Map as MapIcon, MapPin, SearchX, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient, buildListingsQueryParams } from '@/lib/api';
import { formatGuestSummary, formatShortDateRange } from '@/lib/format';
import type {
  DestinationSuggestion,
  Listing,
  ListingFiltersState,
  ListingsCatalogMetaResponse,
  ListingsMetaInfo,
} from '@/types/api';
import { CategoryBar } from './CategoryBar';
import { DemoAuthModal } from './DemoAuthModal';
import { FiltersModal } from './FiltersModal';
import { Footer } from './Footer';
import { ListingCard } from './ListingCard';
import { ListingCardSkeleton } from './ListingCardSkeleton';
import { ListingPreviewModal } from './ListingPreviewModal';
import { MapModal } from './MapModal';
import { MobileBottomNav } from './MobileBottomNav';
import { Navbar } from './Navbar';
import { PromoBanner } from './PromoBanner';

const PAGE_LIMIT = 16;

function parseFiltersFromSearchParams(sp: URLSearchParams): ListingFiltersState {
  const numOrUndef = (key: string): number | undefined => {
    const raw = sp.get(key);
    if (!raw) return undefined;
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? val : undefined;
  };

  const roomRaw = sp.get('roomType');
  const roomType: ListingFiltersState['roomType'] =
    roomRaw === 'room' || roomRaw === 'entire_home' ? roomRaw : 'any';

  const amenitiesRaw = sp.get('amenities');
  const amenities = amenitiesRaw
    ? amenitiesRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  return {
    search: sp.get('search') || '',
    category: sp.get('category') || '',
    checkIn: sp.get('checkIn') || '',
    checkOut: sp.get('checkOut') || '',
    adults: Number(sp.get('adults') || 0) || 0,
    children: Number(sp.get('children') || 0) || 0,
    infants: Number(sp.get('infants') || 0) || 0,
    pets: Number(sp.get('pets') || 0) || 0,
    minPrice: numOrUndef('minPrice'),
    maxPrice: numOrUndef('maxPrice'),
    roomType,
    bedrooms: numOrUndef('bedrooms'),
    beds: numOrUndef('beds'),
    bathrooms: numOrUndef('bathrooms'),
    amenities,
    instantBook: sp.get('instantBook') === 'true',
    superhost: sp.get('superhost') === 'true',
    guestFavorite: sp.get('guestFavorite') === 'true',
    allowsPets: sp.get('allowsPets') === 'true',
    sort: sp.get('sort') || 'featured',
    page: Math.max(1, Number(sp.get('page') || 1) || 1),
  };
}

function buildPaginationItems(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, current - 1, current, current + 1]);
  const sorted = Array.from(pages).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: Array<number | 'ellipsis'> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      out.push('ellipsis');
    }
    out.push(sorted[i]);
  }
  return out;
}

export function HomeClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, setAuthModalOpen } = useAuth();
  const { t } = useLanguage();

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );
  const wishlistOnly = searchParams.get('view') === 'wishlist';
  const mapOpen = searchParams.get('map') === '1';
  const previewListingId = searchParams.get('listing') || '';
  const categoryScope: 'global' | 'destination' =
    searchParams.get('scope') === 'destination' && Boolean(filters.search && filters.category)
      ? 'destination'
      : 'global';

  const [listings, setListings] = useState<Listing[]>([]);
  const [recentSearchContext, setRecentSearchContext] = useState<{
    search: string;
    checkIn: string;
    checkOut: string;
    category: string;
  } | null>(null);
  const [meta, setMeta] = useState<ListingsMetaInfo>({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 1,
    minAvailablePrice: 0,
    maxAvailablePrice: 1000,
    priceHistogram: [],
  });
  const [catalogMeta, setCatalogMeta] = useState<ListingsCatalogMetaResponse | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [suggestedDestinations, setSuggestedDestinations] = useState<DestinationSuggestion[]>([]);

  const gridTopRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const savedScrollYRef = useRef<number | null>(null);

  const activeFilterCount = useMemo(() => {
    let cnt = 0;
    if (filters.roomType !== 'any') cnt += 1;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) cnt += 1;
    if (filters.bedrooms) cnt += 1;
    if (filters.beds) cnt += 1;
    if (filters.bathrooms) cnt += 1;
    if (filters.amenities.length > 0) cnt += filters.amenities.length;
    if (filters.instantBook) cnt += 1;
    if (filters.superhost) cnt += 1;
    if (filters.guestFavorite) cnt += 1;
    if (filters.allowsPets) cnt += 1;
    return cnt;
  }, [filters]);

  const pushUrlParams = useCallback(
    (
      nextFilters: ListingFiltersState,
      opts?: { map?: boolean; wishlist?: boolean; listingId?: string; scope?: 'global' | 'destination' }
    ) => {
      const params = buildListingsQueryParams(nextFilters, PAGE_LIMIT);
      params.delete('limit');
      if (opts?.wishlist) params.set('view', 'wishlist');
      if (opts?.map) params.set('map', '1');
      if (opts?.listingId) params.set('listing', opts.listingId);
      const nextScope = opts?.scope ?? categoryScope;
      if (nextScope === 'destination' && nextFilters.search && nextFilters.category) {
        params.set('scope', 'destination');
      }
      const qs = params.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      router.push(target, { scroll: false });
    },
    [categoryScope, pathname, router]
  );

  const updateUrlFilters = useCallback(
    (patch: Partial<ListingFiltersState>, opts?: { scope?: 'global' | 'destination' }) => {
      const merged: ListingFiltersState = { ...filters, ...patch };
      pushUrlParams(merged, { map: mapOpen, wishlist: false, scope: opts?.scope });
    },
    [filters, mapOpen, pushUrlParams]
  );

  const handleApplySearch = useCallback(
    (patch: Partial<ListingFiltersState>) => {
      setRecentSearchContext(null);
      updateUrlFilters(patch, { scope: 'global' });
    },
    [updateUrlFilters]
  );

  const handleSelectCategory = useCallback(
    (nextCategory: string) => {
      if (!nextCategory) {
        setRecentSearchContext(null);
        const hadDestinationOrDates = Boolean(filters.search || filters.checkIn || filters.checkOut);
        updateUrlFilters(
          {
            category: '',
            search: '',
            checkIn: '',
            checkOut: '',
            page: 1,
          },
          { scope: 'global' }
        );
        if (hadDestinationOrDates) {
          toast.info('Showing all stays worldwide');
        }
        return;
      }

      if (categoryScope === 'destination' && filters.search) {
        updateUrlFilters({ category: nextCategory, page: 1 }, { scope: 'destination' });
        return;
      }

      if (filters.search || filters.checkIn || filters.checkOut) {
        const clearedDestination = filters.search;
        const clearedCheckIn = filters.checkIn;
        const clearedCheckOut = filters.checkOut;
        setRecentSearchContext({
          search: clearedDestination,
          checkIn: clearedCheckIn,
          checkOut: clearedCheckOut,
          category: nextCategory,
        });
        updateUrlFilters(
          {
            category: nextCategory,
            search: '',
            checkIn: '',
            checkOut: '',
            page: 1,
          },
          { scope: 'global' }
        );
        const clearedParts = [
          clearedDestination ? `“${clearedDestination}”` : '',
          clearedCheckIn ? 'selected dates' : '',
        ].filter(Boolean);
        toast.info(
          `Exploring ${nextCategory} worldwide (cleared ${clearedParts.join(' & ')})`
        );
        return;
      }

      if (recentSearchContext) {
        setRecentSearchContext((prev) => (prev ? { ...prev, category: nextCategory } : null));
      }
      updateUrlFilters({ category: nextCategory, page: 1 }, { scope: 'global' });
    },
    [
      categoryScope,
      filters.checkIn,
      filters.checkOut,
      filters.search,
      recentSearchContext,
      updateUrlFilters,
    ]
  );

  const handleExploreCategoryWorldwide = useCallback(
    (categoryOverride?: string) => {
      const targetCategory = categoryOverride ?? filters.category;
      if (filters.search || filters.checkIn || filters.checkOut) {
        setRecentSearchContext({
          search: filters.search,
          checkIn: filters.checkIn,
          checkOut: filters.checkOut,
          category: targetCategory,
        });
      }
      updateUrlFilters(
        {
          category: targetCategory,
          search: '',
          checkIn: '',
          checkOut: '',
          page: 1,
        },
        { scope: 'global' }
      );
    },
    [filters.category, filters.checkIn, filters.checkOut, filters.search, updateUrlFilters]
  );

  const handleFilterCategoryInDestination = useCallback(() => {
    const dest = filters.search || recentSearchContext?.search || '';
    if (!dest) return;
    const targetCategory = filters.category || recentSearchContext?.category || '';
    const checkIn = filters.checkIn || recentSearchContext?.checkIn || '';
    const checkOut = filters.checkOut || recentSearchContext?.checkOut || '';
    setRecentSearchContext(null);
    updateUrlFilters(
      {
        search: dest,
        category: targetCategory,
        checkIn,
        checkOut,
        page: 1,
      },
      { scope: 'destination' }
    );
  }, [filters.category, filters.checkIn, filters.checkOut, filters.search, recentSearchContext, updateUrlFilters]);

  const handleViewAllStaysInDestination = useCallback(() => {
    const dest = filters.search || recentSearchContext?.search || '';
    const checkIn = filters.checkIn || recentSearchContext?.checkIn || '';
    const checkOut = filters.checkOut || recentSearchContext?.checkOut || '';
    setRecentSearchContext(null);
    updateUrlFilters(
      {
        search: dest,
        category: '',
        checkIn,
        checkOut,
        page: 1,
      },
      { scope: 'global' }
    );
  }, [filters.checkIn, filters.checkOut, filters.search, recentSearchContext, updateUrlFilters]);

  const resetAllFilters = useCallback(() => {
    setRecentSearchContext(null);
    setSelectedListing(null);
    router.push(pathname, { scroll: false });
  }, [pathname, router]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getCatalogMeta()
      .then((res) => {
        if (!cancelled) setCatalogMeta(res);
      })
      .catch(() => {
        // non-blocking metadata load
      });
    apiClient
      .getDestinations('')
      .then((res) => {
        if (!cancelled) setSuggestedDestinations(res.destinations);
      })
      .catch(() => {
        // non-blocking destination suggestions
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync listing preview modal with ?listing= URL parameter for Back/Forward navigation
  useEffect(() => {
    if (!previewListingId) {
      setSelectedListing(null);
      if (savedScrollYRef.current !== null) {
        const y = savedScrollYRef.current;
        savedScrollYRef.current = null;
        requestAnimationFrame(() => window.scrollTo({ top: y }));
      }
      return;
    }
    const found = listings.find((l) => l.id === previewListingId);
    if (found) {
      setSelectedListing(found);
    }
  }, [previewListingId, listings]);

  const fetchKey = useMemo(() => {
    const p = buildListingsQueryParams(filters, PAGE_LIMIT).toString();
    return `${wishlistOnly ? 'wishlist' : 'list'}|${p}|${user?.id ?? 'anon'}`;
  }, [filters, wishlistOnly, user?.id]);

  const fetchListings = useCallback(
    async (signal?: AbortSignal) => {
      const reqId = ++requestIdRef.current;
      setIsFetching(true);
      setError(null);

      try {
        if (wishlistOnly) {
          if (!user) {
            if (reqId === requestIdRef.current) {
              setListings([]);
              setMeta((m) => ({ ...m, total: 0, totalPages: 1 }));
            }
            return;
          }
          const res = await apiClient.getWishlists(signal);
          if (reqId !== requestIdRef.current || signal?.aborted) return;
          const saved = res.items.map((i) => i.listing);
          setListings(saved);
          setMeta((m) => ({
            ...m,
            total: saved.length,
            page: 1,
            totalPages: 1,
          }));
        } else {
          const res = await apiClient.getListings(filters, PAGE_LIMIT, signal);
          if (reqId !== requestIdRef.current || signal?.aborted) return;
          setListings(res.listings);
          setMeta(res.meta);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (reqId !== requestIdRef.current) return;
        const msg =
          err instanceof ApiError ? err.message : 'Unable to load properties from server.';
        setError(msg);
      } finally {
        if (reqId === requestIdRef.current && !signal?.aborted) {
          setInitialLoading(false);
          setIsFetching(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fetchKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchListings(controller.signal);
    return () => controller.abort();
  }, [fetchListings]);

  const handleToggleWishlist = async (listingId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Sign in with a demo user to save properties to your wishlist.');
      return;
    }

    try {
      const res = await apiClient.toggleWishlist(listingId);
      setListings((prev) => {
        const updated = prev.map((item) =>
          item.id === listingId ? { ...item, isWishlisted: res.saved } : item
        );
        return wishlistOnly && !res.saved
          ? updated.filter((item) => item.id !== listingId)
          : updated;
      });
      setSelectedListing((prev) =>
        prev && prev.id === listingId ? { ...prev, isWishlisted: res.saved } : prev
      );
      toast.success(res.saved ? 'Saved to Wishlists' : 'Removed from Wishlists');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update wishlist.');
    }
  };

  const handleToggleWishlistView = () => {
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Choose a demo user to view saved wishlists.');
      return;
    }
    pushUrlParams(filters, { map: false, wishlist: !wishlistOnly });
  };

  const handleOpenMap = () => {
    savedScrollYRef.current = window.scrollY;
    pushUrlParams(filters, { map: true, wishlist: wishlistOnly });
  };

  const handleCloseMap = () => {
    pushUrlParams(filters, { map: false, wishlist: wishlistOnly });
    if (savedScrollYRef.current !== null) {
      const y = savedScrollYRef.current;
      savedScrollYRef.current = null;
      requestAnimationFrame(() => window.scrollTo({ top: y }));
    }
  };

  const handleSelectListing = (item: Listing) => {
    try {
      window.sessionStorage.setItem(`arcfront_scroll:${window.location.search}`, String(window.scrollY));
    } catch {
      // ignore
    }
    const qs = new URLSearchParams();
    if (filters.checkIn) qs.set('checkIn', filters.checkIn);
    if (filters.checkOut) qs.set('checkOut', filters.checkOut);
    if (filters.adults > 0) qs.set('adults', String(filters.adults));
    if (filters.children > 0) qs.set('children', String(filters.children));
    if (filters.infants > 0) qs.set('infants', String(filters.infants));
    if (filters.pets > 0) qs.set('pets', String(filters.pets));
    const query = qs.toString();
    router.push(`/listings/${item.id}${query ? `?${query}` : ''}`);
  };

  const handleClosePreview = () => {
    setSelectedListing(null);
    pushUrlParams(filters, { map: mapOpen, wishlist: wishlistOnly });
  };

  const handlePageChange = (nextPage: number) => {
    updateUrlFilters({ page: nextPage });
    if (gridTopRef.current) {
      const top = gridTopRef.current.getBoundingClientRect().top + window.scrollY - 150;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const hasActiveCriteria = Boolean(
    wishlistOnly ||
      filters.search ||
      filters.category ||
      filters.checkIn ||
      filters.adults > 0 ||
      activeFilterCount > 0 ||
      recentSearchContext
  );

  const paginationItems = useMemo(
    () => buildPaginationItems(meta.page, meta.totalPages),
    [meta.page, meta.totalPages]
  );

  return (
    <div className="min-h-screen bg-white pb-24 md:pb-20">
      <PromoBanner />

      <div className="sticky top-0 z-40 bg-white">
        <Navbar
          sticky={false}
          filters={filters}
          onApplySearch={handleApplySearch}
          onResetAll={resetAllFilters}
          onOpenFilters={() => setFiltersOpen(true)}
          onToggleWishlistView={handleToggleWishlistView}
          wishlistOnly={wishlistOnly}
          activeFilterCount={activeFilterCount}
        />

        <CategoryBar
          selectedCategory={filters.category}
          hasDestinationFilter={Boolean(filters.search)}
          onSelectCategory={handleSelectCategory}
          onOpenFilters={() => setFiltersOpen(true)}
          onOpenMap={handleOpenMap}
          activeFilterCount={activeFilterCount}
        />
      </div>

      {/* Subtle non-blocking top progress bar while refreshing */}
      {isFetching && !initialLoading && (
        <div className="h-[2px] w-full overflow-hidden bg-[#F0F0F0]">
          <div className="h-full w-1/3 animate-pulse bg-[#FF385C]" />
        </div>
      )}

      {hasActiveCriteria && (
        <div
          data-testid="search-summary-bar"
          className="border-b border-[#F2F2F2] bg-[#FCFCFC] px-4 md:px-[4.7%] py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#717171]"
        >
          <div className="flex flex-wrap items-center gap-2">
            {wishlistOnly ? (
              <span>
                Showing <strong className="text-[#222222]">{listings.length}</strong> saved{' '}
                {listings.length === 1 ? 'stay' : 'stays'} in your Wishlist
              </span>
            ) : (
              <span>
                Showing <strong className="text-[#222222]">{meta.total}</strong>{' '}
                {meta.total === 1 ? 'place' : 'places'}
                {filters.category ? ` in ${filters.category}` : ''}
                {filters.search ? ` matching “${filters.search}”` : filters.category ? ' worldwide' : ''}
              </span>
            )}

            {!wishlistOnly && filters.category && !filters.search && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E2E2] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#222222]">
                <Globe className="h-3 w-3 text-[#FF385C]" />
                <span>{t('exploringWorldwide')}</span>
              </span>
            )}

            {!wishlistOnly && recentSearchContext && filters.category && !filters.search && (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-0.5 text-[11px] text-[#555555]">
                <span>
                  Cleared{' '}
                  {recentSearchContext.search ? `“${recentSearchContext.search}”` : 'destination'}
                  {recentSearchContext.checkIn ? ' & dates' : ''}
                </span>
                {recentSearchContext.search && (
                  <>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={handleFilterCategoryInDestination}
                      className="font-semibold text-[#FF385C] underline hover:opacity-80"
                    >
                      Filter {filters.category} in “{recentSearchContext.search}”
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={handleViewAllStaysInDestination}
                      className="font-semibold text-[#222222] underline hover:opacity-80"
                    >
                      All stays in “{recentSearchContext.search}”
                    </button>
                  </>
                )}
              </div>
            )}

            {!wishlistOnly && filters.search && filters.category && (
              <div className="inline-flex items-center rounded-full border border-[#DDDDDD] bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleExploreCategoryWorldwide()}
                  className="rounded-full px-2.5 py-0.5 font-medium text-[#717171] hover:text-[#222222] transition"
                >
                  {filters.category} worldwide
                </button>
                <span className="rounded-full bg-[#222222] px-2.5 py-0.5 font-semibold text-white">
                  Within “{filters.search}”
                </span>
              </div>
            )}

            {!wishlistOnly && filters.search && (
              <button
                type="button"
                onClick={() => updateUrlFilters({ search: '', page: 1 }, { scope: 'global' })}
                className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-medium text-[#222222] hover:border-[#222222]"
              >
                <span>Destination: {filters.search}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {!wishlistOnly && filters.category && (
              <button
                type="button"
                onClick={() => updateUrlFilters({ category: '', page: 1 }, { scope: 'global' })}
                className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-medium text-[#222222] hover:border-[#222222]"
              >
                <span>Category: {filters.category}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {!wishlistOnly && filters.checkIn && (
              <button
                type="button"
                onClick={() => updateUrlFilters({ checkIn: '', checkOut: '', page: 1 })}
                className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-medium text-[#222222] hover:border-[#222222]"
              >
                <span>{formatShortDateRange(filters.checkIn, filters.checkOut)}</span>
                <X className="h-3 w-3" />
              </button>
            )}
            {!wishlistOnly &&
              (filters.adults > 0 || filters.children > 0 || filters.infants > 0 || filters.pets > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateUrlFilters({ adults: 0, children: 0, infants: 0, pets: 0, page: 1 })
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-medium text-[#222222] hover:border-[#222222]"
                >
                  <span>
                    {formatGuestSummary(filters.adults, filters.children, filters.infants, filters.pets)}
                  </span>
                  <X className="h-3 w-3" />
                </button>
              )}
          </div>
          <button
            type="button"
            onClick={resetAllFilters}
            className="font-semibold text-[#222222] underline hover:opacity-80"
          >
            {t('resetAll')}
          </button>
        </div>
      )}

      <main ref={gridTopRef} className="px-4 md:px-[4.7%] pt-4">
        {error ? (
          <div className="mx-auto my-14 max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-[#FF385C]" />
            <h2 className="mt-3 text-lg font-semibold text-[#222222]">
              Could not connect to backend
            </h2>
            <p className="mt-1 text-sm text-[#717171]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchListings()}
              className="mt-5 rounded-lg bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
            >
              Retry
            </button>
          </div>
        ) : initialLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-[22px] gap-y-8">
            {Array.from({ length: 8 }).map((_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="mx-auto my-12 max-w-xl rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <SearchX className="mx-auto h-10 w-10 text-[#717171]" />
            <h2 className="mt-3 text-lg font-semibold text-[#222222]">
              {wishlistOnly
                ? 'No saved stays yet'
                : filters.search && filters.category
                ? `No ${filters.category} stays found in “${filters.search}”`
                : filters.search
                ? `No available stays found for “${filters.search}”`
                : 'No exact matches'}
            </h2>
            <p className="mt-1 text-sm text-[#717171]">
              {wishlistOnly
                ? 'Tap the heart on any property card to save it to your wishlist.'
                : filters.search && filters.category
                ? `Try exploring ${filters.category} worldwide, or view all available stays in “${filters.search}”.`
                : 'Try adjusting your dates or filters, or explore available destinations below.'}
            </p>
            {!wishlistOnly && filters.search && filters.category && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleExploreCategoryWorldwide()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#222222] px-4 py-2 text-sm font-semibold text-white hover:bg-black"
                >
                  <Globe className="h-4 w-4" />
                  <span>Explore {filters.category} worldwide</span>
                </button>
                <button
                  type="button"
                  onClick={handleViewAllStaysInDestination}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#222222] bg-white px-4 py-2 text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                >
                  <MapPin className="h-4 w-4 text-[#FF385C]" />
                  <span>View all stays in “{filters.search}”</span>
                </button>
              </div>
            )}
            {!wishlistOnly && suggestedDestinations.length > 0 && (
              <div className="mt-5 border-t border-[#EBEBEB] pt-4 text-left">
                <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#717171]">
                  Popular available destinations
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Chandigarh', 'Delhi', 'Goa', 'Manali', 'Jaipur', 'Mumbai', 'Bengaluru', 'Dubai', 'Paris', 'London']
                    .filter((city) =>
                      suggestedDestinations.some((d) =>
                        d.city.toLowerCase().includes(city.toLowerCase()) ||
                        d.state.toLowerCase().includes(city.toLowerCase())
                      )
                    )
                    .map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => updateUrlFilters({ search: city, category: '', page: 1 })}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-white px-3 py-1.5 text-xs font-medium text-[#222222] hover:border-[#222222] hover:bg-[#F7F7F7] transition"
                      >
                        <MapPin className="h-3 w-3 text-[#FF385C]" />
                        <span>{city}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className={`mt-6 rounded-lg px-5 py-2.5 text-sm font-semibold ${
                !wishlistOnly && filters.search && filters.category
                  ? 'border border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
                  : 'bg-[#222222] text-white hover:bg-black'
              }`}
            >
              {wishlistOnly ? 'Browse all stays' : 'Clear all filters'}
            </button>
          </div>
        ) : (
          <>
            {/* Grid wrapper with sticky "Show map" pill so it never overlaps pagination below */}
            <div className="relative">
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-[22px] gap-y-8 transition-opacity duration-150 ${
                  isFetching ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {listings.map((listing, idx) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    searchCheckIn={filters.checkIn}
                    searchCheckOut={filters.checkOut}
                    onToggleWishlist={(id) => void handleToggleWishlist(id)}
                    onSelect={handleSelectListing}
                    priority={idx < 4}
                  />
                ))}
              </div>

              <div className="mt-8 mb-2 flex justify-center">
                <button
                  type="button"
                  onClick={handleOpenMap}
                  className="flex items-center gap-2 rounded-full bg-[#222222] px-5 py-3 text-[14px] font-semibold text-white shadow-[0_4px_16px_rgba(0,0,0,0.18)] hover:bg-black hover:scale-[1.02] transition"
                >
                  <span>{t('showMap')}</span>
                  <MapIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Pagination sitting cleanly below sticky Show map zone */}
            {!wishlistOnly && meta.totalPages > 1 && (
              <nav
                aria-label="Listings pagination"
                className="mt-8 mb-4 flex flex-wrap items-center justify-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => handlePageChange(meta.page - 1)}
                  aria-label="Previous page"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DDDDDD] text-[#222222] hover:border-[#222222] disabled:cursor-not-allowed disabled:opacity-35 transition"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {paginationItems.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`el-${idx}`}
                      className="px-2 text-sm text-[#717171] select-none"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handlePageChange(item)}
                      aria-current={item === meta.page ? 'page' : undefined}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition ${
                        item === meta.page
                          ? 'bg-[#222222] text-white'
                          : 'text-[#222222] hover:bg-[#F7F7F7]'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => handlePageChange(meta.page + 1)}
                  aria-label="Next page"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DDDDDD] text-[#222222] hover:border-[#222222] disabled:cursor-not-allowed disabled:opacity-35 transition"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <Footer />

      <MobileBottomNav
        wishlistOnly={wishlistOnly}
        onExplore={resetAllFilters}
        onToggleWishlist={handleToggleWishlistView}
      />

      <DemoAuthModal />

      <FiltersModal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        priceHistogram={catalogMeta?.priceHistogram ?? meta.priceHistogram}
        catalogMinPrice={catalogMeta?.minPrice ?? 50}
        catalogMaxPrice={catalogMeta?.maxPrice ?? 1000}
        availableAmenities={catalogMeta?.amenities ?? []}
        onApply={updateUrlFilters}
      />

      <MapModal
        open={mapOpen}
        onClose={handleCloseMap}
        listings={listings}
        filters={filters}
        wishlistOnly={wishlistOnly}
        onSelectListing={handleSelectListing}
        onToggleWishlist={(id) => void handleToggleWishlist(id)}
      />

      <ListingPreviewModal
        listing={selectedListing}
        onClose={handleClosePreview}
        onToggleWishlist={(id) => void handleToggleWishlist(id)}
      />
    </div>
  );
}
