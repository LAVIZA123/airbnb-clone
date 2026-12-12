import React, { Suspense } from 'react';
import { HomeClient } from '@/components/HomeClient';
import { ListingCardSkeleton } from '@/components/ListingCardSkeleton';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white px-4 md:px-[4.7%] pt-28">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-[22px] gap-y-9">
            {Array.from({ length: 8 }).map((_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <HomeClient />
    </Suspense>
  );
}
