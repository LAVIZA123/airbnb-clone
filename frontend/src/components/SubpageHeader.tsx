'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Globe,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { AirbnbLogo } from './AirbnbLogo';
import { DemoAuthModal } from './DemoAuthModal';
import { LanguageCurrencyModal } from './LanguageCurrencyModal';
import { PropertyImage } from './PropertyImage';

interface SubpageHeaderProps {
  activeSection?: 'explore' | 'trips' | 'wishlists' | 'host';
  maxWidthClass?: string;
}

export function SubpageHeader({
  activeSection,
  maxWidthClass = 'max-w-[1280px]',
}: SubpageHeaderProps) {
  const { user, demoUsers, setAuthModalOpen, logout } = useAuth();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [globeOpen, setGlobeOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setGlobeOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const isHost = Boolean(user && (user.role === 'host' || user.role === 'both'));

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#EBEBEB] bg-white">
        <div
          className={`mx-auto flex h-[72px] md:h-[80px] items-center justify-between px-4 md:px-10 ${maxWidthClass}`}
        >
          <Link href="/" aria-label="Airbnb home" className="shrink-0">
            <AirbnbLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[14px] font-medium">
            <Link
              href="/"
              className={`transition hover:text-[#222222] ${
                activeSection === 'explore' ? 'font-semibold text-[#222222]' : 'text-[#717171]'
              }`}
            >
              {t('stays')}
            </Link>
            <Link
              href="/wishlists"
              className={`transition hover:text-[#222222] ${
                activeSection === 'wishlists' ? 'font-semibold text-[#222222]' : 'text-[#717171]'
              }`}
            >
              {t('wishlists')}
            </Link>
            <Link
              href="/trips"
              className={`transition hover:text-[#222222] ${
                activeSection === 'trips' ? 'font-semibold text-[#222222]' : 'text-[#717171]'
              }`}
            >
              {t('trips')}
            </Link>
            <Link
              href={isHost ? '/host' : '/host/onboarding'}
              className={`transition hover:text-[#222222] ${
                activeSection === 'host' ? 'font-semibold text-[#222222]' : 'text-[#717171]'
              }`}
            >
              {isHost ? t('hostDashboard') : t('becomeHost')}
            </Link>
          </nav>

          <div className="flex items-center gap-1.5">
            <Link
              href={isHost ? '/host' : '/host/onboarding'}
              className="hidden sm:inline-flex rounded-full px-3.5 py-2 text-[14px] font-semibold text-[#222222] hover:bg-[#F7F7F7] transition"
            >
              {isHost ? t('hostDashboard') : t('becomeHost')}
            </Link>

            <button
              type="button"
              onClick={() => setGlobeOpen(true)}
              aria-label="Language and currency"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#222222] hover:bg-[#F7F7F7] transition"
            >
              <Globe className="h-[18px] w-[18px]" />
            </button>

            <div className="relative ml-1" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Account menu"
                aria-expanded={menuOpen}
                className="relative flex h-[42px] items-center gap-3 rounded-full border border-[#DDDDDD] bg-white py-1.5 pl-3.5 pr-1.5 transition hover:shadow-md"
              >
                <Menu className="h-4 w-4 text-[#222222]" />
                {user ? (
                  <div className="relative h-7 w-7 overflow-hidden rounded-full bg-[#222222]">
                    <PropertyImage
                      src={user.avatarUrl}
                      alt={user.name}
                      priority
                      showSkeleton={false}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#717171] text-white">
                    <UserIcon className="h-4 w-4 fill-white" />
                  </div>
                )}
                {!user && (
                  <span
                    className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#FF385C]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-[52px] z-50 w-64 rounded-2xl border border-[#EBEBEB] bg-white py-2 shadow-[0_6px_28px_rgba(0,0,0,0.14)]">
                  {user ? (
                    <div className="border-b border-[#EBEBEB] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#222222]">
                          {user.name}
                        </span>
                        <span className="rounded-full bg-[#FFF0F3] px-2 py-0.5 text-[10px] font-semibold text-[#FF385C]">
                          Demo
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#717171]">
                        {user.role === 'both' ? 'Host & Guest' : user.role} · {user.email}
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                      >
                        {t('logIn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                      >
                        {t('signUp')}
                      </button>
                      <div className="my-1 border-t border-[#EBEBEB]" />
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Users className="h-4 w-4 text-[#717171]" />
                    <span>
                      {t('switchDemoUser')} ({demoUsers.length})
                    </span>
                  </button>

                  <Link
                    href="/wishlists"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Heart className="h-4 w-4 text-[#717171]" />
                    <span>{t('wishlists')}</span>
                  </Link>

                  <Link
                    href="/trips"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Briefcase className="h-4 w-4 text-[#717171]" />
                    <span>{t('trips')}</span>
                  </Link>

                  <div className="my-1 border-t border-[#EBEBEB]" />

                  <Link
                    href={isHost ? '/host' : '/host/onboarding'}
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    {isHost ? (
                      <LayoutDashboard className="h-4 w-4 text-[#717171]" />
                    ) : (
                      <Home className="h-4 w-4 text-[#717171]" />
                    )}
                    <span>{isHost ? t('hostDashboard') : t('airbnbYourHome')}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setGlobeOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Globe className="h-4 w-4 text-[#717171]" />
                    <span>{t('languageAndCurrency')}</span>
                  </button>

                  {user && (
                    <>
                      <div className="my-1 border-t border-[#EBEBEB]" />
                      <button
                        type="button"
                        onClick={async () => {
                          setMenuOpen(false);
                          await logout();
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-medium text-[#FF385C] hover:bg-[#F7F7F7]"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{t('logOut')}</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <DemoAuthModal />
      <LanguageCurrencyModal
        open={globeOpen}
        initialTab="language"
        onClose={() => setGlobeOpen(false)}
      />
    </>
  );
}
