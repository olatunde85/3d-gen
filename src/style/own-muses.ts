/**
 * The user's own muses: characters brought in from the builder's saved settings, kept in this browser beside Ara
 * Style's muses. Each keeps the body, face and hair (no clothes) and a small portrait made when it was added.
 */
import type { HumanParams } from '../core/params';

export interface OwnMuse {
  id: string;
  name: string;
  about: string;
  params: Partial<HumanParams>;
  /** A JPEG data URL, or empty until one is made. */
  picture: string;
  /** When it was added (ms since 1970). */
  at: number;
}

const KEY = 'ara.style.muses';

export function ownMuses(): OwnMuse[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => x && typeof x.id === 'string' && x.params) : [];
  } catch {
    return [];
  }
}

/** Keeps the list; false when the browser has no room for it. */
function keep(list: OwnMuse[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/** Adds a muse at the end of the list; undefined when there was no room to keep it. */
export function addMuse(m: Omit<OwnMuse, 'id' | 'at'>): OwnMuse | undefined {
  const s: OwnMuse = { ...m, id: `m${Date.now().toString(36)}`, at: Date.now() };
  return keep([...ownMuses(), s]) ? s : undefined;
}

/** Gives a muse its portrait. */
export function setMusePicture(id: string, picture: string) {
  const list = ownMuses(), m = list.find((x) => x.id === id);
  if (m) { m.picture = picture; keep(list); }
}

/** Takes a muse out of the list, and returns where it was so it can be put back. */
export function removeMuse(id: string): number {
  const list = ownMuses(), i = list.findIndex((x) => x.id === id);
  if (i >= 0) { list.splice(i, 1); keep(list); }
  return i;
}

/** Puts a removed muse back where it was. */
export function restoreMuse(m: OwnMuse, at: number) {
  const list = ownMuses().filter((x) => x.id !== m.id);
  list.splice(Math.max(0, Math.min(at, list.length)), 0, m);
  keep(list);
}
