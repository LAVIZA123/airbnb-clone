'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Home, MapPin, ShieldAlert, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCurrency } from '@/context/CurrencyContext';
import { ApiError, apiClient } from '@/lib/api';
import { AirbnbLogo } from './AirbnbLogo';
import { DemoAuthModal } from './DemoAuthModal';

const PROPERTY_TYPES = ['Villa', 'Apartment', 'Cabin', 'Heritage home', 'Cottage', 'A-frame', 'Treehouse', 'Houseboat', 'Loft', 'Dome'];
const CATEGORIES = ['Design', 'Luxe', 'Countryside', 'Beach', 'A-frames', 'Treehouses', 'Lakefront', 'National parks', 'Castles', 'Tiny homes', 'Arctic', 'Bed & breakfasts', 'Domes', 'OMG!', 'Shared homes', 'Surfing', 'Vineyards'];
const DEFAULT_IMAGES = [
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1758565811176-ccd94357a844?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1758565811272-e79917ca0adc?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1758448755969-8791367cf5c5?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1768413292488-221264f5f2fa?auto=format&fit=crop&w=800&q=80',
];

const CITY_PRESETS = [
  { city: 'Chandigarh', state: 'Chandigarh', country: 'India', address: 'Sector 10, Chandigarh', lat: 30.7515, lng: 76.7824 },
  { city: 'Jaipur', state: 'Rajasthan', country: 'India', address: 'Bani Park, Jaipur, Rajasthan', lat: 26.9255, lng: 75.7926 },
  { city: 'Goa', state: 'Goa', country: 'India', address: 'Assagao, North Goa', lat: 15.5961, lng: 73.7764 },
  { city: 'Mumbai', state: 'Maharashtra', country: 'India', address: 'Bandra West, Mumbai', lat: 19.0607, lng: 72.8295 },
  { city: 'London', state: 'England', country: 'United Kingdom', address: 'Kensington, London', lat: 51.4994, lng: -0.1932 },
  { city: 'Dubai', state: 'Dubai', country: 'UAE', address: 'Dubai Marina, Dubai', lat: 25.0805, lng: 55.1403 },
];

