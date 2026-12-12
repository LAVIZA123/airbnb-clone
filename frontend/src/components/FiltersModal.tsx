'use client';

import React, { useEffect, useState } from 'react';
import { Award, Check, Sparkles, X, Zap } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { convertCurrencyToUsd, convertUsdAmount } from '@/lib/format';
import { apiClient } from '@/lib/api';
import type { ListingFiltersState } from '@/types/api';

interface FiltersModalProps {
  open: boolean;
  onClose: () => void;
  filters: ListingFiltersState;
  priceHistogram: number[];
  catalogMinPrice: number;
  catalogMaxPrice: number;
  availableAmenities: string[];
  onApply: (patch: Partial<ListingFiltersState>) => void;
}

const ROOM_OPTIONS: Array<{ value: 'any' | 'room' | 'entire_home'; label: string }> = [
  { value: 'any', label: 'Any type' },
  { value: 'room', label: 'Room' },
  { value: 'entire_home', label: 'Entire home' },
];

const COUNT_PILLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const FEATURED_AMENITIES = [
  'Wifi',
  'Kitchen',
  'Free parking on premises',
  'Pool',
  'Hot tub',
  'Air conditioning',
  'Indoor fireplace',
  'Dedicated workspace',
  'Washing machine',
  'Beach access',
  'Lake access',
  'Sauna',
];

