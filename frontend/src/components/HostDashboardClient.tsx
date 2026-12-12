'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarX,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  Home,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatShortDateRange } from '@/lib/format';
import type { HostDashboardResponse, HostReservation, Listing } from '@/types/api';
import { Footer } from './Footer';
import { PropertyImage } from './PropertyImage';
import { SubpageHeader } from './SubpageHeader';

export function HostDashboardClient() {
  const { user, demoUsers, switchUser, setAuthModalOpen } = useAuth();
  const { formatPrice } = useCurrency();
  const { t } = useLanguage();

  const [tab, setTab] = useState<'listings' | 'reservations'>('listings');
  const [dashboard, setDashboard] = useState<HostDashboardResponse | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [reservations, setReservations] = useState<HostReservation[]>([]);
  const [loading, setLoading] = useState(false);

  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPrice, setEditPrice] = useState(100);
  const [editGuests, setEditGuests] = useState(4);
  const [savingEdit, setSavingEdit] = useState(false);

  const [blockingListing, setBlockingListing] = useState<Listing | null>(null);
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');
  const [blockReason, setBlockReason] = useState('Owner maintenance');

  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isHost = Boolean(user && (user.role === 'host' || user.role === 'both'));
  const hostAccounts = demoUsers.filter((u) => u.role === 'host' || u.role === 'both');

  const loadHostData = useCallback(async () => {
    if (!isHost) {
      setDashboard(null);
      setListings([]);
      setReservations([]);
      return;
    }
    setLoading(true);
    try {
      const [dash, lst, res] = await Promise.all([
        apiClient.getHostDashboard(),
        apiClient.getHostListings(),
        apiClient.getHostReservations(),
      ]);
      setDashboard(dash);
      setListings(lst.listings);
      setReservations(res.reservations);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to load host dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isHost]);

  useEffect(() => {
    void loadHostData();
  }, [loadHostData]);

  const openEditor = (l: Listing) => {
    setEditingListing(l);
    setEditTitle(l.title);
    setEditSubtitle(l.subtitle);
    setEditDescription(l.description);
    setEditPrice(l.nightlyPrice);
    setEditGuests(l.maxGuests);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    setSavingEdit(true);
    try {
      await apiClient.updateHostListing(editingListing.id, {
        title: editTitle.trim(),
        subtitle: editSubtitle.trim(),
        description: editDescription.trim(),
        nightlyPrice: Number(editPrice),
        maxGuests: Number(editGuests),
      });
      toast.success('Listing updated!');
      setEditingListing(null);
      await loadHostData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update listing.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (l: Listing) => {
    const nextStatus = l.status === 'active' ? 'unlisted' : 'active';
    try {
      await apiClient.updateHostListing(l.id, { status: nextStatus });
      toast.success(
        nextStatus === 'active' ? 'Listing published to search!' : 'Listing unpublished.'
      );
      await loadHostData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to change status.');
    }
  };

  const handleDelete = async (l: Listing) => {
    setDeleting(true);
    try {
      await apiClient.deleteHostListing(l.id);
      toast.success('Listing removed from public search (booking history preserved).');
      setDeleteTarget(null);
      await loadHostData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to delete listing.');
    } finally {
      setDeleting(false);
    }
  };

  const handleBlockDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockingListing || !blockStart || !blockEnd) return;
    try {
      await apiClient.blockHostDates(blockingListing.id, blockStart, blockEnd, blockReason);
      toast.success('Dates blocked on calendar!');
      setBlockingListing(null);
      setBlockStart('');
      setBlockEnd('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to block dates.');
    }
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <SubpageHeader activeSection="host" maxWidthClass="max-w-[1280px]" />

      <main className="mx-auto max-w-[1280px] px-4 md:px-10 pt-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EBEBEB] pb-5">
          <div>
            <h1 className="text-[28px] font-bold text-[#222222]">{t('hostDashboard')}</h1>
            <p className="mt-1 text-sm text-[#717171]">
              {user
                ? `Hosting studio for ${user.name}`
                : 'Manage properties, pricing, calendar blocks, and guest reservations.'}
            </p>
          </div>

          {isHost && (
            <Link
              href="/host/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95"
            >
              <Plus className="h-4 w-4" />
              <span>{t('createListing')}</span>
            </Link>
          )}
        </div>

        {!isHost ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-[#EBEBEB] p-8 text-center space-y-4">
            <ShieldAlert className="mx-auto h-10 w-10 text-[#FF385C]" />
            <h2 className="text-xl font-semibold text-[#222222]">Host access required</h2>
            <p className="text-sm text-[#717171]">
              {user
                ? `${user.name} is a guest-only account. Switch to an authorized Host demo account below to manage properties and reservations.`
                : 'Sign in with a Host demo account to open your Host Dashboard.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {hostAccounts.map((ha) => (
                <button
                  key={ha.id}
                  type="button"
                  onClick={() => void switchUser(ha.id)}
                  className="rounded-full border border-[#222222] px-4 py-2 text-xs font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                >
                  Switch to {ha.name}
                </button>
              ))}
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="rounded-full bg-[#222222] px-5 py-2 text-xs font-semibold text-white"
                >
                  Open login modal
                </button>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="py-12 text-center text-sm text-[#717171]">
            Loading host portfolio &amp; reservations...
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            {dashboard && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-[#EBEBEB] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#717171]">
                    <Home className="h-4 w-4 text-[#FF385C]" />
                    <span>Listings</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#222222]">
                    {dashboard.summary.activeListings} / {dashboard.summary.totalListings}
                  </div>
                  <div className="text-xs text-[#717171]">Active / Total owned</div>
                </div>

                <div className="rounded-2xl border border-[#EBEBEB] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#717171]">
                    <DollarSign className="h-4 w-4 text-[#008A05]" />
                    <span>Total Earnings</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#222222]">
                    {formatPrice(dashboard.summary.totalEarnings)}
                  </div>
                  <div className="text-xs text-[#717171]">
                    {dashboard.summary.totalBookings} total bookings
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EBEBEB] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#717171]">
                    <Users className="h-4 w-4 text-[#222222]" />
                    <span>Check-ins Today</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#222222]">
                    {dashboard.summary.checkInsToday}
                  </div>
                  <div className="text-xs text-[#717171]">
                    {dashboard.summary.tripsInProgress} trips in progress
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EBEBEB] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#717171]">
                    <Star className="h-4 w-4 fill-[#FF385C] text-[#FF385C]" />
                    <span>Overall Rating</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#222222]">
                    {dashboard.summary.overallRating.toFixed(2)}
                  </div>
                  <div className="text-xs text-[#717171]">
                    {dashboard.summary.totalReviews} guest reviews
                  </div>
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-6 border-b border-[#EBEBEB]">
              <button
                type="button"
                onClick={() => setTab('listings')}
                className={`border-b-2 pb-3 text-sm font-semibold transition ${
                  tab === 'listings'
                    ? 'border-[#222222] text-[#222222]'
                    : 'border-transparent text-[#717171]'
                }`}
              >
                My Listings ({listings.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('reservations')}
                className={`border-b-2 pb-3 text-sm font-semibold transition ${
                  tab === 'reservations'
                    ? 'border-[#222222] text-[#222222]'
                    : 'border-transparent text-[#717171]'
                }`}
              >
                Reservations ({reservations.length})
              </button>
            </div>

            {tab === 'listings' ? (
              <div className="space-y-4">
                {listings.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-[#EBEBEB] p-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F0F0F0]">
                        {l.images[0] && (
                          <PropertyImage
                            src={l.images[0].url}
                            alt={l.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              l.status === 'active'
                                ? 'bg-[#EBF9EE] text-[#008A05]'
                                : 'bg-[#F0F0F0] text-[#717171]'
                            }`}
                          >
                            {l.status === 'active' ? 'Published' : 'Unlisted'}
                          </span>
                          <span className="text-xs text-[#717171]">
                            {l.category} · {l.locationLabel}
                          </span>
                        </div>
                        <Link
                          href={`/listings/${l.id}`}
                          className="mt-1 block truncate font-semibold text-[#222222] hover:underline"
                        >
                          {l.title}
                        </Link>
                        <div className="text-xs text-[#717171]">
                          {formatPrice(l.nightlyPrice)} night · {l.maxGuests} guests · ★{' '}
                          {l.rating.toFixed(2)} ({l.reviewCount})
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditor(l)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#222222] hover:border-[#222222]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(l)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#222222] hover:border-[#222222]"
                      >
                        {l.status === 'active' ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Unpublish</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Publish</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setBlockingListing(l)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#222222] hover:border-[#222222]"
                      >
                        <CalendarX className="h-3.5 w-3.5" />
                        <span>Block dates</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(l)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDDDD] px-3 py-1.5 text-xs font-semibold text-[#C13515] hover:border-[#C13515]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {reservations.length === 0 ? (
                  <p className="text-sm text-[#717171]">No guest reservations yet.</p>
                ) : (
                  reservations.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#EBEBEB] p-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[#EBEBEB]">
                          <PropertyImage
                            src={r.guestAvatarUrl}
                            alt={r.guestName}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#222222]">{r.guestName}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                r.status === 'confirmed'
                                  ? 'bg-[#EBF9EE] text-[#008A05]'
                                  : 'bg-[#FFF5F5] text-[#C13515]'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <div className="truncate text-xs text-[#717171]">
                            {r.listingTitle} · {formatShortDateRange(r.checkIn, r.checkOut)} ({r.nights} nights)
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold text-[#222222]">
                          Payout: {formatPrice(r.hostPayout)}
                        </div>
                        <div className="text-xs text-[#717171]">
                          {r.adults + r.children} guests
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Edit Listing Modal */}
      {editingListing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingListing(null)}
        >
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-modal space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h2 className="text-lg font-bold text-[#222222]">Edit listing</h2>
              <button type="button" onClick={() => setEditingListing(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Title</label>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Subtitle</label>
              <input
                value={editSubtitle}
                onChange={(e) => setEditSubtitle(e.target.value)}
                className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Description</label>
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-xl border border-[#B0B0B0] p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Nightly price (USD)</label>
                <input
                  type="number"
                  min={10}
                  value={editPrice}
                  onChange={(e) => setEditPrice(Number(e.target.value) || 10)}
                  className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Max guests</label>
                <input
                  type="number"
                  min={1}
                  value={editGuests}
                  onChange={(e) => setEditGuests(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="rounded-lg border border-[#DDDDDD] px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-lg bg-[#222222] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Block Dates Modal */}
      {blockingListing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setBlockingListing(null)}
        >
          <form
            onSubmit={(e) => void handleBlockDates(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-modal space-y-4"
          >
            <h2 className="text-lg font-bold text-[#222222]">
              Block dates — {blockingListing.title}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Start date</label>
                <input
                  type="date"
                  required
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">End date</label>
                <input
                  type="date"
                  required
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Reason</label>
              <input
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setBlockingListing(null)}
                className="rounded-lg border border-[#DDDDDD] px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#222222] px-5 py-2 text-sm font-semibold text-white"
              >
                Block dates
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-modal"
          >
            <h2 className="text-lg font-bold text-[#222222]">Delete listing?</h2>
            <p className="mt-2 text-sm text-[#717171]">
              Are you sure you want to remove <strong className="text-[#222222]">{deleteTarget.title}</strong>?
              It will disappear from public search immediately while preserving existing guest booking
              records.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#DDDDDD] px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete(deleteTarget)}
                className="rounded-lg bg-[#C13515] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Confirm delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
