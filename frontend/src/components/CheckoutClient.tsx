'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatGuestSummary, formatShortDateRange } from '@/lib/format';
import type { Booking, ListingDetailResponse, QuoteResponse } from '@/types/api';
import { Footer } from './Footer';
import { PropertyImage } from './PropertyImage';
import { SubpageHeader } from './SubpageHeader';

export function CheckoutClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setAuthModalOpen } = useAuth();
  const { currency, rate, formatPrice } = useCurrency();
  const { t } = useLanguage();

  const listingId = searchParams.get('listingId') || '';
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const adults = Math.max(1, Number(searchParams.get('adults') || 1) || 1);
  const children = Math.max(0, Number(searchParams.get('children') || 0) || 0);
  const infants = Math.max(0, Number(searchParams.get('infants') || 0) || 0);
  const pets = Math.max(0, Number(searchParams.get('pets') || 0) || 0);

  const [detail, setDetail] = useState<ListingDetailResponse | null>(null);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paymentPlan, setPaymentPlan] = useState<'full' | 'part_now'>('full');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [demoNotice, setDemoNotice] = useState<string>('');

  useEffect(() => {
    if (!listingId || !checkIn || !checkOut) {
      setError('Missing property or date parameters for checkout.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      apiClient.getListingDetail(listingId),
      apiClient.getQuote({ listingId, checkIn, checkOut, adults, children, infants, pets }),
    ])
      .then(([det, q]) => {
        if (cancelled) return;
        setDetail(det);
        setQuote(q);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load reservation quote.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [listingId, checkIn, checkOut, adults, children, infants, pets]);

  const handleConfirmBooking = async () => {
    if (!user) {
      setAuthModalOpen(true);
      toast.info('Please log in with a demo user account to complete reservation.');
      return;
    }
    if (!quote?.available) {
      toast.error(quote?.conflictReason || 'Selected dates are unavailable.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.createBooking({
        listingId,
        checkIn,
        checkOut,
        adults,
        children,
        infants,
        pets,
        paymentPlan,
      });
      setConfirmedBooking(res.booking);
      setDemoNotice(res.demoPaymentNotice);
      toast.success('Reservation confirmed!');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Reservation failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const listing = detail?.listing;

  return (
    <div className="min-h-screen bg-white pb-24">
      <SubpageHeader maxWidthClass="max-w-[1120px]" />

      <main className="mx-auto max-w-[1120px] px-4 md:px-10 pt-8">
        {confirmedBooking ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-8 shadow-sm">
            <div className="flex items-center gap-3 text-[#008A05]">
              <CheckCircle2 className="h-8 w-8 shrink-0" />
              <div>
                <h1 className="text-2xl font-bold text-[#222222]">Reservation confirmed!</h1>
                <p className="text-sm text-[#717171]">
                  Booking reference: <strong className="text-[#222222]">{confirmedBooking.id}</strong>
                </p>
              </div>
            </div>

            {demoNotice && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-3.5 text-xs text-[#717171]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#008A05]" />
                <span>{demoNotice}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-4 rounded-xl border border-[#EBEBEB] p-4">
              {confirmedBooking.listingImage && (
                <div className="relative h-28 w-full sm:w-36 shrink-0 overflow-hidden rounded-xl bg-[#F0F0F0]">
                  <PropertyImage
                    src={confirmedBooking.listingImage}
                    alt={confirmedBooking.listingTitle}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="space-y-1 text-sm">
                <div className="font-semibold text-[#222222]">{confirmedBooking.listingTitle}</div>
                <div className="text-xs text-[#717171]">{confirmedBooking.listingLocation}</div>
                <div className="pt-1 text-xs font-medium text-[#222222]">
                  {formatShortDateRange(confirmedBooking.checkIn, confirmedBooking.checkOut)} ·{' '}
                  {confirmedBooking.nights} nights
                </div>
                <div className="text-xs text-[#717171]">
                  {formatGuestSummary(
                    confirmedBooking.guests.adults,
                    confirmedBooking.guests.children,
                    confirmedBooking.guests.infants,
                    confirmedBooking.guests.pets
                  )}
                </div>
                <div className="pt-1 text-sm font-bold text-[#222222]">
                  Paid (Demo): {formatPrice(confirmedBooking.pricing.amountPaid)} · Total:{' '}
                  {formatPrice(confirmedBooking.pricing.total)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/trips"
                className="rounded-xl bg-[#222222] px-6 py-3 text-sm font-semibold text-white hover:bg-black transition"
              >
                View in My Trips
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-[#DDDDDD] px-6 py-3 text-sm font-semibold text-[#222222] hover:border-[#222222] transition"
              >
                Back to Explore
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Back"
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F7F7F7]"
              >
                <ArrowLeft className="h-4 w-4 text-[#222222]" />
              </button>
              <h1 className="text-[26px] font-semibold text-[#222222]">Confirm and pay</h1>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#717171]">
                Calculating authoritative quote...
              </div>
            ) : error || !listing || !quote ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-[#EBEBEB] p-8 text-center">
                <AlertCircle className="mx-auto h-10 w-10 text-[#FF385C]" />
                <h2 className="mt-3 text-lg font-semibold text-[#222222]">
                  Unable to confirm reservation
                </h2>
                <p className="mt-1 text-sm text-[#717171]">{error || 'Invalid booking quote.'}</p>
                <Link
                  href={listingId ? `/listings/${listingId}` : '/'}
                  className="mt-5 inline-block rounded-lg bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Return to listing
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Left Column */}
                <div className="lg:col-span-7 space-y-6">
                  {!quote.available && (
                    <div className="rounded-xl border border-[#FFCDD2] bg-[#FFF5F5] p-4 text-sm font-medium text-[#C13515]">
                      {quote.conflictReason || 'Selected dates are no longer available.'}
                    </div>
                  )}

                  {/* Trip Summary */}
                  <div className="border-b border-[#EBEBEB] pb-6">
                    <h2 className="text-lg font-semibold text-[#222222]">Your trip</h2>
                    <div className="mt-4 space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-[#222222] flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-[#717171]" />
                            <span>Dates</span>
                          </div>
                          <div className="mt-0.5 text-[#717171]">
                            {formatShortDateRange(checkIn, checkOut)} ({quote.breakdown.nights}{' '}
                            {quote.breakdown.nights === 1 ? 'night' : 'nights'})
                          </div>
                        </div>
                        <Link
                          href={`/listings/${listing.id}?checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}&children=${children}&infants=${infants}&pets=${pets}`}
                          className="font-semibold underline text-[#222222]"
                        >
                          Edit
                        </Link>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-[#222222] flex items-center gap-2">
                            <Users className="h-4 w-4 text-[#717171]" />
                            <span>Guests</span>
                          </div>
                          <div className="mt-0.5 text-[#717171]">
                            {formatGuestSummary(adults, children, infants, pets)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Payment Plan */}
                  <div className="border-b border-[#EBEBEB] pb-6">
                    <h2 className="text-lg font-semibold text-[#222222]">Choose how to pay</h2>
                    <div className="mt-4 space-y-3">
                      <label
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                          paymentPlan === 'full'
                            ? 'border-[#222222] bg-[#F7F7F7]'
                            : 'border-[#DDDDDD]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#222222]">
                            Pay in full ({formatPrice(quote.breakdown.total)})
                          </div>
                          <div className="text-xs text-[#717171]">
                            Pay the full simulated reservation amount now.
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="paymentPlan"
                          checked={paymentPlan === 'full'}
                          onChange={() => setPaymentPlan('full')}
                          className="h-4 w-4 accent-[#222222]"
                        />
                      </label>

                      <label
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                          paymentPlan === 'part_now'
                            ? 'border-[#222222] bg-[#F7F7F7]'
                            : 'border-[#DDDDDD]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#222222]">
                            Pay part now, part later ({formatPrice(quote.breakdown.payNow)} today)
                          </div>
                          <div className="text-xs text-[#717171]">
                            50% now and {formatPrice(quote.breakdown.payLater)} before check-in.
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="paymentPlan"
                          checked={paymentPlan === 'part_now'}
                          onChange={() => setPaymentPlan('part_now')}
                          className="h-4 w-4 accent-[#222222]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Mocked Payment Notice */}
                  <div className="rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#222222]">
                      <CreditCard className="h-4 w-4 text-[#FF385C]" />
                      <span>Simulated Checkout (Demo Mode Only)</span>
                    </div>
                    <p className="text-xs text-[#717171]">
                      No real payment processor, card number, or charge is used in this educational
                      Airbnb clone. Clicking confirm writes an atomic reservation record directly to
                      SQLite.
                    </p>
                  </div>

                  {!user ? (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="w-full rounded-xl bg-[#222222] py-3.5 text-sm font-semibold text-white hover:bg-black"
                    >
                      Log in with demo account to reserve
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting || !quote.available}
                      onClick={() => void handleConfirmBooking()}
                      className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-8 py-3.5 text-[15px] font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition"
                    >
                      {submitting ? 'Confirming reservation...' : t('confirmAndPay')}
                    </button>
                  )}
                </div>

                {/* Right Column: Price Details Card */}
                <div className="lg:col-span-5">
                  <div className="sticky top-28 rounded-2xl border border-[#DDDDDD] bg-white p-6 shadow-sm">
                    <div className="flex gap-4 border-b border-[#EBEBEB] pb-5">
                      {listing.images[0] && (
                        <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-[#F0F0F0]">
                          <PropertyImage
                            src={listing.images[0].url}
                            alt={listing.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs text-[#717171]">
                          {listing.propertyType} · {listing.locationLabel}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-[#222222] line-clamp-2">
                          {listing.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-xs text-[#222222]">
                          <Star className="h-3.5 w-3.5 fill-[#222222]" />
                          <span className="font-semibold">{listing.rating.toFixed(2)}</span>
                          <span className="text-[#717171]">({listing.reviewCount})</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3 text-sm text-[#222222]">
                      <h3 className="text-base font-semibold">Price details</h3>
                      <div className="flex justify-between">
                        <span>
                          {formatPrice(quote.breakdown.nightlyPrice)} × {quote.breakdown.nights}{' '}
                          {quote.breakdown.nights === 1 ? 'night' : 'nights'}
                        </span>
                        <span>{formatPrice(quote.breakdown.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('cleaningFee')}</span>
                        <span>{formatPrice(quote.breakdown.cleaningFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('airbnbServiceFee')}</span>
                        <span>{formatPrice(quote.breakdown.serviceFee)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('taxes')}</span>
                        <span>{formatPrice(quote.breakdown.tax)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#EBEBEB] pt-3 text-base font-bold">
                        <span>{t('total')} ({currency})</span>
                        <span>{formatPrice(quote.breakdown.total)}</span>
                      </div>
                      {currency !== 'USD' && (
                        <div className="flex items-start gap-1.5 rounded-lg bg-[#F7F7F7] p-2.5 text-[11px] text-[#717171]">
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF385C]" />
                          <span>
                            Authoritative backend charge is ${quote.breakdown.total.toFixed(2)} USD
                            (converted at demo rate 1 USD = {rate} {currency}).
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