export function FiltersModal({
  open,
  onClose,
  filters,
  priceHistogram,
  catalogMinPrice,
  catalogMaxPrice,
  availableAmenities,
  onApply,
}: FiltersModalProps) {
  const { currency, symbol } = useCurrency();
  const [draft, setDraft] = useState<ListingFiltersState>(filters);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(filters);
    }
  }, [open, filters]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setCounting(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.getListingsCount(draft, controller.signal);
        if (!controller.signal.aborted) setLiveCount(res.count);
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setLiveCount(null);
        }
      } finally {
        if (!controller.signal.aborted) setCounting(false);
      }
    }, 150);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [open, draft]);

  if (!open) return null;

  const minBound = Math.max(0, Math.floor(catalogMinPrice || 50));
  const maxBound = Math.max(minBound + 100, Math.ceil(catalogMaxPrice || 1000));
  const currentMin = draft.minPrice ?? minBound;
  const currentMax = draft.maxPrice ?? maxBound;

  const toggleAmenity = (name: string) => {
    setDraft((prev) => {
      const exists = prev.amenities.includes(name);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== name)
          : [...prev.amenities, name],
      };
    });
  };

  const clearAll = () => {
    setDraft({
      ...draft,
      minPrice: undefined,
      maxPrice: undefined,
      roomType: 'any',
      bedrooms: undefined,
      beds: undefined,
      bathrooms: undefined,
      amenities: [],
      instantBook: false,
      superhost: false,
      guestFavorite: false,
      allowsPets: false,
    });
  };

  const amenityChoices =
    availableAmenities.length > 0
      ? FEATURED_AMENITIES.filter((a) => availableAmenities.includes(a)).concat(
          availableAmenities.filter((a) => !FEATURED_AMENITIES.includes(a)).slice(0, 4)
        )
      : FEATURED_AMENITIES;

  const maxHistBar = Math.max(1, ...(priceHistogram.length > 0 ? priceHistogram : [1]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Filters"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EBEBEB] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="rounded-full p-1.5 hover:bg-[#F7F7F7] transition"
          >
            <X className="h-4 w-4 text-[#222222]" />
          </button>
          <h2 className="text-[16px] font-bold text-[#222222]">Filters</h2>
          <div className="w-7" />
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          {/* Type of place */}
          <section>
            <h3 className="text-[18px] font-semibold text-[#222222]">Type of place</h3>
            <p className="mt-1 text-sm text-[#717171]">
              Search rooms, entire homes, or any type of place.
            </p>
            <div className="mt-4 grid grid-cols-3 overflow-hidden rounded-xl border border-[#DDDDDD]">
              {ROOM_OPTIONS.map((opt) => {
                const active = draft.roomType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, roomType: opt.value }))}
                    className={`py-3 text-sm font-semibold transition border-r last:border-r-0 border-[#DDDDDD] ${
                      active
                        ? 'bg-[#222222] text-white'
                        : 'bg-white text-[#222222] hover:bg-[#F7F7F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-[#EBEBEB]" />

          {/* Price Range */}
          <section>
            <h3 className="text-[18px] font-semibold text-[#222222]">Price range</h3>
            <p className="mt-1 text-sm text-[#717171]">Nightly prices before fees and taxes</p>

            {/* Histogram */}
            <div className="mt-5 flex h-16 items-end gap-1 px-2">
              {(priceHistogram.length > 0 ? priceHistogram : Array(24).fill(1)).map((cnt, idx) => {
                const bucketPrice =
                  minBound + (idx / Math.max(1, priceHistogram.length - 1)) * (maxBound - minBound);
                const inRange = bucketPrice >= currentMin && bucketPrice <= currentMax;
                const heightPct = Math.max(10, Math.round((cnt / maxHistBar) * 100));
                return (
                  <div
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className={`flex-1 rounded-t-sm transition-colors ${
                      inRange ? 'bg-[#222222]' : 'bg-[#DDDDDD]'
                    }`}
                  />
                );
              })}
            </div>

            {/* Dual range inputs */}
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#B0B0B0] px-3.5 py-2 focus-within:border-[#222222]">
                <label htmlFor="filter-min-price" className="block text-[11px] text-[#717171]">
                  Minimum
                </label>
                <div className="flex items-center text-sm font-medium text-[#222222]">
                  <span className="mr-1">{symbol}</span>
                  <input
                    id="filter-min-price"
                    type="number"
                    min={0}
                    max={convertUsdAmount(currentMax, currency)}
                    value={convertUsdAmount(draft.minPrice ?? minBound, currency)}
                    onChange={(e) => {
                      const raw = e.target.value ? Number(e.target.value) : undefined;
                      const usd =
                        raw === undefined ? undefined : convertCurrencyToUsd(raw, currency);
                      setDraft((p) => ({
                        ...p,
                        minPrice: usd,
                      }));
                    }}
                    className="w-full bg-transparent focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#B0B0B0] px-3.5 py-2 focus-within:border-[#222222]">
                <label htmlFor="filter-max-price" className="block text-[11px] text-[#717171]">
                  Maximum
                </label>
                <div className="flex items-center text-sm font-medium text-[#222222]">
                  <span className="mr-1">{symbol}</span>
                  <input
                    id="filter-max-price"
                    type="number"
                    min={convertUsdAmount(currentMin, currency)}
                    value={convertUsdAmount(draft.maxPrice ?? maxBound, currency)}
                    onChange={(e) => {
                      const raw = e.target.value ? Number(e.target.value) : undefined;
                      const usd =
                        raw === undefined ? undefined : convertCurrencyToUsd(raw, currency);
                      setDraft((p) => ({
                        ...p,
                        maxPrice: usd,
                      }));
                    }}
                    className="w-full bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          <hr className="border-[#EBEBEB]" />

          {/* Rooms and Beds */}
          <section className="space-y-4">
            <h3 className="text-[18px] font-semibold text-[#222222]">Rooms and beds</h3>

            {(
              [
                { key: 'bedrooms', label: 'Bedrooms' },
                { key: 'beds', label: 'Beds' },
                { key: 'bathrooms', label: 'Bathrooms' },
              ] as const
            ).map(({ key, label }) => {
              const currentVal = draft[key] ?? 0;
              return (
                <div key={key}>
                  <div className="mb-2 text-sm font-medium text-[#222222]">{label}</div>
                  <div className="flex flex-wrap gap-2">
                    {COUNT_PILLS.map((num) => {
                      const active = currentVal === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({ ...p, [key]: num === 0 ? undefined : num }))
                          }
                          className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-[#222222] bg-[#222222] text-white'
                              : 'border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
                          }`}
                        >
                          {num === 0 ? 'Any' : num === 8 ? '8+' : num}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>

          <hr className="border-[#EBEBEB]" />

          {/* Top-tier stays & policies */}
          <section>
            <h3 className="text-[18px] font-semibold text-[#222222]">Top-tier stays & booking</h3>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, guestFavorite: !p.guestFavorite }))}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  draft.guestFavorite
                    ? 'border-[#222222] bg-[#F7F7F7]'
                    : 'border-[#DDDDDD] hover:border-[#222222]'
                }`}
              >
                <Sparkles className="mt-0.5 h-5 w-5 text-[#222222]" />
                <div>
                  <div className="text-sm font-semibold text-[#222222]">Guest favorite</div>
                  <div className="text-xs text-[#717171]">Most loved homes on Airbnb</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, superhost: !p.superhost }))}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  draft.superhost
                    ? 'border-[#222222] bg-[#F7F7F7]'
                    : 'border-[#DDDDDD] hover:border-[#222222]'
                }`}
              >
                <Award className="mt-0.5 h-5 w-5 text-[#222222]" />
                <div>
                  <div className="text-sm font-semibold text-[#222222]">Superhost</div>
                  <div className="text-xs text-[#717171]">Stay with top-rated hosts</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, instantBook: !p.instantBook }))}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  draft.instantBook
                    ? 'border-[#222222] bg-[#F7F7F7]'
                    : 'border-[#DDDDDD] hover:border-[#222222]'
                }`}
              >
                <Zap className="mt-0.5 h-5 w-5 text-[#222222]" />
                <div>
                  <div className="text-sm font-semibold text-[#222222]">Instant Book</div>
                  <div className="text-xs text-[#717171]">Book without host approval</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, allowsPets: !p.allowsPets }))}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  draft.allowsPets
                    ? 'border-[#222222] bg-[#F7F7F7]'
                    : 'border-[#DDDDDD] hover:border-[#222222]'
                }`}
              >
                <Check className="mt-0.5 h-5 w-5 text-[#222222]" />
                <div>
                  <div className="text-sm font-semibold text-[#222222]">Pets allowed</div>
                  <div className="text-xs text-[#717171]">Only pet-friendly properties</div>
                </div>
              </button>
            </div>
          </section>

          <hr className="border-[#EBEBEB]" />

          {/* Amenities */}
          <section>
            <h3 className="text-[18px] font-semibold text-[#222222]">Amenities</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {amenityChoices.map((am) => {
                const active = draft.amenities.includes(am);
                return (
                  <button
                    key={am}
                    type="button"
                    onClick={() => toggleAmenity(am)}
                    className={`rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                      active
                        ? 'border-[#222222] bg-[#222222] text-white'
                        : 'border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
                    }`}
                  >
                    {am}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#EBEBEB] bg-white px-6 py-4">
          <button
            type="button"
            onClick={clearAll}
            className="text-sm font-semibold text-[#222222] underline hover:opacity-80"
          >
            Clear all
          </button>

          <button
            type="button"
            onClick={() => {
              onApply({ ...draft, page: 1 });
              onClose();
            }}
            className="rounded-lg bg-[#222222] px-6 py-3 text-sm font-semibold text-white transition hover:bg-black"
          >
            {counting
              ? 'Updating...'
              : `Show ${liveCount ?? '...'} ${liveCount === 1 ? 'place' : 'places'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
