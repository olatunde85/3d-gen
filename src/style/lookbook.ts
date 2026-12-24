/**
 * The Lookbook: the look's name and its pieces on the left, each listed like a plate in the collection book (its
 * code, name, colour and how it is worn), and the muse who wears it; the character live on its set in the middle;
 * on the right, picture cards of the character worn every other way and in every other colour, then the other
 * pieces for the chosen slot; the lineup of every look along the bottom.
 *
 * Everything changes the character at once (a card's picture shows what it will do, there is nothing to confirm),
 * and Undo takes it back. On a phone the
 * pieces are labelled on the character itself: tapping one opens a sheet with its alternatives while the look stays
 * live above it.
 */
import { clipById } from '../core/anim/clips';
import { loadMocap } from '../core/anim/clips/mocap-store';
import { WEAR_EXCLUSIVE, WEAR_LABELS, type WearState } from '../core/garments';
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
/** Short names for the ways of wearing, as words under a piece. */
/** A way of wearing that turns on and off: its row's title and the card names for off and on. */
const TOGGLES: [WearState, string, string, string][] = [['open', 'Front', 'Closed', 'Open'], ['rolled', 'Sleeves', 'Down', 'Rolled'], ['long', 'Sleeves', 'Short', 'Long'], ['cuffed', 'Hems', 'Plain', 'Cuffed']];
const WEAR_WORDS: Record<WearState, string> = { tucked: 'tucked', halfTucked: 'half tuck', open: 'open', long: 'long sleeves', rolled: 'rolled', cuffed: 'cuffed' };
const VIEWS: [string, number][] = [['Front', 0], ['¾', -28], ['Side', -90], ['Back', 180]];
const MOTIONS: [string, string][] = [['Stand', 'idle'], ['Walk', 'walk'], ['Turn', 'turn']];
/** Where each slot's label points on the character (a bone), on a phone. */
const LABEL_BONES: Record<Slot, string> = { top: 'spine03', jacket: 'upperarm01.L', bottom: 'upperleg01.R', shoes: 'foot.L' };

interface State { look: string; slot: Slot; filter: 'all' | 'women' | 'men' | 'dresses'; stage: string; view: number; motion: string; /** The muse last chosen for each wearer. */ muses: Partial<Record<'women' | 'men', string>> }
const KEY = 'ara.style';
const saved = (): Partial<State> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

