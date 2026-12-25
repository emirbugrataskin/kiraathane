import { findGame } from '../games/registry';
import { randomRoomCode } from '../lib/id';
import { randomSeed } from '../lib/rng';
import { PLAYER_COLORS } from '../room/colors';
import { createHostState } from '../room/HostEngine';
import { HostStorage } from '../room/hostStorage';
import { newMasa, type MasaState } from '../room/masa';
import { cleanName, type Identity } from '../room/identity';

/**
 * Sets up a new table in this browser, with `gameId` already picked and, if given, its settings
 * already chosen, and returns the table's code. The caller navigates to it. With `screen`, this
 * tab becomes the table's TV: it runs the game flow but takes no seat.
 */
export function createTable(identity: Identity, name: string, gameId: string, settings?: unknown, options: { screen?: boolean; masa?: MasaState } = {}): string {
  const storage = new HostStorage(window.localStorage);
  let code = randomRoomCode();
  while (storage.load(code)) code = randomRoomCode();
  const host = { ...identity, name: cleanName(name) };
  const state = createHostState(code, host, PLAYER_COLORS[0], gameId, Date.now(), randomSeed(), options);
  const game = findGame(gameId);
  if (game && settings !== undefined) state.settings[gameId] = game.parseSettings(settings);
  storage.save(state);
  return code;
}

/** Sets up a sit-down table (see `room/masa.ts`): the one who opens it takes the first chair. */
export function createMasa(identity: Identity, name: string, gameId: string, settings: unknown, options: { stake: boolean; listed: boolean }): string {
  const spec = findGame(gameId)?.masa;
  return createTable(identity, name, gameId, settings, { masa: newMasa(identity.id, spec?.seats ?? 2, { ...options, acik: spec?.acik === true }) });
}
