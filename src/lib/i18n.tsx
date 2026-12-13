import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadLang, saveLang, type AppLang } from './storage';
import { faCommon } from './fa/common';
import { faApp } from './fa/app';
import { faDashboard } from './fa/dashboard';
import { faStatistics } from './fa/statistics';
import { faCalendar } from './fa/calendar';
import { faHistory } from './fa/history';
import { faSettings } from './fa/settings';
import { faModals } from './fa/modals';
import { faReport } from './fa/report';

/** Placeholder variables interpolated into a translated string. */
export type TVars = Record<string, string | number>;

/**
 * English string → Farsi string. The English text itself is the key, so an
 * untranslated string simply falls back to English instead of breaking.
 */
const FA: Record<string, string> = {
  ...faCommon,
  ...faApp,
  ...faDashboard,
  ...faStatistics,
  ...faCalendar,
  ...faHistory,
  ...faSettings,
  ...faModals,
  ...faReport,
};

// Read by the date/duration formatters in lib/, which sit outside React.
// Seeded from storage so the very first paint already uses the saved language.
let currentLang: AppLang = loadLang();

/** Current UI language for code that cannot use {@link useI18n}. */
export function getAppLang(): AppLang {
  return currentLang;
}

function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template;
  let out = template;
  for (const [name, value] of Object.entries(vars)) {
    out = out.split(`{${name}}`).join(String(value));
  }
  return out;
}

/** Translates `key` (an English UI string) using the active language. */
export function translate(key: string, vars?: TVars): string {
  const resolved = currentLang === 'fa' ? (FA[key] ?? key) : key;
  return interpolate(resolved, vars);
}

interface I18nValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (key: string, vars?: TVars) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => loadLang());

  useEffect(() => {
    currentLang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((next: AppLang) => {
    currentLang = next;
    saveLang(next);
    setLangState(next);
  }, []);

  const t = useCallback(
    (key: string, vars?: TVars) => {
      const resolved = currentLang === 'fa' ? (FA[key] ?? key) : key;
      return interpolate(resolved, vars);
    },
    [lang]
  );

  const value = useMemo<I18nValue>(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** Convenience hook for components that only need the translate function. */
export function useT(): (key: string, vars?: TVars) => string {
  return useI18n().t;
}
