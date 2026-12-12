'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface DateRangeCalendarProps {
  checkIn: string;
  checkOut: string;
  onChange: (checkIn: string, checkOut: string) => void;
  unavailableDates?: Set<string>;
  showFlexOptions?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const FLEX_OPTIONS = ['Exact dates', '± 1 day', '± 2 days', '± 3 days', '± 7 days'];

function toIsoDate(year: number, monthZero: number, day: number): string {
  const m = String(monthZero + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function DateRangeCalendar({
  checkIn,
  checkOut,
  onChange,
  unavailableDates,
  showFlexOptions = true,
}: DateRangeCalendarProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const initialDate = useMemo(() => {
    if (checkIn) {
      const [y, m] = checkIn.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  }, [checkIn]);

  const [baseMonth, setBaseMonth] = useState(initialDate);
  const [hoverDate, setHoverDate] = useState<string>('');
  const [flexMode, setFlexMode] = useState<'dates' | 'flexible'>('dates');
  const [flexTolerance, setFlexTolerance] = useState('Exact dates');

  useEffect(() => {
    if (checkIn) {
      const [y, m] = checkIn.split('-').map(Number);
      if (y && m) {
        setBaseMonth({ year: y, month: m - 1 });
      }
    }
  }, [checkIn]);

  const secondMonth = useMemo(() => {
    const m = baseMonth.month + 1;
    return m > 11 ? { year: baseMonth.year + 1, month: 0 } : { year: baseMonth.year, month: m };
  }, [baseMonth]);

  const goPrev = () => {
    setBaseMonth((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNext = () => {
    setBaseMonth((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleDayClick = (iso: string) => {
    if (iso < todayIso || unavailableDates?.has(iso)) return;
    if (!checkIn || (checkIn && checkOut)) {
      onChange(iso, '');
      return;
    }
    if (iso <= checkIn) {
      onChange(iso, '');
      return;
    }
    onChange(checkIn, iso);
  };

  const applyQuickFlex = (nightsCount: number) => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 7);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + nightsCount);
    onChange(start.toISOString().slice(0, 10), end.toISOString().slice(0, 10));
  };

  const renderMonth = (year: number, month: number) => {
    const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<number | null> = [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];

    const previewEnd = !checkOut && checkIn && hoverDate > checkIn ? hoverDate : checkOut;

    return (
      <div className="w-full min-w-[260px]">
        <div className="mb-4 text-center text-[15px] font-semibold text-[#222222]">
          {MONTH_NAMES[month]} {year}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center text-[12px] font-medium text-[#717171]">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="h-10" />;
            const iso = toIsoDate(year, month, day);
            const isPast = iso < todayIso;
            const isBlocked = Boolean(unavailableDates?.has(iso));
            const disabled = isPast || isBlocked;
            const isStart = iso === checkIn;
            const isEnd = iso === checkOut;
            const isSelected = isStart || isEnd;
            const inRange = Boolean(
              checkIn && previewEnd && iso > checkIn && iso < previewEnd
            );

            return (
              <div
                key={iso}
                className={`relative flex h-10 items-center justify-center ${
                  inRange ? 'bg-[#F7F7F7]' : ''
                } ${isStart && previewEnd ? 'bg-gradient-to-r from-transparent via-[#F7F7F7] to-[#F7F7F7]' : ''} ${
                  isEnd && checkIn ? 'bg-gradient-to-l from-transparent via-[#F7F7F7] to-[#F7F7F7]' : ''
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onMouseEnter={() => !disabled && setHoverDate(iso)}
                  onMouseLeave={() => setHoverDate('')}
                  onClick={() => handleDayClick(iso)}
                  aria-label={`Select ${iso}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-medium transition ${
                    disabled
                      ? 'cursor-not-allowed text-[#CCCCCC] line-through'
                      : isSelected
                      ? 'bg-[#222222] font-semibold text-white'
                      : 'text-[#222222] hover:border hover:border-[#222222]'
                  }`}
                >
                  {day}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full">
      {showFlexOptions && (
        <div className="mb-5 flex justify-center">
          <div className="inline-flex rounded-full bg-[#EBEBEB] p-1">
            <button
              type="button"
              onClick={() => setFlexMode('dates')}
              className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                flexMode === 'dates' ? 'bg-white text-[#222222] shadow-sm' : 'text-[#222222]'
              }`}
            >
              Choose dates
            </button>
            <button
              type="button"
              onClick={() => setFlexMode('flexible')}
              className={`rounded-full px-5 py-1.5 text-sm font-semibold transition ${
                flexMode === 'flexible' ? 'bg-white text-[#222222] shadow-sm' : 'text-[#222222]'
              }`}
            >
              I&apos;m flexible
            </button>
          </div>
        </div>
      )}

      {flexMode === 'dates' ? (
        <div className="relative">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous month"
            className="absolute left-0 top-0 z-10 flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F7F7] transition"
          >
            <ChevronLeft className="h-4 w-4 text-[#222222]" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next month"
            className="absolute right-0 top-0 z-10 flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F7F7] transition"
          >
            <ChevronRight className="h-4 w-4 text-[#222222]" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {renderMonth(baseMonth.year, baseMonth.month)}
            <div className="hidden md:block">
              {renderMonth(secondMonth.year, secondMonth.month)}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-4 text-center">
          <p className="text-base font-semibold text-[#222222]">How long would you like to stay?</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {[
              { label: 'Weekend (2 nights)', nights: 2 },
              { label: 'Week (5 nights)', nights: 5 },
              { label: 'Two weeks (14 nights)', nights: 14 },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  applyQuickFlex(opt.nights);
                  setFlexMode('dates');
                }}
                className="rounded-full border border-[#DDDDDD] px-5 py-2.5 text-sm font-medium text-[#222222] hover:border-[#222222] transition"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showFlexOptions && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#EBEBEB] pt-4">
          {FLEX_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFlexTolerance(opt)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                flexTolerance === opt
                  ? 'border-[#222222] bg-[#F7F7F7] text-[#222222]'
                  : 'border-[#DDDDDD] text-[#222222] hover:border-[#222222]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
