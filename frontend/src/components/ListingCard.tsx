'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Star } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatShortDateRange } from '@/lib/format';
import type { Listing } from '@/types/api';
import { DEFAULT_PROPERTY_FALLBACK, PropertyImage } from './PropertyImage';

interface ListingCardProps {
  listing: Listing;
  searchCheckIn?: string;
  searchCheckOut?: string;
  onToggleWishlist: (listingId: string) => void;
  onSelect: (listing: Listing) => void;
  priority?: boolean;
}

export function ListingCard({
  listing,
  searchCheckIn,
  searchCheckOut,
  onToggleWishlist,
  onSelect,
  priority = false,
}: ListingCardProps) {
  const { formatPrice } = useCurrency();
  const { t } = useLanguage();
  const [imageIndex, setImageIndex] = useState(0);
  const [heartPulse, setHeartPulse] = useState(false);

  const images =
    listing.images.length > 0
      ? listing.images
      : [{ id: 'fallback', url: DEFAULT_PROPERTY_FALLBACK, caption: listing.title, sortOrder: 0 }];
  const currentUrl = images[imageIndex]?.url || DEFAULT_PROPERTY_FALLBACK;

  const dateLabel =
    searchCheckIn && searchCheckOut
      ? formatShortDateRange(searchCheckIn, searchCheckOut)
      : searchCheckIn
      ? `Suggested: ${formatShortDateRange(
          listing.nextAvailableRange.checkIn,
          listing.nextAvailableRange.checkOut
        )}`
      : formatShortDateRange(
          listing.nextAvailableRange.checkIn,
          listing.nextAvailableRange.checkOut
        );

  const ratingLabel =
    listing.reviewCount > 0
      ? listing.rating.toFixed(2).replace(/0$/, '').replace(/\.$/, '')
      : t('newBadge');

  const prevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const nextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleHeart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHeartPulse(true);
    setTimeout(() => setHeartPulse(false), 260);
    onToggleWishlist(listing.id);
  };

  const preloadNextImage = () => {
    if (images.length <= 1 || typeof window === 'undefined') return;
    const nextIdx = (imageIndex + 1) % images.length;
    const nextUrl = images[nextIdx]?.url;
    if (nextUrl) {
      const pre = new window.Image();
      pre.src = nextUrl;
    }
  };

  return (
    <article
      onClick={() => onSelect(listing)}
      onMouseEnter={preloadNextImage}
      className="group cursor-pointer select-none"
    >
      {/* Image Container: nearly square, 12px border radius, zero outer borders */}
      <div className="relative aspect-[20/19] w-full overflow-hidden rounded-[12px] bg-[#F0F0F0]">
        <PropertyImage
          key={`${listing.id}-${imageIndex}`}
          src={currentUrl}
          alt={images[imageIndex]?.caption || listing.title}
          priority={priority}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {/* Subtle bottom gradient for dot legibility */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/30 via-black/10 to-transparent"
          aria-hidden="true"
        />

        {/* Guest Favorite Pill */}
        {listing.isGuestFavorite && (
          <div className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#222222] shadow-sm">
            {t('guestFavorite')}
          </div>
        )}

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleHeart}
          aria-label={listing.isWishlisted ? `Remove ${listing.title} from wishlist` : `Save ${listing.title} to wishlist`}
          className={`absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
            heartPulse ? 'scale-125' : 'hover:scale-110'
          }`}
        >
          <Heart
            className={`h-6 w-6 stroke-[2] transition-colors ${
              listing.isWishlisted
                ? 'fill-[#FF385C] text-white'
                : 'fill-black/45 text-white'
            }`}
          />
        </button>

        {/* Carousel Prev/Next Controls */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#222222] shadow-sm opacity-0 group-hover:opacity-100 hover:bg-white hover:scale-105 transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#222222] shadow-sm opacity-0 group-hover:opacity-100 hover:bg-white hover:scale-105 transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* Carousel Dots */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
              {images.slice(0, 5).map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`View photo ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setImageIndex(idx);
                  }}
                  className={`rounded-full transition-all ${
                    idx === imageIndex
                      ? 'h-1.5 w-1.5 bg-white scale-110'
                      : 'h-1.5 w-1.5 bg-white/60 hover:bg-white/85'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Metadata matching screenshot proportions */}
      <div className="mt-3 space-y-[2px]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-[15px] font-semibold leading-[19px] text-[#222222]">
            {listing.locationLabel}
          </h3>
          <span className="flex shrink-0 items-center gap-1 text-[14px] leading-[18px] text-[#222222]">
            <Star className="h-3.5 w-3.5 fill-[#222222] text-[#222222]" />
            <span>{ratingLabel}</span>
          </span>
        </div>

        <p className="truncate text-[14px] leading-[18px] text-[#717171]">
          {listing.subtitle || listing.title}
        </p>

        <p className="text-[14px] leading-[18px] text-[#717171]">{dateLabel}</p>

        <p className="pt-1 text-[15px] leading-[19px] text-[#222222]">
          <span className="font-semibold">{formatPrice(listing.nightlyPrice)}</span>{' '}
          <span className="font-normal">{t('night')}</span>
        </p>
      </div>
    </article>
  );
}
