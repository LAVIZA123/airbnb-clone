'use client';

import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Map as MapIcon, SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { CategoryIcon } from './CategoryIcon';

const CATEGORIES = [
  'All stays',
  'Design',
  'Arctic',
  'Shared homes',
  'OMG!',
  'National parks',
  'A-frames',
  'Treehouses',
  'Beach',
  'Bed & breakfasts',
  'Domes',
  'Surfing',
  'Tiny homes',
  'Lakefront',
  'Castles',
  'Vineyards',
  'Countryside',
  'Luxe',
];

interface CategoryBarProps {
  selectedCategory: string;
  hasDestinationFilter?: boolean;
  onSelectCategory: (category: string) => void;
  onOpenFilters: () => void;
  onOpenMap?: () => void;
  activeFilterCount: number;
}

export function CategoryBar({
  selectedCategory,
  hasDestinationFilter = false,
  onSelectCategory,
  onOpenFilters,
  onOpenMap,
  activeFilterCount,
}: CategoryBarProps) {
  const { t, tCategory } = useLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);

  const handleScrollCheck = () => {
    if (!scrollRef.current) return;
    setCanScrollLeft(scrollRef.current.scrollLeft > 12);
  };

  const scrollByAmount = (delta: number) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="relative z-10 bg-white pt-3 pb-1 px-4 md:px-[4.7%] border-b border-[#EBEBEB]/70">
      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          {canScrollLeft && (
            <div className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 items-center bg-gradient-to-r from-white via-white to-transparent pr-4">
              <button
                type="button"
                onClick={() => scrollByAmount(-320)}
                aria-label="Scroll categories left"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DDDDDD] bg-white shadow-sm hover:scale-105 transition"
              >
                <ChevronLeft className="h-4 w-4 text-[#222222]" />
              </button>
            </div>
          )}

          <div
            ref={scrollRef}
            onScroll={handleScrollCheck}
            className="no-scrollbar flex items-center gap-7 md:gap-8 overflow-x-auto scroll-smooth pr-10"
          >
            {CATEGORIES.map((cat) => {
              const isAllStays = cat === 'All stays';
              const isSelected = isAllStays
                ? !selectedCategory && !hasDestinationFilter
                : selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(isAllStays ? '' : isSelected ? '' : cat)}
                  aria-pressed={isSelected}
                  className={`group flex shrink-0 flex-col items-center gap-2 pb-2.5 border-b-2 transition ${
                    isSelected
                      ? 'border-[#222222] text-[#222222]'
                      : 'border-transparent text-[#717171] hover:border-[#DDDDDD] hover:text-[#222222]'
                  }`}
                >
                  <CategoryIcon
                    name={cat}
                    className={`h-6 w-6 transition ${
                      isSelected
                        ? 'text-[#222222]'
                        : 'text-[#717171] group-hover:text-[#222222]'
                    }`}
                  />
                  <span
                    className={`whitespace-nowrap text-[12px] leading-4 ${
                      isSelected ? 'font-semibold text-[#222222]' : 'font-medium'
                    }`}
                  >
                    {tCategory(cat)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 items-center bg-gradient-to-l from-white via-white to-transparent pl-5">
            <button
              type="button"
              onClick={() => scrollByAmount(320)}
              aria-label="Scroll categories right"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DDDDDD] bg-white shadow-sm hover:scale-105 transition"
            >
              <ChevronRight className="h-4 w-4 text-[#222222]" />
            </button>
          </div>
        </div>

        <div className="hidden md:flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenFilters}
            className={`flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-[12px] font-semibold transition ${
              activeFilterCount > 0
                ? 'border-[#222222] bg-[#F7F7F7] text-[#222222]'
                : 'border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{t('filters')}</span>
            {activeFilterCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#222222] px-1 text-[10px] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DDDDDD] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#222222] hover:border-[#222222] transition"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>{t('showMap')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
