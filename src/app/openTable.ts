import { findGame } from '../games/registry';
import { randomRoomCode } from '../lib/id';
import { randomSeed } from '../lib/rng';
import { PLAYER_COLORS } from '../room/colors';
import { createHostState } from '../room/HostEngine';
import { HostStorage } from '../room/hostStorage';
import { cleanName, type Identity } from '../room/identity';

/**
 * Sets up a new table in this browser, with `gameId` already picked and, if given, its settings
 * already chosen, and returns the table's code. The caller navigates to it.
 */
export function createTable(identity: Identity, name: string, gameId: string, settings?: unknown): string {
  const storage = new HostStorage(window.localStorage);
  let code = randomRoomCode();
  while (storage.load(code)) code = randomRoomCode();
  const host = { ...identity, name: cleanName(name) };
  const state = createHostState(code, host, PLAYER_COLORS[0], gameId, Date.now(), randomSeed());
  const game = findGame(gameId);
  if (game && settings !== undefined) state.settings[gameId] = game.parseSettings(settings);
  storage.save(state);
  return code;
}
