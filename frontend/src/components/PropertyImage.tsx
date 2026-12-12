'use client';

import React, { useEffect, useRef, useState } from 'react';

export const DEFAULT_PROPERTY_FALLBACK = '/images/property-fallback.svg';

interface PropertyImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallbackSrc?: string;
  priority?: boolean;
  showSkeleton?: boolean;
  timeoutMs?: number;
}

/**
 * Reliable image renderer with loading shimmer, browser-cache awareness,
 * automatic error recovery, and timeout safeguard to a local SVG fallback.
 */
export function PropertyImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  wrapperClassName = 'relative h-full w-full overflow-hidden bg-[#F3F3F3]',
  fallbackSrc = DEFAULT_PROPERTY_FALLBACK,
  priority = false,
  showSkeleton = true,
  timeoutMs = 8000,
}: PropertyImageProps) {
  const cleanSrc = src && src.trim().length > 0 ? src.trim() : fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState(cleanSrc);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setCurrentSrc(cleanSrc);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && el.getAttribute('src') === cleanSrc) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [cleanSrc]);

  useEffect(() => {
    if (loaded || currentSrc === fallbackSrc) return;
    const timer = window.setTimeout(() => {
      const el = imgRef.current;
      if (!el || !el.complete || el.naturalWidth === 0) {
        setCurrentSrc(fallbackSrc);
        setLoaded(true);
      }
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [currentSrc, fallbackSrc, loaded, timeoutMs]);

  const handleError = () => {
    if (currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    }
    setLoaded(true);
  };

  const handleLoad = () => {
    const el = imgRef.current;
    if (el && el.naturalWidth === 0 && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    }
    setLoaded(true);
  };

  return (
    <div className={wrapperClassName}>
      {showSkeleton && !loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-[#EFEFEF] via-[#F7F7F7] to-[#EFEFEF]"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={currentSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={handleLoad}
        onError={handleError}
        className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-90'}`}
      />
    </div>
  );
}
