import { useEffect } from "react";
import { DEFAULT_GAME_ID, findGame } from "../games/registry";
import { createTransport } from "../net";
import { CountingTransport } from "../net/stats";
import { ClientSession } from "../room/ClientSession";
import { HostEngine } from "../room/HostEngine";
import { HostStorage } from "../room/hostStorage";
import type { Identity } from "../room/identity";
import { contentLoader } from "./content";
import { hintFromLocation } from "./room/shared";
import { useRoomStore } from "./roomStore";

/**
 * Connect this tab to a table for as long as the calling component is mounted.
 * The tab that created the table (its record is in localStorage) runs the host engine;
 * every other tab, and every TV, is a client.
 */
export function useRoom(
  code: string,
  identity: Identity | null,
  role: "player" | "stage",
): void {
  useEffect(() => {
    if (!identity) return;
    const store = useRoomStore;
    const transport = new CountingTransport(createTransport());
    const storage = new HostStorage(window.localStorage);
    const hostState = role === "player" ? storage.load(code) : null;

    let dispose: () => void;
    if (hostState && hostState.hostId === identity.id) {
      const engine = new HostEngine({
        state: hostState,
        identity,
        transport,
        findGame,
        defaultGameId: DEFAULT_GAME_ID,
        storage,
        content: contentLoader,
        onView: (view) => store.setState({ view }),
        onNotice: (text) => store.getState().notify(text),
      });
      store.setState({ api: engine.api });
      void engine.start();
      dispose = () => engine.dispose();
    } else {
      const session = new ClientSession({
        code,
        identity,
        role,
        transport,
        hostKeyHint: hintFromLocation(window.location.hash),
        onView: (view) => store.setState({ view }),
      });
      store.setState({ api: session.api });
      void session.start();
      dispose = () => session.dispose();
    }

    // The message counter is a development aid (PLAN 4.9); it costs nothing in production.
    const statsTimer = import.meta.env.DEV
      ? setInterval(() => store.setState({ stats: transport.stats() }), 500)
      : null;

    return () => {
      if (statsTimer !== null) clearInterval(statsTimer);
      dispose();
      store.getState().reset();
    };
  }, [code, identity, role]);
}
