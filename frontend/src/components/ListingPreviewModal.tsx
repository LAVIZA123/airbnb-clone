'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Check, ChevronLeft, ChevronRight, Heart, MapPin, Star, Users, X } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import type { Listing } from '@/types/api';
import { PropertyImage } from './PropertyImage';

interface ListingPreviewModalProps {
  listing: Listing | null;
  onClose: () => void;
  onToggleWishlist: (listingId: string) => void;
}

export function ListingPreviewModal({
  listing,
  onClose,
  onToggleWishlist,
}: ListingPreviewModalProps) {
  const { formatPrice } = useCurrency();
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    setPhotoIdx(0);
  }, [listing]);

  useEffect(() => {
    if (!listing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listing, onClose]);

  if (!listing) return null;

  const images = listing.images;
  const activeUrl = images[photoIdx]?.url || images[0]?.url;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={listing.title}
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#EBEBEB] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-full p-1.5 hover:bg-[#F7F7F7]"
          >
            <X className="h-4 w-4 text-[#222222]" />
          </button>
          <span className="truncate px-4 text-sm font-semibold text-[#222222]">
            {listing.locationLabel}
          </span>
          <button
            type="button"
            onClick={() => onToggleWishlist(listing.id)}
            aria-label="Save to wishlist"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#222222] hover:bg-[#F7F7F7]"
          >
            <Heart
              className={`h-4 w-4 ${
                listing.isWishlisted ? 'fill-[#FF385C] text-[#FF385C]' : 'text-[#222222]'
              }`}
            />
            <span>{listing.isWishlisted ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        <div className="p-6">
          {/* Gallery */}
          {activeUrl && (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#F0F0F0]">
              <PropertyImage
                key={activeUrl}
                src={activeUrl}
                alt={images[photoIdx]?.caption || listing.title}
                className="h-full w-full object-cover"
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((p) => (p === 0 ? images.length - 1 : p - 1))}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#222222]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((p) => (p === images.length - 1 ? 0 : p + 1))}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5 text-[#222222]" />
                  </button>
                  <div className="absolute bottom-3 right-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
                    {photoIdx + 1} / {images.length}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Details */}
          <div className="mt-5 flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#717171]">
                <span>{listing.propertyType}</span>
                <span>·</span>
                <span>{listing.category}</span>
                {listing.isGuestFavorite && (
                  <>
                    <span>·</span>
                    <span className="text-[#FF385C]">Guest favorite</span>
                  </>
                )}
              </div>
              <h2 className="mt-1 text-xl font-semibold text-[#222222]">{listing.title}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#717171]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {listing.maxGuests} guests
                </span>
                <span>·</span>
                <span>{listing.bedrooms} bedrooms</span>
                <span>·</span>
                <span>{listing.beds} beds</span>
                <span>·</span>
                <span>{listing.bathrooms} baths</span>
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-[#EBEBEB] px-4 py-3 text-right">
              <div className="text-lg font-bold text-[#222222]">
                {formatPrice(listing.nightlyPrice)}{' '}
                <span className="text-sm font-normal text-[#717171]">night</span>
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1 text-xs text-[#222222]">
                <Star className="h-3.5 w-3.5 fill-[#222222]" />
                <span className="font-semibold">{listing.rating.toFixed(2)}</span>
                <span className="text-[#717171]">({listing.reviewCount} reviews)</span>
              </div>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#222222]">{listing.description}</p>

          {/* Host */}
          {listing.host && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#EBEBEB] p-3.5">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[#EBEBEB]">
                <PropertyImage
                  src={listing.host.avatarUrl}
                  alt={listing.host.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#222222]">
                  <span>Hosted by {listing.host.name}</span>
                  {listing.host.isSuperhost && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#FF385C]">
                      <Award className="h-3.5 w-3.5" />
                      Superhost
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#717171]">
                  Hosting since {listing.host.joinedYear} · {listing.address}
                </div>
              </div>
            </div>
          )}

          {/* Amenities */}
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-[#222222]">What this place offers</h3>
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {listing.amenities.map((am) => (
                <div key={am} className="flex items-center gap-2 text-xs text-[#222222]">
                  <Check className="h-3.5 w-3.5 text-[#717171]" />
                  <span>{am}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBEB] pt-4">
            <div className="flex items-center gap-1.5 text-xs text-[#717171]">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                Coordinates: {listing.lat.toFixed(2)}, {listing.lng.toFixed(2)}
              </span>
            </div>
            <Link
              href={`/listings/${listing.id}`}
              className="rounded-lg bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition"
            >
              View full details &amp; Reserve
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
