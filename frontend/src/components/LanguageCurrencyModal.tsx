'use client';

import React, { useEffect, useState } from 'react';
import { Check, Globe, ShieldAlert, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  CURRENCY_META,
  MOCK_EXCHANGE_RATES,
  type SupportedCurrency,
} from '@/lib/format';
import type { RegionCode, SupportedLanguage } from '@/lib/i18n';

interface LanguageCurrencyModalProps {
  open: boolean;
  initialTab?: 'language' | 'currency';
  onClose: () => void;
}

const LANGUAGE_OPTIONS: Array<{
  lang: SupportedLanguage;
  region: RegionCode;
  title: string;
  subtitle: string;
}> = [
  {
    lang: 'en',
    region: 'IN',
    title: 'English',
    subtitle: 'India',
  },
  {
    lang: 'en',
    region: 'US',
    title: 'English',
    subtitle: 'United States',
  },
  {
    lang: 'hi',
    region: 'IN',
    title: 'हिन्दी (Hindi)',
    subtitle: 'भारत (India)',
  },
];

const CURRENCY_OPTIONS: SupportedCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

export function LanguageCurrencyModal({
  open,
  initialTab = 'language',
  onClose,
}: LanguageCurrencyModalProps) {
  const { currency, setCurrency } = useCurrency();
  const { language, region, setLanguageAndRegion } = useLanguage();
  const [tab, setTab] = useState<'language' | 'currency'>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Language and currency settings"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with close & Airbnb-style underlined tabs */}
        <div className="sticky top-0 z-10 border-b border-[#EBEBEB] bg-white px-6 pt-4">
          <div className="flex items-center justify-between pb-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-1.5 hover:bg-[#F7F7F7] transition"
            >
              <X className="h-4 w-4 text-[#222222]" />
            </button>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#222222]">
              <Globe className="h-4 w-4 text-[#717171]" />
              <span>Language &amp; Currency</span>
            </div>
            <div className="w-7" />
          </div>

          <div className="flex gap-6">
            <button
              type="button"
              onClick={() => setTab('language')}
              className={`border-b-2 pb-3 text-sm font-semibold transition ${
                tab === 'language'
                  ? 'border-[#222222] text-[#222222]'
                  : 'border-transparent text-[#717171] hover:text-[#222222]'
              }`}
            >
              Language and region
            </button>
            <button
              type="button"
              onClick={() => setTab('currency')}
              className={`border-b-2 pb-3 text-sm font-semibold transition ${
                tab === 'currency'
                  ? 'border-[#222222] text-[#222222]'
                  : 'border-transparent text-[#717171] hover:text-[#222222]'
              }`}
            >
              Currency
            </button>
          </div>
        </div>

        <div className="p-6">
          {tab === 'language' ? (
            <div>
              <h3 className="text-lg font-semibold text-[#222222]">
                Choose a language and region
              </h3>
              <p className="mt-1 text-xs text-[#717171]">
                UI labels and categories update immediately and persist across browser refreshes.
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = language === opt.lang && region === opt.region;
                  return (
                    <button
                      key={`${opt.lang}-${opt.region}`}
                      type="button"
                      onClick={() => {
                        setLanguageAndRegion(opt.lang, opt.region);
                        toast.success(
                          opt.lang === 'hi'
                            ? 'भाषा हिन्दी (भारत) पर सेट की गई'
                            : `Language set to ${opt.title} (${opt.subtitle})`
                        );
                      }}
                      className={`flex items-start justify-between rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#222222] bg-[#F7F7F7]'
                          : 'border-[#DDDDDD] hover:border-[#222222]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#222222]">{opt.title}</div>
                        <div className="text-xs text-[#717171]">{opt.subtitle}</div>
                      </div>
                      {active && <Check className="mt-0.5 h-4 w-4 text-[#222222]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <h3 className="text-lg font-semibold text-[#222222]">Choose a currency</h3>
              <p className="mt-1 text-xs text-[#717171]">
                Authoritative pricing and bookings are processed in USD cents on the FastAPI backend.
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CURRENCY_OPTIONS.map((code) => {
                  const meta = CURRENCY_META[code];
                  const rate = MOCK_EXCHANGE_RATES[code];
                  const active = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setCurrency(code);
                        toast.success(
                          code === 'USD'
                            ? 'Display currency set to USD ($)'
                            : `Display currency set to ${code} (${meta.symbol}) · 1 USD = ${meta.symbol}${rate}`
                        );
                      }}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#222222] bg-[#F7F7F7]'
                          : 'border-[#DDDDDD] hover:border-[#222222]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#222222]">{meta.name}</div>
                        <div className="text-xs text-[#717171]">
                          {code} – {meta.symbol} ·{' '}
                          {code === 'USD' ? 'Base backend currency' : `1 USD = ${meta.symbol}${rate}`}
                        </div>
                      </div>
                      {active && <Check className="h-4 w-4 text-[#222222]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-3.5 text-xs text-[#717171]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FF385C]" />
            <p>
              <strong className="text-[#222222]">Demonstration Exchange Rates:</strong> Display
              totals convert using fixed educational rates (1 USD = ₹84 INR = €0.92 EUR = £0.79 GBP).
              Backend calculations and SQLite ledger values remain authoritative in USD cents.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
