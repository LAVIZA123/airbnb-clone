const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export type SupportedCurrency = 'USD' | 'INR' | 'EUR' | 'GBP';

/**
 * Documented demonstration exchange rates relative to 1 USD.
 * Authoritative booking totals remain in USD cents on the FastAPI backend.
 */
export const MOCK_EXCHANGE_RATES: Record<SupportedCurrency, number> = {
  USD: 1,
  INR: 84,
  EUR: 0.92,
  GBP: 0.79,
};

export const CURRENCY_META: Record<
  SupportedCurrency,
  { symbol: string; name: string; locale: string }
> = {
  INR: { symbol: '₹', name: 'Indian rupee', locale: 'en-IN' },
  USD: { symbol: '$', name: 'United States dollar', locale: 'en-US' },
  EUR: { symbol: '€', name: 'Euro', locale: 'en-IE' },
  GBP: { symbol: '£', name: 'British pound', locale: 'en-GB' },
};

export const MOCK_USD_TO_INR_RATE = MOCK_EXCHANGE_RATES.INR;

export function convertUsdAmount(amountUsd: number, currency: SupportedCurrency = 'USD'): number {
  const rate = MOCK_EXCHANGE_RATES[currency] ?? 1;
  return Math.round(amountUsd * rate);
}

export function convertCurrencyToUsd(amount: number, currency: SupportedCurrency = 'USD'): number {
  const rate = MOCK_EXCHANGE_RATES[currency] ?? 1;
  return Math.round(amount / rate);
}

export function formatCurrency(amountUsd: number, currency: SupportedCurrency = 'USD'): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  const converted = convertUsdAmount(amountUsd, currency);
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(converted);
}

export function formatSingleShortDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const month = SHORT_MONTHS[m - 1] || '';
  const currentYear = new Date().getUTCFullYear();
  return y !== currentYear ? `${month} ${d}, ${y}` : `${month} ${d}`;
}

/**
 * Formats two ISO YYYY-MM-DD dates into compact Airbnb card range ("Dec 11 – 16" or "Jan 15 – 20, 2027").
 * Handles incomplete ranges cleanly when only checkIn is selected.
 */
export function formatShortDateRange(checkIn: string, checkOut: string): string {
  if (!checkIn && !checkOut) return '';
  if (checkIn && !checkOut) {
    return `${formatSingleShortDate(checkIn)} – Add checkout`;
  }
  const [y1, m1, d1] = checkIn.split('-').map(Number);
  const [y2, m2, d2] = checkOut.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return '';
  const month1 = SHORT_MONTHS[m1 - 1];
  const month2 = SHORT_MONTHS[m2 - 1];
  const currentYear = new Date().getUTCFullYear();
  const yearSuffix = y1 !== currentYear || y2 !== currentYear ? `, ${y2}` : '';
  if (y1 === y2 && m1 === m2) {
    return `${month1} ${d1} – ${d2}${yearSuffix}`;
  }
  return `${month1} ${d1} – ${month2} ${d2}${yearSuffix}`;
}

export function formatGuestSummary(
  adults: number,
  children: number,
  infants: number,
  pets: number,
  addGuestsLabel = 'Add guests'
): string {
  const total = adults + children;
  if (total === 0 && infants === 0 && pets === 0) return addGuestsLabel;
  const parts: string[] = [];
  if (total > 0) parts.push(`${total} ${total === 1 ? 'guest' : 'guests'}`);
  if (infants > 0) parts.push(`${infants} ${infants === 1 ? 'infant' : 'infants'}`);
  if (pets > 0) parts.push(`${pets} ${pets === 1 ? 'pet' : 'pets'}`);
  return parts.join(', ');
}
