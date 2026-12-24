/**
 * The Lookbook: the character live on its set, one panel beside it, and the lineup of every look along the bottom.
 *
 * The panel starts with the look (its name and a line about it), then three tabs:
 *  - Outfit: the pieces worn, one row each. The open row shows the piece's colours, the ways it can be worn (picture
 *    cards of the character worn that way) and the pieces it can be swapped for; shoes show every pair.
 *  - Muse: who wears it.
 *  - Pose & set: standing, walking, turning or a pose, and the set.
 *
 * Everything changes the character at once (a card's picture shows what it will do, there is nothing to confirm),
 * and Undo takes it back. On a phone the pieces are labelled on the character itself: tapping one opens a sheet with
 * its row, and the bar on the stage opens the muse and the pose.
 */
import { CLIPS, clipById } from '../core/anim/clips';
import { loadMocap } from '../core/anim/clips/mocap-store';
import type { WearState } from '../core/garments';
import { DEFAULT_PARAMS, type HumanParams } from '../core/params';
import { loadSaved } from '../app/ui/store';
import type { Ctx } from '../app/ui/context';
import type { History } from '../app/ui/history';
import { $, el } from '../app/ui/dom';
import { DYES, bodyParams, hasBody, lookParams, wearsLook, type Look, type Muse, type Piece, type Slot, type Wardrobe } from './looks';
import { key as pictureKey, type Previews } from './previews';
import { STAGES, showStage } from './stages';
import { fitCheck } from './poster';

const SLOT_NAMES: Record<Slot, string> = { top: 'Top', jacket: 'Layer', bottom: 'Bottom', shoes: 'Shoes' };
const SLOTS: Slot[] = ['top', 'jacket', 'bottom', 'shoes'];
/** A way of wearing that turns on and off: its group's title and the card names for off and on. */
const TOGGLES: [WearState, string, string, string][] = [['open', 'Front', 'Closed', 'Open'], ['rolled', 'Sleeves', 'Down', 'Rolled'], ['long', 'Sleeves', 'Short', 'Long'], ['cuffed', 'Hems', 'Plain', 'Cuffed']];
/** Short names for the ways of wearing, under a piece's name. */
const WEAR_WORDS: Record<WearState, string> = { tucked: 'tucked', halfTucked: 'half tuck', open: 'open', long: 'long sleeves', rolled: 'rolled', cuffed: 'cuffed' };
const VIEWS: [string, number][] = [['Front', 0], ['¾', -28], ['Side', -90], ['Back', 180]];
const MOVES: [string, string][] = [['Stand', 'idle'], ['Walk', 'walk'], ['Turn', 'turn']];
/** Where each slot's label points on the character (a bone), on a phone. */
// Each slot's bone in either skeleton (the MakeHuman names, then the game rig's).
const LABEL_BONES: Record<Slot, string[]> = { top: ['spine03', 'Spine1'], jacket: ['upperarm01.L', 'LeftArm'], bottom: ['upperleg01.R', 'RightUpLeg'], shoes: ['foot.L', 'LeftFoot'] };

type Tab = 'outfit' | 'muse' | 'pose';
interface State {
  look: string; slot: Slot | null; tab: Tab; filter: 'all' | 'women' | 'men' | 'dresses'; stage: string; view: number; motion: string;
  /** The muse last chosen for each wearer. */
  muses: Partial<Record<'women' | 'men', string>>;
}
const KEY = 'ara.style';
const saved = (): Partial<State> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

