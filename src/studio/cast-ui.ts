/**
 * The cast panel: a card per character (portrait, name, a menu to swap, edit or remove them), a card to add one,
 * and the character picker used for both adding and swapping (portraits, a search and the groups of the
 * characters page, the characters imported in the builder, and character settings from a file).
 */
import { PRESETS } from '../core/params';
import { GROUPS, presetGroup } from '../core/preset-groups';
import { presetSlug } from '../characters/slug';
import { MAX_ACTORS, type ActorTrack, type StudioProject } from './project';

/** A character to add or swap in: one of Ara's, or one imported in the builder (by id). */
export type CastChoice = { preset: string } | { imported: string };
export interface CastOptions {
  project: () => StudioProject;
  /** The selected character's id, if one is selected. */
  selected: () => string | undefined;
  /** Ara's characters in the cast's preferred order. */
  presets: readonly string[];
  /** Characters imported in the builder and kept in this browser. */
  yours: () => readonly { id: string; name: string }[];
  /** A character's preset name, when it is one of Ara's unchanged; its imported id; or neither (custom). */
  identify: (actor: ActorTrack) => { preset?: string; imported?: string; name: string };
  canEdit: () => boolean;
  select: (id: string) => void;
  add: (choice: CastChoice) => void;
  swap: (choice: CastChoice) => void;
  remove: (id: string) => void;
  /** Character settings saved from the builder, from a file. */
  openFile: () => void;
  /** The link that opens the selected character in the builder (it carries the hand-off back to Studio). */
  editLink: HTMLAnchorElement;
}

const BASE = import.meta.env.BASE_URL;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const display = (name: string) => name.replace(/^The /, '');
const portrait = (preset: string) => `${BASE}media/characters/${presetSlug(preset)}.webp`;

/** A portrait, or the name's first letter for a character without one. */
function face(preset: string | undefined, name: string) {
  if (preset) { const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.src = portrait(preset); return img; }
  const letter = document.createElement('span'); letter.className = 'cast-letter'; letter.setAttribute('aria-hidden', 'true');
  letter.textContent = (display(name).trim()[0] ?? '?').toUpperCase(); return letter;
}

