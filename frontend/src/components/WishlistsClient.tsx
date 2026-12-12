'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { ApiError, apiClient } from '@/lib/api';
import type { Listing } from '@/types/api';
import { Footer } from './Footer';
import { ListingCard } from './ListingCard';
import { SubpageHeader } from './SubpageHeader';

export function WishlistsClient() {
  const router = useRouter();
  const { user, setAuthModalOpen } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);

  const loadWishlists = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.getWishlists();
      setItems(res.items.map((i) => i.listing));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to load wishlists.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadWishlists();
  }, [loadWishlists]);

  const handleToggle = async (listingId: string) => {
    try {
      const res = await apiClient.toggleWishlist(listingId);
      if (!res.saved) {
        setItems((prev) => prev.filter((item) => item.id !== listingId));
      }
      toast.success(res.saved ? 'Saved to Wishlists' : 'Removed from Wishlists');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update wishlist.');
    }
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <SubpageHeader activeSection="wishlists" maxWidthClass="max-w-[1280px]" />

      <main className="mx-auto max-w-[1280px] px-4 md:px-10 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-5">
          <div>
            <h1 className="text-[28px] font-bold text-[#222222]">{t('wishlists')}</h1>
            <p className="mt-1 text-sm text-[#717171]">
              {user
                ? `${items.length} saved ${items.length === 1 ? 'property' : 'properties'} synced with your account.`
                : 'Sign in with a demo user to view and manage saved stays.'}
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
          >
            {t('browseAllStays')}
          </Link>
        </div>

        {!user ? (
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#FF385C]" />
            <h2 className="mt-3 text-lg font-semibold text-[#222222]">Log in to view Wishlists</h2>
            <p className="mt-1 text-sm text-[#717171]">
              Save properties you love across searches and reopen them anytime.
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
          <div className="py-12 text-center text-sm text-[#717171]">Loading wishlists...</div>
        ) : items.length === 0 ? (
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#EBEBEB] p-8 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#717171]" />
            <h2 className="mt-3 text-lg font-semibold text-[#222222]">{t('noSavedStays')}</h2>
            <p className="mt-1 text-sm text-[#717171]">
              Click the heart icon on any property card or details page to save it here.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Explore stays
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-[22px] gap-y-8">
            {items.map((listing, idx) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                onToggleWishlist={(id) => void handleToggle(id)}
                onSelect={(item) => router.push(`/listings/${item.id}`)}
                priority={idx < 4}
              />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
