'use client';

import React, { useEffect, useState } from 'react';
import { Play, Sparkles, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PropertyImage } from './PropertyImage';

export function PromoBanner() {
  const { t } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  return (
    <>
      <div className="hidden md:flex h-[60px] w-full items-center justify-between lg:justify-center bg-[#F7F7F7] border-b border-[#EBEBEB] px-[4.7%] relative">
        <p className="text-[16px] lg:text-[17px] font-semibold tracking-[-0.01em] text-[#222222]">
          {t('promoTitle')}
        </p>

        <div className="lg:absolute lg:right-[4.7%] flex items-center gap-4 text-[13px] font-medium text-[#222222]">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
          >
            <span className="relative h-7 w-11 overflow-hidden rounded-[4px] bg-[#222222] shrink-0">
              <PropertyImage
                src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=240&q=75"
                alt="Architectural release preview"
                priority
                showSkeleton={false}
                className="h-full w-full object-cover opacity-85"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                <Play className="h-3 w-3 fill-white text-white" />
              </span>
            </span>
            <span>{t('promoPlay')}</span>
          </button>

          <span className="h-4 w-px bg-[#DDDDDD]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="hover:underline underline-offset-4"
          >
            {t('promoLearnMore')}
          </button>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Introducing the new Airbnb release"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-full p-2 hover:bg-[#F7F7F7] transition"
            >
              <X className="h-4 w-4 text-[#222222]" />
            </button>

            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FF385C]">
              <Sparkles className="h-4 w-4" />
              <span>Educational Clone Release</span>
            </div>
            <h2 className="mt-2 text-2xl font-semibold text-[#222222]">
              Designed for effortless discovery
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#717171]">
              Explore 30 curated architectural stays backed by FastAPI, SQLAlchemy, and SQLite. Filter
              by design categories, availability dates, rooms & beds, normalized amenities, and guest
              capacity in real time.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg bg-[#222222] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black transition"
              >
                Start exploring
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
