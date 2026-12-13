import { describe, expect, it } from 'vitest';
import { createMemoryStore, readJson } from '../lib/storage';
import { persistIdentity, resolveIdentityIn, type IdentityEnv } from './identity';

/** A fake browser: one shared localStorage, a lock table, and one sessionStorage per tab. */
function makeBrowser() {
  const local = createMemoryStore();
  const locks = new Set<string>();
  const openTab = (session = createMemoryStore()) => {
    const held: string[] = [];
    const env: IdentityEnv = {
      local,
      session,
      sleep: () => Promise.resolve(),
      tryLock: (name) => {
        if (locks.has(name)) return Promise.resolve(false);
        locks.add(name);
        held.push(name);
        return Promise.resolve(true);
      },
    };
    return { env, session, close: () => held.forEach((name) => locks.delete(name)) };
  };
  return { local, openTab };
}

const KEY = 'kiraathane:identity';

describe('identity', () => {
  it('creates the browser identity on first visit and returns to it later', async () => {
    const browser = makeBrowser();
    const tab = browser.openTab();
    const first = await resolveIdentityIn(tab.env);
    expect(first.scope).toBe('shared');
    expect(first.identity.name).toBe('');
    expect(first.identity.publicJwk.kty).toBe('EC');
    expect(readJson(browser.local, KEY)).toEqual(first.identity);

    tab.close();
    const later = await resolveIdentityIn(browser.openTab().env);
    expect(later.identity.id).toBe(first.identity.id);
    expect(later.scope).toBe('shared');
  });

  it('gives a second tab of the same browser its own seat, which survives a refresh', async () => {
    const browser = makeBrowser();
    const one = await resolveIdentityIn(browser.openTab().env);

    const tabTwo = browser.openTab();
    const two = await resolveIdentityIn(tabTwo.env);
    expect(two.identity.id).not.toBe(one.identity.id);
    expect(two.scope).toBe('tab');
    expect(readJson(browser.local, KEY)).toEqual(one.identity);

    // Refresh of the second tab: same sessionStorage, its lock released by the old page.
    tabTwo.close();
    const refreshed = await resolveIdentityIn(browser.openTab(tabTwo.session).env);
    expect(refreshed.identity.id).toBe(two.identity.id);
    expect(refreshed.scope).toBe('tab');
  });

  it('treats a duplicated tab as a new player', async () => {
    const browser = makeBrowser();
    const original = browser.openTab();
    const one = await resolveIdentityIn(original.env);

    const copiedSession = createMemoryStore();
    copiedSession.setItem(KEY, original.session.getItem(KEY) ?? '');
    const duplicate = await resolveIdentityIn(browser.openTab(copiedSession).env);
    expect(duplicate.identity.id).not.toBe(one.identity.id);
    expect(duplicate.scope).toBe('tab');
  });

  it('saves a rename where the identity lives', async () => {
    const browser = makeBrowser();
    const tabOne = browser.openTab();
    const one = await resolveIdentityIn(tabOne.env);
    persistIdentity(tabOne.env, { ...one, identity: { ...one.identity, name: 'Emir' } });
    expect((readJson(browser.local, KEY) as { name: string }).name).toBe('Emir');

    const tabTwo = browser.openTab();
    const two = await resolveIdentityIn(tabTwo.env);
    persistIdentity(tabTwo.env, { ...two, identity: { ...two.identity, name: 'Ali' } });
    expect((readJson(browser.local, KEY) as { name: string }).name).toBe('Emir');
    expect((readJson(tabTwo.session, KEY) as { name: string }).name).toBe('Ali');
  });

  it('ignores corrupted storage', async () => {
    const browser = makeBrowser();
    browser.local.setItem(KEY, '{"id": 5}');
    const resolved = await resolveIdentityIn(browser.openTab().env);
    expect(typeof resolved.identity.id).toBe('string');
    expect(resolved.identity.id.length).toBeGreaterThan(10);
  });
});
