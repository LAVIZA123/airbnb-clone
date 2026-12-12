'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  Globe,
  Heart,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiClient } from '@/lib/api';
import { formatGuestSummary, formatShortDateRange, formatSingleShortDate } from '@/lib/format';
import type { Booking, DestinationSuggestion, ListingFiltersState } from '@/types/api';
import { AirbnbLogo } from './AirbnbLogo';
import { DateRangeCalendar } from './DateRangeCalendar';
import { LanguageCurrencyModal } from './LanguageCurrencyModal';
import { PropertyImage } from './PropertyImage';

interface NavbarProps {
  filters: ListingFiltersState;
  onApplySearch: (patch: Partial<ListingFiltersState>) => void;
  onResetAll: () => void;
  onOpenFilters: () => void;
  onToggleWishlistView: () => void;
  wishlistOnly: boolean;
  activeFilterCount: number;
  sticky?: boolean;
}

type SearchPanelTab = 'where' | 'checkin' | 'checkout' | 'who';

export function Navbar({
  filters,
  onApplySearch,
  onResetAll,
  onOpenFilters,
  onToggleWishlistView,
  wishlistOnly,
  activeFilterCount,
  sticky = true,
}: NavbarProps) {
  const router = useRouter();
  const { user, demoUsers, setAuthModalOpen, switchUser, logout } = useAuth();
  const { formatPrice } = useCurrency();
  const { t } = useLanguage();

  const [searchExpanded, setSearchExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<SearchPanelTab>('where');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [globeOpen, setGlobeOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsData, setTripsData] = useState<{ upcoming: Booking[]; past: Booking[]; cancelled: Booking[] } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const [draftSearch, setDraftSearch] = useState(filters.search);
  const [draftCheckIn, setDraftCheckIn] = useState(filters.checkIn);
  const [draftCheckOut, setDraftCheckOut] = useState(filters.checkOut);
  const [draftAdults, setDraftAdults] = useState(filters.adults);
  const [draftChildren, setDraftChildren] = useState(filters.children);
  const [draftInfants, setDraftInfants] = useState(filters.infants);
  const [draftPets, setDraftPets] = useState(filters.pets);

  const [destinations, setDestinations] = useState<DestinationSuggestion[]>([]);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftSearch(filters.search);
    setDraftCheckIn(filters.checkIn);
    setDraftCheckOut(filters.checkOut);
    setDraftAdults(filters.adults);
    setDraftChildren(filters.children);
    setDraftInfants(filters.infants);
    setDraftPets(filters.pets);
  }, [filters]);

  useEffect(() => {
    if (!searchExpanded) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.getDestinations(draftSearch, controller.signal);
        if (!controller.signal.aborted) setDestinations(res.destinations);
      } catch {
        // ignore transient or aborted requests
      }
    }, 140);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchExpanded, draftSearch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchExpanded(false);
        setProfileMenuOpen(false);
        setGlobeOpen(false);
        setTripsOpen(false);
        setHelpOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const openSearchAt = (tab: SearchPanelTab) => {
    setActiveTab(tab);
    setSearchExpanded(true);
    setProfileMenuOpen(false);
  };

  const commitSearch = () => {
    const trimmed = draftSearch.trim();
    const destinationChanged = trimmed !== filters.search;
    onApplySearch({
      search: trimmed,
      // Do not keep an old category restriction when the user searches for a new destination
      category: destinationChanged && trimmed ? '' : filters.category,
      checkIn: draftCheckIn,
      checkOut: draftCheckOut,
      adults: draftAdults,
      children: draftChildren,
      infants: draftInfants,
      pets: draftPets,
      page: 1,
    });
    setSearchExpanded(false);
  };

  const clearSearchDraft = () => {
    setDraftSearch('');
    setDraftCheckIn('');
    setDraftCheckOut('');
    setDraftAdults(0);
    setDraftChildren(0);
    setDraftInfants(0);
    setDraftPets(0);
  };

  const datePillLabel = filters.checkIn
    ? formatShortDateRange(filters.checkIn, filters.checkOut)
    : t('anyWeek');

  const guestPillLabel = formatGuestSummary(
    filters.adults,
    filters.children,
    filters.infants,
    filters.pets,
    t('addGuests')
  );

  const openTripsDialog = () => {
    router.push('/trips');
  };

  const handleBecomeHostClick = () => {
    if (user && (user.role === 'host' || user.role === 'both')) {
      router.push('/host');
    } else {
      router.push('/host/onboarding');
    }
  };

  const GuestCounterRow = ({
    title,
    subtitle,
    value,
    min = 0,
    max = 16,
    onChange,
  }: {
    title: string;
    subtitle: string;
    value: number;
    min?: number;
    max?: number;
    onChange: (next: number) => void;
  }) => (
    <div className="flex items-center justify-between border-b border-[#EBEBEB] py-4 last:border-b-0">
      <div>
        <div className="text-[15px] font-semibold text-[#222222]">{title}</div>
        <div className="text-[13px] text-[#717171]">{subtitle}</div>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${title}`}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#B0B0B0] text-[#717171] transition hover:border-[#222222] hover:text-[#222222] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-5 text-center text-[14px] font-medium text-[#222222]">{value}</span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${title}`}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#B0B0B0] text-[#717171] transition hover:border-[#222222] hover:text-[#222222] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <header className={`${sticky ? 'sticky top-0 z-40' : 'relative z-40'} w-full border-b border-[#EBEBEB] bg-white`}>
        {/* Desktop Header */}
        <div className="hidden md:flex h-[80px] items-center justify-between px-[4.7%]">
          {/* Left: Logo */}
          <div className="flex flex-1 items-center">
            <button
              type="button"
              onClick={() => {
                setSearchExpanded(false);
                onResetAll();
              }}
              aria-label="Airbnb home"
              className="focus:outline-none"
            >
              <AirbnbLogo />
            </button>
          </div>

          {/* Center: Compact Search Pill */}
          <div className="flex items-center justify-center">
            {!searchExpanded ? (
              <div className="flex h-[48px] items-center rounded-full border border-[#DDDDDD] bg-white pl-5 pr-2 shadow-pill transition-shadow hover:shadow-pillHover">
                <button
                  type="button"
                  onClick={() => openSearchAt('where')}
                  className="pr-4 text-[14px] font-semibold text-[#222222] truncate max-w-[160px]"
                >
                  {filters.search || t('anywhere')}
                </button>
                <span className="h-6 w-px bg-[#DDDDDD]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => openSearchAt('checkin')}
                  className={`px-4 text-[14px] whitespace-nowrap ${
                    filters.checkIn ? 'font-semibold text-[#222222]' : 'font-semibold text-[#222222]'
                  }`}
                >
                  {datePillLabel}
                </button>
                <span className="h-6 w-px bg-[#DDDDDD]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => openSearchAt('who')}
                  className={`pl-4 pr-3 text-[14px] whitespace-nowrap ${
                    guestPillLabel === t('addGuests')
                      ? 'font-normal text-[#717171]'
                      : 'font-semibold text-[#222222]'
                  }`}
                >
                  {guestPillLabel}
                </button>
                <button
                  type="button"
                  onClick={() => openSearchAt('where')}
                  aria-label="Open search"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF385C] text-white transition hover:bg-[#E31C5F]"
                >
                  <Search className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-6 text-[15px] font-medium text-[#222222]">
                <span className="border-b-2 border-[#222222] pb-2 font-semibold">{t('stays')}</span>
                <button
                  type="button"
                  onClick={() => setSearchExpanded(false)}
                  className="pb-2 text-[#717171] hover:text-[#222222] transition"
                >
                  {t('closeSearch')}
                </button>
              </div>
            )}
          </div>

          {/* Right: Hosting, Globe, Profile Dropdown */}
          <div className="flex flex-1 items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleBecomeHostClick}
              className="rounded-full px-3.5 py-2.5 text-[14px] font-semibold text-[#222222] hover:bg-[#F7F7F7] transition whitespace-nowrap"
            >
              {user && (user.role === 'host' || user.role === 'both')
                ? t('switchHosting')
                : t('becomeHost')}
            </button>

            <button
              type="button"
              onClick={() => setGlobeOpen(true)}
              aria-label="Language and currency"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#222222] hover:bg-[#F7F7F7] transition"
            >
              <Globe className="h-[18px] w-[18px]" />
            </button>

            <div className="relative ml-1" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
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

              {profileMenuOpen && (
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
                          setProfileMenuOpen(false);
                          setAuthModalOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                      >
                        {t('logIn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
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
                      setProfileMenuOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Users className="h-4 w-4 text-[#717171]" />
                    <span>
                      {t('switchDemoUser')} ({demoUsers.length})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      router.push('/wishlists');
                    }}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Heart
                        className={`h-4 w-4 ${
                          wishlistOnly ? 'fill-[#FF385C] text-[#FF385C]' : 'text-[#717171]'
                        }`}
                      />
                      <span>{t('wishlists')}</span>
                    </span>
                    {wishlistOnly && (
                      <span className="text-[11px] font-semibold text-[#FF385C]">Active</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openTripsDialog();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Briefcase className="h-4 w-4 text-[#717171]" />
                    <span>{t('trips')}</span>
                  </button>

                  <div className="my-1 border-t border-[#EBEBEB]" />

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setGlobeOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Globe className="h-4 w-4 text-[#717171]" />
                    <span>{t('languageAndCurrency')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleBecomeHostClick();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <Home className="h-4 w-4 text-[#717171]" />
                    <span>{t('airbnbYourHome')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setHelpOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    <HelpCircle className="h-4 w-4 text-[#717171]" />
                    <span>{t('helpCenter')}</span>
                  </button>

                  {user && (
                    <>
                      <div className="my-1 border-t border-[#EBEBEB]" />
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileMenuOpen(false);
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

        {/* Mobile Header (390px - 767px) */}
        <div className="flex md:hidden items-center gap-2.5 px-4 py-3">
          <button
            type="button"
            onClick={() => openSearchAt('where')}
            className="flex flex-1 items-center gap-3 rounded-full border border-[#EBEBEB] bg-white px-4 py-2.5 shadow-[0_3px_10px_rgba(0,0,0,0.08)] text-left"
          >
            <Search className="h-4 w-4 shrink-0 text-[#222222]" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-[#222222]">
                {filters.search || t('startYourSearch')}
              </div>
              <div className="truncate text-[12px] text-[#717171]">
                {datePillLabel} · {guestPillLabel}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFilters}
            aria-label="Open filters"
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DDDDDD] bg-white"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#222222]" />
            {activeFilterCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#222222] text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Expanded Desktop/Mobile Search Panel */}
        {searchExpanded && (
          <div
            data-testid="search-expanded-panel"
            className="relative z-40 max-h-[calc(100vh-76px)] overflow-y-auto md:max-h-none md:overflow-visible border-t border-[#EBEBEB] bg-white px-4 pb-6 pt-3 md:px-[4.7%]"
          >
            <div className="mx-auto max-w-[850px]">
              {/* 4-segment Search Pill */}
              <div className="flex flex-col md:flex-row md:items-center rounded-3xl md:rounded-full border border-[#DDDDDD] bg-[#F7F7F7] p-1.5 md:p-0 shadow-sm">
                {/* Where */}
                <div
                  onClick={() => setActiveTab('where')}
                  className={`flex-1 cursor-pointer rounded-full px-6 py-3 transition ${
                    activeTab === 'where' ? 'bg-white shadow-pill' : 'hover:bg-[#EBEBEB]/60'
                  }`}
                >
                  <label htmlFor="search-where-input" className="block text-[12px] font-bold text-[#222222]">
                    {t('where')}
                  </label>
                  <input
                    id="search-where-input"
                    type="text"
                    value={draftSearch}
                    onChange={(e) => {
                      setDraftSearch(e.target.value);
                      setActiveTab('where');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitSearch();
                      }
                    }}
                    placeholder={t('wherePlaceholder')}
                    className="w-full bg-transparent text-[14px] text-[#222222] placeholder-[#717171] focus:outline-none"
                  />
                </div>

                {/* Check in */}
                <button
                  type="button"
                  onClick={() => setActiveTab('checkin')}
                  className={`rounded-full px-5 py-3 text-left transition ${
                    activeTab === 'checkin' ? 'bg-white shadow-pill' : 'hover:bg-[#EBEBEB]/60'
                  }`}
                >
                  <div className="text-[12px] font-bold text-[#222222]">{t('checkIn')}</div>
                  <div
                    className={`text-[14px] whitespace-nowrap ${
                      draftCheckIn ? 'font-medium text-[#222222]' : 'text-[#717171]'
                    }`}
                  >
                    {draftCheckIn ? formatSingleShortDate(draftCheckIn) : t('addDates')}
                  </div>
                </button>

                {/* Check out */}
                <button
                  type="button"
                  onClick={() => setActiveTab('checkout')}
                  className={`rounded-full px-5 py-3 text-left transition ${
                    activeTab === 'checkout' ? 'bg-white shadow-pill' : 'hover:bg-[#EBEBEB]/60'
                  }`}
                >
                  <div className="text-[12px] font-bold text-[#222222]">{t('checkOut')}</div>
                  <div
                    className={`text-[14px] whitespace-nowrap ${
                      draftCheckOut ? 'font-medium text-[#222222]' : 'text-[#717171]'
                    }`}
                  >
                    {draftCheckOut ? formatSingleShortDate(draftCheckOut) : t('addDates')}
                  </div>
                </button>

                {/* Who + Search CTA */}
                <div
                  className={`flex items-center justify-between gap-3 rounded-full pl-5 pr-2 py-2 transition ${
                    activeTab === 'who' ? 'bg-white shadow-pill' : 'hover:bg-[#EBEBEB]/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('who')}
                    className="text-left"
                  >
                    <div className="text-[12px] font-bold text-[#222222]">{t('who')}</div>
                    <div className="text-[14px] text-[#717171] whitespace-nowrap">
                      {formatGuestSummary(draftAdults, draftChildren, draftInfants, draftPets, t('addGuests'))}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={commitSearch}
                    className="flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-5 text-[15px] font-semibold text-white shadow-sm hover:opacity-95 transition"
                  >
                    <Search className="h-4 w-4 stroke-[2.5]" />
                    <span>{t('search')}</span>
                  </button>
                </div>
              </div>

              {/* Popover Body */}
              <div className="mt-3 rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-[0_8px_28px_rgba(0,0,0,0.14)]">
                {activeTab === 'where' && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#717171]">
                        {t('suggestedDestinations')}
                      </span>
                      {(draftSearch || draftCheckIn || draftAdults > 0) && (
                        <button
                          type="button"
                          onClick={clearSearchDraft}
                          className="text-xs font-semibold text-[#222222] underline"
                        >
                          {t('clearAll')}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[280px] overflow-y-auto">
                      {destinations.slice(0, 10).map((dest) => (
                        <button
                          key={dest.label}
                          type="button"
                          onClick={() => {
                            setDraftSearch(dest.city);
                            setActiveTab('checkin');
                          }}
                          className="flex items-center gap-3 rounded-xl p-2.5 text-left hover:bg-[#F7F7F7] transition"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0F0F0]">
                            <MapPin className="h-4 w-4 text-[#222222]" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#222222]">
                              {dest.label}
                            </div>
                            <div className="text-xs text-[#717171]">
                              {dest.listingCount} {dest.listingCount === 1 ? 'stay' : 'stays'}
                            </div>
                          </div>
                        </button>
                      ))}
                      {destinations.length === 0 && (
                        <p className="col-span-2 py-4 text-sm text-[#717171]">
                          No matching destinations found in catalog. Try another city or country.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {(activeTab === 'checkin' || activeTab === 'checkout') && (
                  <DateRangeCalendar
                    checkIn={draftCheckIn}
                    checkOut={draftCheckOut}
                    onChange={(ci, co) => {
                      setDraftCheckIn(ci);
                      setDraftCheckOut(co);
                      if (ci && !co && activeTab === 'checkin') {
                        setActiveTab('checkout');
                      }
                    }}
                  />
                )}

                {activeTab === 'who' && (
                  <div className="mx-auto max-w-md">
                    <GuestCounterRow
                      title="Adults"
                      subtitle="Ages 13 or above"
                      value={draftAdults}
                      min={0}
                      max={16}
                      onChange={setDraftAdults}
                    />
                    <GuestCounterRow
                      title="Children"
                      subtitle="Ages 2–12 (counts toward capacity)"
                      value={draftChildren}
                      min={0}
                      max={10}
                      onChange={(val) => {
                        setDraftChildren(val);
                        if (val > 0 && draftAdults === 0) setDraftAdults(1);
                      }}
                    />
                    <GuestCounterRow
                      title="Infants"
                      subtitle="Under 2 (does not count toward capacity)"
                      value={draftInfants}
                      min={0}
                      max={5}
                      onChange={(val) => {
                        setDraftInfants(val);
                        if (val > 0 && draftAdults === 0) setDraftAdults(1);
                      }}
                    />
                    <GuestCounterRow
                      title="Pets"
                      subtitle="Bringing a pet? Filters pet-friendly stays"
                      value={draftPets}
                      min={0}
                      max={5}
                      onChange={(val) => {
                        setDraftPets(val);
                        if (val > 0 && draftAdults === 0) setDraftAdults(1);
                      }}
                    />
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-[#EBEBEB] pt-3">
                  <button
                    type="button"
                    onClick={clearSearchDraft}
                    className="text-sm font-semibold text-[#222222] underline"
                  >
                    {t('clearSearch')}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSearchExpanded(false)}
                      className="rounded-lg px-4 py-2 text-sm font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                    >
                      {t('cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={commitSearch}
                      className="rounded-lg bg-[#222222] px-5 py-2 text-sm font-semibold text-white hover:bg-black"
                    >
                      {t('apply')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Backdrop when search bar is expanded */}
      {searchExpanded && (
        <div
          data-testid="search-backdrop"
          className="fixed inset-0 z-30 bg-black/25"
          onClick={() => setSearchExpanded(false)}
          aria-hidden="true"
        />
      )}

      <LanguageCurrencyModal
        open={globeOpen}
        initialTab="language"
        onClose={() => setGlobeOpen(false)}
      />

      {tripsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Your trips"
          onClick={() => setTripsOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h2 className="text-base font-bold text-[#222222]">
                {t('trips')} {user ? `— ${user.name}` : ''}
              </h2>
              <button
                type="button"
                onClick={() => setTripsOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4 text-[#222222]" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {tripsLoading ? (
                <p className="text-xs text-[#717171]">Loading reservations from SQLite...</p>
              ) : !tripsData ||
                (tripsData.upcoming.length === 0 &&
                  tripsData.past.length === 0 &&
                  tripsData.cancelled.length === 0) ? (
                <p className="text-xs text-[#717171]">
                  No trips recorded for this account yet. Full booking checkout &amp; Trips
                  management arrive in Phase 3.
                </p>
              ) : (
                <>
                  {(['upcoming', 'past', 'cancelled'] as const).map((bucket) =>
                    tripsData[bucket].length > 0 ? (
                      <div key={bucket}>
                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#717171]">
                          {bucket} ({tripsData[bucket].length})
                        </h3>
                        <div className="space-y-2">
                          {tripsData[bucket].slice(0, 4).map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between rounded-xl border border-[#EBEBEB] p-3"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#222222]">
                                  {b.listingTitle}
                                </div>
                                <div className="text-xs text-[#717171]">
                                  {b.listingLocation} · {formatShortDateRange(b.checkIn, b.checkOut)}
                                </div>
                              </div>
                              <div className="shrink-0 pl-3 text-right font-semibold text-[#222222]">
                                {formatPrice(b.pricing.total)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Help Center"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h2 className="text-base font-bold text-[#222222]">{t('helpCenter')}</h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4 text-[#222222]" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#717171]">
              <p>
                <strong className="text-[#222222]">Educational Airbnb Clone:</strong> Powered by
                Next.js 14, Tailwind CSS, FastAPI, SQLAlchemy, and SQLite (`188` persisted listings).
              </p>
              <p>
                <strong className="text-[#222222]">Search &amp; Filters:</strong> Search cities,
                states, or countries (including aliases like Bangalore/Bengaluru or Bombay/Mumbai),
                filter by dates, guest counts, amenities, and explore OpenStreetMap pins.
              </p>
              <p>
                <strong className="text-[#222222]">Demo Accounts &amp; Currencies:</strong> Switch
                between travelers and hosts in the account menu and toggle USD, INR, EUR, or GBP in
                Language &amp; Currency.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