export function HostOnboardingClient() {
  const router = useRouter();
  const { user, demoUsers, switchUser, setAuthModalOpen } = useAuth();
  const { formatPrice } = useCurrency();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);

  const [roomType, setRoomType] = useState<'entire_home' | 'room' | 'shared_room'>('entire_home');
  const [propertyType, setPropertyType] = useState('Villa');
  const [category, setCategory] = useState('Design');
  const [extraCategories, setExtraCategories] = useState<string[]>(['Design']);

  const [city, setCity] = useState('Chandigarh');
  const [stateRegion, setStateRegion] = useState('Chandigarh');
  const [country, setCountry] = useState('India');
  const [address, setAddress] = useState('Sector 10, Chandigarh');
  const [lat, setLat] = useState(30.7515);
  const [lng, setLng] = useState(76.7824);

  const [maxGuests, setMaxGuests] = useState(4);
  const [bedrooms, setBedrooms] = useState(2);
  const [beds, setBeds] = useState(2);
  const [bathrooms, setBathrooms] = useState(2);
  const [minNights, setMinNights] = useState(1);
  const [allowsPets, setAllowsPets] = useState(true);
  const [allowsInfants, setAllowsInfants] = useState(true);

  const [availableAmenities, setAvailableAmenities] = useState<string[]>([
    'Wifi',
    'Kitchen',
    'Free parking on premises',
    'Air conditioning',
    'Dedicated workspace',
    'TV',
    'Patio',
    'Pool',
    'Self check-in',
    'Smoke alarm',
  ]);
  const [amenities, setAmenities] = useState<string[]>([
    'Wifi',
    'Kitchen',
    'Air conditioning',
    'Free parking on premises',
    'Dedicated workspace',
    'Patio',
    'Self check-in',
    'Smoke alarm',
  ]);
  const [imageUrls, setImageUrls] = useState<string[]>(DEFAULT_IMAGES);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [nightlyPrice, setNightlyPrice] = useState(120);
  const [cleaningFee, setCleaningFee] = useState(20);
  const [instantBook, setInstantBook] = useState(true);

  useEffect(() => {
    apiClient
      .getCatalogMeta()
      .then((m) => {
        if (m.amenities.length > 0) setAvailableAmenities(m.amenities);
      })
      .catch(() => {});
  }, []);

  const isHost = Boolean(user && (user.role === 'host' || user.role === 'both'));
  const hostAccounts = demoUsers.filter((u) => u.role === 'host' || u.role === 'both');

  const toggleAmenity = (name: string) => {
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const toggleCategory = (cat: string) => {
    setExtraCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat].slice(0, 5)
    );
  };

  const handlePublish = async () => {
    if (!isHost) {
      setAuthModalOpen(true);
      toast.info('Please switch to a Host demo account to publish your listing.');
      return;
    }
    if (title.trim().length < 5) {
      toast.error('Please enter a property title (at least 5 characters).');
      return;
    }
    if (description.trim().length < 20) {
      toast.error('Please enter a description (at least 20 characters).');
      return;
    }
    if (amenities.length === 0) {
      toast.error('Please select at least 1 amenity.');
      return;
    }
    const cleanImages = imageUrls
      .map((u, idx) => ({ url: u.trim(), caption: `${title.trim()} — view ${idx + 1}` }))
      .filter((img) => img.url.startsWith('http'));
    if (cleanImages.length === 0) {
      toast.error('Please provide at least one valid image URL.');
      return;
    }

    setSubmitting(true);
    try {
      const cats = Array.from(new Set([category, ...extraCategories]));
      const res = await apiClient.createHostListing({
        title: title.trim(),
        subtitle: subtitle.trim() || `${propertyType} in ${city}`,
        description: description.trim(),
        propertyType,
        roomType,
        category,
        categories: cats,
        city: city.trim(),
        state: stateRegion.trim(),
        country: country.trim(),
        address: address.trim(),
        lat: Number(lat),
        lng: Number(lng),
        nightlyPrice: Number(nightlyPrice),
        cleaningFee: Number(cleaningFee),
        maxGuests: Number(maxGuests),
        bedrooms: Number(bedrooms),
        beds: Number(beds),
        bathrooms: Number(bathrooms),
        amenities,
        highlights: ['Self check-in available', `Hosted in ${city.trim()}`],
        allowsPets,
        allowsInfants,
        instantBook,
        minNights: Number(minNights),
        maxNights: 30,
        images: cleanImages,
      });
      toast.success('Listing published! Now live in public search and maps.');
      router.push(`/listings/${res.listing.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepTitles: Record<1 | 2 | 3 | 4, string> = {
    1: 'What kind of space will guests have?',
    2: "Where's your place located?",
    3: 'Share space details, amenities, and photos',
    4: 'Set your price and publish your listing',
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Left Airbnb Gradient Panel */}
      <div className="lg:w-[42%] bg-gradient-to-br from-[#E61E4D] via-[#C61568] to-[#5B21B6] p-8 md:p-12 text-white flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Return to Airbnb Explore">
            <AirbnbLogo compact />
          </Link>
          <Link
            href={isHost ? '/host' : '/'}
            className="rounded-full border border-white/40 px-4 py-1.5 text-xs font-semibold hover:bg-white/15 transition"
          >
            Save &amp; exit
          </Link>
        </div>

        <div className="my-10 lg:my-0">
          <div className="text-xs font-semibold uppercase tracking-widest text-white/80">
            Step {step} of 4 · Host Onboarding
          </div>
          <h1 className="mt-3 text-3xl md:text-4xl font-bold leading-tight">
            {stepTitles[step]}
          </h1>
          <p className="mt-4 text-sm text-white/85 max-w-md">
            Create a genuine SQLite-backed listing in minutes. Published homes appear immediately in
            homepage search results, filters, and OpenStreetMap pins.
          </p>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-white/80">
          <Sparkles className="h-4 w-4" />
          <span>Educational Airbnb Host Studio · Role-protected API</span>
        </div>
      </div>

      {/* Right Interactive Wizard Form */}
      <div className="flex-1 flex flex-col justify-between">
        <div className="mx-auto w-full max-w-2xl p-6 md:p-12 space-y-6">
          {!isHost && (
            <div className="rounded-2xl border border-[#FFCDD2] bg-[#FFF5F5] p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-sm text-[#C13515]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong>Host permission required to publish:</strong>{' '}
                  {user
                    ? `${user.name} is currently a traveler-only demo account.`
                    : 'Please sign in with a Host demo account.'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {hostAccounts.map((ha) => (
                  <button
                    key={ha.id}
                    type="button"
                    onClick={() => void switchUser(ha.id)}
                    className="rounded-full border border-[#222222] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#222222] hover:bg-[#F7F7F7]"
                  >
                    Switch to {ha.name} ({ha.role === 'both' ? 'Host & Guest' : 'Host'})
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-[#222222]">Space type</h2>
                <div className="mt-3 space-y-2.5">
                  {(
                    [
                      ['entire_home', 'An entire place', 'Guests have the whole place to themselves'],
                      ['room', 'A private room', 'Guests have their own room plus shared spaces'],
                      ['shared_room', 'A shared room', 'Guests sleep in a shared room or common area'],
                    ] as const
                  ).map(([val, label, sub]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRoomType(val)}
                      className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                        roomType === val
                          ? 'border-2 border-[#222222] bg-[#F7F7F7]'
                          : 'border-[#DDDDDD] hover:border-[#222222]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#222222]">{label}</div>
                        <div className="text-xs text-[#717171]">{sub}</div>
                      </div>
                      <Home className="h-5 w-5 text-[#222222]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#222222] mb-1.5">
                    Property type
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="w-full rounded-xl border border-[#B0B0B0] bg-white px-3.5 py-2.5 text-sm"
                  >
                    {PROPERTY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#222222] mb-1.5">
                    Primary category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#B0B0B0] bg-white px-3.5 py-2.5 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#222222] mb-2">
                  Additional category tags (optional)
                </div>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.slice(0, 12).map((c) => {
                    const active = extraCategories.includes(c) || c === category;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleCategory(c)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-[#222222] bg-[#222222] text-white'
                            : 'border-[#DDDDDD] text-[#222222] hover:border-[#222222]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold text-[#717171] uppercase mb-2">
                  Quick city coordinate presets
                </div>
                <div className="flex flex-wrap gap-2">
                  {CITY_PRESETS.map((preset) => (
                    <button
                      key={preset.city}
                      type="button"
                      onClick={() => {
                        setCity(preset.city);
                        setStateRegion(preset.state);
                        setCountry(preset.country);
                        setAddress(preset.address);
                        setLat(preset.lat);
                        setLng(preset.lng);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] px-3 py-1 text-xs font-medium hover:border-[#222222]"
                    >
                      <MapPin className="h-3 w-3 text-[#FF385C]" />
                      <span>{preset.city}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">State / Region</label>
                  <input
                    value={stateRegion}
                    onChange={(e) => setStateRegion(e.target.value)}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Country</label>
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Street / Locality Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  ['Guests', maxGuests, setMaxGuests, 1],
                  ['Bedrooms', bedrooms, setBedrooms, 0],
                  ['Beds', beds, setBeds, 1],
                  ['Baths', bathrooms, setBathrooms, 1],
                  ['Min nights', minNights, setMinNights, 1],
                ].map(([label, val, setter, min]) => (
                  <div key={String(label)}>
                    <label className="block text-xs font-bold mb-1">{String(label)}</label>
                    <input
                      type="number"
                      min={Number(min)}
                      value={Number(val)}
                      onChange={(e) =>
                        (setter as React.Dispatch<React.SetStateAction<number>>)(
                          Math.max(Number(min), Number(e.target.value) || Number(min))
                        )
                      }
                      className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowsPets}
                    onChange={(e) => setAllowsPets(e.target.checked)}
                    className="h-4 w-4 accent-[#222222]"
                  />
                  <span>Pets allowed</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowsInfants}
                    onChange={(e) => setAllowsInfants(e.target.checked)}
                    className="h-4 w-4 accent-[#222222]"
                  />
                  <span>Infants allowed</span>
                </label>
              </div>

              <div>
                <div className="text-xs font-bold mb-2">
                  Amenities ({amenities.length} selected)
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {availableAmenities.map((am) => {
                    const active = amenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() => toggleAmenity(am)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium ${
                          active
                            ? 'border-[#222222] bg-[#222222] text-white'
                            : 'border-[#DDDDDD] text-[#222222]'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{am}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold mb-2">Property Image URLs (first is cover)</div>
                <div className="space-y-2">
                  {imageUrls.map((url, idx) => (
                    <input
                      key={idx}
                      value={url}
                      onChange={(e) =>
                        setImageUrls((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`Photo URL ${idx + 1}`}
                      className="w-full rounded-xl border border-[#B0B0B0] px-3 py-2 text-xs"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold mb-1">Listing title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Sunlit Sector 9 Courtyard Villa in Chandigarh"
                  className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Short subtitle</label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g., Private terrace garden near Sukhna Lake"
                  className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Description (min 20 chars)</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the architecture, views, neighborhood, and guest experience..."
                  className="w-full rounded-xl border border-[#B0B0B0] p-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Nightly price in USD (Displayed: {formatPrice(nightlyPrice)})
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={nightlyPrice}
                    onChange={(e) => setNightlyPrice(Math.max(10, Number(e.target.value) || 10))}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Cleaning fee in USD (Displayed: {formatPrice(cleaningFee)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cleaningFee}
                    onChange={(e) => setCleaningFee(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-[#B0B0B0] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={instantBook}
                  onChange={(e) => setInstantBook(e.target.checked)}
                  className="h-4 w-4 accent-[#222222]"
                />
                <span>Enable Instant Book</span>
              </label>
            </div>
          )}
        </div>

        {/* Sticky Wizard Footer */}
        <div className="border-t border-[#EBEBEB] bg-white px-6 md:px-12 py-4 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
            className="text-sm font-semibold text-[#222222] underline disabled:opacity-30"
          >
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3 | 4))}
              className="rounded-xl bg-[#222222] px-6 py-2.5 text-sm font-semibold text-white hover:bg-black"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || !isHost}
              onClick={() => void handlePublish()}
              className="rounded-xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] px-7 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish listing'}
            </button>
          )}
        </div>
      </div>

      <DemoAuthModal />
    </div>
  );
}