export function lookbook(ctx: Ctx, w: Wardrobe, hist: History, previews: Previews) {
  const { store, viewer } = ctx;
  const firstVisit = !saved().look;
  const st: State = { look: w.looks[0]?.id ?? '', slot: 'top', tab: 'outfit', filter: 'all', stage: 'wall', view: 0, motion: 'idle', muses: {}, ...saved() };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage unavailable */ } };
  const look = () => w.looks.find((l) => l.id === st.look);
  const p = () => store.params;
  const piece = (id: string) => w.byId.get(id);
  const isDress = () => !!piece(p().top)?.dress;
  const worn = (slot: Slot): string => (slot === 'bottom' && isDress() ? 'none' : p()[slot]);
  const wear = (id: string): WearState[] => p().garmentStyles[id]?.wear ?? [];
  const women = () => p().gender < 0.5;
  const slotName = (slot: Slot) => (slot === 'top' && isDress() ? 'Dress' : SLOT_NAMES[slot]);
  const change = (patch: Partial<HumanParams>) => { store.set(patch); store.emit('sync'); };

  // ── Changing pieces ──
  const fallbackTop = () => (women() ? 'ara_tee_rib' : 'ara_tee');
  const fallbackBottom = () => (women() ? 'ara_jeans_ankle' : 'ara_jeans');
  /** Puts a piece on (or 'none'). A dress takes the bottom off; a bottom takes a dress off; another colour of the same piece is worn the same way. */
  const putPatch = (slot: Slot, id: string): Partial<HumanParams> => {
    const patch: Partial<HumanParams> = { outfit: 'none', [slot]: id };
    if (slot === 'top' && piece(id)?.dress) patch.bottom = 'none';
    if (slot === 'top' && !piece(id)?.dress && p().bottom === 'none') patch.bottom = fallbackBottom();
    if (slot === 'bottom' && isDress()) patch.top = fallbackTop();
    const was = worn(slot);
    if (was !== 'none' && id !== 'none' && piece(was)?.family === piece(id)?.family && wear(was).length) patch.garmentStyles = { ...p().garmentStyles, [id]: { ...p().garmentStyles[id], wear: wear(was) } };
    return patch;
  };
  const wearPatch = (id: string, next: WearState[]): Partial<HumanParams> => ({ garmentStyles: { ...p().garmentStyles, [id]: { ...p().garmentStyles[id], wear: next } } });
  /** The states a piece can be worn in here: a top tucks only into a bottom. */
  const states = (id: string) => (piece(id)?.states ?? []).filter((s) => (s !== 'tucked' && s !== 'halfTucked') || (worn('bottom') !== 'none' && !piece(id)?.dress));
  /** One piece per family for a slot, the worn member standing for its family; the wearer's own pieces first. */
  const choices = (slot: Slot): Piece[] => {
    const all = w.pieces.filter((x) => x.slot === slot && (slot !== 'bottom' || !x.dress)), seen = new Map<string, Piece>();
    for (const x of all) if (!seen.has(x.family) || x.id === worn(slot)) seen.set(x.family, x);
    const mine = (x: Piece) => (x.wearer === 'all' || (x.wearer === 'women') === women() ? 0 : 1);
    return [...seen.values()].sort((a, b) => mine(a) - mine(b) || Number(a.dress) - Number(b.dress));
  };
  const family = (id: string) => { const f = piece(id)?.family; return f ? w.pieces.filter((x) => x.family === f) : []; };
  const dyeOf = (id: string) => p().garmentStyles[id]?.color;
  const colourOf = (id: string) => { const d = dyeOf(id); return d ? DYES.find(([, h]) => h === d)?.[0] ?? d : piece(id)?.colour; };
  const dyePatch = (id: string, hex: string | undefined): Partial<HumanParams> => {
    const { color: _, ...rest } = p().garmentStyles[id] ?? {};
    return { garmentStyles: { ...p().garmentStyles, [id]: hex ? { ...rest, color: hex } : rest } };
  };

  // ── The muse ──
  const yours = (): Muse | undefined => {
    const b = loadSaved();
    return b && !b.imported ? { id: 'yours', name: 'Yours', about: 'Your character from the builder', params: bodyParams(b, DEFAULT_PARAMS), picture: '' } : undefined;
  };
  const bodies = new Map(w.muses.map((m) => [m.id, bodyParams(m.params, DEFAULT_PARAMS)]));
  const muses = () => { const y = yours(); return [...w.muses, ...(y ? [y] : [])]; };
  const bodyOf = (m: Muse) => bodies.get(m.id) ?? m.params;
  const museNow = () => muses().find((m) => hasBody(p(), bodyOf(m)));
  const wearerOf = (m: Muse) => ((m.params.gender ?? 1) < 0.5 ? 'women' : 'men');
  /** Dresses `m`: the clothes stay, unless they are cut for the other wearer, when it wears a look for its own. */
  const museFor = (m: Muse): Partial<HumanParams> => {
    const who = wearerOf(m), patch = { ...bodyOf(m) };
    st.muses[who] = m.id; save();
    const cut = SLOTS.some((s) => { const x = piece(worn(s)); return x && x.wearer !== 'all' && x.wearer !== who; });
    if (!cut) return patch;
    const l = look()?.wearer === who ? look() : w.looks.find((x) => x.wearer === who && x.muse === m.id) ?? w.looks.find((x) => x.wearer === who);
    if (l) { st.look = l.id; save(); Object.assign(patch, lookParams(p(), l)); }
    return patch;
  };
  const wearLook = (l: Look) => {
    st.look = l.id;
    const patch = lookParams(p(), l), now = museNow();
    if (!now || wearerOf(now) !== l.wearer) {
      const m = w.muses.find((x) => x.id === st.muses[l.wearer]) ?? w.muses.find((x) => x.id === l.muse) ?? w.muses.find((x) => wearerOf(x) === l.wearer);
      if (m) { st.muses[l.wearer] = m.id; Object.assign(patch, bodyOf(m)); }
    }
    save();
    change(patch);
  };

  // ── Picture cards (ways to wear), made in the background ──
  /** The cards on the page by picture, so a picture made in the background reaches every card showing it. */
  let cards = new Map<string, HTMLElement[]>();
  let wanted: { params: HumanParams; done: (url: string) => void }[] = [];
  const card = (label: string, patch: Partial<HumanParams>, on: boolean) => {
    const params = { ...p(), ...patch }, k = pictureKey(params);
    const b = el('button', { className: `card${on ? ' on' : ''}`, title: label });
    const pic = el('span', { className: 'pic' });
    const url = previews.get(params);
    if (url) pic.style.backgroundImage = `url(${url})`;
    else pic.classList.add('waiting');
    b.append(pic, el('span', { className: 'cn', textContent: label }));
    b.addEventListener('click', () => { if (!on) change(patch); });
    cards.set(k, [...(cards.get(k) ?? []), pic]);
    wanted.push({ params, done: (u) => { for (const x of cards.get(k) ?? []) { x.classList.remove('waiting'); x.style.backgroundImage = `url(${u})`; } } });
    return b;
  };
  const group = (title: string, ...items: HTMLElement[]) => el('div', { className: 'group' }, el('div', { className: 'gtitle', textContent: title }), ...items);
  /** The ways a slot's piece can be worn: how a top is tucked, then its front, sleeves and hems. */
  const ways = (slot: Slot): HTMLElement[] => {
    const id = worn(slot), out: HTMLElement[] = [];
    if (id === 'none') return out;
    const tucks = slot === 'top' ? states(id).filter((x) => x === 'tucked' || x === 'halfTucked') : [];
    if (tucks.length) {
      const now = wear(id).find((x) => x === 'tucked' || x === 'halfTucked'), rest = wear(id).filter((x) => x !== 'tucked' && x !== 'halfTucked');
      out.push(group('Tuck', el('div', { className: 'cards' }, card('Untucked', wearPatch(id, rest), !now), ...tucks.map((t) => card(t === 'tucked' ? 'Tucked' : 'Half tuck', wearPatch(id, [...rest, t]), now === t)))));
    }
    for (const [s, title, off, onName] of TOGGLES) {
      if (!states(id).includes(s)) continue;
      const has = wear(id).includes(s), without = wear(id).filter((x) => x !== s);
      out.push(group(title, el('div', { className: 'cards' }, card(off, wearPatch(id, without), !has), card(onName, wearPatch(id, [...without, s]), has))));
    }
    return out;
  };
  /** The colours a slot's piece comes in, then the colours it can be dyed: swatches, worn at once. */
  const colours = (slot: Slot): HTMLElement | undefined => {
    const id = worn(slot), pc = piece(id), fam = family(id);
    if (id === 'none' || !pc || slot === 'shoes' || (fam.length < 2 && !pc.dye)) return undefined;
    const sw = (name: string, hex: string | undefined, on: boolean, patch: Partial<HumanParams>) => {
      const b = el('button', { className: `sw${on ? ' on' : ''}`, title: name, ariaLabel: name, style: `background:${hex ?? '#888'}` });
      b.addEventListener('click', () => { if (!on) change(patch); });
      return b;
    };
    const made = new Set(fam.map((x) => x.colour?.toLowerCase()));
    return group(`Colour · ${colourOf(id) ?? ''}`, el('div', { className: 'swatches' },
      ...fam.map((x) => sw(`${x.colour ?? x.id} (as made)`, x.hex, x.id === id && !dyeOf(id), { ...putPatch(slot, x.id), ...(x.id === id ? dyePatch(id, undefined) : {}) })),
      ...(pc.dye ? [el('i', { className: 'sep' }), ...DYES.filter(([n]) => !made.has(n.toLowerCase())).map(([n, hex]) => sw(n, hex, dyeOf(id) === hex, dyePatch(id, hex)))] : [])));
  };
  /** The pieces a slot can be swapped for, one per family (a layer can also come off). */
  const swaps = (slot: Slot) => {
    const tile = (x: Piece | undefined) => {
      const on = x ? piece(worn(slot))?.family === x.family : worn(slot) === 'none';
      const b = el('button', { className: `tile${on ? ' on' : ''}`, title: x ? `${x.name}${x.colour ? `, ${x.colour}` : ''}` : 'No layer' });
      const pic = el('span', { className: `pic ${slot}` });
      if (x?.picture) pic.style.backgroundImage = `url(${x.picture})`;
      b.append(pic, el('span', { className: 'tn', textContent: x ? x.name : 'None' }));
      b.addEventListener('click', () => { if (!on) change(putPatch(slot, x?.id ?? 'none')); });
      return b;
    };
    const title = slot === 'shoes' ? 'All shoes' : worn(slot) === 'none' ? `Add a ${slotName(slot).toLowerCase()}` : 'Swap for';
    return group(title, el('div', { className: `tiles ${slot}` }, ...(slot === 'jacket' ? [tile(undefined)] : []), ...choices(slot).map(tile)));
  };
  /** A piece's row; open, it shows everything the piece can do. */
  const pieceRow = (slot: Slot, n: number, l: Look | undefined, inPanel: boolean) => {
    const id = worn(slot), pc = piece(id), open = !inPanel || st.slot === slot;
    const row = el('div', { className: `piece${open ? ' open' : ''}${id === 'none' ? ' empty' : ''}` });
    const head = el('button', { className: 'phead', ariaExpanded: String(open) });
    const thumb = el('span', { className: `thumb ${slot}` });
    if (pc?.picture) thumb.style.backgroundImage = `url(${pc.picture})`;
    const sub = id === 'none' ? (slot === 'jacket' ? 'Add a layer' : 'None') : [colourOf(id), ...wear(id).map((x) => WEAR_WORDS[x])].filter(Boolean).join(' · ');
    head.append(thumb, el('span', { className: 'ptext' },
      el('span', { className: 'code', textContent: `${l ? `${l.id}-0${n}` : `0${n}`} · ${slotName(slot)}` }),
      el('span', { className: 'nm', textContent: id === 'none' ? (slot === 'jacket' ? 'No layer' : 'None') : pc?.name ?? id }),
      el('span', { className: 'sub' }, ...(pc?.hex && id !== 'none' ? [el('i', { className: 'chip', style: `background:${dyeOf(id) ?? pc.hex}` })] : []), el('span', { textContent: sub }))),
      ...(inPanel ? [el('span', { className: 'chev', textContent: open ? '−' : '+' })] : []));
    if (inPanel) head.addEventListener('click', () => { st.slot = open ? null : slot; save(); renderPanel(); });
    row.append(head);
    if (open) {
      const c = colours(slot), wy = ways(slot);
      row.append(el('div', { className: 'pbody' }, ...(c ? [c] : []), ...wy, swaps(slot)));
    }
    return row;
  };

  // ── The panel ──
  const panel = $('#panel');
  const TABS: [Tab, string][] = [['outfit', 'Outfit'], ['muse', 'Muse'], ['pose', 'Pose & set']];
  const outfitTab = (box: HTMLElement) => {
    const l = look(), list = SLOTS.filter((s) => !(s === 'bottom' && isDress()));
    box.append(...list.map((s, i) => pieceRow(s, i + 1, l, true)));
    if (l?.note && wearsLook(p(), l)) box.append(el('div', { className: 'note' }, el('div', { className: 'gtitle', textContent: 'Style note' }), el('p', { textContent: l.note })));
  };
  const museTab = (box: HTMLElement) => {
    const now = museNow();
    box.append(el('p', { className: 'tabnote', textContent: 'Who wears it. The clothes stay on.' }), el('div', { className: 'muses' }, ...muses().map((m) => {
      const on = m.id === now?.id;
      const b = el('button', { className: `muse${on ? ' on' : ''}`, title: `${m.name} · ${m.about}` });
      const face = el('span', { className: `face${m.picture ? '' : ' yours'}` });
      if (m.picture) face.style.backgroundImage = `url(${m.picture})`;
      else face.textContent = 'You';
      b.append(face, el('b', { textContent: m.name }), el('small', { textContent: m.about }));
      b.addEventListener('click', () => { if (!on) change(museFor(m)); });
      return b;
    })));
  };
  const poses = () => CLIPS.filter((c) => c.category === 'Poses');
  const poseTab = (box: HTMLElement) => {
    const btn = (label: string, on: boolean, go: () => void) => {
      const b = el('button', { className: `opt${on ? ' on' : ''}`, textContent: label });
      b.addEventListener('click', () => { go(); renderPanel(); });
      return b;
    };
    box.append(
      group('Move', el('div', { className: 'opts three' }, ...MOVES.map(([label, id]) => btn(label, st.motion === id, () => play(id))))),
      group('Pose', el('div', { className: 'opts two' }, ...poses().map((c) => btn(c.name, st.motion === c.id, () => play(c.id))))),
      group('Set', el('div', { className: 'opts two' }, ...STAGES.map((s) => btn(s.name, st.stage === s.id, () => { st.stage = s.id; save(); void showStage(viewer, s.id); play(st.motion); })))),
    );
  };
  const renderPanel = () => {
    cards = new Map(); wanted = [];
    const l = look(), mine = !!l && wearsLook(p(), l);
    const tabs = el('div', { className: 'tabs', role: 'tablist' }, ...TABS.map(([t, label]) => {
      const b = el('button', { className: st.tab === t ? 'on' : '', textContent: label, role: 'tab', ariaSelected: String(st.tab === t) });
      b.addEventListener('click', () => { st.tab = t; save(); renderPanel(); });
      return b;
    }));
    const body = el('div', { className: 'pscroll' });
    if (st.tab === 'outfit') outfitTab(body);
    else if (st.tab === 'muse') museTab(body);
    else poseTab(body);
    panel.replaceChildren(
      el('div', { className: 'plook' },
        el('div', { className: 'kicker accent', textContent: l ? `${mine ? 'Look' : 'From look'} ${l.id} · ${l.kind}` : 'Your look' }),
        el('h1', { textContent: l ? (mine ? l.name : `${l.name}, your way`) : 'Your look' }),
        el('p', { className: 'lede', textContent: l?.lede ?? 'Pick a look from the lineup, or change any piece.' })),
      tabs, body);
    if (sheetFor) openSheet(sheetFor);
  };
  store.on('character', () => previews.want(wanted));

  // ── The lineup (bottom) ──
  const strip = $('#strip'), filters = $('#filters');
  const FILTERS: [State['filter'], string][] = [['all', 'All'], ['women', 'Women'], ['men', 'Men'], ['dresses', 'Dresses']];
  const shown = () => w.looks.filter((l) => st.filter === 'all' || (st.filter === 'dresses' ? !!piece(l.top)?.dress : l.wearer === st.filter));
  const renderLineup = () => {
    filters.replaceChildren(...FILTERS.map(([f, label]) => {
      const b = el('button', { className: st.filter === f ? 'on' : '', textContent: label });
      b.addEventListener('click', () => { st.filter = f; save(); renderLineup(); });
      return b;
    }));
    const list = shown();
    $('#lineup-count').textContent = `${list.length} looks`;
    strip.replaceChildren(...list.map((l) => {
      const on = l.id === st.look && wearsLook(p(), l);
      const b = el('button', { className: `fig${on ? ' on' : ''}`, title: `${l.id} · ${l.name}` });
      b.append(el('span', { className: 'pic', style: `background-image:url(${w.lookPicture(l.id)})` }), el('span', { className: 'code', textContent: l.id }), el('span', { className: 'nm', textContent: l.name }));
      b.addEventListener('click', () => wearLook(l));
      return b;
    }));
  };

  // ── The stage ──
  function play(id: string) {
    if (id === 'model_walk') id = 'walk';
    st.motion = id; save();
    viewer.turnSpeed = id === 'turn' ? 36 : 0;
    // A walk goes somewhere: down the catwalk towards the audience on the runway, out from the wall on the wall, elsewhere
    // a few strides the way the character faces (then it starts again), the camera keeping with it.
    viewer.walkway = id === 'walk' ? (st.stage === 'runway' ? [-9, 4] : st.stage === 'wall' ? (Math.cos((viewer.facing * Math.PI) / 180) < -0.2 ? [-4.5, 0] : [0, 4.5]) : [-1.5, 3.5]) : null;
    if (id === 'walk' && st.stage === 'runway') viewer.facing = 0;
    const clip = clipById.get(id === 'turn' ? 'idle' : id) ?? null;
    if (id === 'walk') void loadMocap().then(() => { if (st.motion === id) viewer.play(clip); });
    else viewer.play(clip);
  }
  const views = $('#views');
  const renderViews = () => views.replaceChildren(...VIEWS.map(([label, deg]) => {
    const b = el('button', { className: st.motion !== 'turn' && st.view === deg ? 'on' : '', textContent: label });
    b.addEventListener('click', () => { st.view = deg; save(); viewer.facing = deg; play(st.motion === 'turn' ? 'idle' : st.motion); renderViews(); if (st.tab === 'pose') renderPanel(); });
    return b;
  }));

  const undo = $<HTMLButtonElement>('#undo'), redo = $<HTMLButtonElement>('#redo');
  undo.addEventListener('click', () => hist.undo());
  redo.addEventListener('click', () => hist.redo());
  const syncUndo = () => { undo.disabled = !hist.canUndo(); redo.disabled = !hist.canRedo(); };
  hist.onChange(syncUndo);

  // ── On a phone: labels on the character, a bar for the muse and the pose, and a sheet ──
  const labels = $('#labels'), sheet = $('#sheet'), bar = $('#phone-bar');
  const phone = matchMedia('(max-width: 760px)');
  let sheetFor: Slot | 'muse' | 'pose' | null = null;
  function openSheet(what: Slot | 'muse' | 'pose' | null) {
    sheetFor = what;
    sheet.hidden = !what;
    document.body.classList.toggle('sheet-open', !!what);
    if (!what) return;
    const close = el('button', { className: 'close', textContent: 'Done', ariaLabel: 'Close' });
    close.addEventListener('click', () => openSheet(null));
    const body = el('div', { className: 'sheet-body' });
    if (what === 'muse') museTab(body);
    else if (what === 'pose') poseTab(body);
    else { body.append(pieceRow(what, SLOTS.indexOf(what) + 1, look(), false)); previews.want(wanted); }
    const title = what === 'muse' ? 'Muse' : what === 'pose' ? 'Pose & set' : slotName(what);
    sheet.replaceChildren(el('div', { className: 'grab' }), el('div', { className: 'sheet-head' }, el('b', { textContent: title }), close), body);
  }
  const museBtn = el('button', { className: 'muse-btn', ariaLabel: 'Muse' });
  museBtn.addEventListener('click', () => openSheet('muse'));
  const poseBtn = el('button', { className: 'pose-btn', textContent: 'Pose & set' });
  poseBtn.addEventListener('click', () => openSheet('pose'));
  bar.append(museBtn, poseBtn);
  const renderLabels = () => {
    const m = museNow();
    museBtn.style.backgroundImage = m?.picture ? `url(${m.picture})` : '';
    museBtn.textContent = m?.picture ? '' : 'You';
    labels.replaceChildren(...SLOTS.filter((s) => worn(s) !== 'none').map((s) => {
      const pc = piece(worn(s)), on = wear(worn(s)).map((x) => WEAR_WORDS[x]).join(' · ');
      const b = el('button', { className: `tag ${s}` }, el('i', { className: 'dot' }), el('span', { className: 'lb' }, el('b', { textContent: pc?.name ?? worn(s) }), el('small', { textContent: on || colourOf(worn(s)) || '' })));
      b.dataset.slot = s;
      b.addEventListener('click', () => openSheet(s));
      return b;
    }));
  };
  // Labels follow the character as it moves.
  const place = () => {
    if (phone.matches) for (const b of labels.querySelectorAll<HTMLElement>('.tag')) {
      const pt = LABEL_BONES[b.dataset.slot as Slot].map((n) => viewer.bonePoint(n)).find(Boolean);
      if (!pt) continue;
      b.classList.toggle('left', b.dataset.slot === 'top');
      // The shoes' label sits above the ankle, clear of the bar at the foot of the stage.
      b.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y - (b.dataset.slot === 'shoes' ? 40 : 0))}px)`;
    }
    requestAnimationFrame(place);
  };
  requestAnimationFrame(place);

  const renderAll = () => {
    renderPanel(); renderLineup(); renderViews(); renderLabels(); syncUndo();
    const l = look();
    $('#collection').textContent = l ? `Collection 01 · ${l.kind}` : 'Collection 01';
  };
  store.on('sync', renderAll);
  store.on('params', () => { renderPanel(); renderLineup(); renderLabels(); syncUndo(); });

  $('#fit-check').addEventListener('click', async () => { await ctx.whenIdle(); fitCheck(viewer, look(), SLOTS.map((s) => piece(worn(s))).filter((x): x is Piece => !!x), !!look() && wearsLook(p(), look()!)); });

  // Opening: the saved set and pose; the first visit wears the first look.
  void showStage(viewer, st.stage);
  viewer.facing = st.view;
  play(st.motion);
  const first = look();
  if (first && firstVisit) wearLook(first);
  renderAll();
}
