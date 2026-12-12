'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { List, MapPin } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { apiClient } from '@/lib/api';
import { formatShortDateRange } from '@/lib/format';
import type { Listing, ListingFiltersState } from '@/types/api';

const LeafletMapView = dynamic(() => import('./LeafletMapView'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#E5EEF3] text-sm font-medium text-[#717171]">
      Loading interactive map...
    </div>
  ),
});

interface MapModalProps {
  open: boolean;
  onClose: () => void;
  listings: Listing[];
  filters: ListingFiltersState;
  wishlistOnly: boolean;
  onSelectListing: (listing: Listing) => void;
  onToggleWishlist: (listingId: string) => void;
}

export function MapModal({
  open,
  onClose,
  listings,
  filters,
  wishlistOnly,
  onSelectListing,
  onToggleWishlist,
}: MapModalProps) {
  const { t } = useLanguage();
  const [mapListings, setMapListings] = useState<Listing[]>(listings);
  const [selected, setSelected] = useState<Listing | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setMapListings([]);
      return;
    }
    setSelected(null);
    setMapListings(listings);
    if (wishlistOnly) {
      return;
    }

    const controller = new AbortController();
    setLoadingMap(true);
    apiClient
      .getListings({ ...filters, page: 1 }, 100, controller.signal)
      .then((res) => {
        setMapListings(res.listings);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setMapListings(listings);
        }
      })
      .finally(() => setLoadingMap(false));

    return () => controller.abort();
  }, [open, filters, wishlistOnly, listings]);

  // Keep wishlist state in sync inside map preview
  useEffect(() => {
    setMapListings((prev) =>
      prev.map((m) => {
        const match = listings.find((l) => l.id === m.id);
        return match ? { ...m, isWishlisted: match.isWishlisted } : m;
      })
    );
    setSelected((prev) => {
      if (!prev) return null;
      const match = listings.find((l) => l.id === prev.id);
      return match ? { ...prev, isWishlisted: match.isWishlisted } : prev;
    });
  }, [listings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-label="Map view of listings"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] px-4 md:px-[4.7%] py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#222222]">
          <MapPin className="h-4 w-4 text-[#FF385C]" />
          <span>
            Map view — {mapListings.length} matching {mapListings.length === 1 ? 'stay' : 'stays'}
            {filters.search ? ` in “${filters.search}”` : ''}
            {filters.category ? ` · ${filters.category}` : ''}
            {filters.checkIn
              ? ` · ${formatShortDateRange(filters.checkIn, filters.checkOut)}`
              : ''}
            {loadingMap ? ' (updating...)' : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-full bg-[#222222] px-4 py-2 text-xs font-semibold text-white hover:bg-black transition"
        >
          <List className="h-3.5 w-3.5" />
          <span>{t('showList')}</span>
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <LeafletMapView
          listings={mapListings}
          selected={selected}
          searchCheckIn={filters.checkIn}
          searchCheckOut={filters.checkOut}
          onSelect={setSelected}
          onOpenListing={(item) => onSelectListing(item)}
          onToggleWishlist={onToggleWishlist}
        />
      </div>
    </div>
  );
}
