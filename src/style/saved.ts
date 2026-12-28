/**
 * Saved looks: a look as the user left it, kept in this browser under a name. Everything the character wears and is
 * (pieces, ways of wearing, colours, shoes, accessories, the muse's body) is kept whole, with how it was shown (pose,
 * mirror, set, view, framing, the chest mark), and a small picture of the stage at the time for the lineup.
 */
import type { HumanParams } from '../core/params';

export type Framing = 'full' | 'portrait' | 'feet' | 'ears' | 'wrist_l' | 'wrist_r';

export interface SavedLook {
  id: string;
  name: string;
  /** When it was saved (ms since 1970). */
  at: number;
  params: HumanParams;
  /** The lineup look it was made from, if any. */
  look?: string;
  stage: string;
  motion: string;
  view: number;
  mirror?: boolean;
  framing?: Framing;
  /** False: the Ara mark painted out of the tops. */
  mark?: boolean;
  /** A JPEG data URL. */
  picture?: string;
}

const KEY = 'ara.style.saved';

export function savedLooks(): SavedLook[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => x && typeof x.id === 'string' && x.params) : [];
  } catch {
    return [];
  }
}

/** Keeps the list; false when the browser has no room for it. */
function keep(list: SavedLook[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/** Saves a look first in the list; false when there was no room to keep it. */
export function saveLook(look: Omit<SavedLook, 'id' | 'at'>): SavedLook | undefined {
  const s: SavedLook = { ...look, id: `s${Date.now().toString(36)}`, at: Date.now() };
  return keep([s, ...savedLooks()]) ? s : undefined;
}

/** Takes a look out of the list, and returns where it was so it can be put back. */
export function removeLook(id: string): number {
  const list = savedLooks(), i = list.findIndex((x) => x.id === id);
  if (i >= 0) { list.splice(i, 1); keep(list); }
  return i;
}

/** Puts a removed look back where it was. */
export function restoreLook(look: SavedLook, at: number) {
  const list = savedLooks().filter((x) => x.id !== look.id);
  list.splice(Math.max(0, Math.min(at, list.length)), 0, look);
  keep(list);
}
