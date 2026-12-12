import React from 'react';

interface AirbnbLogoProps {
  compact?: boolean;
}

export function AirbnbLogo({ compact = false }: AirbnbLogoProps) {
  return (
    <span className="inline-flex items-center gap-1.5 select-none">
      <svg
        viewBox="0 0 32 32"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-8 w-8 shrink-0 text-[#FF385C]"
        fill="currentColor"
      >
        <path d="M16 1.5c-2.6 0-4.7 1.8-6.4 5.2L4.2 17.5c-1.1 2.2-1.7 3.9-1.7 5.4 0 3.7 2.8 6.6 6.4 6.6 2.5 0 4.6-1.2 7.1-3.8 2.5 2.6 4.6 3.8 7.1 3.8 3.6 0 6.4-2.9 6.4-6.6 0-1.5-.6-3.2-1.7-5.4L22.4 6.7C20.7 3.3 18.6 1.5 16 1.5zm0 2.3c1.6 0 3.1 1.3 4.4 3.9l5.3 10.6c1 2 1.5 3.4 1.5 4.6 0 2.4-1.8 4.3-4.1 4.3-1.9 0-3.5-1-5.6-3.3 1.4-1.8 2.1-3.5 2.1-5.1 0-2.1-1.5-3.8-3.6-3.8s-3.6 1.7-3.6 3.8c0 1.6.7 3.3 2.1 5.1-2.1 2.3-3.7 3.3-5.6 3.3-2.3 0-4.1-1.9-4.1-4.3 0-1.2.5-2.6 1.5-4.6L11.6 7.7C12.9 5.1 14.4 3.8 16 3.8zm0 13.5c.8 0 1.4.7 1.4 1.6 0 1-.6 2.2-1.4 3.3-.8-1.1-1.4-2.3-1.4-3.3 0-.9.6-1.6 1.4-1.6z" />
      </svg>
      {!compact && (
        <span className="hidden lg:inline text-[21px] font-bold tracking-[-0.04em] text-[#FF385C]">
          airbnb
        </span>
      )}
    </span>
  );
}
