import React from 'react';

export function ListingCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[20/19] w-full rounded-[12px] bg-[#EBEBEB]" />
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-4">
          <div className="h-4 w-3/5 rounded bg-[#EBEBEB]" />
          <div className="h-4 w-10 rounded bg-[#EBEBEB]" />
        </div>
        <div className="h-3.5 w-4/5 rounded bg-[#F0F0F0]" />
        <div className="h-3.5 w-1/3 rounded bg-[#F0F0F0]" />
        <div className="h-4 w-24 rounded bg-[#EBEBEB]" />
      </div>
    </div>
  );
}
