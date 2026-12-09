/**
 * The action picker, a panel over the settings column that leaves the set and the timeline in view: every animation as a
 * card (name, group, length), found by search and a group menu, with the animations used last at the top. It adds an action after the selected one, or changes the selected action's
 * animation. Its search box and group menu are the panel's own fields (#animation-search, #animation-category), so
 * they are kept with the editor's state.
 */
import { animationGroup } from '../core/anim/groups';
import { clipById } from '../core/anim/clips';
import type { Clip } from '../core/anim/clips/types';
import { animationCategories, searchAnimations } from './animations';

export type ActionMode = 'add' | 'swap';
export interface ActionOptions {
  /** The animation of the action being changed, when changing one. */
  current: () => string | undefined;
  /** Who the picker is for, for its heading. */
  who: () => string;
  canEdit: () => boolean;
  pick: (clip: string, mode: ActionMode) => void;
}

const RECENT = 'ara.studio.recentActions';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function recent(): string[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string' && clipById.has(id)) : []; } catch { return []; }
}
function remember(id: string) {
  try { localStorage.setItem(RECENT, JSON.stringify([id, ...recent().filter((r) => r !== id)].slice(0, 8))); } catch { /* Recent actions are a convenience. */ }
}
/** "Emotes · 2.4 s", or "Loops" for an animation that repeats for as long as its action lasts. */
export const clipMeta = (c: Clip) => `${animationGroup(c)} · ${c.loop ? 'loops' : `${Math.round(c.duration * 10) / 10} s`}`;

export function setupActions(o: ActionOptions) {
  const dialog = $<HTMLDialogElement>('action-picker'), grid = $('action-grid');
  const search = $<HTMLInputElement>('animation-search'), category = $<HTMLSelectElement>('animation-category');
  let mode: ActionMode = 'add';

  function tile(c: Clip) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'action-tile'; b.dataset.clip = c.id;
    const on = mode === 'swap' && c.id === o.current(); b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'true');
    const name = document.createElement('strong'), meta = document.createElement('small');
    name.textContent = c.name; meta.textContent = c.loop ? 'Loops' : `${Math.round(c.duration * 10) / 10} s`;
    b.append(name, meta); b.title = clipMeta(c);
    b.addEventListener('click', () => { remember(c.id); dialog.close(); o.pick(c.id, mode); });
    return b;
  }
  const heading = (text: string) => { const h = document.createElement('h3'); h.className = 'set-list-heading'; h.textContent = text; return h; };

  function fill() {
    const chosen = category.value, query = search.value;
    const clips = searchAnimations(query, chosen), out: HTMLElement[] = [];
    const used = !query.trim() && !chosen ? recent().map((id) => clipById.get(id)!).filter(Boolean) : [];
    if (used.length) out.push(heading('Recent'), ...used.map(tile));
    // Headings by group where the list spans several (all of them, or every vehicle).
    const groups = animationCategories().filter((g) => clips.some((c) => animationGroup(c) === g));
    for (const g of groups) {
      if (groups.length > 1 || used.length) out.push(heading(g));
      out.push(...clips.filter((c) => animationGroup(c) === g).map(tile));
    }
    grid.replaceChildren(...out);
    $('action-empty').hidden = clips.length > 0;
  }

  function label() {
    $('action-picker-title').textContent = mode === 'add' ? `Add an action for ${o.who()}` : `Change ${o.who()}’s action`;
    $('action-picker-hint').textContent = mode === 'add'
      ? 'It goes after the selected action. One-off animations take their own length; loops last 3 s, which you can change.'
      : 'One-off animations take their own length; loops keep the action’s length.';
  }
  /** Lays the panel over the settings column, below the top bar. */
  function place() {
    const column = document.querySelector('.inspector')?.getBoundingClientRect();
    dialog.style.top = `${Math.max(0, column?.top ?? 0)}px`;
    dialog.style.width = `${Math.min(innerWidth, Math.max(280, column?.width ?? 320))}px`;
  }
  function open(next: ActionMode) {
    if (!o.canEdit()) return;
    mode = next;
    // Already open: + Action or a double-click on the timeline only changes what it does.
    if (dialog.open) { label(); fill(); return; }
    label();
    // A fresh search each time; the group chosen last stays, unless it hides the action being changed.
    search.value = '';
    const now = next === 'swap' ? clipById.get(o.current() ?? '') : undefined;
    if (now && category.value && !searchAnimations('', category.value).includes(now)) category.value = '';
    fill();
    place(); dialog.show();
    const active = grid.querySelector<HTMLElement>('.action-tile.active');
    if (active) active.scrollIntoView({ block: 'center' }); else grid.scrollTop = 0;
    (matchMedia('(pointer:fine)').matches ? search : active ?? search).focus({ preventScroll: true });
  }

  search.addEventListener('input', () => { if (dialog.open) fill(); });
  category.addEventListener('change', () => { if (dialog.open) fill(); });
  $('close-action-picker').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dialog.close(); } });
  addEventListener('resize', () => { if (dialog.open) place(); });
  // Enter in the search picks the first match.
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter' && dialog.open) { e.preventDefault(); grid.querySelector<HTMLButtonElement>('.action-tile')?.click(); } });
  grid.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tiles = [...grid.querySelectorAll<HTMLButtonElement>('.action-tile')], at = tiles.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const columns = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    tiles[Math.max(0, Math.min(tiles.length - 1, at + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key]!))].focus();
  });

  // The panel follows the selection: choosing another action or character while it's open retargets it.
  return { open, refresh: () => { if (dialog.open) { label(); fill(); } } };
}