export function setupCast(o: CastOptions) {
  const roster = $('cast-roster'), menu = $('cast-menu'), dialog = $<HTMLDialogElement>('cast-picker');
  const search = $<HTMLInputElement>('cast-search'), grid = $('cast-grid'), chips = $('cast-chips');
  let menuFor: string | undefined, mode: 'add' | 'swap' = 'add', group = '';

  // --- The roster ----------------------------------------------------------------------------------------------
  function render() {
    const project = o.project(), selected = o.selected();
    roster.replaceChildren();
    for (const [i, actor] of project.actors.entries()) {
      const who = o.identify(actor), on = actor.id === selected;
      const row = document.createElement('div'); row.className = 'cast-row'; row.dataset.actor = actor.id; row.classList.toggle('on', on);
      const pick = document.createElement('button'); pick.type = 'button'; pick.className = 'cast-member'; pick.setAttribute('aria-pressed', String(on));
      const text = document.createElement('span'), name = document.createElement('strong'), role = document.createElement('small');
      name.textContent = display(who.name); role.textContent = `Character ${i + 1}`; text.append(name, role);
      const thumb = document.createElement('span'); thumb.className = 'cast-face'; thumb.append(face(who.preset, who.name));
      pick.append(thumb, text); pick.title = `Select ${display(who.name)}`;
      pick.addEventListener('click', () => o.select(actor.id));
      const more = document.createElement('button'); more.type = 'button'; more.className = 'cast-more'; more.textContent = '⋯';
      more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-label', `More for ${display(who.name)}`);
      more.addEventListener('click', (e) => { e.stopPropagation(); if (menuFor === actor.id && !menu.hidden) closeMenu(); else openMenu(actor.id, more); });
      row.append(pick, more); roster.append(row);
    }
    if (project.actors.length < MAX_ACTORS) {
      const add = document.createElement('button'); add.type = 'button'; add.id = 'add-actor'; add.className = 'cast-add';
      add.innerHTML = '<span aria-hidden="true">+</span>Add character'; add.disabled = !o.canEdit();
      add.addEventListener('click', () => open('add')); roster.append(add);
    }
    $('cast-count').textContent = `${project.actors.length} / ${MAX_ACTORS}`;
    if (!menu.hidden && !project.actors.some((a) => a.id === menuFor)) closeMenu();
  }

  // --- A character's menu --------------------------------------------------------------------------------------
  function openMenu(id: string, from: HTMLElement) {
    // Selecting re-renders the roster: place the menu by the new card's button.
    if (o.selected() !== id) { o.select(id); from = roster.querySelector<HTMLElement>(`.cast-row[data-actor="${id}"] .cast-more`) ?? from; }
    menuFor = id;
    const last = o.project().actors.length <= 1, remove = menu.querySelector<HTMLButtonElement>('[data-act=remove]')!;
    remove.disabled = last || !o.canEdit(); remove.title = last ? 'A film needs at least one character.' : '';
    (menu.querySelector('[data-act=swap]') as HTMLButtonElement).disabled = !o.canEdit();
    const box = from.getBoundingClientRect();
    menu.style.top = `${box.bottom + 4}px`; menu.style.left = `${Math.max(8, box.right - 210)}px`;
    menu.hidden = false; from.setAttribute('aria-expanded', 'true');
    menu.querySelector<HTMLElement>('[role=menuitem]:not([disabled]):not([aria-disabled=true])')?.focus();
  }
  function closeMenu(refocus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    const more = roster.querySelector<HTMLButtonElement>(`.cast-row[data-actor="${menuFor}"] .cast-more`);
    more?.setAttribute('aria-expanded', 'false'); if (refocus) more?.focus();
  }
  menu.querySelector('[data-act=swap]')!.addEventListener('click', () => { closeMenu(); open('swap'); });
  menu.querySelector('[data-act=remove]')!.addEventListener('click', () => { const id = menuFor; closeMenu(); if (id) o.remove(id); });
  o.editLink.addEventListener('click', () => closeMenu());
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll<HTMLElement>('[role=menuitem]')].filter((b) => !(b as HTMLButtonElement).disabled && b.getAttribute('aria-disabled') !== 'true');
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); }
  });
  // The menu stays by its button: it closes when the panel scrolls or the window changes size.
  roster.closest('aside')?.addEventListener('scroll', () => closeMenu(), { passive: true });
  addEventListener('resize', () => closeMenu());
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target as Node) && !(e.target as HTMLElement).closest('.cast-more')) closeMenu(); });

  // --- The character picker ------------------------------------------------------------------------------------
  function tile(choice: CastChoice, name: string, preset?: string, current = false) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cast-tile'; b.classList.toggle('active', current);
    if ('preset' in choice) b.dataset.preset = choice.preset; else b.dataset.imported = choice.imported;
    const pic = document.createElement('span'); pic.className = 'cast-tile-picture'; pic.append(face(preset, name));
    const label = document.createElement('strong'); label.textContent = display(name);
    b.append(pic, label); if (current) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { dialog.close(); if (mode === 'add') o.add(choice); else o.swap(choice); });
    return b;
  }
  function fill() {
    const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean), yours = o.yours();
    const swapping = mode === 'swap' ? o.project().actors.find((a) => a.id === o.selected()) : undefined, now = swapping && o.identify(swapping);
    const groups = [...(yours.length ? ['Your characters'] : []), ...GROUPS];
    if (group && !groups.includes(group)) group = '';
    chips.replaceChildren(...['', ...groups].map((g) => {
      const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'set-chip'; chip.textContent = g || 'All';
      chip.setAttribute('aria-pressed', String(g === group)); chip.addEventListener('click', () => { group = g; fill(); }); return chip;
    }));
    const matches = (text: string) => words.every((w) => text.toLowerCase().includes(w));
    const tiles: HTMLElement[] = [];
    const heading = (text: string) => { const h = document.createElement('h3'); h.className = 'set-list-heading'; h.textContent = text; tiles.push(h); };
    if (!group || group === 'Your characters') {
      const own = yours.filter((c) => matches(`${c.name} your own imported`));
      if (own.length) { if (!group) heading('Your characters'); for (const c of own) tiles.push(tile({ imported: c.id }, c.name, undefined, now?.imported === c.id)); }
    }
    if (group !== 'Your characters') {
      const ara = o.presets.filter((n) => (!group || presetGroup(n) === group) && matches(`${n} ${presetGroup(n)} ${PRESETS[n]?.gender !== undefined && PRESETS[n]!.gender! < 0.5 ? 'woman female' : 'man male'}`));
      if (ara.length && !group && yours.length) heading('Ara characters');
      for (const n of ara) tiles.push(tile({ preset: n }, n, n, now?.preset === n));
    }
    grid.replaceChildren(...tiles);
    $('cast-empty').hidden = tiles.some((t) => t.classList.contains('cast-tile'));
  }
  function open(next: 'add' | 'swap') {
    if (!o.canEdit() || dialog.open) return;
    mode = next;
    const swapping = next === 'swap' ? o.project().actors.find((a) => a.id === o.selected()) : undefined;
    $('cast-picker-title').textContent = swapping ? `Swap ${display(o.identify(swapping).name)} for…` : 'Add a character';
    $('cast-picker-hint').textContent = swapping ? 'They keep their actions, place, lines and camera shots.' : 'They join this scene next to the others; give them actions on the timeline.';
    search.value = ''; group = ''; fill();
    dialog.showModal();
    const active = grid.querySelector<HTMLElement>('.cast-tile.active');
    if (active) active.scrollIntoView({ block: 'center' }); else grid.scrollTop = 0;
    (matchMedia('(pointer:fine)').matches ? search : active ?? search).focus({ preventScroll: true });
  }
  search.addEventListener('input', fill);
  $('close-cast-picker').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  $('cast-open-file').addEventListener('click', () => { dialog.close(); o.openFile(); });
  // Arrow keys move between portraits, as in the set picker.
  grid.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tiles = [...grid.querySelectorAll<HTMLButtonElement>('.cast-tile')], at = tiles.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const columns = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key]!;
    tiles[Math.max(0, Math.min(tiles.length - 1, at + step))].focus();
  });

  return { render, open, closeMenu };
}
