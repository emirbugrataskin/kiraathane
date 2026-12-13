import { useCallback, useEffect, useState } from 'react';
import { isCryptoAvailable } from '../net/crypto';
import { createStageIdentity, renameIdentity, resolveIdentity, type Identity } from '../room/identity';

export interface IdentityState {
  identity: Identity | null;
  /** Set when the browser cannot provide what the app needs (no Web Crypto: plain http). */
  error: string | null;
  rename(name: string): Promise<void>;
}

const INSECURE = 'Bu sayfa güvenli bağlantı ister: https üzerinden ya da localhost’ta aç.';

/** This tab's player identity (see `room/identity.ts` for how tabs get separate seats). */
export function usePlayerIdentity(): IdentityState {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [error, setError] = useState<string | null>(isCryptoAvailable() ? null : INSECURE);

  useEffect(() => {
    if (!isCryptoAvailable()) return;
    let cancelled = false;
    resolveIdentity().then(
      (resolved) => {
        if (!cancelled) setIdentity(resolved.identity);
      },
      () => {
        if (!cancelled) setError('Kimlik oluşturulamadı. Tarayıcının site verisi saklamasına izin ver.');
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const rename = useCallback(async (name: string) => {
    const resolved = await renameIdentity(name);
    setIdentity(resolved.identity);
  }, []);

  return { identity, error, rename };
}

/** A throwaway identity for a Kıraathane TV tab. */
export function useStageIdentity(): { identity: Identity | null; error: string | null } {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [error, setError] = useState<string | null>(isCryptoAvailable() ? null : INSECURE);

  useEffect(() => {
    if (!isCryptoAvailable()) return;
    let cancelled = false;
    createStageIdentity().then(
      (created) => {
        if (!cancelled) setIdentity(created);
      },
      () => {
        if (!cancelled) setError('Kıraathane TV başlatılamadı.');
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return { identity, error };
}
