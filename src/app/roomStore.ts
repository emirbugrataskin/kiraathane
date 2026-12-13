import { create } from 'zustand';
import type { TransportStats } from '../net/stats';
import type { RoomApi, RoomView } from '../room/types';

export interface Notice {
  id: number;
  text: string;
}

interface RoomStore {
  view: RoomView | null;
  api: RoomApi | null;
  stats: TransportStats | null;
  notices: Notice[];
  notify(text: string): void;
  dismiss(id: number): void;
  reset(): void;
}

let nextNoticeId = 1;

/** The table this tab is looking at. Filled by `useRoom`, read by every screen. */
export const useRoomStore = create<RoomStore>((set) => ({
  view: null,
  api: null,
  stats: null,
  notices: [],
  notify: (text) => set((s) => ({ notices: [...s.notices.slice(-2), { id: nextNoticeId++, text }] })),
  dismiss: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
  reset: () => set({ view: null, api: null, stats: null }),
}));
