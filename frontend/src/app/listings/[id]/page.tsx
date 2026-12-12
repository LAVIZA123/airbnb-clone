import React, { Suspense } from 'react';
import { ListingDetailClient } from '@/components/ListingDetailClient';

export default function ListingDetailPage({ params }: { params: { id: string } }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white p-8 text-center text-sm text-[#717171]">
          Loading property details...
        </div>
      }
    >
      <ListingDetailClient listingId={params.id} />
    </Suspense>
  );
}
