import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import i18n, { setActiveLocale } from '@/i18n';
import { ENABLED_LOCALES, detectDeviceLocale, type Locale } from '@/i18n/locales';
import { AuthContext } from '@/context/AuthContext';
import { createApiClient } from '@/utils/api-client';
import { storage } from '@/utils/storage';
import type { components } from '@/types/api.gen';

export const LOCALE_KEY = 'locale';

type UserProfileDto = components['schemas']['UserProfileDto'];

export interface LocaleContextType {
  locale: Locale;
  setLocale(locale: Locale): Promise<void>;
}

// Without a provider (isolated screen tests) a change still applies, it just does not sync.
export const LocaleContext = createContext<LocaleContextType>({
  locale: 'en',
  setLocale: setActiveLocale,
});

const isEnabled = (v: unknown): v is Locale => (ENABLED_LOCALES as readonly unknown[]).includes(v);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const token = useContext(AuthContext)?.token ?? null;
  const [locale, setState] = useState<Locale>(() => {
    // Device language synchronously; the cached choice (async) replaces it a tick later.
    const initial = detectDeviceLocale();
    void i18n.changeLanguage(initial);
    return initial;
  });
  const hadToken = useRef(false);

  const apply = useCallback(async (next: Locale) => {
    setState(next);
    await setActiveLocale(next);
  }, []);

  // Cold start: a cached choice beats the device language.
  useEffect(() => {
    void storage.getItem(LOCALE_KEY).then((cached) => {
      if (isEnabled(cached)) void apply(cached);
    }).catch(() => undefined);
  }, [apply]);

  // Login: the server's choice wins; none yet -> store the detected one, once, silently.
  useEffect(() => {
    if (!token) {
      // Logged out after a session: back to the device language (the cache was cleared).
      if (hadToken.current) {
        hadToken.current = false;
        void apply(detectDeviceLocale());
      }
      return;
    }
    hadToken.current = true;
    let cancelled = false;
    (async () => {
      try {
        const client = createApiClient({ token });
        const me = await client.get<UserProfileDto>('/api/me');
        if (cancelled) return;
        if (isEnabled(me.locale)) {
          await apply(me.locale);
          await storage.setItem(LOCALE_KEY, me.locale);
          return;
        }
        const detected = detectDeviceLocale();
        await apply(detected);
        await storage.setItem(LOCALE_KEY, detected);
        // A non-enabled value is left alone; only null means "never chosen".
        if (me.locale == null) await client.patch('/api/me', { locale: detected });
      } catch {
        // Offline or unauthorised: keep whatever is applied.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, apply]);

  const setLocale = useCallback(
    async (next: Locale) => {
      await apply(next);
      await storage.setItem(LOCALE_KEY, next);
      if (token) {
        try {
          await createApiClient({ token }).patch('/api/me', { locale: next });
        } catch {
          // The choice stays applied locally; the next login re-syncs from the server.
        }
      }
    },
    [apply, token],
  );

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
