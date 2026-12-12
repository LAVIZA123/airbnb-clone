'use client';

import React, { useState } from 'react';
import { ChevronUp, Globe, X } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageCurrencyModal } from './LanguageCurrencyModal';

export function Footer() {
  const { currency, symbol } = useCurrency();
  const { languageLabel, t } = useLanguage();
  const [infoTopic, setInfoTopic] = useState<string | null>(null);
  const [langModalTab, setLangModalTab] = useState<'language' | 'currency' | null>(null);

  return (
    <>
      <footer className="hidden md:flex fixed inset-x-0 bottom-0 z-20 h-[48px] items-center justify-between border-t border-[#EBEBEB] bg-white px-[4.7%] text-[13px] text-[#222222]">
        <div className="flex items-center gap-2 whitespace-nowrap text-[#222222]">
          <span>© 2026 Airbnb Clone (Educational)</span>
          <span>·</span>
          {['Privacy', 'Terms', 'Sitemap', 'Destinations'].map((item, idx) => (
            <React.Fragment key={item}>
              {idx > 0 && <span className={idx >= 2 ? 'hidden lg:inline' : ''}>·</span>}
              <button
                type="button"
                onClick={() => setInfoTopic(item)}
                className={`hover:underline underline-offset-2 ${idx >= 2 ? 'hidden lg:inline' : ''}`}
              >
                {item}
              </button>
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-4 lg:gap-5 whitespace-nowrap font-semibold text-[#222222]">
          <button
            type="button"
            onClick={() => setLangModalTab('language')}
            className="flex items-center gap-1.5 hover:underline"
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span>{languageLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setLangModalTab('currency')}
            aria-label="Open currency selector"
            className="hover:underline"
          >
            {symbol} {currency}
          </button>
          <button
            type="button"
            onClick={() => setInfoTopic('Support & resources')}
            className="flex items-center gap-1 hover:underline"
          >
            <span>{t('supportResources')}</span>
            <ChevronUp className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </footer>

      <LanguageCurrencyModal
        open={langModalTab !== null}
        initialTab={langModalTab ?? 'language'}
        onClose={() => setLangModalTab(null)}
      />

      {infoTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setInfoTopic(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
              <h2 className="text-base font-bold text-[#222222]">{infoTopic}</h2>
              <button
                type="button"
                onClick={() => setInfoTopic(null)}
                aria-label="Close"
                className="rounded-full p-1.5 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4 text-[#222222]" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#717171]">
              This application is an educational Airbnb clone built with Next.js 14, TypeScript,
              Tailwind CSS, FastAPI, SQLAlchemy, and SQLite. Authentication and payment steps are
              demonstration-only.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
