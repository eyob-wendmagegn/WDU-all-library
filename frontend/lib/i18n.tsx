// lib/i18n.tsx
'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from './api';

type Lang = 'en' | 'am';
type Translations = Record<string, string>;

interface I18nContextProps {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  ready: boolean;
}

const I18nContext = createContext<I18nContextProps | undefined>(undefined);

const memoryCache: Partial<Record<Lang, Translations>> = {};

function readCachedDict(lang: Lang): Translations | null {
  if (memoryCache[lang]) return memoryCache[lang]!;
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`wdu_i18n_${lang}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    memoryCache[lang] = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLang] = useState<Lang>('en');
  const [dict, setDict] = useState<Translations>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('lang') as Lang | null;
    if (saved && (saved === 'en' || saved === 'am')) {
      setLang(saved);
      const cached = readCachedDict(saved);
      if (cached) {
        setDict(cached);
        setReady(true);
      }
    } else {
      const cached = readCachedDict('en');
      if (cached) {
        setDict(cached);
        setReady(true);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const cached = readCachedDict(lang);
    if (cached) {
      setDict(cached);
      setReady(true);
    }

    (async () => {
      try {
        const res = await api.get(`/translations/${lang}`);
        if (!active) return;
        const data = res.data || {};
        memoryCache[lang] = data;
        setDict(data);
        localStorage.setItem(`wdu_i18n_${lang}`, JSON.stringify(data));
        localStorage.setItem('lang', lang);
        api.defaults.headers.common['Accept-Language'] = lang;
      } catch (e) {
        console.error('Failed to load translations', e);
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [lang]);

  const t = (key: string): string => dict[key] ?? key;

  return (
    <I18nContext.Provider value={{ lang, setLang, t, ready }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useTranslation = (): I18nContextProps => {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useTranslation must be used within I18nProvider');
  return ctx;
};