export function lookbook(ctx: Ctx, w: Wardrobe, hist: History, previews: Previews) {
  const { store, viewer } = ctx;
  const firstVisit = !saved().look;
  const st: State = { look: w.looks[0]?.id ?? '', slot: 'top', filter: 'all', stage: 'wall', view: 0, motion: 'idle', muses: {}, ...saved() };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage unavailable */ } };
  const look = () => w.looks.find((l) => l.id === st.look);
  const p = () => store.params;
  const piece = (id: string) => w.byId.get(id);
  const worn = (slot: Slot): string => (slot === 'bottom' && piece(p().top)?.dress ? 'none' : p()[slot]);
  const wear = (id: string): WearState[] => p().garmentStyles[id]?.wear ?? [];
  const women = () => p().gender < 0.5;

  /** Puts a piece on (or 'none'), keeping how it was worn last time. A dress takes the bottom off; a bottom takes a dress off. */
  const putPatch = (slot: Slot, id: string): Partial<HumanParams> => {
    const patch: Partial<HumanParams> = { outfit: 'none', [slot]: id };
    if (slot === 'top' && piece(id)?.dress) patch.bottom = 'none';
    if (slot === 'top' && !piece(id)?.dress && p().bottom === 'none') patch.bottom = fallbackBottom();
    if (slot === 'bottom' && piece(p().top)?.dress) patch.top = fallbackTop();
    // Another colour of the same piece is worn the same way.
    const was = worn(slot);
    if (was !== 'none' && id !== 'none' && piece(was)?.family === piece(id)?.family && wear(was).length) patch.garmentStyles = { ...p().garmentStyles, [id]: { ...p().garmentStyles[id], wear: wear(was) } };
    return patch;
  };
  const put = (slot: Slot, id: string) => { store.set(putPatch(slot, id)); store.emit('sync'); };
  const fallbackTop = () => (women() ? 'ara_tee_rib' : 'ara_tee');
  const fallbackBottom = () => (women() ? 'ara_jeans_ankle' : 'ara_jeans');
  const wearPatch = (id: string, next: WearState[]): Partial<HumanParams> => ({ garmentStyles: { ...p().garmentStyles, [id]: { ...p().garmentStyles[id], wear: next } } });
  const toggleWear = (id: string, s: WearState) => {
    const on = wear(id), apart = WEAR_EXCLUSIVE.find((g) => g.includes(s)) ?? [s];
    const next = on.includes(s) ? on.filter((x) => x !== s) : [...on.filter((x) => !apart.includes(x)), s];
    store.set(wearPatch(id, next));
    store.emit('sync');
  };
  /** The states a piece can be worn in here: a top tucks only into a bottom. */
  const states = (id: string) => (piece(id)?.states ?? []).filter((s) => (s !== 'tucked' && s !== 'halfTucked') || (worn('bottom') !== 'none' && !piece(id)?.dress));
  /** One piece per family for a slot, the worn member standing for its family; the wearer's own pieces first. */
  const choices = (slot: Slot): Piece[] => {
    const all = w.pieces.filter((x) => x.slot === slot), seen = new Map<string, Piece>();
    for (const x of all) if (!seen.has(x.family) || x.id === worn(slot)) seen.set(x.family, x);
    const mine = (x: Piece) => (x.wearer === 'all' || (x.wearer === 'women') === women() ? 0 : 1);
    return [...seen.values()].sort((a, b) => mine(a) - mine(b) || Number(a.dress) - Number(b.dress));
  };
  const family = (id: string) => { const f = piece(id)?.family; return f ? w.pieces.filter((x) => x.family === f) : []; };
  const step = (slot: Slot, d: number) => {
    const list = choices(slot).filter((x) => slot !== 'bottom' || !x.dress), fam = piece(worn(slot))?.family;
    const i = list.findIndex((x) => x.family === fam);
    const opts = slot === 'jacket' ? [undefined, ...list] : list;
    const at = slot === 'jacket' ? i + 1 : i;
    const next = opts[(at + d + opts.length) % opts.length];
    put(slot, next?.id ?? 'none');
  };

  // ── The look (left) ──
  const lookBox = $('#look');
  const renderLook = () => {
    const l = look(), mine = l && wearsLook(p(), l);
    const dress = piece(p().top)?.dress;
    lookBox.replaceChildren(
      el('div', { className: 'kicker accent', textContent: l ? `${mine ? 'Look' : 'From look'} ${l.id} · ${l.kind}` : 'Your look' }),
      el('h1', { textContent: l ? (mine ? l.name : `${l.name}, your way`) : 'Your look' }),
      el('p', { className: 'lede', textContent: l?.lede ?? 'Pick a look from the lineup, or change any piece.' }),
      ...(p().outfit !== 'none' ? [el('p', { className: 'hint', textContent: 'Wearing a full outfit from the builder. Pick a look, or any piece, to dress in separates.' })] : []),
      el('div', { className: 'plates' }, ...SLOTS.filter((s) => !(s === 'bottom' && dress)).map((s, i) => plate(s, l, i + 1, dress))),
      musePicker(),
    );
  };
  // ── The muse: who wears it ──
  const yours = (): Muse | undefined => {
    const b = loadSaved();
    return b && !b.imported ? { id: 'yours', name: 'Yours', about: 'Your character from the builder', params: bodyParams(b, DEFAULT_PARAMS), picture: '' } : undefined;
  };
  const bodies = new Map(w.muses.map((m) => [m.id, bodyParams(m.params, DEFAULT_PARAMS)]));
  const muses = () => [...w.muses, ...(yours() ? [yours()!] : [])];
  const bodyOf = (m: Muse) => bodies.get(m.id) ?? m.params;
  const museNow = () => muses().find((m) => hasBody(p(), bodyOf(m)));
  const wearerOf = (m: Muse) => ((m.params.gender ?? 1) < 0.5 ? 'women' : 'men');
  /** Dresses `m`: the clothes stay, unless they are cut for the other wearer, when it wears the last look for its own. */
  const museFor = (m: Muse): Partial<HumanParams> => {
    const who = wearerOf(m), patch = { ...bodyOf(m) };
    st.muses[who] = m.id; save();
    const cut = SLOTS.some((s) => { const x = piece(worn(s)); return x && x.wearer !== 'all' && x.wearer !== who; });
    if (!cut) return patch;
    const l = look()?.wearer === who ? look() : w.looks.find((x) => x.wearer === who);
    if (l) { st.look = l.id; save(); Object.assign(patch, lookParams(p(), l)); }
    return patch;
  };
  const musePicker = () => {
    const now = museNow();
    return el('div', { className: 'muse' },
      el('div', { className: 'kicker', textContent: now ? `Muse · ${now.name}` : 'Muse' }),
      el('p', { className: 'about', textContent: now?.about ?? 'Pick who wears it.' }),
      el('div', { className: 'faces' }, ...muses().map((m) => {
        const b = el('button', { className: `face${m === now || m.id === now?.id ? ' on' : ''}${m.id === 'yours' ? ' yours' : ''}`, title: `${m.name} · ${m.about}`, ariaLabel: m.name });
        if (m.picture) b.style.backgroundImage = `url(${m.picture})`;
        else b.textContent = 'You';
        b.addEventListener('click', () => { if (m.id !== now?.id) { store.set(museFor(m)); store.emit('sync'); } });
        return b;
      })));
  };
  const plate = (slot: Slot, l: Look | undefined, n: number, dress?: boolean) => {
    const id = worn(slot), pc = piece(id), on = st.slot === slot;
    const row = el('div', { className: `plate${on ? ' on' : ''}${id === 'none' ? ' empty' : ''}`, tabIndex: 0 });
    row.addEventListener('click', () => { st.slot = slot; save(); renderLook(); renderCards(); });
    row.addEventListener('keydown', (e) => { if (e.key === 'Enter') row.click(); });
    const code = el('span', { className: 'code', textContent: `${l ? `${l.id}-0${n}` : `0${n}`} · ${slot === 'top' && dress ? 'Dress' : SLOT_NAMES[slot]}` });
    const name = el('span', { className: 'nm', textContent: id === 'none' ? (slot === 'jacket' ? '+ Add a layer' : 'None') : pc?.name ?? id });
    const words = el('span', { className: 'wear' }, ...(pc?.hex ? [el('i', { className: 'chip', style: `background:${dyeOf(id) ?? pc.hex}` }), el('span', { className: 'col', textContent: colourName(id) ?? pc.hex })] : []), ...states(id).flatMap((s) => {
      const b = el('button', { className: wear(id).includes(s) ? 'on' : '', textContent: WEAR_WORDS[s], title: WEAR_LABELS[s] });
      b.addEventListener('click', (e) => { e.stopPropagation(); toggleWear(id, s); });
      return [el('i', { textContent: '·' }), b];
    }));
    const steps = el('span', { className: 'steps' }, ...([[-1, '‹', 'Previous'], [1, '›', 'Next']] as const).map(([d, t, label]) => {
      const b = el('button', { textContent: t, title: `${label} ${SLOT_NAMES[slot].toLowerCase()}`, ariaLabel: `${label} ${SLOT_NAMES[slot].toLowerCase()}` });
      b.addEventListener('click', (e) => { e.stopPropagation(); step(slot, d); });
      return b;
    }));
    row.append(code, name, words, steps);
    // Every pair of shoes in view at once, a click away.
    if (slot === 'shoes') row.append(el('div', { className: 'shoe-row' }, ...choices('shoes').map((x) => {
      const b = el('button', { className: `shoe${x.id === id ? ' on' : ''}`, title: `${x.name}${x.colour ? `, ${x.colour}` : ''}`, ariaLabel: x.name });
      if (x.picture) b.style.backgroundImage = `url(${x.picture})`;
      b.addEventListener('click', (e) => { e.stopPropagation(); put('shoes', x.id); });
      return b;
    })));
    return row;
  };

  // ── Ways to wear and colours (right): picture cards of the user's own character, each a change made at once ──
  const detail = $('#detail');
  /** The cards on the page by picture, so a picture made in the background reaches every card showing it. */
  let cards = new Map<string, HTMLElement[]>();
  const card = (label: string, patch: Partial<HumanParams>, on: boolean, chip?: string) => {
    const params = { ...p(), ...patch }, k = pictureKey(params);
    const b = el('button', { className: `card${on ? ' on' : ''}`, title: label });
    const pic = el('span', { className: 'pic' });
    const url = previews.get(params);
    if (url) pic.style.backgroundImage = `url(${url})`;
    else pic.classList.add('waiting');
    b.append(pic, el('span', { className: 'cn' }, ...(chip ? [el('i', { className: 'chip', style: `background:${chip}` })] : []), el('span', { textContent: label })));
    b.addEventListener('click', () => { if (!on) { store.set(patch); store.emit('sync'); } });
    cards.set(k, [...(cards.get(k) ?? []), pic]);
    wanted.push({ params, done: (u) => { for (const x of cards.get(k) ?? []) { x.classList.remove('waiting'); x.style.backgroundImage = `url(${u})`; } } });
    return b;
  };
  let wanted: { params: HumanParams; done: (url: string) => void }[] = [];
  /** The ways the worn pieces can be worn, a row of cards each: how a top is tucked, then each piece's open, sleeves and hems. */
  const waysRows = (): HTMLElement[] => {
    const rows: HTMLElement[] = [];
    const top = worn('top'), on = (id: string) => wear(id);
    const tucks = states(top).filter((x) => x === 'tucked' || x === 'halfTucked');
    if (tucks.length) {
      const now = on(top).find((x) => x === 'tucked' || x === 'halfTucked');
      const rest = on(top).filter((x) => x !== 'tucked' && x !== 'halfTucked');
      rows.push(row(`Tuck · ${piece(top)?.name ?? ''}`, [
        card('Untucked', wearPatch(top, rest), !now),
        ...tucks.map((t) => card(t === 'tucked' ? 'Tucked' : 'Half tuck', wearPatch(top, [...rest, t]), now === t)),
      ]));
    }
    for (const slot of ['jacket', 'top', 'bottom'] as Slot[]) {
      const id = worn(slot);
      if (id === 'none') continue;
      for (const [s, title, off, onName] of TOGGLES) {
        if (!states(id).includes(s)) continue;
        const has = on(id).includes(s), without = on(id).filter((x) => x !== s);
        rows.push(row(`${title} · ${piece(id)?.name ?? ''}`, [card(off, wearPatch(id, without), !has), card(onName, wearPatch(id, [...without, s]), has)]));
      }
    }
    return rows;
  };
  /** The colour a piece is worn in: its dye, or as made. */
  const dyeOf = (id: string) => p().garmentStyles[id]?.color;
  const colourName = (id: string) => { const d = dyeOf(id); return d ? DYES.find(([, h]) => h === d)?.[0] ?? d : piece(id)?.colour; };
  const dyePatch = (id: string, hex: string | undefined): Partial<HumanParams> => {
    const { color: _, ...rest } = p().garmentStyles[id] ?? {};
    return { garmentStyles: { ...p().garmentStyles, [id]: hex ? { ...rest, color: hex } : rest } };
  };
  /** The chosen slot's colours: the colours its piece is made in, then the colours it can be dyed. */
  const colourRows = (slot: Slot): HTMLElement[] => {
    const id = worn(slot), pc = piece(id), fam = family(id);
    if (id === 'none' || !pc || (slot === 'bottom' && piece(p().top)?.dress)) return [];
    const rows: HTMLElement[] = [];
    const title = `${slot === 'top' && pc.dress ? 'Dress' : SLOT_NAMES[slot]} · ${pc.name}`;
    if (fam.length > 1 || pc.dye) rows.push(row(fam.length > 1 ? `As made · ${pc.name}` : title, fam.map((x) => card(x.colour ?? x.id, { ...putPatch(slot, x.id), ...(x.id === id ? dyePatch(id, undefined) : {}) }, x.id === id && !dyeOf(id), x.hex))));
    if (pc.dye) {
      const made = new Set(fam.map((x) => x.colour?.toLowerCase()));
      rows.push(row('Dyed', DYES.filter(([n]) => !made.has(n.toLowerCase())).map(([n, hex]) => card(n, dyePatch(id, hex), dyeOf(id) === hex, hex))));
    }
    return rows;
  };
  const row = (title: string, items: HTMLElement[]) => el('div', { className: 'cardrow' }, el('div', { className: 'rowtitle', textContent: title }), el('div', { className: `cards n${Math.min(items.length, 3)}` }, ...items));

  const renderDetail = (box: HTMLElement, slot: Slot) => {
    const parts: HTMLElement[] = [];
    const ways = waysRows(), colours = colourRows(slot);
    if (ways.length) parts.push(el('div', { className: 'kicker', textContent: 'Ways to wear' }), ...ways);
    if (colours.length) parts.push(el('div', { className: 'kicker', textContent: 'Colours' }), ...colours);
    const l = look();
    if (l?.note && wearsLook(p(), l) && box === detail) parts.push(el('div', { className: 'kicker', textContent: 'Style note' }), el('p', { className: 'note', textContent: l.note }));
    const list = choices(slot).filter((x) => slot !== 'bottom' || !x.dress);
    parts.push(el('div', { className: 'kicker', textContent: slot === 'top' ? 'Other tops and dresses' : slot === 'jacket' ? 'Other layers' : slot === 'bottom' ? 'Other bottoms' : 'Other shoes' }),
      el('div', { className: 'tiles' }, ...(slot === 'jacket' ? [tile(slot, undefined)] : []), ...list.map((x) => tile(slot, x))));
    box.replaceChildren(...parts);
  };
  /** Redraws the cards and asks for their pictures (the ones still missing are made after the stage's character). */
  const renderCards = () => {
    cards = new Map(); wanted = [];
    renderDetail(detail, st.slot);
    if (sheetSlot) openSheet(sheetSlot);
  };
  store.on('character', () => previews.want(wanted));

  const tile = (slot: Slot, x: Piece | undefined) => {
    const on = x ? piece(worn(slot))?.family === x.family : worn(slot) === 'none';
    const b = el('button', { className: `tile${on ? ' on' : ''}`, title: x ? `${x.name}${x.colour ? `, ${x.colour}` : ''}` : 'No layer' });
    const pic = el('span', { className: `pic ${slot}` });
    if (x?.picture) pic.style.backgroundImage = `url(${x.picture})`;
    else pic.style.background = x?.hex ?? 'transparent';
    b.append(pic, el('span', { className: 'tn', textContent: x ? x.name : 'None' }));
    b.addEventListener('click', () => put(slot, x?.id ?? 'none'));
    return b;
  };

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
      const b = el('button', { className: `fig${on ? ' on' : ''}${l.id === st.look ? ' last' : ''}`, title: `${l.id} · ${l.name}` });
      b.append(el('span', { className: 'pic', style: `background-image:url(${w.lookPicture(l.id)})` }), el('span', { className: 'code', textContent: l.id }), el('span', { className: 'nm', textContent: l.name }));
      b.addEventListener('click', () => wearLook(l));
      return b;
    }));
  };
  const wearLook = (l: Look) => {
    st.look = l.id; save();
    const patch = lookParams(p(), l), now = museNow();
    if (!now || wearerOf(now) !== l.wearer) {
      const m = w.muses.find((x) => x.id === st.muses[l.wearer]) ?? w.muses.find((x) => x.id === l.muse) ?? w.muses.find((x) => wearerOf(x) === l.wearer);
      if (m) { st.muses[l.wearer] = m.id; Object.assign(patch, bodyOf(m)); }
    }
    save();
    store.set(patch);
    store.emit('sync');
  };

  // ── The stage ──
  const seg = (box: HTMLElement, items: [string, () => void, () => boolean][]) => {
    const render = () => box.replaceChildren(...items.map(([label, go, on]) => {
      const b = el('button', { className: on() ? 'on' : '', textContent: label });
      b.addEventListener('click', () => { go(); renderStage(); });
      return b;
    }));
    return render;
  };
  const play = (id: string) => {
    st.motion = id; save();
    viewer.turnSpeed = id === 'turn' ? 36 : 0;
    // A walk goes somewhere and back: down the catwalk towards the audience on the runway, out from the wall on the wall,
    // elsewhere across the set the way the character faces; a moment's pose at the end, a half turn, the walk back seen
    // from behind, another half turn.
    if (id === 'walk' && st.stage === 'runway') viewer.facing = 0;
    const c = Math.cos((viewer.facing * Math.PI) / 180);
    const span: [number, number] = st.stage === 'runway' ? [-9, 5] : st.stage === 'wall' ? (c < -0.2 ? [-8, 0] : c > 0.2 ? [0, 8] : [-4, 4]) : [-4.5, 4.5];
    const clip = clipById.get(id === 'turn' ? 'idle' : id) ?? null;
    if (id === 'model_walk') { play('walk'); return; }
    viewer.route = null;
    if (id === 'walk') void loadMocap().then(() => {
      if (st.motion !== id || !clip) return;
      viewer.play(clip);
      viewer.route = { from: span[0], to: span[1], walk: clip, hold: clipById.get('pose_contrapposto'), holdFor: 1.2, turn: clipById.get('turn_left_180')!, turnBack: clipById.get('turn_right_180')! };
    });
    else viewer.play(clip);
  };
  const renderViews = seg($('#views'), VIEWS.map(([label, deg]) => [label, () => { st.view = deg; save(); viewer.facing = deg; play(st.motion === 'turn' ? 'idle' : st.motion); }, () => st.motion !== 'turn' && st.view === deg]));
  const renderMotion = seg($('#motion'), MOTIONS.map(([label, id]) => [label, () => play(id), () => st.motion === id]));
  const renderSets = seg($('#sets'), STAGES.map((s) => [s.name, () => { st.stage = s.id; save(); void showStage(viewer, s.id); play(st.motion); }, () => st.stage === s.id]));
  const renderStage = () => { renderViews(); renderMotion(); renderSets(); };

  const undo = $<HTMLButtonElement>('#undo'), redo = $<HTMLButtonElement>('#redo');
  undo.addEventListener('click', () => hist.undo());
  redo.addEventListener('click', () => hist.redo());
  const syncUndo = () => { undo.disabled = !hist.canUndo(); redo.disabled = !hist.canRedo(); };
  hist.onChange(syncUndo);

  // ── On a phone: labels on the character and a sheet ──
  const labels = $('#labels'), sheet = $('#sheet');
  const phone = matchMedia('(max-width: 760px)');
  let sheetSlot: Slot | 'muse' | null = null;
  const museBtn = el('button', { className: 'muse-btn', ariaLabel: 'Muse' });
  museBtn.addEventListener('click', () => openSheet('muse'));
  $('#stage').append(museBtn);
  const openSheet = (slot: Slot | 'muse' | null) => {
    sheetSlot = slot;
    sheet.hidden = !slot;
    document.body.classList.toggle('sheet-open', !!slot);
    if (!slot) return;
    const close = el('button', { className: 'close', textContent: 'Done', ariaLabel: 'Close' });
    close.addEventListener('click', () => openSheet(null));
    const body = el('div', { className: 'sheet-body' });
    if (slot === 'muse') body.append(musePicker());
    else { renderDetail(body, slot); previews.want(wanted); }
    const title = slot === 'muse' ? 'Muse' : slot === 'top' && piece(p().top)?.dress ? 'Dress' : SLOT_NAMES[slot];
    sheet.replaceChildren(el('div', { className: 'grab' }), el('div', { className: 'sheet-head' }, el('b', { textContent: title }), close), body);
  };
  const renderMuseBtn = () => {
    const m = museNow();
    museBtn.style.backgroundImage = m?.picture ? `url(${m.picture})` : '';
    museBtn.textContent = m?.picture ? '' : 'You';
  };
  const renderLabels = () => {
    renderMuseBtn();
    const dress = piece(p().top)?.dress;
    labels.replaceChildren(...SLOTS.filter((s) => worn(s) !== 'none' && !(s === 'bottom' && dress)).map((s) => {
      const pc = piece(worn(s)), on = wear(worn(s)).map((x) => WEAR_WORDS[x]).join(' · ');
      const b = el('button', { className: `tag ${s}` }, el('i', { className: 'dot' }), el('span', { className: 'lb' }, el('b', { textContent: pc?.name ?? worn(s) }), el('small', { textContent: on || pc?.colour || '' })));
      b.dataset.slot = s;
      b.addEventListener('click', () => openSheet(s));
      return b;
    }));
  };
  // Labels follow the character as it moves.
  const place = () => {
    if (phone.matches) for (const b of labels.querySelectorAll<HTMLElement>('.tag')) {
      const pt = viewer.bonePoint(LABEL_BONES[b.dataset.slot as Slot]);
      if (!pt) continue;
      const left = b.dataset.slot === 'top';
      b.classList.toggle('left', left);
      b.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y)}px)`;
    }
    requestAnimationFrame(place);
  };
  requestAnimationFrame(place);

  const renderAll = () => {
    renderLook(); renderCards(); renderLineup(); renderStage(); renderLabels(); syncUndo();
    const l = look();
    $('#collection').textContent = l ? `Collection 01 · ${l.kind}` : 'Collection 01';
  };
  store.on('sync', renderAll);
  store.on('params', () => { renderLook(); renderCards(); renderLineup(); renderLabels(); syncUndo(); });

  $('#fit-check').addEventListener('click', async () => { await ctx.whenIdle(); fitCheck(viewer, look(), SLOTS.map((s) => piece(worn(s))).filter((x): x is Piece => !!x), !!look() && wearsLook(p(), look()!)); });

  // Opening: the saved set and pose; the first visit wears the first look.
  void showStage(viewer, st.stage);
  viewer.facing = st.view;
  play(st.motion);
  const first = look();
  if (first && firstVisit) wearLook(first);
  renderAll();
}
