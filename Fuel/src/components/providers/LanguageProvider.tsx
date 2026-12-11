'use client';

import React, { useEffect } from 'react';
import { DICTIONARY, LANGUAGE_STORAGE_KEY, type Language } from '@/lib/i18n';
import { isDemoMode, setDemoModeSession } from '@/lib/demoMode';
import { useAppStore } from '@/store/useAppStore';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);

  // Hydrate initial language & workspace mode from ?lang= / ?mode=, parent website key, or Fuel's saved key
  useEffect(() => {
    try {
      // Persist ?mode=demo or ?mode=live immediately on mount
      isDemoMode();
      const qLang = new URLSearchParams(window.location.search).get('lang');
      if (qLang === 'ar' || qLang === 'en') {
        setLanguage(qLang);
        return;
      }
      const saved =
        window.localStorage.getItem('awafleetguards-lang') ||
        window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'ar' || saved === 'en') {
        setLanguage(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [setLanguage]);

  // Listen for parent portal language sync when embedded in an iframe
  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;

    const handleParentMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      if (event.origin !== window.location.origin) return;
      const payload = event.data;
      if (!payload || typeof payload !== 'object') return;
      if (
        payload.type === 'awa-language-sync' &&
        (payload.lang === 'en' || payload.lang === 'ar')
      ) {
        setLanguage(payload.lang);
      } else if (
        payload.type === 'awa-mode-sync' &&
        (payload.mode === 'demo' || payload.mode === 'live')
      ) {
        setDemoModeSession(payload.mode);
      }
    };

    window.addEventListener('message', handleParentMessage);
    try {
      window.parent.postMessage({ type: 'awa-fuel-ready' }, window.location.origin);
    } catch {
      // Ignore cross-origin postMessage errors
    }
    return () => window.removeEventListener('message', handleParentMessage);
  }, [setLanguage]);

  // Synchronize <html lang> and <html dir> and persist selection
  useEffect(() => {
    const dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage write errors
    }
  }, [language]);

  return <>{children}</>;
}

export function useTranslation() {
  const lang = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const toggleLanguage = useAppStore((s) => s.toggleLanguage);

  return {
    lang: lang as Language,
    isRTL: lang === 'ar',
    dir: (lang === 'ar' ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    setLanguage,
    toggleLanguage,
    t: DICTIONARY[lang],
  };
}
