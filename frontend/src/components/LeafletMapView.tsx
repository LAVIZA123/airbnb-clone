'use client';

import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet';
import { Heart, LocateFixed, MapPinOff, Star, X } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatShortDateRange } from '@/lib/format';
import type { Listing } from '@/types/api';
import { PropertyImage } from './PropertyImage';

interface LeafletMapViewProps {
  listings: Listing[];
  selected: Listing | null;
  searchCheckIn?: string;
  searchCheckOut?: string;
  onSelect: (listing: Listing | null) => void;
  onOpenListing: (listing: Listing) => void;
  onToggleWishlist: (listingId: string) => void;
}

function computeInitialView(listings: Listing[]): { center: [number, number]; zoom: number } {
  if (listings.length === 0) return { center: [25, 10], zoom: 2 };
  if (listings.length === 1) return { center: [listings[0].lat, listings[0].lng], zoom: 12 };
  const lats = listings.map((l) => l.lat);
  const lngs = listings.map((l) => l.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const center: [number, number] = [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
  const span = Math.max(maxLat - minLat, maxLng - minLng);
  const zoom =
    span < 0.08 ? 12 : span < 0.35 ? 11 : span < 1.2 ? 9 : span < 4 ? 7 : span < 18 ? 5 : span < 42 ? 4 : 2;
  return { center, zoom };
}

interface ClusterItem {
  key: string;
  lat: number;
  lng: number;
  items: Listing[];
}

function createPriceDivIcon(label: string, isSelected: boolean, isCluster = false): L.DivIcon {
  const bg = isSelected ? '#222222' : '#FFFFFF';
  const color = isSelected ? '#FFFFFF' : '#222222';
  const border = isSelected ? '#222222' : 'rgba(0,0,0,0.14)';
  const fontSize = isCluster ? '12px' : '13px';

  return L.divIcon({
    className: 'airbnb-map-marker-wrapper',
    iconSize: [76, 30],
    iconAnchor: [38, 15],
    html: `<div style="width:76px;height:30px;display:flex;align-items:center;justify-content:center;"><span style="display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;background:${bg};color:${color};border:1px solid ${border};border-radius:9999px;padding:4px 10px;font-weight:700;font-size:${fontSize};box-shadow:0 2px 8px rgba(0,0,0,0.18);cursor:pointer;${isSelected ? 'transform:scale(1.1);' : ''}">${label}</span></div>`,
  });
}

function MapMarkersAndBounds({
  listings,
  selected,
  fitTrigger,
  onSelect,
}: {
  listings: Listing[];
  selected: Listing | null;
  fitTrigger: number;
  onSelect: (listing: Listing) => void;
}) {
  const { formatPrice } = useCurrency();
  const map = useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
    },
  });
  const [zoom, setZoom] = useState(() => map.getZoom());

  useEffect(() => {
    if (listings.length === 0) return;

    const applyFit = () => {
      map.invalidateSize({ animate: false });
      if (listings.length === 1) {
        map.setView([listings[0].lat, listings[0].lng], 12, { animate: false });
      } else {
        const bounds = L.latLngBounds(listings.map((l) => [l.lat, l.lng] as [number, number]));
        map.fitBounds(bounds, { padding: [56, 56], maxZoom: 12, animate: false });
      }
      setZoom(map.getZoom());
    };

    applyFit();
    const timer = window.setTimeout(applyFit, 80);
    return () => window.clearTimeout(timer);
  }, [listings, map, fitTrigger]);

  useEffect(() => {
    return () => {
      try {
        map.stop();
      } catch {
        // ignore if already destroyed
      }
    };
  }, [map]);

  const clusters = useMemo<ClusterItem[]>(() => {
    // At coarse zoom (>10 items), group dense areas into "N stays" clusters; at close zoom or small result sets, spiderfy colliding pins so every stay is individually clickable
    if (zoom >= 10 || listings.length <= 10) {
      const placed: Array<{ px: number; py: number; item: Listing; lat: number; lng: number }> = [];
      for (const item of listings) {
        const basePt = map.project([item.lat, item.lng], zoom);
        let px = basePt.x;
        let py = basePt.y;
        let ringStep = 0;
        while (
          placed.some(
            (other) => Math.abs(other.px - px) < 76 && Math.abs(other.py - py) < 32
          ) &&
          ringStep < 24
        ) {
          ringStep += 1;
          const angle = ringStep * 0.95;
          const radius = 38 + Math.floor(ringStep / 6) * 26;
          px = basePt.x + Math.cos(angle) * radius;
          py = basePt.y + Math.sin(angle) * radius;
        }
        const resolved = ringStep === 0 ? L.latLng(item.lat, item.lng) : map.unproject(L.point(px, py), zoom);
        placed.push({ px, py, item, lat: resolved.lat, lng: resolved.lng });
      }
      return placed.map((p) => ({
        key: `${p.item.id}-${zoom}`,
        lat: p.lat,
        lng: p.lng,
        items: [p.item],
      }));
    }

    const cellW = 78;
    const cellH = 38;
    const buckets = new Map<string, Listing[]>();
    for (const item of listings) {
      const pt = map.project([item.lat, item.lng], zoom);
      const gx = Math.floor(pt.x / cellW);
      const gy = Math.floor(pt.y / cellH);
      const key = `${gx}_${gy}`;
      const list = buckets.get(key) ?? [];
      list.push(item);
      buckets.set(key, list);
    }

    return Array.from(buckets.entries()).map(([key, items]) => {
      const avgLat = items.reduce((s, x) => s + x.lat, 0) / items.length;
      const avgLng = items.reduce((s, x) => s + x.lng, 0) / items.length;
      return { key, lat: avgLat, lng: avgLng, items };
    });
  }, [listings, zoom, map]);

  const handleMarkerSelect = (item: Listing, latOverride?: number, lngOverride?: number) => {
    onSelect(item);
    // Pan up slightly if marker sits behind the bottom preview card zone
    const containerPoint = map.latLngToContainerPoint([
      latOverride ?? item.lat,
      lngOverride ?? item.lng,
    ]);
    const size = map.getSize();
    if (containerPoint.y > size.y * 0.56) {
      map.panBy([0, Math.round(containerPoint.y - size.y * 0.45)], { animate: false });
    }
  };

  return (
    <>
      {clusters.map((cluster) => {
        if (cluster.items.length === 1) {
          const item = cluster.items[0];
          const isSelected = selected?.id === item.id;
          return (
            <Marker
              key={cluster.key}
              position={[cluster.lat, cluster.lng]}
              icon={createPriceDivIcon(formatPrice(item.nightlyPrice), isSelected)}
              zIndexOffset={isSelected ? 1000 : 10}
              eventHandlers={{
                click: () => handleMarkerSelect(item, cluster.lat, cluster.lng),
              }}
            />
          );
        }

        const containsSelected = Boolean(
          selected && cluster.items.some((i) => i.id === selected.id)
        );
        return (
          <Marker
            key={`cluster-${cluster.key}-${zoom}`}
            position={[cluster.lat, cluster.lng]}
            icon={createPriceDivIcon(`${cluster.items.length} stays`, containsSelected, true)}
            zIndexOffset={containsSelected ? 900 : 5}
            eventHandlers={{
              click: () => {
                const bounds = L.latLngBounds(
                  cluster.items.map((i) => [i.lat, i.lng] as [number, number])
                );
                map.fitBounds(bounds, { padding: [56, 56], maxZoom: 12, animate: false });
              },
            }}
          />
        );
      })}
    </>
  );
}

