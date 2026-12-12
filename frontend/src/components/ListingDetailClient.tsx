'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  Heart,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatGuestSummary, formatSingleShortDate } from '@/lib/format';
import type {
  ListingAvailabilityResponse,
  ListingDetailResponse,
  QuoteResponse,
  ReviewItem,
} from '@/types/api';
import { DateRangeCalendar } from './DateRangeCalendar';
import { Footer } from './Footer';
import { PropertyImage } from './PropertyImage';
import { SubpageHeader } from './SubpageHeader';

const LeafletMapView = dynamic(() => import('./LeafletMapView'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#E5EEF3] text-sm text-[#717171]">
      Loading map...
    </div>
  ),
});

function expandUnavailableDates(
  ranges: Array<{ startDate: string; endDate: string }>
): Set<string> {
  const blocked = new Set<string>();
  for (const r of ranges) {
    if (!r.startDate || !r.endDate) continue;
    const cur = new Date(`${r.startDate}T00:00:00Z`);
    const end = new Date(`${r.endDate}T00:00:00Z`);
    let guard = 0;
    while (cur < end && guard < 365) {
      blocked.add(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard += 1;
    }
  }
  return blocked;
}

export function ListingDetailClient({ listingId }: { listingId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setAuthModalOpen } = useAuth();
  const { currency, rate, formatPrice } = useCurrency();
  const { t } = useLanguage();

  const [detail, setDetail] = useState<ListingDetailResponse | null>(null);
  const [availability, setAvailability] = useState<ListingAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [adults, setAdults] = useState(Math.max(1, Number(searchParams.get('adults') || 1) || 1));
  const [children, setChildren] = useState(Math.max(0, Number(searchParams.get('children') || 0) || 0));
  const [infants, setInfants] = useState(Math.max(0, Number(searchParams.get('infants') || 0) || 0));
  const [pets, setPets] = useState(Math.max(0, Number(searchParams.get('pets') || 0) || 0));

  const [guestMenuOpen, setGuestMenuOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [amenitiesModalOpen, setAmenitiesModalOpen] = useState(false);

  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadListing = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [det, avail] = await Promise.all([
        apiClient.getListingDetail(listingId),
        apiClient.getListingAvailability(listingId),
      ]);
      setDetail(det);
      setAvailability(avail);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Unable to load listing details.');
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    void loadListing();
  }, [loadListing, user?.id]);

  useEffect(() => {
    if (!galleryOpen && !amenitiesModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGalleryOpen(false);
        setAmenitiesModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [galleryOpen, amenitiesModalOpen]);

  const unavailableSet = useMemo(
    () => expandUnavailableDates(availability?.unavailableRanges ?? []),
    [availability]
  );

  // Fetch authoritative backend quote whenever dates & guests form a complete selection
  useEffect(() => {
    if (!detail || !checkIn || !checkOut) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    const controller = new AbortController();
    setQuoteLoading(true);
    setQuoteError(null);
    apiClient
      .getQuote(
        {
          listingId: detail.listing.id,
          checkIn,
          checkOut,
          adults,
          children,
          infants,
          pets,
        },
        controller.signal
      )
      .then((res) => {
        if (!controller.signal.aborted) setQuote(res);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setQuote(null);
        setQuoteError(err instanceof ApiError ? err.message : 'Unable to quote these dates.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuoteLoading(false);
      });

    return () => controller.abort();
  }, [detail, checkIn, checkOut, adults, children, infants, pets]);

  const handleToggleWishlist = async () => {
    if (!detail) return;
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Sign in with a demo account to save stays to Wishlists.');
      return;
    }
    try {
      const res = await apiClient.toggleWishlist(detail.listing.id);
      setDetail((prev) =>
        prev ? { ...prev, listing: { ...prev.listing, isWishlisted: res.saved } } : prev
      );
      toast.success(res.saved ? 'Saved to Wishlists' : 'Removed from Wishlists');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update wishlist.');
    }
  };

  const handleReserve = () => {
    if (!detail) return;
    if (!checkIn || !checkOut) {
      toast.info('Please select your check-in and check-out dates first.');
      document.getElementById('listing-availability-calendar')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (!quote || !quote.available) {
      toast.error(quote?.conflictReason || quoteError || 'Selected dates are unavailable.');
      return;
    }
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Log in with a demo traveler account to proceed to checkout.');
      return;
    }
    const qs = new URLSearchParams({
      listingId: detail.listing.id,
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
      infants: String(infants),
      pets: String(pets),
    });
    router.push(`/checkout?${qs.toString()}`);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Please log in to leave a review.');
      return;
    }
    if (reviewComment.trim().length < 5) {
      toast.error('Please write at least 5 characters for your review.');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiClient.createReview(detail.listing.id, reviewRating, reviewComment.trim());
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              listing: {
                ...prev.listing,
                rating: typeof res.rating === 'number' ? res.rating : prev.listing.rating,
                reviewCount:
                  typeof res.reviewCount === 'number' ? res.reviewCount : prev.listing.reviewCount + 1,
              },
              reviews: [res.review, ...prev.reviews],
            }
          : prev
      );
      setReviewComment('');
      toast.success('Review published!');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const listing = detail?.listing;
  const images = listing?.images ?? [];

  return (
    <div className="min-h-screen bg-white pb-24">
      <SubpageHeader activeSection="explore" maxWidthClass="max-w-[1160px]" />

      <main className="mx-auto max-w-[1160px] px-4 md:px-10 pt-5">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) {
                router.back();
              } else {
                router.push('/');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7] transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to search</span>
          </button>
        </div>

        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-8 w-2/3 rounded-lg bg-[#F0F0F0]" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 h-[360px]">
              <div className="md:col-span-2 rounded-l-2xl bg-[#F0F0F0]" />
              <div className="bg-[#F0F0F0]" />
              <div className="rounded-r-2xl bg-[#F0F0F0]" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="lg:col-span-2 space-y-4">
                <div className="h-6 w-1/2 rounded bg-[#F0F0F0]" />
                <div className="h-28 rounded-xl bg-[#F0F0F0]" />
              </div>
              <div className="h-80 rounded-2xl bg-[#F0F0F0]" />
            </div>
          </div>
        ) : loadError || !listing ? (
          <div className="mx-auto my-14 max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-[#FF385C]" />
            <h1 className="mt-3 text-lg font-semibold text-[#222222]">
              Property unavailable
            </h1>
            <p className="mt-1 text-sm text-[#717171]">
              {loadError || 'This listing may have been unlisted or removed.'}
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-lg bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
            >
              Explore available stays
            </Link>
          </div>
        ) : (
          <>
            {/* Header Title + Save / Share */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <h1 className="text-[24px] md:text-[26px] font-semibold leading-tight text-[#222222]">
                  {listing.title}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#222222]">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star className="h-4 w-4 fill-[#222222]" />
                    {listing.reviewCount > 0 ? listing.rating.toFixed(2) : t('newBadge')}
                  </span>
                  <span>·</span>
                  <a href="#reviews-section" className="font-semibold underline">
                    {listing.reviewCount} {t('reviews')}
                  </a>
                  {listing.host?.isSuperhost && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#717171]">
                        <Award className="h-4 w-4 text-[#FF385C]" />
                        Superhost
                      </span>
                    </>
                  )}
                  <span>·</span>
                  <span className="font-semibold underline">{listing.locationLabel}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(window.location.href);
                    toast.success('Listing link copied to clipboard');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-[#222222] underline hover:bg-[#F7F7F7]"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{t('share')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleWishlist()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-[#222222] underline hover:bg-[#F7F7F7]"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      listing.isWishlisted ? 'fill-[#FF385C] text-[#FF385C]' : 'text-[#222222]'
                    }`}
                  />
                  <span>{listing.isWishlisted ? t('saved') : t('save')}</span>
                </button>
              </div>
            </div>

            {/* Airbnb 5-Photo Mosaic Gallery */}
            <div className="relative mt-5 overflow-hidden rounded-2xl">
              <div className="grid grid-cols-1 md:grid-cols-4 md:grid-rows-2 gap-2 h-[300px] md:h-[420px]">
                {images.slice(0, 5).map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setGalleryOpen(true)}
                    className={`relative overflow-hidden bg-[#F0F0F0] group ${
                      idx === 0 ? 'md:col-span-2 md:row-span-2 h-full' : 'hidden md:block h-full'
                    }`}
                  >
                    <PropertyImage
                      src={img.url}
                      alt={img.caption || listing.title}
                      priority={idx === 0}
                      className="h-full w-full object-cover transition duration-300 group-hover:brightness-90"
                    />
                  </button>
                ))}
              </div>

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-lg border border-[#222222] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#222222] shadow-sm hover:bg-[#F7F7F7]"
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>Show all {images.length} photos</span>
                </button>
              )}
            </div>

            {/* Main 2-Column Content + Sticky Booking Sidebar */}
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-14">
              {/* Left Column */}
              <div className="lg:col-span-2 space-y-8">
                {/* Summary + Host Header */}
                <div className="flex items-start justify-between gap-4 border-b border-[#EBEBEB] pb-6">
                  <div>
                    <h2 className="text-[20px] font-semibold text-[#222222]">
                      {listing.propertyType} in {listing.city}, {listing.country}
                    </h2>
                    <p className="mt-1 text-[15px] text-[#222222]">
                      {listing.maxGuests} guests · {listing.bedrooms}{' '}
                      {listing.bedrooms === 1 ? 'bedroom' : 'bedrooms'} · {listing.beds}{' '}
                      {listing.beds === 1 ? 'bed' : 'beds'} · {listing.bathrooms} baths
                    </p>
                  </div>
                  {listing.host && (
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-[#EBEBEB]">
                      <PropertyImage
                        src={listing.host.avatarUrl}
                        alt={listing.host.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {/* Guest Favorite + Host Bio */}
                {listing.isGuestFavorite && (
                  <div className="flex items-center gap-4 rounded-2xl border border-[#DDDDDD] p-5">
                    <Sparkles className="h-7 w-7 shrink-0 text-[#FF385C]" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#222222]">Guest favorite</div>
                      <p className="text-sm text-[#717171]">
                        One of the most loved homes on Airbnb based on ratings, reviews, and
                        reliability.
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold text-[#222222]">
                        {listing.rating.toFixed(2)}
                      </div>
                      <div className="text-xs text-[#717171] underline">
                        {listing.reviewCount} reviews
                      </div>
                    </div>
                  </div>
                )}

                {listing.host && (
                  <div className="flex items-start gap-4 border-b border-[#EBEBEB] pb-6">
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[#EBEBEB]">
                      <PropertyImage
                        src={listing.host.avatarUrl}
                        alt={listing.host.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="font-semibold text-[#222222]">
                        {t('hostedBy')} {listing.host.name}
                      </div>
                      <div className="text-xs text-[#717171]">
                        {listing.host.isSuperhost ? 'Superhost · ' : ''}
                        Hosting since {listing.host.joinedYear}
                      </div>
                      <p className="mt-2 text-sm text-[#717171]">{listing.host.bio}</p>
                    </div>
                  </div>
                )}

                {/* Highlights & Description */}
                {listing.highlights.length > 0 && (
                  <div className="space-y-3 border-b border-[#EBEBEB] pb-6">
                    {listing.highlights.map((hl) => (
                      <div key={hl} className="flex items-start gap-3">
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#222222]" />
                        <span className="text-[15px] font-medium text-[#222222]">{hl}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-b border-[#EBEBEB] pb-6">
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#222222]">
                    {listing.description}
                  </p>
                </div>

                {/* Amenities */}
                <div className="border-b border-[#EBEBEB] pb-6">
                  <h2 className="text-[20px] font-semibold text-[#222222]">
                    {t('whatThisPlaceOffers')}
                  </h2>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {listing.amenities.slice(0, 8).map((am) => (
                      <div key={am} className="flex items-center gap-3 text-[15px] text-[#222222]">
                        <Check className="h-4 w-4 text-[#717171]" />
                        <span>{am}</span>
                      </div>
                    ))}
                  </div>
                  {listing.amenities.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setAmenitiesModalOpen(true)}
                      className="mt-5 rounded-lg border border-[#222222] px-5 py-2.5 text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                    >
                      Show all {listing.amenities.length} amenities
                    </button>
                  )}
                </div>

                {/* Two-Month Availability Calendar */}
                <div id="listing-availability-calendar" className="border-b border-[#EBEBEB] pb-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-[20px] font-semibold text-[#222222]">
                        {checkIn && checkOut
                          ? `${quote?.breakdown.nights ?? ''} nights in ${listing.city}`.trim()
                          : t('selectCheckInOut')}
                      </h2>
                      <p className="text-sm text-[#717171]">
                        {checkIn && checkOut
                          ? `${formatSingleShortDate(checkIn)} – ${formatSingleShortDate(checkOut)}`
                          : `Minimum stay: ${listing.minNights} ${
                              listing.minNights === 1 ? 'night' : 'nights'
                            } · Crossed-out dates are booked or host-blocked`}
                      </p>
                    </div>
                    {(checkIn || checkOut) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckIn('');
                          setCheckOut('');
                        }}
                        className="text-sm font-semibold text-[#222222] underline"
                      >
                        Clear dates
                      </button>
                    )}
                  </div>

                  <DateRangeCalendar
                    checkIn={checkIn}
                    checkOut={checkOut}
                    unavailableDates={unavailableSet}
                    showFlexOptions={false}
                    onChange={(ci, co) => {
                      if (ci && co) {
                        // Ensure range doesn't span across unavailable dates
                        const cur = new Date(`${ci}T00:00:00Z`);
                        const end = new Date(`${co}T00:00:00Z`);
                        while (cur < end) {
                          if (unavailableSet.has(cur.toISOString().slice(0, 10))) {
                            toast.error('Selected range includes unavailable dates.');
                            setCheckIn(co);
                            setCheckOut('');
                            return;
                          }
                          cur.setUTCDate(cur.getUTCDate() + 1);
                        }
                      }
                      setCheckIn(ci);
                      setCheckOut(co);
                    }}
                  />
                </div>

                {/* Reviews Section */}
                <div id="reviews-section" className="border-b border-[#EBEBEB] pb-8">
                  <div className="flex items-center gap-2 text-[20px] font-semibold text-[#222222]">
                    <Star className="h-5 w-5 fill-[#222222]" />
                    <span>
                      {listing.reviewCount > 0 ? listing.rating.toFixed(2) : 'New'} ·{' '}
                      {listing.reviewCount} {t('reviews')}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {(detail?.reviews ?? []).map((rev: ReviewItem) => (
                      <div key={rev.id} className="space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="relative h-10 w-10 overflow-hidden rounded-full bg-[#EBEBEB]">
                            <PropertyImage
                              src={rev.authorAvatarUrl}
                              alt={rev.authorName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#222222]">
                              {rev.authorName}
                            </div>
                            <div className="text-xs text-[#717171]">
                              {rev.createdAt.slice(0, 10)} · ★ {rev.rating.toFixed(1)}
                            </div>
                          </div>
                        </div>
                        <p className="text-sm leading-relaxed text-[#222222]">{rev.comment}</p>
                      </div>
                    ))}
                  </div>

                  {/* Leave a review */}
                  <form
                    onSubmit={(e) => void handleSubmitReview(e)}
                    className="mt-6 rounded-2xl border border-[#EBEBEB] bg-[#FAFAFA] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#222222]">Add a guest review</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setReviewRating(r)}
                            aria-label={`Rate ${r} stars`}
                            className="p-0.5"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                r <= reviewRating
                                  ? 'fill-[#FF385C] text-[#FF385C]'
                                  : 'text-[#CCCCCC]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder={
                        user
                          ? `Share your thoughts about staying at ${listing.city}...`
                          : 'Sign in with a demo user to leave a review'
                      }
                      className="w-full rounded-xl border border-[#DDDDDD] bg-white p-3 text-sm text-[#222222] focus:border-[#222222] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="rounded-lg bg-[#222222] px-4 py-2 text-xs font-semibold text-white hover:bg-black disabled:opacity-50"
                    >
                      {submittingReview ? 'Publishing...' : 'Post review'}
                    </button>
                  </form>
                </div>

                {/* Location Map */}
                <div>
                  <h2 className="text-[20px] font-semibold text-[#222222]">{t('whereYoullBe')}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#717171]">
                    <MapPin className="h-4 w-4 text-[#FF385C]" />
                    <span>
                      {listing.address} ({listing.locationLabel})
                    </span>
                  </p>
                  <div className="mt-4 h-[340px] w-full overflow-hidden rounded-2xl border border-[#EBEBEB]">
                    <LeafletMapView
                      listings={[listing]}
                      selected={null}
                      onSelect={() => {}}
                      onOpenListing={() => {}}
                      onToggleWishlist={() => void handleToggleWishlist()}
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Sticky Reservation Box */}
              <div className="lg:col-span-1">
                <div className="sticky top-28 rounded-2xl border border-[#DDDDDD] bg-white p-6 shadow-[0_6px_24px_rgba(0,0,0,0.1)]">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-[22px] font-bold text-[#222222]">
                        {formatPrice(listing.nightlyPrice)}
                      </span>{' '}
                      <span className="text-sm text-[#717171]">{t('night')}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-[#222222]">
                      <Star className="h-3.5 w-3.5 fill-[#222222]" />
                      <span>{listing.reviewCount > 0 ? listing.rating.toFixed(2) : 'New'}</span>
                      <span className="text-[#717171]">· {listing.reviewCount}</span>
                    </div>
                  </div>

                  {/* Date & Guest Picker Box */}
                  <div className="mt-5 rounded-xl border border-[#B0B0B0]">
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('listing-availability-calendar')
                          ?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="grid w-full grid-cols-2 border-b border-[#B0B0B0] text-left"
                    >
                      <div className="border-r border-[#B0B0B0] p-3">
                        <div className="text-[10px] font-bold uppercase text-[#222222]">
                          {t('checkIn')}
                        </div>
                        <div className="mt-0.5 text-sm text-[#222222]">
                          {checkIn ? formatSingleShortDate(checkIn) : 'Add date'}
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="text-[10px] font-bold uppercase text-[#222222]">
                          {t('checkOut')}
                        </div>
                        <div className="mt-0.5 text-sm text-[#222222]">
                          {checkOut ? formatSingleShortDate(checkOut) : 'Add date'}
                        </div>
                      </div>
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setGuestMenuOpen((v) => !v)}
                        className="flex w-full items-center justify-between p-3 text-left"
                      >
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#222222]">
                            Guests
                          </div>
                          <div className="mt-0.5 text-sm text-[#222222]">
                            {formatGuestSummary(adults, children, infants, pets)}
                          </div>
                        </div>
                        {guestMenuOpen ? (
                          <ChevronUp className="h-4 w-4 text-[#222222]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#222222]" />
                        )}
                      </button>

                      {guestMenuOpen && (
                        <div className="border-t border-[#EBEBEB] bg-white p-4 space-y-3">
                          {(
                            [
                              {
                                label: 'Adults',
                                sub: 'Ages 13+',
                                val: adults,
                                min: 1,
                                max: Math.max(1, listing.maxGuests - children),
                                set: setAdults,
                              },
                              {
                                label: 'Children',
                                sub: 'Ages 2–12 (counts toward max)',
                                val: children,
                                min: 0,
                                max: Math.max(0, listing.maxGuests - adults),
                                set: setChildren,
                              },
                              {
                                label: 'Infants',
                                sub: listing.allowsInfants
                                  ? 'Under 2 (free, max 5)'
                                  : 'Not suitable for infants',
                                val: infants,
                                min: 0,
                                max: listing.allowsInfants ? 5 : 0,
                                set: setInfants,
                              },
                              {
                                label: 'Pets',
                                sub: listing.allowsPets
                                  ? 'Pets allowed (max 5)'
                                  : 'No pets allowed',
                                val: pets,
                                min: 0,
                                max: listing.allowsPets ? 5 : 0,
                                set: setPets,
                              },
                            ] as const
                          ).map((row) => (
                            <div key={row.label} className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-semibold text-[#222222]">
                                  {row.label}
                                </div>
                                <div className="text-[11px] text-[#717171]">{row.sub}</div>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={row.val <= row.min}
                                  onClick={() => row.set(Math.max(row.min, row.val - 1))}
                                  aria-label={`Decrease ${row.label}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#B0B0B0] disabled:opacity-30"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-4 text-center text-sm font-medium">
                                  {row.val}
                                </span>
                                <button
                                  type="button"
                                  disabled={row.val >= row.max}
                                  onClick={() => row.set(Math.min(row.max, row.val + 1))}
                                  aria-label={`Increase ${row.label}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#B0B0B0] disabled:opacity-30"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                          <div className="text-[11px] text-[#717171]">
                            <Users className="mr-1 inline h-3 w-3" />
                            Max {listing.maxGuests} adults &amp; children.
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Conflict / Error feedback */}
                  {(quoteError || (quote && !quote.available)) && (
                    <div className="mt-3 rounded-xl border border-[#FFCDD2] bg-[#FFF5F5] p-3 text-xs font-medium text-[#C13515]">
                      {quote?.conflictReason || quoteError}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={quoteLoading}
                    onClick={handleReserve}
                    className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] py-3.5 text-[15px] font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition"
                  >
                    {quoteLoading
                      ? 'Checking availability...'
                      : checkIn && checkOut
                      ? t('reserve')
                      : 'Check availability'}
                  </button>

                  {!user && (
                    <p className="mt-2 text-center text-xs text-[#717171]">
                      Demo account required to reserve — you won&apos;t be charged real money.
                    </p>
                  )}

                  {/* Authoritative Backend Quote Breakdown */}
                  {quote && quote.available && (
                    <div className="mt-5 space-y-3 border-t border-[#EBEBEB] pt-4 text-sm text-[#222222]">
                      <div className="flex justify-between">
                        <span className="underline">
                          {formatPrice(quote.breakdown.nightlyPrice)} × {quote.breakdown.nights}{' '}
                          {quote.breakdown.nights === 1 ? 'night' : 'nights'}
                        </span>
                        <span>{formatPrice(quote.breakdown.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="underline">{t('cleaningFee')}</span>
                        <span>{formatPrice(quote.breakdown.cleaningFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="underline">{t('airbnbServiceFee')}</span>
                        <span>{formatPrice(quote.breakdown.serviceFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="underline">{t('taxes')}</span>
                        <span>{formatPrice(quote.breakdown.tax)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#EBEBEB] pt-3 text-base font-bold">
                        <span>{t('total')}</span>
                        <span>{formatPrice(quote.breakdown.total)}</span>
                      </div>
                      {currency !== 'USD' && (
                        <div className="flex items-start gap-1.5 text-[11px] text-[#717171]">
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008A05]" />
                          <span>
                            Converted from authoritative USD total (${quote.breakdown.total.toFixed(2)})
                            at demo rate 1 USD = {rate} {currency}.
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Fullscreen Photo Gallery Modal */}
      {galleryOpen && listing && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-white p-4 md:p-10"
          role="dialog"
          aria-modal="true"
          aria-label="Property photos"
        >
          <div className="mx-auto max-w-4xl">
            <div className="mb-6 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] px-4 py-2 text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
                <span>Close</span>
              </button>
              <span className="text-sm font-semibold text-[#222222]">
                {images.length} photos
              </span>
            </div>
            <div className="space-y-4">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#F0F0F0]"
                >
                  <PropertyImage
                    src={img.url}
                    alt={img.caption || listing.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* All Amenities Modal */}
      {amenitiesModalOpen && listing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAmenitiesModalOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h2 className="text-lg font-semibold text-[#222222]">
                {t('whatThisPlaceOffers')}
              </h2>
              <button
                type="button"
                onClick={() => setAmenitiesModalOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 divide-y divide-[#EBEBEB]">
              {listing.amenities.map((am) => (
                <div key={am} className="flex items-center gap-3 py-3 text-sm text-[#222222]">
                  <Check className="h-4 w-4 text-[#717171]" />
                  <span>{am}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
