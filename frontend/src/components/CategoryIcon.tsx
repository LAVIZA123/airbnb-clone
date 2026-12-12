import React from 'react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'h-6 w-6' }: CategoryIconProps) {
  const key = name.toLowerCase();

  switch (key) {
    case 'all stays':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
        </svg>
      );
    case 'design':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 20h18" />
          <path d="M5 20V10l7-6 7 6v10" />
          <path d="M9 20v-6h6v6" />
          <path d="M12 4v6" />
        </svg>
      );
    case 'arctic':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
          <path d="M10 4l2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2" />
        </svg>
      );
    case 'shared homes':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
          <circle cx="9.5" cy="12" r="1.5" />
          <circle cx="14.5" cy="12" r="1.5" />
          <path d="M7 18c0-1.5 1.2-2.5 2.5-2.5S12 16.5 12 18M12 18c0-1.5 1.2-2.5 2.5-2.5S17 16.5 17 18" />
        </svg>
      );
    case 'omg!':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <ellipse cx="12" cy="12" rx="9" ry="3.5" />
          <path d="M7.5 10.2C8 7.5 9.8 6 12 6s4 1.5 4.5 4.2" />
          <path d="M6 15.5l-1 3M12 15.5v3.5M18 15.5l1 3" />
        </svg>
      );
    case 'national parks':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 20h18" />
          <path d="M4 20l5-10 4 7 3-5 4 8" />
          <path d="M17 6l-1.5 3h3L17 6z" />
        </svg>
      );
    case 'a-frames':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 20L12 3l9 17H3z" />
          <path d="M8.5 20L12 12l3.5 8" />
          <path d="M10 10h4" />
        </svg>
      );
    case 'treehouses':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 22v-7" />
          <path d="M9 22h6" />
          <path d="M6 15h12v-5l-6-4-6 4v5z" />
          <path d="M4 10c0-3 3-6 8-6s8 3 8 6" />
          <path d="M10 15v-3h4v3" />
        </svg>
      );
    case 'beach':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 11l-7 7" />
          <path d="M16.5 14.5C18.5 11.5 17.5 7 14 4.5 10.5 2 6 3 4 6l12.5 8.5z" />
          <path d="M2 20c2.5-1.2 5-1.2 7.5 0s5 1.2 7.5 0 3.5-1 5 0" />
        </svg>
      );
    case 'bed & breakfasts':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 10h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6z" />
          <path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2" />
          <path d="M7 7c0-1.2 1-1.8 1-3M11 7c0-1.2 1-1.8 1-3M14.5 7c0-1.2 1-1.8 1-3" />
        </svg>
      );
    case 'domes':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 19h18" />
          <path d="M4 19a8 8 0 0 1 16 0" />
          <path d="M12 11v8M7 13.5l5 5.5 5-5.5M5.5 16h13" />
        </svg>
      );
    case 'surfing':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M16.5 3.5c-4.5 1-8.5 5-9.5 9.5-.5 2.2 0 4.2 1.5 5.5 1.3 1.5 3.3 2 5.5 1.5 4.5-1 8.5-5 9.5-9.5.5-2.2 0-4.2-1.5-5.5-1.3-1.5-3.3-2-5.5-1.5z" />
          <path d="M8 16l8-8" />
          <path d="M2 21c2.5-1 4.5-1 7 0s4.5 1 7 0 3.5-1 6 0" />
        </svg>
      );
    case 'tiny homes':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 20h16" />
          <path d="M6 20V11l6-5 6 5v9" />
          <path d="M10 20v-4h4v4" />
          <path d="M15 7V4h2v5" />
        </svg>
      );
    case 'lakefront':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 13l5-5 4 4 3-3 4 4" />
          <path d="M2 17c2.5-1 5-1 7.5 0s5 1 7.5 0 3.5-1 5 0" />
          <path d="M3 20.5c2.2-.8 4.5-.8 6.8 0s4.5.8 6.8 0 3.2-.8 4.4 0" />
        </svg>
      );
    case 'castles':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 21V9h3V6h2v3h6V6h2v3h3v12H4z" />
          <path d="M10 21v-5a2 2 0 0 1 4 0v5" />
          <path d="M4 9V6h2v3M18 9V6h2v3" />
        </svg>
      );
    case 'vineyards':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="9" cy="9" r="2" />
          <circle cx="15" cy="9" r="2" />
          <circle cx="12" cy="13" r="2" />
          <circle cx="9" cy="17" r="2" />
          <circle cx="15" cy="17" r="2" />
          <path d="M12 7V3M12 4c2-1 4-1 5 0" />
        </svg>
      );
    case 'countryside':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M2 18c4-3 8-3 12 0s6 3 8 1" />
          <path d="M4 13l4-4 4 4v5H4v-5z" />
          <circle cx="17" cy="7" r="2" />
        </svg>
      );
    case 'luxe':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 18h18l-2-9-4.5 3.5L12 5l-2.5 7.5L5 9l-2 9z" />
          <path d="M4 21h16" />
        </svg>
      );
  }
}