export default function LeafletMapView({
  listings,
  selected,
  searchCheckIn,
  searchCheckOut,
  onSelect,
  onOpenListing,
  onToggleWishlist,
}: LeafletMapViewProps) {
  const { formatPrice } = useCurrency();
  const { t } = useLanguage();
  const [tileErrorCount, setTileErrorCount] = useState(0);
  const [fitTrigger, setFitTrigger] = useState(0);
  const initialView = useMemo(() => computeInitialView(listings), [listings]);

  return (
    <div className="relative h-full w-full bg-[#E5EEF3]">
      <MapContainer
        center={initialView.center}
        zoom={initialView.zoom}
        minZoom={2}
        maxZoom={18}
        zoomControl={false}
        zoomAnimation={false}
        fadeAnimation={false}
        markerZoomAnimation={false}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <ZoomControl position="topright" />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setTileErrorCount((c) => c + 1),
          }}
        />
        <MapMarkersAndBounds
          listings={listings}
          selected={selected}
          fitTrigger={fitTrigger}
          onSelect={onSelect}
        />
      </MapContainer>

      {listings.length > 0 && (
        <button
          type="button"
          onClick={() => setFitTrigger((c) => c + 1)}
          aria-label="Fit map to matching properties"
          className="absolute left-4 top-4 z-[450] inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#222222] shadow-md hover:bg-white transition"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>Recenter pins</span>
        </button>
      )}

      {tileErrorCount > 6 && (
        <div className="pointer-events-none absolute left-4 top-4 z-[450] flex items-center gap-2 rounded-xl border border-[#DDDDDD] bg-white/95 px-3.5 py-2 text-xs text-[#222222] shadow-md">
          <MapPinOff className="h-4 w-4 text-[#FF385C]" />
          <span>Map tiles unavailable offline — showing interactive coordinate pins.</span>
        </div>
      )}

      {selected && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[500] w-[336px] max-w-[92vw] overflow-hidden rounded-2xl bg-white shadow-modal">
          <div className="relative h-44 w-full bg-[#F0F0F0]">
            {selected.images[0] && (
              <div
                onClick={() => onOpenListing(selected)}
                className="h-full w-full cursor-pointer"
              >
                <PropertyImage
                  src={selected.images[0].url}
                  alt={selected.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => onSelect(null)}
              aria-label="Close property preview"
              className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#222222] shadow-sm hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleWishlist(selected.id)}
              aria-label={selected.isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full"
            >
              <Heart
                className={`h-5 w-5 stroke-[2] ${
                  selected.isWishlisted ? 'fill-[#FF385C] text-white' : 'fill-black/45 text-white'
                }`}
              />
            </button>
          </div>
          <div
            onClick={() => onOpenListing(selected)}
            className="cursor-pointer p-3.5 hover:bg-[#FAFAFA] transition"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="truncate text-sm font-semibold text-[#222222]">
                {selected.locationLabel}
              </div>
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-[#222222]">
                <Star className="h-3 w-3 fill-[#222222]" />
                {selected.reviewCount > 0 ? selected.rating.toFixed(2) : 'New'}
              </span>
            </div>
            <div className="truncate text-xs text-[#717171]">{selected.title}</div>
            <div className="text-[11px] text-[#717171]">
              {searchCheckIn && searchCheckOut
                ? formatShortDateRange(searchCheckIn, searchCheckOut)
                : formatShortDateRange(
                    selected.nextAvailableRange.checkIn,
                    selected.nextAvailableRange.checkOut
                  )}
            </div>
            <div className="mt-1 text-sm font-semibold text-[#222222]">
              {formatPrice(selected.nightlyPrice)}{' '}
              <span className="font-normal text-[#717171]">{t('night')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
