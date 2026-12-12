'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, Search, UserCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { AirbnbLogo } from './AirbnbLogo';

interface MobileBottomNavProps {
  wishlistOnly: boolean;
  onExplore: () => void;
  onToggleWishlist: () => void;
}

export function MobileBottomNav({
  wishlistOnly,
  onExplore,
}: MobileBottomNavProps) {
  const { user, setAuthModalOpen } = useAuth();
  const { t } = useLanguage();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex md:hidden h-16 items-center justify-around border-t border-[#EBEBEB] bg-white px-2"
    >
      <button
        type="button"
        onClick={onExplore}
        className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
          !wishlistOnly ? 'text-[#FF385C]' : 'text-[#717171]'
        }`}
      >
        <Search className="h-5 w-5" />
        <span>Explore</span>
      </button>

      <Link
        href="/wishlists"
        className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
          wishlistOnly ? 'text-[#FF385C]' : 'text-[#717171]'
        }`}
      >
        <Heart className={`h-5 w-5 ${wishlistOnly ? 'fill-[#FF385C]' : ''}`} />
        <span>{t('wishlists')}</span>
      </Link>

      <Link
        href="/trips"
        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#717171]"
      >
        <span className="scale-75 -my-1">
          <AirbnbLogo compact />
        </span>
        <span>{t('trips')}</span>
      </Link>

      <button
        type="button"
        onClick={() => setAuthModalOpen(true)}
        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#717171]"
      >
        <UserCircle className="h-5 w-5" />
        <span className="max-w-[70px] truncate">{user ? user.name.split(' ')[0] : t('logIn')}</span>
      </button>
    </nav>
  );
}
