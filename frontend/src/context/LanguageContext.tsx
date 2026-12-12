'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  translate,
  translateCategory,
  type RegionCode,
  type SupportedLanguage,
  type TranslationKey,
} from '@/lib/i18n';

interface LanguageContextValue {
  language: SupportedLanguage;
  region: RegionCode;
  setLanguageAndRegion: (lang: SupportedLanguage, region: RegionCode) => void;
  t: (key: TranslationKey) => string;
  tCategory: (category: string) => string;
  languageLabel: string;
}

const LANG_STORAGE_KEY = 'arcfront_language';
const REGION_STORAGE_KEY = 'arcfront_region';

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>('en');
  const [region, setRegionState] = useState<RegionCode>('US');

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      const savedRegion = window.localStorage.getItem(REGION_STORAGE_KEY);
      if (savedLang === 'en' || savedLang === 'hi') {
        setLanguageState(savedLang);
      }
      if (savedRegion === 'IN' || savedRegion === 'US') {
        setRegionState(savedRegion);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const setLanguageAndRegion = useCallback((lang: SupportedLanguage, reg: RegionCode) => {
    setLanguageState(lang);
    setRegionState(reg);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      window.localStorage.setItem(REGION_STORAGE_KEY, reg);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);
  const tCategory = useCallback((cat: string) => translateCategory(language, cat), [language]);

  const languageLabel =
    language === 'hi' ? 'हिन्दी (IN)' : region === 'IN' ? 'English (IN)' : 'English (US)';

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      region,
      setLanguageAndRegion,
      t,
      tCategory,
      languageLabel,
    }),
    [language, region, setLanguageAndRegion, t, tCategory, languageLabel]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      region: 'US',
      setLanguageAndRegion: () => {},
      t: (key) => translate('en', key),
      tCategory: (cat) => cat,
      languageLabel: 'English (US)',
    };
  }
  return ctx;
}
