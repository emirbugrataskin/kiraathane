import { uuid } from '../lib/id';
import { isRecord, readJson, writeJson, type KeyValueStore } from '../lib/storage';
import { cleanLine } from '../lib/text';
import { generateKeyPair } from '../net/crypto';
import type { PlayerId } from '../net/protocol';
import { MAX_NAME_LENGTH } from './types';

/** Who this tab is: a stable id (the "seat"), a display name and an ECDH key pair. */
export interface Identity {
  id: PlayerId;
  name: string;
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

const KEY = 'kiraathane:identity';

export interface IdentityEnv {
  /** Shared by every tab of the browser: the identity that survives closing the tab. */
  local: KeyValueStore;
  /** Per tab: survives a refresh, and lets a second tab be a second player. */
  session: KeyValueStore;
  /** Try to take an exclusive, tab-lifetime lock. False if another tab already holds it. */
  tryLock(name: string): Promise<boolean>;
  sleep(ms: number): Promise<void>;
}

export interface ResolvedIdentity {
  identity: Identity;
  /** `shared` = the browser's main identity; `tab` = an extra identity living only in this tab. */
  scope: 'shared' | 'tab';
}

function parseIdentity(raw: unknown): Identity | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id === '' || typeof raw.name !== 'string') return null;
  if (!isRecord(raw.publicJwk) || !isRecord(raw.privateJwk)) return null;
  return { id: raw.id, name: raw.name, publicJwk: raw.publicJwk as JsonWebKey, privateJwk: raw.privateJwk as JsonWebKey };
}

async function newIdentity(): Promise<Identity> {
  const keys = await generateKeyPair();
  return { id: uuid(), name: '', ...keys };
}

/**
 * Decide which identity this tab uses.
 *
 * Normally that is the one in localStorage, so a player returns to the same seat after a
 * refresh or a browser restart. But tabs of one browser share localStorage, and local testing
 * is done by opening several tabs: so each identity is guarded by a Web Lock held for the
 * lifetime of the tab. A tab that finds the browser's identity already in use becomes a new
 * player, remembered in sessionStorage so it survives its own refreshes.
 */
export async function resolveIdentityIn(env: IdentityEnv): Promise<ResolvedIdentity> {
  const lockName = (id: string) => `kiraathane:identity:${id}`;

  // 1. This tab's own identity from before a refresh. The previous page may still be
  //    releasing its lock, so give it a moment. (A duplicated tab copies sessionStorage too:
  //    then the lock stays taken and we fall through.)
  const own = parseIdentity(readJson(env.session, KEY));
  if (own) {
    for (let attempt = 0; attempt < 6; attempt++) {
      if (await env.tryLock(lockName(own.id))) {
        const shared = parseIdentity(readJson(env.local, KEY));
        return { identity: own, scope: shared?.id === own.id ? 'shared' : 'tab' };
      }
      await env.sleep(80);
    }
  }

  // 2. The browser's main identity, if no other tab is using it.
  const shared = parseIdentity(readJson(env.local, KEY));
  if (shared && shared.id !== own?.id && (await env.tryLock(lockName(shared.id)))) {
    writeJson(env.session, KEY, shared);
    return { identity: shared, scope: 'shared' };
  }

  // 3. A fresh one: the browser's main identity if there is none yet, otherwise tab-only.
  const fresh = await newIdentity();
  await env.tryLock(lockName(fresh.id));
  writeJson(env.session, KEY, fresh);
  if (!shared) {
    writeJson(env.local, KEY, fresh);
    return { identity: fresh, scope: 'shared' };
  }
  return { identity: fresh, scope: 'tab' };
}

export function persistIdentity(env: Pick<IdentityEnv, 'local' | 'session'>, resolved: ResolvedIdentity): void {
  writeJson(env.session, KEY, resolved.identity);
  if (resolved.scope === 'shared') writeJson(env.local, KEY, resolved.identity);
}

export function cleanName(input: string): string {
  return cleanLine(input, MAX_NAME_LENGTH);
}

// -------------------------------------------------------------------------------------------------
// Browser bindings
// -------------------------------------------------------------------------------------------------

function browserEnv(): IdentityEnv {
  return {
    local: window.localStorage,
    session: window.sessionStorage,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    tryLock: (name) => {
      if (!('locks' in navigator)) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        navigator.locks
          .request(name, { ifAvailable: true }, (lock) => {
            if (!lock) {
              resolve(false);
              return undefined;
            }
            resolve(true);
            // Never settles: the lock is held until this tab goes away.
            return new Promise<void>(() => undefined);
          })
          .catch(() => resolve(true));
      });
    },
  };
}

let resolved: Promise<ResolvedIdentity> | null = null;

/** The identity of this tab. Resolved once per page load (the lock must be taken only once). */
export function resolveIdentity(): Promise<ResolvedIdentity> {
  resolved ??= resolveIdentityIn(browserEnv());
  return resolved;
}

export async function renameIdentity(name: string): Promise<ResolvedIdentity> {
  const current = await resolveIdentity();
  const next: ResolvedIdentity = { ...current, identity: { ...current.identity, name: cleanName(name) } };
  persistIdentity({ local: window.localStorage, session: window.sessionStorage }, next);
  resolved = Promise.resolve(next);
  return next;
}

/** Throwaway identity for a Kıraathane TV tab: it only watches, so nothing is persisted but the id. */
export async function createStageIdentity(): Promise<Identity> {
  const STAGE_KEY = 'kiraathane:stage-id';
  let id = window.sessionStorage.getItem(STAGE_KEY);
  if (!id) {
    id = `tv-${uuid()}`;
    window.sessionStorage.setItem(STAGE_KEY, id);
  }
  const keys = await generateKeyPair();
  return { id, name: 'Kıraathane TV', ...keys };
}
