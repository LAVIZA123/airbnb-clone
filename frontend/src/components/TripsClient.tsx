'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Briefcase, Calendar, CheckCircle2, MapPin, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatGuestSummary, formatShortDateRange } from '@/lib/format';
import type { Booking, TripsResponse } from '@/types/api';
import { Footer } from './Footer';
import { PropertyImage } from './PropertyImage';
import { SubpageHeader } from './SubpageHeader';

export function TripsClient() {
  const { user, setAuthModalOpen } = useAuth();
  const { formatPrice } = useCurrency();
  const { t } = useLanguage();

  const [trips, setTrips] = useState<TripsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelBooking, setConfirmCancelBooking] = useState<Booking | null>(null);

  const loadTrips = useCallback(async () => {
    if (!user) {
      setTrips(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getTrips();
      setTrips(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load trips.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const handleCancel = async (booking: Booking) => {
    setCancellingId(booking.id);
    try {
      const res = await apiClient.cancelBooking(booking.id);
      toast.success(res.message || 'Booking cancelled and dates released.');
      setConfirmCancelBooking(null);
      await loadTrips();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const renderBucket = (title: string, items: Booking[], allowCancel: boolean) => (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold text-[#222222]">
        {title} ({items.length})
      </h2>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#EBEBEB] bg-[#FAFAFA] p-6 text-sm text-[#717171]">
          No stays in {title.toLowerCase()}.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((b) => (
            <div
              key={b.id}
              className="flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white shadow-sm"
            >
              <Link
                href={b.listingAvailable ? `/listings/${b.listingId}` : '#'}
                className="relative h-44 sm:h-auto sm:w-44 shrink-0 bg-[#F0F0F0]"
              >
                {b.listingImage && (
                  <PropertyImage
                    src={b.listingImage}
                    alt={b.listingTitle}
                    className="h-full w-full object-cover"
                  />
                )}
              </Link>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        b.status === 'cancelled'
                          ? 'bg-[#FFF5F5] text-[#C13515]'
                          : b.tripState === 'past'
                          ? 'bg-[#F0F0F0] text-[#717171]'
                          : 'bg-[#EBF9EE] text-[#008A05]'
                      }`}
                    >
                      {b.status === 'cancelled' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      <span>
                        {b.status === 'cancelled'
                          ? t('cancelled')
                          : b.tripState === 'past'
                          ? t('past')
                          : b.tripState === 'check_in_today'
                          ? 'Check-in today'
                          : 'Confirmed'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-[#222222]">
                      {formatPrice(b.pricing.total)}
                    </span>
                  </div>

                  <h3 className="mt-2 font-semibold text-[#222222] line-clamp-1">
                    {b.listingTitle}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[#717171]">
                    <MapPin className="h-3 w-3" />
                    <span>{b.listingLocation}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#222222]">
                    <Calendar className="h-3 w-3 text-[#717171]" />
                    <span>
                      {formatShortDateRange(b.checkIn, b.checkOut)} ({b.nights} nights)
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#717171]">
                    {formatGuestSummary(
                      b.guests.adults,
                      b.guests.children,
                      b.guests.infants,
                      b.guests.pets
                    )}
                    {b.hostName ? ` · Host: ${b.hostName}` : ''}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEBEB] pt-3">
                  {b.listingAvailable ? (
                    <Link
                      href={`/listings/${b.listingId}`}
                      className="text-xs font-semibold text-[#222222] underline"
                    >
                      View property
                    </Link>
                  ) : (
                    <span className="text-xs text-[#717171]">Listing removed by host</span>
                  )}

                  {allowCancel && b.status === 'confirmed' && (
                    <button
                      type="button"
                      disabled={cancellingId === b.id}
                      onClick={() => setConfirmCancelBooking(b)}
                      className="rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#C13515] hover:border-[#C13515] transition disabled:opacity-50"
                    >
                      {t('cancelBooking')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="min-h-screen bg-white pb-24">
      <SubpageHeader activeSection="trips" maxWidthClass="max-w-[1160px]" />

      <main className="mx-auto max-w-[1160px] px-4 md:px-10 pt-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-5">
          <div>
            <h1 className="text-[28px] font-bold text-[#222222]">{t('trips')}</h1>
            <p className="mt-1 text-sm text-[#717171]">
              Manage your upcoming stays, completed travel history, and cancelled reservations.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
          >
            Explore stays
          </Link>
        </div>

        {!user ? (
          <div className="mx-auto max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-[#FF385C]" />
            <h2 className="mt-3 text-lg font-semibold text-[#222222]">No trips loaded</h2>
            <p className="mt-1 text-sm text-[#717171]">
              Sign in with a demo traveler account (such as Maya Lin or Marcus Chen) to view your
              SQLite-persisted bookings.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-5 rounded-xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-6 py-2.5 text-sm font-semibold text-white"
            >
              {t('logIn')}
            </button>
          </div>
        ) : loading ? (
          <div className="py-12 text-center text-sm text-[#717171]">Loading your trips...</div>
        ) : error ? (
          <div className="mx-auto max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-[#FF385C]" />
            <p className="mt-3 text-sm text-[#717171]">{error}</p>
            <button
              type="button"
              onClick={() => void loadTrips()}
              className="mt-4 rounded-lg bg-[#222222] px-4 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : trips ? (
          <div className="space-y-10">
            {renderBucket(t('upcoming'), trips.upcoming, true)}
            {renderBucket(t('past'), trips.past, false)}
            {renderBucket(t('cancelled'), trips.cancelled, false)}
          </div>
        ) : null}
      </main>

      {/* Cancel confirmation dialog */}
      {confirmCancelBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmCancelBooking(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[#222222]">Cancel this reservation?</h2>
            <p className="mt-2 text-sm text-[#717171]">
              Cancelling <strong className="text-[#222222]">{confirmCancelBooking.listingTitle}</strong>{' '}
              ({formatShortDateRange(confirmCancelBooking.checkIn, confirmCancelBooking.checkOut)})
              will release those dates immediately for other travelers.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmCancelBooking(null)}
                className="rounded-lg border border-[#DDDDDD] px-4 py-2 text-sm font-semibold text-[#222222]"
              >
                Keep reservation
              </button>
              <button
                type="button"
                disabled={cancellingId === confirmCancelBooking.id}
                onClick={() => void handleCancel(confirmCancelBooking)}
                className="rounded-lg bg-[#C13515] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                {cancellingId === confirmCancelBooking.id ? 'Cancelling...' : 'Confirm cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
