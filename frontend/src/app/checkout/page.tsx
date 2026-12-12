import React, { Suspense } from 'react';
import { CheckoutClient } from '@/components/CheckoutClient';

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white p-8 text-center text-sm text-[#717171]">
          Loading checkout...
        </div>
      }
    >
      <CheckoutClient />
    </Suspense>
  );
}
