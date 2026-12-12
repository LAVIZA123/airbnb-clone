'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CURRENCY_META,
  formatCurrency,
  MOCK_EXCHANGE_RATES,
  type SupportedCurrency,
} from '@/lib/format';

interface CurrencyContextValue {
  currency: SupportedCurrency;
  setCurrency: (currency: SupportedCurrency) => void;
  rate: number;
  symbol: string;
  formatPrice: (amountUsd: number) => string;
}

const STORAGE_KEY = 'arcfront_currency';
const VALID_CURRENCIES: SupportedCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>('USD');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as SupportedCurrency | null;
      if (saved && VALID_CURRENCIES.includes(saved)) {
        setCurrencyState(saved);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const setCurrency = useCallback((next: SupportedCurrency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const formatPrice = useCallback(
    (amountUsd: number) => formatCurrency(amountUsd, currency),
    [currency]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      rate: MOCK_EXCHANGE_RATES[currency],
      symbol: CURRENCY_META[currency].symbol,
      formatPrice,
    }),
    [currency, setCurrency, formatPrice]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    return {
      currency: 'USD',
      setCurrency: () => {},
      rate: 1,
      symbol: '$',
      formatPrice: (amountUsd: number) => formatCurrency(amountUsd, 'USD'),
    };
  }
  return ctx;
}
