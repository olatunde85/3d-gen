/**
 * The Lookbook: the character live on its set, one panel beside it, and the lineup of every look along the bottom.
 *
 * The panel starts with the look (its name and a line about it), then three tabs:
 *  - Outfit: the pieces worn, one row each. The open row shows the piece's colours, the ways it can be worn (picture
 *    cards of the character worn that way) and the pieces it can be swapped for; shoes show every pair.
 *  - Muse: who wears it: Ara Style's muses, the user's own (brought in from the builder's saved settings), and the
 *    builder's character. The muse wearing the look can be opened in the builder, clothes and all.
 *  - Pose & set: standing, walking, turning or a pose, and the set.
 *
 * Everything changes the character at once (a card's picture shows what it will do, there is nothing to confirm),
 * and Undo takes it back. On a phone the pieces are labelled on the character itself: tapping one opens a sheet with
 * its row, and the bar on the stage opens the muse and the pose.
 */
import { CLIPS, clipById } from '../core/anim/clips';
import { loadMocap } from '../core/anim/clips/mocap-store';
import { sewnStates, sewnVariant, type WearState } from '../core/garments';
import { DEFAULT_PARAMS, type HumanParams } from '../core/params';
import { loadSaved } from '../app/ui/store';
import type { Ctx } from '../app/ui/context';
import type { History } from '../app/ui/history';
import { $, el } from '../app/ui/dom';
import { count, countOnce } from '../core/usage';
import { DYES, TIE_TOPS, bodyParams, hasBody, lookParams, wearsLook, type Look, type Muse, type Piece, type Slot, type Wardrobe } from './looks';
import type { AskLook } from './ask';
import { describe, flatSvg } from './flats';
import { STAGES, showStage } from './stages';
import { fitCheck, type PosterLook } from './poster';
import { captureBar } from './capture';
import { findMarks, withoutMarks } from './mark';
import { removeLook, restoreLook, saveLook, savedLooks, type Framing, type SavedLook } from './saved';
import { addMuse, ownMuses, removeMuse, restoreMuse, setMusePicture, type OwnMuse } from './own-muses';
import { readCharacterSettings } from '../app/character-file';
import { encodeCharacter } from '../app/share';
import { packOutfits, packSlot, RIGHT_WRIST } from '../core/packs/garments';
import { onPacksChange } from '../core/packs/registry';
import { GLASSES, HATS, BAGS, JEWELLERY, applyGlasses, applyHat, glassesOf, hatOf, toggleAccessory } from '../app/ui/quick-data';

const SLOT_NAMES: Record<Slot, string> = { top: 'Top', jacket: 'Layer', bottom: 'Bottom', shoes: 'Shoes' };
const SLOTS: Slot[] = ['top', 'jacket', 'bottom', 'shoes'];
/** The shirts a tie goes under, worn buttoned at the collar. */
/** A way of wearing that turns on and off: its group's title and the card names for off and on. */
const TOGGLES: [WearState, string, string, string][] = [['open', 'Front', 'Closed', 'Open'], ['rolled', 'Sleeves', 'Down', 'Rolled'], ['long', 'Sleeves', 'Short', 'Long'], ['cuffed', 'Hems', 'Plain', 'Cuffed'], ['buttoned', 'Collar', 'Unbuttoned', 'Buttoned'], ['unbuttoned', 'Collar', 'Buttoned', 'Unbuttoned']];
/** Short names for the ways of wearing, under a piece's name. */
const WEAR_WORDS: Record<WearState, string> = { tucked: 'tucked', halfTucked: 'half tuck', open: 'open', long: 'long sleeves', rolled: 'rolled', cuffed: 'cuffed', buttoned: 'buttoned', unbuttoned: 'unbuttoned' };
/** Short words for each choice on a way-to-wear card (off, on). */
const CARD_WORDS: Partial<Record<WearState, [string, string]>> = { open: ['Closed', 'Open'], rolled: ['Unrolled', 'Rolled'], long: ['Short sleeve', 'Long sleeve'], cuffed: ['Plain hem', 'Cuffed'], buttoned: ['Unbuttoned', 'Buttoned'], unbuttoned: ['Buttoned', 'Unbuttoned'] };
const VIEWS: [string, number][] = [['Front', 0], ['¾', -28], ['Side', -90], ['Back', 180]];
const MOVES: [string, string][] = [['Stand', 'idle'], ['Walk', 'walk'], ['Turn', 'turn']];
const FRAMINGS: [Framing, string][] = [['full', 'Full body'], ['portrait', 'Portrait'], ['feet', 'Footwear'], ['ears', 'Earrings'], ['wrist_l', 'Left wrist'], ['wrist_r', 'Right wrist']];
/** Where each slot's label points on the character (a bone), on a phone. */
// Each slot's bone in either skeleton (the MakeHuman names, then the game rig's).
const LABEL_BONES: Record<Slot, string[]> = { top: ['spine03', 'Spine1'], jacket: ['upperarm01.L', 'LeftArm'], bottom: ['upperleg01.R', 'RightUpLeg'], shoes: ['foot.L', 'LeftFoot'] };

/** The extras that suit a lookbook (the builder has more: hard hats, kettlebells…). */
const STYLE_HATS = HATS.filter((h) => ['none', 'baseball_cap', 'fedora01', 'beret'].includes(h.id));
const STYLE_BAGS = BAGS.filter((b) => ['none', 'handbag', 'straw_tote', 'briefcase', 'backpack'].includes(b.id));
/** Socks: none, to the ankle or to mid-calf, in a few colours (the cuff the same). */
const SOCKS = [{ id: 'none', label: 'None' }, { id: 'ankle_socks', label: 'Ankle' }, { id: 'crew_socks', label: 'Crew' }];
const SOCK_COLOURS: [string, string][] = [['White', '#f2f2ef'], ['Black', '#1c1c1e'], ['Grey', '#8d8d90'], ['Navy', '#1f2942'], ['Cream', '#e9e2d0'], ['Forest', '#2e4a36'], ['Burgundy', '#682231']];
/** Socks are worn with Ara's own shoes: the older catalog shoes have socks of their own built in. */
const sockShoes = (shoes: string) => shoes.startsWith('ara_');
const socksOf = (q: HumanParams) => q.accessories.find((a) => SOCKS.some((s) => s.id === a)) ?? 'none';
const STYLE_JEWELLERY = JEWELLERY.filter((j) => ['watch_gold', 'watch_silver', 'gold_necklace', 'fine_pendant', 'pearl_necklace', 'gold_chains', 'gold_ring', 'bangles', 'wrist_beads'].includes(j.id));

type Tab = 'outfit' | 'extras' | 'muse' | 'pose';
interface State {
  look: string; tab: Tab; swap: Slot; filter: 'all' | 'women' | 'men' | 'dresses' | 'underwear' | 'saved'; stage: string; view: number; motion: string;
  /** The pose played left for right. */
  mirror: boolean;
  /** How much of the character the stage shows (a walk is always shown full length). */
  framing: Framing;
  /** The Ara mark shown on the tops that have it. */
  mark: boolean;
  /** How fast the walk and the turn play (1 as recorded). */
  speed: number;
  /** The saved look last opened or saved (shown as that look while the character is still as saved). */
  saved?: string;
  /** The muse last chosen for each wearer. */
  muses: Partial<Record<'women' | 'men', string>>;
  /** Whether a suit's jacket and trousers worn together change colour together (off: they mix). */
  matchSuit?: boolean;
}
const KEY = 'ara.style';
const saved = (): Partial<State> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

/** The character a build is for, to tell a build asked for now from one begun before. */
const pictureKey = (p: HumanParams) => JSON.stringify({ ...p, name: '' });

/** `accessories`: settles once Ara's accessory packs have loaded (or failed to); a row whose pack isn't served goes then. */
export function lookbook(ctx: Ctx, w: Wardrobe, hist: History, accessories?: Promise<unknown>) {
  let accessoriesSettled = false;
  void accessories?.then(() => { accessoriesSettled = true; renderPanel(); });
  const { store, viewer } = ctx;
  const firstVisit = !saved().look;
  const st: State = { look: w.looks[0]?.id ?? '', tab: 'outfit', swap: 'top', filter: 'all', stage: 'wall', view: 0, motion: 'idle', mirror: false, framing: 'full', mark: true, speed: 1, muses: {}, ...saved() };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* storage unavailable */ } };
  const look = () => w.looks.find((l) => l.id === st.look);
  const p = () => store.params;
  const piece = (id: string) => w.byId.get(id);
  const isDress = () => !!piece(p().top)?.dress;
  const worn = (slot: Slot): string => (slot === 'bottom' && isDress() ? 'none' : p()[slot]);
  const wear = (id: string): WearState[] => p().garmentStyles[id]?.wear ?? [];
  const women = () => p().gender < 0.5;
  const slotName = (slot: Slot) => (slot === 'top' && isDress() ? 'Dress' : SLOT_NAMES[slot]);
  /** Set once the page has opened, so the first look shown on a first visit isn't counted as a change. */
  let opened = false;
  const change = (patch: Partial<HumanParams>) => {
    // barefoot (they would show each toe) or in shoes with socks of their own, socks come off
    const acc = patch.accessories ?? p().accessories;
    if (!sockShoes(patch.shoes ?? p().shoes) && acc.some((a) => SOCKS.some((s) => s.id === a))) patch = { ...patch, accessories: acc.filter((a) => !SOCKS.some((s) => s.id === a)) };
    // a tie goes under a dress shirt's collar: another top takes it off
    const acc2 = patch.accessories ?? p().accessories;
    if (!tieTop(patch.top ?? p().top) && acc2.some((a) => packSlot(a) === 'neck')) patch = { ...patch, accessories: acc2.filter((a) => packSlot(a) !== 'neck') };
    // a pocket square goes in a tailored jacket's chest pocket: another layer, or none, takes it off
    const acc3 = patch.accessories ?? p().accessories;
    if (!squareJacket(patch.jacket ?? p().jacket) && acc3.some((a) => packSlot(a) === 'pocket')) patch = { ...patch, accessories: acc3.filter((a) => packSlot(a) !== 'pocket') };
    // the builder's built-in earrings are never worn here (a character brought in takes them off)
    if ((patch.earrings ?? p().earrings) !== 'none') patch = { ...patch, earrings: 'none' };
    store.set(patch); store.emit('sync');
    if (opened) countOnce('style.edit');
  };

  /** Whether a top is worn buttoned at the collar, so a tie can go under it. */
  const tieTop = (id: string) => TIE_TOPS.has(piece(id)?.family ?? '');
  /** Whether a layer is a tailored jacket with a chest pocket, so a pocket square can go in it. */
  const squareJacket = (id: string) => piece(id)?.family === 'suit-jacket';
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
    // a suit's other half worn with it (in any of its colours) changes to this colour with it, unless they mix
    const other: Slot | undefined = slot === 'jacket' ? 'bottom' : slot === 'bottom' ? 'jacket' : undefined;
    const pair = piece(id)?.pair;
    if (other && pair && st.matchSuit !== false && was !== 'none' && piece(was)?.family === piece(id)?.family && piece(worn(other))?.family === piece(pair)?.family && worn(other) !== pair) {
      patch[other] = pair;
      if (wear(worn(other)).length) patch.garmentStyles = { ...(patch.garmentStyles ?? p().garmentStyles), [pair]: { ...p().garmentStyles[pair], wear: wear(worn(other)) } };
    }
    // the hat made to go with it, worn with it, changes to the new colour's
    const hatWas = was !== 'none' ? piece(was)?.hat : undefined, hatNow = piece(id)?.hat;
    if (hatWas && hatNow && p().hat === hatWas && piece(was)?.family === piece(id)?.family) patch.hat = hatNow as HumanParams['hat'];
    return patch;
  };
  /** The states a piece can be worn in here: a top tucks only into a bottom. */
  const states = (id: string) => (piece(id)?.states ?? []).filter((s) => (s !== 'tucked' && s !== 'halfTucked') || (worn('bottom') !== 'none' && !piece(id)?.dress));
  /** One piece per family for a slot, the worn member standing for its family; the wearer's own pieces first. */
  const choices = (slot: Slot): Piece[] => {
    // underwear only in place of underwear, and outerwear only in place of outerwear
    // (with no top on, the top follows the bottom: underwear tops over underwear)
    const under = !!piece(worn(slot) === 'none' && slot === 'top' ? worn('bottom') : worn(slot))?.underwear;
    const all = w.pieces.filter((x) => x.slot === slot && (slot !== 'bottom' || !x.dress) && (slot === 'shoes' || x.underwear === under)), seen = new Map<string, Piece>();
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

  // ── A short note when a swap takes other pieces off, or untucks the top ──
  const noteBox = $('#swap-note');
  let noteTimer = 0;
  const note = (text: string) => {
    noteBox.textContent = text;
    noteBox.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => noteBox.classList.remove('show'), 5000);
  };
  /** A piece's name inside a sentence ("denim midi skirt", "T-shirt midi dress"). */
  const lower = (id: string) => { const n = piece(id)?.name ?? id; return /^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n; };
  const tuckOf = (id: string) => (id === 'none' ? undefined : wear(id).find((x) => x === 'tucked' || x === 'halfTucked'));
  /** What is worn now, to tell what a change took off. */
  const outfitNow = () => ({ top: worn('top'), jacket: worn('jacket'), bottom: worn('bottom'), tuck: states(worn('top')).includes(tuckOf(worn('top')) as WearState) ? tuckOf(worn('top')) : undefined });
  /** Says what changed beyond the piece put on (`slot`): pieces taken off or swapped for others, a tuck undone. */
  const tellChanges = (was: ReturnType<typeof outfitNow>, slot: Slot | null) => {
    const now = outfitNow(), said: string[] = [];
    for (const sl of ['top', 'bottom', 'jacket'] as const) {
      if (sl === slot || was[sl] === now[sl] || was[sl] === 'none') continue;
      said.push(now[sl] === 'none' ? `The ${lower(was[sl])} came off.` : `The ${lower(now[sl])} went on in place of the ${lower(was[sl])}.`);
    }
    if (was.tuck && !now.tuck && now.top !== 'none' && !piece(now.top)?.dress) said.push(`The ${lower(now.top)} is worn untucked.`);
    if (said.length) note(said.join(' '));
  };
  /** Puts a piece on, and says what else that changed. */
  const swapTo = (slot: Slot, id: string) => {
    const was = outfitNow();
    change(putPatch(slot, id));
    tellChanges(was, slot);
  };

  // ── The muse ──
  const yours = (): Muse | undefined => {
    const b = loadSaved();
    return b && !b.imported ? { id: 'yours', name: 'Yours', about: 'Your character from the builder', params: bodyParams(b, DEFAULT_PARAMS), picture: '' } : undefined;
  };
  const bodies = new Map(w.muses.map((m) => [m.id, bodyParams(m.params, DEFAULT_PARAMS)]));
  let own = ownMuses();
  const muses = (): Muse[] => { const y = yours(); return [...w.muses, ...own, ...(y ? [y] : [])]; };
  const isOwn = (m: Muse) => own.some((x) => x.id === m.id);
  // Ara Style's earrings are Ara's own pairs (accessories); the builder's built-in ones are never worn here.
  const bodyOf = (m: Muse): Partial<HumanParams> => ({ ...(bodies.get(m.id) ?? m.params), earrings: 'none' });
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
    const was = pictureKey(p());
    change(patch);
    if (pictureKey(p()) !== was) bringIn();
  };

  // ── The Ara mark on tops: shown, or painted out of the textures as they load (see mark.ts) ──
  /** Each texture of a top, a layer or a dress, by the colour picture its mark is found in. */
  const markSource = new Map<string, string>();
  for (const o of ctx.cat.outfits) if (o.material?.diffuse && (o.slot === 'top' || o.slot === 'outer' || o.slot === 'dress'))
    for (const f of [o.material.diffuse, o.material.dye, o.material.normal, o.material.solid]) if (f) markSource.set(f, o.material.diffuse);
  /** The colour pictures found to have a mark, and those looked at. */
  const marked = new Set<string>(), looked = new Set<string>();
  const hook = {
    wants: (file: string) => !st.mark && marked.has(markSource.get(file) ?? ''),
    make: async (file: string, url: string) => withoutMarks(url, await findMarks(ctx.lib.textureUrl(markSource.get(file)!))),
  };
  viewer.textureHook = hook;
  /** The colour pictures of the pieces worn over the body (a top, a layer, a dress), as worn. */
  const wornPictures = (slots: Slot[] = ['top', 'jacket']) => slots.map((sl) => worn(sl)).filter((id) => id !== 'none')
    .map((id) => ctx.cat.outfits.find((o) => o.id === sewnVariant(id, wear(id)))?.material?.diffuse).filter((x): x is string => !!x);
  const wearsMark = (slots?: Slot[]) => wornPictures(slots).some((f) => marked.has(f));
  /** Looks for marks on what is worn; a mark found while marks are off is painted out at once. */
  const lookForMarks = async () => {
    const fresh = wornPictures().filter((f) => !looked.has(f));
    if (!fresh.length) return;
    fresh.forEach((f) => looked.add(f));
    const found = (await Promise.all(fresh.map(async (f) => ((await findMarks(ctx.lib.textureUrl(f))).length ? f : '')))).filter(Boolean);
    if (!found.length) return;
    found.forEach((f) => marked.add(f));
    if (!st.mark && store.current) viewer.show(store.current);
    renderPanel();
  };
  const setMark = (on: boolean) => {
    st.mark = on; save();
    if (store.current) viewer.show(store.current);
    renderPanel();
  };
  /** The mark's switch, for an outfit (or one of its pieces) with a mark. */
  const markRow = (slots?: Slot[]) => (wearsMark(slots) ? el('div', { className: 'crow' }, gtitle('Chest mark', st.mark ? 'shown' : 'off'),
    chips([{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }], (id) => (id === 'on') === st.mark, (id) => { if ((id === 'on') !== st.mark) setMark(id === 'on'); })) : undefined);
  store.on('character', () => void lookForMarks());

  // ── Ways-to-wear cards: a drawing of the outfit worn that way, in its own colours (see flats.ts) ──
  const card = (label: string, patch: Partial<HumanParams>, on: boolean) => {
    const b = el('button', { className: `card${on ? ' on' : ''}`, title: label.replace(/\n/g, ' · ') });
    const pic = el('span', { className: 'pic flat' });
    pic.innerHTML = flatSvg(describe({ ...p(), ...patch }, piece));
    b.append(pic, el('span', { className: 'cn', textContent: label }));
    b.addEventListener('click', () => { if (!on) change(patch); });
    return b;
  };
  /** A section's title: a word in small capitals, and after it what it is about. */
  const gtitle = (title: string, about?: string) => el('div', { className: 'gtitle' }, el('b', { textContent: title }), ...(about ? [el('span', { textContent: about })] : []));
  const group = (title: string, ...items: HTMLElement[]) => el('div', { className: 'group' }, gtitle(title), ...items);

  // ── Strips: cards of a set size that wrap onto rows; only when there are more than the space holds do they scroll sideways ──
  const GAP_X = 8, GAP_Y = 10;
  const dims = (s: HTMLElement) => { const d = s.dataset; return { n: s.children.length, W: s.clientWidth - 10, ratio: +d.ratio!, label: +d.label!, max: +d.max!, min: +d.min! }; };
  const tallOf = (s: HTMLElement, cw: number) => { const d = dims(s); return Math.round(cw / d.ratio + d.label); };
  /** The height the strip's cards take at width `cw`, wrapped across its width. */
  const wrapped = (s: HTMLElement, cw: number) => {
    const d = dims(s), cols = Math.max(1, Math.floor((d.W + GAP_X) / (cw + GAP_X))), rows = Math.ceil(d.n / cols);
    // + 10: the strip's padding, the room for a chosen card's ring.
    return { cols: Math.min(cols, d.n), h: rows * tallOf(s, cw) + (rows - 1) * GAP_Y + 10 };
  };
  const wrapAt = (s: HTMLElement, cw: number) => {
    s.classList.remove('scrolls');
    Object.assign(s.style, { gridTemplateColumns: `repeat(${wrapped(s, cw).cols}, ${cw}px)`, gridTemplateRows: '', gridAutoColumns: '' });
    s.style.setProperty('--ph', `${Math.round(cw / dims(s).ratio)}px`);
  };
  const scrollAt = (s: HTMLElement, cw: number, h: number) => {
    // Less the strip's padding and its scrollbar.
    const rows = Math.max(1, Math.floor((h - 20 + GAP_Y) / (tallOf(s, cw) + GAP_Y)));
    s.classList.add('scrolls');
    Object.assign(s.style, { gridTemplateColumns: '', gridTemplateRows: `repeat(${rows}, ${tallOf(s, cw)}px)`, gridAutoColumns: `${cw}px` });
    s.style.setProperty('--ph', `${Math.round(cw / dims(s).ratio)}px`);
  };
  /**
   * Lays out the strips sharing `avail` pixels: the largest cards (up to each strip's max) at which every card of
   * every strip fits, wrapped; if even the smallest don't, each scrolls sideways in its share of the room.
   */
  const fit = (strips: HTMLElement[], avail: number) => {
    if (!strips.length) return;
    for (let k = 1; k >= 0; k -= 0.03) {
      const cws = strips.map((s) => { const d = dims(s); return Math.max(d.min, Math.round(d.min + (d.max - d.min) * k)); });
      const need = strips.reduce((t, s, i) => t + wrapped(s, cws[i]).h, 0) + GAP_Y * 0;
      if (need <= avail) { strips.forEach((s, i) => wrapAt(s, cws[i])); return; }
    }
    // Even the smallest don't all fit: the strips before the last keep their cards wrapped, the last scrolls in what's left.
    let left = avail;
    strips.slice(0, -1).forEach((s) => { wrapAt(s, dims(s).min); left -= wrapped(s, dims(s).min).h; });
    const last = strips[strips.length - 1];
    if (wrapped(last, dims(last).min).h <= left) wrapAt(last, dims(last).min); else scrollAt(last, dims(last).min, left);
  };
  /** Fits the strips in a box to the height its other contents leave them. */
  const fitBox = (box: HTMLElement) => {
    const strips = [...box.querySelectorAll<HTMLElement>('.hstrip')].filter((s) => !s.dataset.h);
    const cs = getComputedStyle(box), gap = parseFloat(cs.rowGap) || 0;
    // Everything in the box but the strips themselves (a strip may sit inside a group, with its title).
    const used = [...box.children].reduce((t, c) => t + (c as HTMLElement).offsetHeight, 0) - strips.reduce((t, s) => t + s.offsetHeight, 0);
    fit(strips, box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - used - gap * (box.children.length - 1) - 2);
  };
  const fitted = new ResizeObserver((all) => { for (const e of all) fitBox(e.target as HTMLElement); });
  const watch = (box: HTMLElement) => { fitted.observe(box); requestAnimationFrame(() => fitBox(box)); };
  /** `ratio` is a card picture's width over its height, `label` the height of the words under it, `max`/`min` its widths. */
  const strip = (cls: string, items: HTMLElement[], ratio = 0.75, label = 22, max = 104, min = 64, h?: number) => {
    const s = el('div', { className: `hstrip ${cls}` }, ...items);
    Object.assign(s.dataset, { ratio: String(ratio), label: String(label), max: String(max), min: String(min) }, h ? { h: String(h) } : {});
    return s;
  };

  // ── Ways to wear: every combination of the ways the pieces worn can be worn ──
  /** For one piece, each way it can be worn: the states, and a word for each choice (Tucked, Open, Rolled…). */
  const pieceWays = (slot: Slot): { states: WearState[]; words: string[] }[] => {
    const id = worn(slot);
    let out: { states: WearState[]; words: string[] }[] = [{ states: [], words: [] }];
    if (id === 'none' || slot === 'shoes') return out;
    const can = states(id), dims: [WearState | null, string][][] = [];
    const tucks = slot === 'top' ? can.filter((x) => x === 'tucked' || x === 'halfTucked') : [];
    if (tucks.length) dims.push([[null, 'Untucked'], ...tucks.map((t): [WearState, string] => [t, t === 'tucked' ? 'Tucked' : 'Half tuck'])]);
    for (const [s, , off, onName] of TOGGLES) if (can.includes(s)) dims.push([[null, CARD_WORDS[s]?.[0] ?? off], [s, CARD_WORDS[s]?.[1] ?? onName]]);
    for (const d of dims) out = out.flatMap((o) => d.map(([s, word]) => ({ states: s ? [...o.states, s] : o.states, words: [...o.words, word] })));
    return out;
  };
  /** The outfit's combinations (or one piece's), each with its card name; `on` marks the one worn now. */
  const variants = (slots: Slot[]) => {
    // Men's underwear: the top tucked in, the top out, or the bottom alone (the top comes back as the look's, or the
    // first one cut for men).
    if ((p().gender ?? 1) >= 0.5 && piece(worn('bottom'))?.underwear && (slots.includes('top') || slots.includes('bottom'))) {
      const back = [worn('top'), look()?.top].find((id) => id && id !== 'none' && piece(id)?.underwear)
        ?? w.pieces.find((x) => x.slot === 'top' && x.underwear && x.wearer !== 'women')?.id;
      if (back) {
        const top = worn('top'), tucked = top !== 'none' && wear(top).includes('tucked');
        const as = (wearing: WearState[]) => ({ top: back, garmentStyles: { ...p().garmentStyles, [back]: { ...p().garmentStyles[back], wear: wearing } } });
        return [{ patch: as(['tucked']), label: 'Tucked in', on: tucked }, { patch: as([]), label: 'Tucked out', on: top !== 'none' && !tucked },
          { patch: { top: 'none' }, label: 'Bottom only', on: top === 'none' }];
      }
    }
    const list = slots.filter((s) => worn(s) !== 'none' && s !== 'shoes');
    let out: { patch: Partial<HumanParams>; label: string; on: boolean }[] = [{ patch: { garmentStyles: { ...p().garmentStyles } }, label: '', on: true }];
    for (const s of list) {
      const id = worn(s), now = [...wear(id)].sort().join(), ways = pieceWays(s);
      if (ways.length < 2) continue;
      out = out.flatMap((o) => ways.map((wy) => {
        const gs = { ...o.patch.garmentStyles!, [id]: { ...p().garmentStyles[id], wear: wy.states } };
        // In the whole outfit the layer's words say whose they are ("Layer open").
        // The layer's words say whose they are only when the top uses the same ones.
        const clash = s === 'jacket' && list.some((x) => x !== 'jacket' && pieceWays(x).some((v) => v.words.some((t) => wy.words.includes(t))));
        const words = clash ? wy.words.map((t) => `Layer ${t.toLowerCase()}`) : wy.words;
        // One line per choice.
        return { patch: { garmentStyles: gs }, label: [o.label, ...words].filter(Boolean).join('\n'), on: o.on && [...wy.states].sort().join() === now };
      }));
    }
    // A shirt that opens as a layer: worn open over the top, it can also be worn buttoned (as the top, the top under it
    // coming off); worn buttoned, it can also be worn open over a tank (the look's own top under it, or a rib tank).
    if (slots.includes('top') || slots.includes('jacket')) {
      const opens = (id: string) => id !== 'none' && piece(id)?.slot === 'top' && sewnVariant(id, ['open'], 'outer') !== id;
      const tucks = (id: string): [WearState[], string][] => [[[], 'Untucked'], ...states(id).filter((x) => x === 'tucked' || x === 'halfTucked').map((x): [WearState[], string] => [[x], x === 'tucked' ? 'Tucked' : 'Half tuck'])];
      const gs = p().garmentStyles, jk = worn('jacket'), tp = worn('top'), l = look();
      const lead = (word: string) => out.map((o) => ({ ...o, label: [word, o.label].filter(Boolean).join('\n') }));
      if (opens(jk)) {
        out = [...lead('Open'), ...tucks(jk).map(([st, word]) => ({ patch: { top: jk, jacket: 'none', garmentStyles: { ...gs, [jk]: { ...gs[jk], wear: st } } }, label: `Buttoned\n${word}`, on: false }))];
      } else if (jk === 'none' && opens(tp)) {
        const under = l?.jacket === tp && l.top && l.top !== 'none' ? l.top : 'ara_tank_rib';
        if (piece(under)) out = [...lead('Buttoned'), ...tucks(under).map(([st, word]) => ({ patch: { top: under, jacket: tp, garmentStyles: { ...gs, [under]: { ...gs[under], wear: st }, [tp]: { ...gs[tp], wear: ['open' as WearState] } } }, label: `Open\n${word}`, on: false }))];
      }
    }
    return out;
  };
  const waysStrip = (slots: Slot[], h?: number) => {
    const vs = variants(slots);
    if (vs.length < 2) return el('p', { className: 'tabnote', textContent: 'These pieces are worn one way. Swap them, or change their colours.' });
    const lines = Math.max(...vs.map((v) => v.label.split('\n').length));
    return strip(`cards lines${lines}`, vs.map((v) => card(v.label, v.patch, v.on)), 0.75, 8 + 14 * lines, 84, 54, h);
  };

  /** The colours a slot's piece is made in: one row of swatches, worn at once (a colour dyed on it before comes off). */
  const colours = (slot: Slot, titled = true): HTMLElement | undefined => {
    const id = worn(slot), pc = piece(id), fam = family(id);
    if (id === 'none' || !pc || slot === 'shoes' || fam.length < 2) return undefined;
    const sw = (name: string, hex: string | undefined, on: boolean, patch: Partial<HumanParams>) => {
      const b = el('button', { className: `sw${on ? ' on' : ''}`, title: name, ariaLabel: name, style: `background:${hex ?? '#888'}` });
      b.addEventListener('click', () => { if (!on) change(patch); });
      return b;
    };
    const row = el('div', { className: 'swatches' },
      ...fam.map((x) => sw(x.colour ?? x.id, x.hex, x.id === id && !dyeOf(id), { ...putPatch(slot, x.id), ...(x.id === id ? dyePatch(id, undefined) : {}) })));
    // a suit's halves worn together: whether a colour changes both or they mix, shown once on the jacket's row
    const both = slot === 'jacket' && !!pc.pair && piece(worn('bottom'))?.family === piece(pc.pair)?.family;
    const match = both ? el('button', { className: `chipb match${st.matchSuit !== false ? ' on' : ''}`, textContent: 'Matching suit', title: 'A colour changes the jacket and trousers together', ariaPressed: String(st.matchSuit !== false) }) : undefined;
    match?.addEventListener('click', () => { st.matchSuit = st.matchSuit === false; save(); renderPanel(); });
    return el('div', { className: 'crow' }, gtitle(titled ? pc.name : 'Colourway', colourOf(id) ?? ''), row, ...(match ? [match] : []));
  };
  /** The pieces a slot can be swapped for, one per family (a layer can also come off). */
  const swapTiles = (slot: Slot) => {
    const tile = (x: Piece | undefined) => {
      const on = x ? piece(worn(slot))?.family === x.family : worn(slot) === 'none';
      const b = el('button', { className: `tile${on ? ' on' : ''}`, title: x ? `${x.name}${x.colour ? `, ${x.colour}` : ''}` : 'No layer' });
      const pic = el('span', { className: `pic ${slot}` });
      if (x?.picture) pic.style.backgroundImage = `url(${x.picture})`;
      b.append(pic, el('span', { className: 'tn', textContent: x ? x.name : 'None' }));
      b.addEventListener('click', () => { if (!on) swapTo(slot, x?.id ?? 'none'); });
      return b;
    };
    return [...(slot === 'jacket' ? [tile(undefined)] : []), ...choices(slot).map(tile)];
  };
  const seg = <T extends string>(opts: [T, string][], now: T, go: (t: T) => void, cls = 'subtabs') => el('div', { className: cls, role: 'tablist' }, ...opts.map(([t, label]) => {
    const b = el('button', { className: t === now ? 'on' : '', textContent: label, role: 'tab', ariaSelected: String(t === now) });
    b.addEventListener('click', () => { if (t !== now) go(t); });
    return b;
  }));
  const chips = (opts: { id: string; label: string; swatch?: string }[], on: (id: string) => boolean, pick: (id: string) => void) => el('div', { className: 'chips' }, ...opts.map((o) => {
    const b = el('button', { className: `chipb${on(o.id) ? ' on' : ''}` }, ...(o.swatch ? [el('i', { className: 'chip', style: `background:${o.swatch}` })] : []), el('span', { textContent: o.label }));
    b.addEventListener('click', () => pick(o.id));
    return b;
  }));

  // ── The panel ──
  const panel = $('#panel');
  const TABS: [Tab, string][] = [['outfit', 'Outfit'], ['extras', 'Accessories'], ['muse', 'Muse'], ['pose', 'Pose & set']];
  const outfitTab = (box: HTMLElement) => {
    const list: Slot[] = ['top', 'jacket', 'bottom'], slot = st.swap;
    const sw = el('div', { className: 'swaphead' }, gtitle('Swap'), seg<Slot>([['top', isDress() ? 'Dress' : 'Top'], ['bottom', 'Bottom'], ['jacket', 'Layer'], ['shoes', 'Shoes']], slot, (x) => { st.swap = x; save(); renderPanel(); }, 'seg2'));
    const tiles = slot === 'shoes' ? strip('tiles shoes', swapTiles('shoes'), 4 / 3, 20, 96, 60) : strip(`tiles ${slot}`, swapTiles(slot), 0.75, 34, 72, 46);
    box.append(group('Ways to wear', waysStrip(list)), el('div', { className: 'group' }, sw, tiles),
      el('div', { className: 'crows' }, gtitle('Colourway'), ...[...list.map((x) => colours(x)), markRow()].filter((x): x is HTMLElement => !!x)));
  };
  /** Socks or none, and their colour while worn. */
  const socksRow = (q: HumanParams) => {
    const now = socksOf(q), col = now !== 'none' ? q.garmentStyles[now]?.color ?? SOCK_COLOURS[0][1] : undefined;
    const put = (id: string, hex = col ?? SOCK_COLOURS[0][1]): Partial<HumanParams> => {
      const gs = { ...p().garmentStyles };
      for (const s of SOCKS) delete gs[s.id];
      if (id !== 'none') gs[id] = { pattern: 'rib', color: hex, color2: hex };
      return { accessories: [...p().accessories.filter((a) => !SOCKS.some((s) => s.id === a)), ...(id !== 'none' ? [id] : [])], garmentStyles: gs };
    };
    const sws = now === 'none' ? [] : [el('i', { className: 'sep' }), ...SOCK_COLOURS.map(([n, hex]) => {
      const b = el('button', { className: `sw${hex === col ? ' on' : ''}`, title: n, ariaLabel: n, style: `background:${hex}` });
      b.addEventListener('click', () => { if (hex !== col) change(put(now, hex)); });
      return b;
    })];
    if (!sockShoes(q.shoes)) return el('div', { className: 'crow' }, gtitle('Socks', q.shoes === 'none' ? 'with shoes' : 'these shoes have their own'));
    return el('div', { className: 'crow' }, gtitle('Socks'), el('div', { className: 'chips' }, chips(SOCKS, (id) => now === id, (id) => { if (id !== now) change(put(id)); }), ...sws));
  };
  /** Pack garments of a slot (Ara's belts and bags), as chips. */
  const packChips = (slot: 'belt' | 'neck' | 'pocket' | 'bag' | 'hat' | 'wrist' | 'ears' | 'necklace') => packOutfits().filter((o) => o.slot === slot).map((o) => ({ id: o.id, label: o.name }));
  const without = (q: HumanParams, slot: 'belt' | 'neck' | 'pocket' | 'bag' | 'wrist' | 'ears' | 'necklace') => q.accessories.filter((a) => packSlot(a) !== slot);
  /** One belt or none: it sits in the bottom's waistband. */
  const beltRow = (q: HumanParams) => {
    const belts = packChips('belt');
    if (!belts.length) return null;
    const now = q.accessories.find((a) => packSlot(a) === 'belt') ?? 'none';
    // A top worn out hangs over the belt: say so, or picking one seems to do nothing.
    const worn = q.garmentStyles[q.top]?.wear ?? [];
    const hidden = now !== 'none' && q.top !== 'none' && sewnStates(q.top).includes('tucked') && !worn.includes('tucked') && !worn.includes('halfTucked');
    return el('div', { className: 'crow' }, gtitle('Belt', hidden ? 'under the top: tuck it in to show it' : undefined), chips([{ id: 'none', label: 'None' }, ...belts], (id) => now === id,
      (id) => { if (id !== now) change({ accessories: [...without(p(), 'belt'), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /** One tie or none: it goes under a dress shirt's collar. */
  const tieRow = (q: HumanParams) => {
    const ties = packChips('neck');
    if (!ties.length) return null;
    if (!tieTop(q.top)) return el('div', { className: 'crow' }, gtitle('Tie', 'with a dress shirt'));
    const now = q.accessories.find((a) => packSlot(a) === 'neck') ?? 'none';
    return el('div', { className: 'crow' }, gtitle('Tie'), chips([{ id: 'none', label: 'None' }, ...ties], (id) => now === id,
      (id) => { if (id !== now) change({ accessories: [...without(p(), 'neck'), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /** One pocket square or none: it goes in a suit jacket's chest pocket. */
  const squareRow = (q: HumanParams) => {
    const squares = packChips('pocket');
    if (!squares.length) return null;
    if (!squareJacket(q.jacket)) return el('div', { className: 'crow' }, gtitle('Pocket square', 'with a suit jacket'));
    const now = q.accessories.find((a) => packSlot(a) === 'pocket') ?? 'none';
    return el('div', { className: 'crow' }, gtitle('Pocket square'), chips([{ id: 'none', label: 'None' }, ...squares], (id) => now === id,
      (id) => { if (id !== now) change({ accessories: [...without(p(), 'pocket'), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /**
   * One of Ara's pack bags or none. A carried bag from the builder's catalog (worn by a character brought in) shows
   * beside them while it's carried, so it can be taken off; choosing a pack bag puts it down.
   */
  const bagRow = (q: HumanParams) => {
    const packBag = q.accessories.find((a) => packSlot(a) === 'bag');
    const now = packBag ?? q.carry;
    const carried = BAGS.filter((b) => b.id !== 'none' && b.id === q.carry);
    return el('div', { className: 'crow' }, gtitle('Bag'), chips([{ id: 'none', label: 'None' }, ...carried, ...packChips('bag')], (id) => now === id, (id) => {
      if (id === now) return;
      const isPack = !!packSlot(id);
      change({ carry: (isPack ? 'none' : id) as HumanParams['carry'], accessories: [...without(p(), 'bag'), ...(isPack ? [id] : [])] });
    }));
  };
  /** The wrist the Wrist row is showing. */
  let wristSide: 'left' | 'right' = 'left';
  /** One of Ara's watches or bracelets on each wrist, or none: a tab for each wrist. */
  const wristRow = (q: HumanParams) => {
    const worn = packChips('wrist');
    if (!worn.length) return el('div', { className: 'crow' }, gtitle('Wrist', 'loading Ara’s watches and bracelets…'));
    const onSide = (a: string, side: 'left' | 'right') => packSlot(a) === 'wrist' && a.endsWith(RIGHT_WRIST) === (side === 'right');
    const idOn = (id: string) => (wristSide === 'right' ? id + RIGHT_WRIST : id);
    const now = q.accessories.find((a) => onSide(a, wristSide)) ?? 'none';
    const sides = seg<'left' | 'right'>([['left', 'Left wrist'], ['right', 'Right wrist']], wristSide, (t) => { wristSide = t; renderPanel(); }, 'seg2');
    return el('div', { className: 'crow wrists' }, sides, el('div', { className: 'chips' },
      chips([{ id: 'none', label: 'None' }, ...worn], (id) => (id === 'none' ? now === 'none' : now === idOn(id)), (id) => {
        const next = id === 'none' ? 'none' : idOn(id);
        if (next !== now) change({ accessories: [...p().accessories.filter((a) => !onSide(a, wristSide)), ...(next !== 'none' ? [next] : [])] });
      })));
  };
  /** One of Ara's pack hats or none. */
  const hatRow = (q: HumanParams) => {
    const hats = packChips('hat');
    if (!hats.length) return null;
    const now = q.hat.includes('/') ? q.hat : 'none';
    return el('div', { className: 'crow' }, gtitle('Hat'), chips([{ id: 'none', label: 'None' }, ...hats], (id) => now === id,
      (id) => { if (id !== now) change({ hat: id as HumanParams['hat'] }); }));
  };
  /**
   * One of Ara's pairs of sunglasses, or none: those made for the character's sex (most are for both), and the pair worn
   * if it isn't. A pair from the builder's catalog comes off for one of Ara's.
   */
  const glassesRow = (q: HumanParams) => {
    const now = q.accessories.find((a) => packSlot(a) === 'glasses') ?? 'none';
    const tag = women() ? 'Female' : 'Male';
    const pairs = packOutfits().filter((o) => o.slot === 'glasses' && (o.tags.includes(tag) || o.id === now)).map((o) => ({ id: o.id, label: o.name }));
    if (!pairs.length) return null;
    return el('div', { className: 'crow' }, gtitle('Sunglasses'), chips([{ id: 'none', label: 'None' }, ...pairs], (id) => now === id,
      (id) => { if (id !== now) change({ accessories: [...q.accessories.filter((a) => packSlot(a) !== 'glasses' && !GLASSES.some((g) => g.id === a)), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /** One of Ara's pairs of earrings, or none. */
  const earringsRow = (q: HumanParams) => {
    const now = q.accessories.find((a) => packSlot(a) === 'ears') ?? 'none';
    return el('div', { className: 'crow' }, gtitle('Earrings', packChips('ears').length ? undefined : 'loading Ara’s earrings…'), chips([{ id: 'none', label: 'None' }, ...packChips('ears')], (id) => now === id,
      (id) => { if (id !== now) change({ earrings: 'none', accessories: [...without(p(), 'ears'), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /**
   * One of Ara's necklaces or none. It goes with a tie too, under the shirt buttoned to the collar for one (there it
   * shows only where the shirt doesn't cover it): say so, or picking one seems to do nothing. Where Ara's necklaces
   * aren't served, the row goes once the accessories have loaded.
   */
  const necklaceRow = (q: HumanParams) => {
    const all = packOutfits().filter((o) => o.slot === 'necklace');
    if (!all.length && accessoriesSettled) return null;
    const now = q.accessories.find((a) => packSlot(a) === 'necklace') ?? 'none';
    const tied = q.accessories.some((a) => packSlot(a) === 'neck');
    // Women's and men's necklaces apart, a woman's shown first for a woman and a man's for a man; the set of the one
    // worn while it's on, the other set once picked (until the character changes between a woman and a man).
    const forOf = (id: string) => (all.find((o) => o.id === id)?.tags.includes('Female') ? 'women' : 'men');
    const mine = women() ? 'women' : 'men';
    const shown: 'women' | 'men' = neckFor && neckFor.women === women() ? neckFor.set : now !== 'none' ? forOf(now) : mine;
    const sets = seg<'women' | 'men'>((mine === 'women' ? [['women', 'Women’s'], ['men', 'Men’s']] : [['men', 'Men’s'], ['women', 'Women’s']]) as ['women' | 'men', string][], shown,
      (t) => { neckFor = { set: t, women: women() }; renderPanel(); });
    sets.classList.add('neck-sets');
    const list = all.filter((o) => forOf(o.id) === shown).map((o) => ({ id: o.id, label: o.name }));
    return el('div', { className: 'crow' }, gtitle('Necklace', !all.length ? 'loading Ara’s necklaces…' : now !== 'none' && tied ? 'under the shirt with a tie' : undefined),
      ...(all.length ? [sets] : []),
      chips([{ id: 'none', label: 'None' }, ...list], (id) => now === id,
        (id) => { if (id !== now) change({ accessories: [...without(p(), 'necklace'), ...(id !== 'none' ? [id] : [])] }); }));
  };
  /** The set of necklaces picked in the Necklace row, and whether the character was a woman then. */
  let neckFor: { set: 'women' | 'men'; women: boolean } | undefined;
  /** The Accessories tab's own tabs: what goes on the wrists, at the ears and round the neck, carried and belted, and on the head, at the neck and on the feet. */
  type ExtrasTab = 'wrists' | 'ears' | 'bags' | 'hats';
  let extrasNow: ExtrasTab = 'wrists';
  const extrasTab = (box: HTMLElement) => {
    const q = p(), stock = stockRows(q);
    const rows: Record<ExtrasTab, (HTMLDivElement | null)[]> = {
      wrists: [wristRow(q)],
      ears: [earringsRow(q), necklaceRow(q), stock.jewellery],
      bags: [bagRow(q), beltRow(q)],
      hats: [hatRow(q), stock.hat, glassesRow(q), stock.glasses, tieRow(q), squareRow(q), socksRow(q)],
    };
    const tabs = seg<ExtrasTab>([['wrists', 'Wrists'], ['ears', rows.ears[1] ? 'Earrings & necklaces' : 'Earrings'], ['bags', 'Bags & belts'], ['hats', 'Hats, glasses, ties']], extrasNow, (t) => { extrasNow = t; renderPanel(); });
    tabs.classList.add('extras-tabs');
    box.append(tabs, el('div', { className: 'crows' }, ...rows[extrasNow].filter((x): x is HTMLDivElement => !!x)));
  };
  /**
   * Ara Style offers Ara's own accessories only. Glasses, a hat or jewellery from the builder's catalog (worn by a
   * character brought in) show while they're worn, each beside None, so they can be taken off.
   */
  const stockRows = (q: HumanParams) => {
    const glasses = glassesOf(q), hat = hatOf(q), jewellery = JEWELLERY.filter((j) => q.accessories.includes(j.id));
    const named = (list: { id: string; label: string }[], id: string) => list.filter((o) => o.id === id);
    return {
      glasses: glasses !== 'none' ? el('div', { className: 'crow' }, gtitle('Glasses'), chips([{ id: 'none', label: 'None' }, ...named(GLASSES, glasses)], (id) => glasses === id, (id) => change(applyGlasses(p(), id)))) : null,
      hat: hat !== 'none' && !hat.includes('/') ? el('div', { className: 'crow' }, gtitle('Hat'), chips([{ id: 'none', label: 'None' }, ...named(HATS, hat)], (id) => hat === id, (id) => change(applyHat(p(), id)))) : null,
      jewellery: jewellery.length > 0 ? el('div', { className: 'crow' }, gtitle('Jewellery', 'tap to take off'), chips(jewellery, () => true, (id) => change(toggleAccessory(p(), id)))) : null,
    };
  };
  /** A square picture of the character's head as the stage shows it now, for a muse's card. */
  const portrait = () => {
    const W = 120, c = el('canvas', { width: W, height: W }), g = c.getContext('2d')!, src = viewer.canvasElement, r = viewer.characterRect(0.02);
    g.fillStyle = '#d9c3b0'; g.fillRect(0, 0, W, W);
    // The head is about the top seventh of the figure; off the canvas (a close framing) there is nothing to take.
    if (!r || r.y < 0) return '';
    const sz = r.h * 0.16;
    g.drawImage(src, r.x + r.w / 2 - sz / 2, r.y, sz, sz, 0, 0, W, W);
    return c.toDataURL('image/jpeg', 0.85);
  };
  /** Brings a character in from the builder's saved settings, keeps it as a muse, and dresses it. */
  const importMuse = async (file: File) => {
    try {
      if (file.size > 100_000) throw Error('Use a character file smaller than 100 KB.');
      const q = readCharacterSettings(await file.text(), ctx.cat);
      const name = q.name?.trim() || file.name.replace(/\.ara-character\.json$|\.json$/i, '') || 'My muse';
      const m = addMuse({ name, about: 'From the builder', params: bodyParams(q, DEFAULT_PARAMS), picture: '' });
      if (!m) throw Error('This browser has no room for another muse. Remove one first.');
      own = ownMuses();
      const was = outfitNow(), from = st.look;
      change(museFor(m));
      if (st.look !== from) note(`${m.name} wears ${look()?.name ?? 'a look'} instead: those pieces are cut for ${wearerOf(m) === 'women' ? 'men' : 'women'}.`);
      else { tellChanges(was, null); note(`${m.name} is kept under Muse in this browser.`); }
      await ctx.whenIdle();
      await viewer.texturesReady();
      await new Promise((go) => setTimeout(go, 300));
      const pic = portrait();
      if (pic) setMusePicture(m.id, pic);
      own = ownMuses();
      renderPanel();
    } catch (e) {
      note(e instanceof Error ? e.message : 'That file is not an Ara character.');
    }
  };
  const museFile = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  museFile.addEventListener('change', () => { const f = museFile.files?.[0]; museFile.value = ''; if (f) void importMuse(f); });
  document.body.append(museFile);
  /** Opens the builder in a new tab with the character as it is here: the muse and everything it wears. */
  const openInBuilder = async () => {
    await ctx.whenIdle();
    const url = new URL(`${import.meta.env.BASE_URL}app/`, location.href);
    url.hash = new URLSearchParams({ c: encodeCharacter(p()), detail: p().detail }).toString();
    window.open(url.href, '_blank', 'noopener');
  };
  const museTab = (box: HTMLElement) => {
    const now = museNow();
    const card = (m: Muse) => {
      const on = m.id === now?.id;
      const b = el('button', { className: `muse${on ? ' on' : ''}`, title: `${m.name} · ${m.about}` });
      const face = el('span', { className: `face${m.picture ? '' : ' yours'}` });
      if (m.picture) face.style.backgroundImage = `url(${m.picture})`;
      else face.textContent = m.id === 'yours' ? 'You' : m.name.slice(0, 1).toUpperCase();
      b.append(face, el('b', { textContent: m.name }), el('small', { textContent: m.about }));
      b.addEventListener('click', () => {
        if (on) return;
        const was = outfitNow(), from = st.look;
        change(museFor(m));
        bringIn();
        // Pieces cut for the other wearer give way to a look of the muse's own.
        if (st.look !== from) note(`${m.name} wears ${look()?.name ?? 'a look'} instead: those pieces are cut for ${wearerOf(m) === 'women' ? 'men' : 'women'}.`);
        else tellChanges(was, null);
      });
      if (!isOwn(m)) return b;
      const x = el('button', { className: 'remove', textContent: '×', title: `Remove ${m.name}`, ariaLabel: `Remove ${m.name}` });
      x.addEventListener('click', () => {
        const kept = own.find((o) => o.id === m.id) as OwnMuse, at = removeMuse(m.id);
        own = ownMuses();
        renderPanel();
        const back = el('button', { textContent: 'Put back' });
        back.addEventListener('click', () => { restoreMuse(kept, at); own = ownMuses(); noteBox.classList.remove('show'); renderPanel(); });
        noteBox.replaceChildren(el('span', { textContent: `Removed ${m.name}. ` }), back);
        noteBox.classList.add('show');
        clearTimeout(noteTimer);
        noteTimer = window.setTimeout(() => noteBox.classList.remove('show'), 8000);
      });
      return el('div', { className: 'own' }, b, x);
    };
    const add = el('button', { className: 'pill', textContent: 'Import from the builder…', title: 'A character saved from the builder (Save character settings): it stays here as a muse' });
    add.addEventListener('click', () => museFile.click());
    const open = el('button', { className: 'pill', textContent: 'Open in the builder', title: 'This muse wearing this look, in the builder (a new tab)' });
    open.addEventListener('click', () => void openInBuilder());
    box.append(el('p', { className: 'tabnote', textContent: 'Who wears it. The clothes stay on.' }), strip('muses', muses().map(card), 1, 34, 84, 56),
      el('div', { className: 'muse-actions' }, add, open));
  };
  // Folded arms, hands in pockets and both hands on the hips aren't lookbook poses (the user turned them down; one hand
  // on the hip stays); they stay in the clip library.
  const NOT_HERE = new Set(['pose_arms_folded', 'pose_hands_in_pockets', 'pose_hands_on_hips']);
  const poses = () => CLIPS.filter((c) => c.category === 'Poses' && !NOT_HERE.has(c.id));
  const isPose = (id: string) => poses().some((c) => c.id === id);
  /** The pose as made, or mirrored (the other hand on the hip, the weight on the other leg). */
  const mirrorSeg = () => {
    const s = seg<'off' | 'on'>([['off', 'As posed'], ['on', 'Mirrored']], st.mirror ? 'on' : 'off', (v) => { st.mirror = v === 'on'; save(); play(st.motion); renderPanel(); }, 'seg2');
    if (!isPose(st.motion)) for (const b of s.querySelectorAll('button')) { b.disabled = true; b.title = 'Pick a pose to mirror it'; }
    return s;
  };
  const poseTab = (box: HTMLElement) => {
    const btn = (label: string, on: boolean, go: () => void) => {
      const b = el('button', { className: `opt${on ? ' on' : ''}`, textContent: label });
      b.addEventListener('click', () => { go(); renderPanel(); });
      return b;
    };
    if (box.classList.contains('sheet-body')) box.append(group('Move', el('div', { className: 'opts three' }, ...MOVES.map(([label, id]) => btn(label, st.motion === id, () => play(id))))));
    box.append(
      el('div', { className: 'group' }, el('div', { className: 'swaphead' }, gtitle('Pose'), mirrorSeg()),
        el('div', { className: 'opts two' }, ...poses().map((c) => btn(c.name, st.motion === c.id, () => play(c.id))))),
      // On a phone the framing is here; on a computer it is on the stage, bottom left.
      ...(box.classList.contains('sheet-body') ? [group('Framing', el('div', { className: 'opts three' }, ...FRAMINGS.map(([f, label]) => {
        const b = btn(label, st.framing === f, () => frameAs(f));
        // A walk is filmed full length, whatever the framing.
        if (st.motion === 'walk') { b.disabled = true; b.title = 'The walk is always shown full length'; }
        return b;
      })))] : []),
      group('Set', el('div', { className: 'opts two' }, ...STAGES.map((s) => btn(s.name, st.stage === s.id, () => { setStage(s.id); play(st.motion); })))),
    );
  };
  /** What is worn, in a line: "Puff-sleeve blouse under a varsity cardigan, with straight ankle jeans." */
  const wornLine = () => {
    const nm = (sl: Slot) => (worn(sl) !== 'none' ? piece(worn(sl))?.name ?? '' : '');
    const top = nm('top'), layer = nm('jacket'), bottom = nm('bottom');
    if (!top && !bottom) return 'Pick a look from the lineup, or change any piece.';
    return `${top || 'No top'}${layer ? ` under a ${layer.toLowerCase()}` : ''}${bottom ? `, with ${bottom.toLowerCase()}` : ''}.`;
  };
  const renderPanel = () => {
    fitted.disconnect();
    const l = look(), kept = savedNow(), ara = kept ? undefined : askedNow(), mine = !ara && !!l && wearsLook(p(), l);
    const tabs = seg(TABS, st.tab, (t) => { st.tab = t; save(); renderPanel(); }, 'tabs');
    const body = el('div', { className: `pbody tab-${st.tab}` });
    if (st.tab === 'outfit') outfitTab(body);
    else if (st.tab === 'extras') extrasTab(body);
    else if (st.tab === 'muse') museTab(body);
    else poseTab(body);
    panel.replaceChildren(
      el('div', { className: 'plook' },
        el('div', { className: 'kicker accent', textContent: kept ? `Saved look · ${day(kept.at)}` : ara ? 'Your look · by Ask Ara' : l ? (mine ? `Look ${l.id} · ${l.kind}` : `Your look · from ${l.id}`) : 'Your look' }),
        el('h1', { textContent: kept ? kept.name : ara ? ara.name : l ? (mine ? l.name : `${l.name}, your way`) : 'Your look' }),
        el('p', { className: 'lede', textContent: mine && !kept ? l!.lede : wornLine() })),
      tabs, body);
    watch(body);
    if (sheetFor) openSheet(sheetFor);
  };

  // ── The lineup (bottom) ──
  const lineStrip = $('#strip'), filters = $('#filters');
  const FILTERS: [State['filter'], string][] = [['all', 'All'], ['women', 'Women'], ['men', 'Men'], ['dresses', 'Dresses'], ['underwear', 'Underwear'], ['saved', 'Saved']];
  // the underwear looks have a tab of their own, out of the others
  const shown = () => w.looks.filter((l) => (st.filter === 'underwear') === (l.kind === 'Underwear') &&
    (st.filter === 'all' || st.filter === 'underwear' || (st.filter === 'dresses' ? !!piece(l.top)?.dress : l.wearer === st.filter)));
  const renderLineup = () => {
    filters.replaceChildren(...FILTERS.map(([f, label]) => {
      const b = el('button', { className: st.filter === f ? 'on' : '', textContent: label });
      b.addEventListener('click', () => { st.filter = f; save(); renderLineup(); });
      return b;
    }));
    if (st.filter === 'saved') return renderSaved();
    const list = shown();
    $('#lineup-count').textContent = `${list.length} looks`;
    // A copy of Ara set up without Ara Style's wardrobe (npm run setup-assets -- --no-style) says how to add it.
    if (!w.looks.length) return lineStrip.replaceChildren(el('p', { className: 'muted wardrobe-missing', textContent: 'The wardrobe isn\u2019t downloaded on this copy of Ara: run npm run style:fetch, then reload.' }));
    lineStrip.replaceChildren(...list.map((l) => {
      const on = l.id === st.look && wearsLook(p(), l);
      const b = el('button', { className: `fig${on ? ' on' : ''}`, title: `${l.id} · ${l.name}` });
      b.append(el('span', { className: 'pic', style: `background-image:url(${w.lookPicture(l.id)})` }), el('span', { className: 'code', textContent: l.id }), el('span', { className: 'nm', textContent: l.name }));
      b.addEventListener('click', () => { count('style.look', l.id); wearLook(l); });
      return b;
    }));
  };

  // ── Saved looks: kept in this browser, in the lineup under Saved ──
  let kept = savedLooks();
  const day = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  /** The saved look the character is now, exactly as saved. */
  /** A look Ask Ara put on, titled by its name while it's worn as Ara made it. */
  let asked: { name: string; key: string } | undefined;
  const askedNow = () => (asked && asked.key === pictureKey(p()) ? asked : undefined);
  const savedNow = () => { const s = kept.find((x) => x.id === st.saved); return s && pictureKey({ ...DEFAULT_PARAMS, ...s.params }) === pictureKey(p()) ? s : undefined; };
  const renderSaved = () => {
    const now = savedNow();
    $('#lineup-count').textContent = kept.length ? `${kept.length} saved` : 'None saved yet';
    const add = el('button', { className: 'fig add', title: 'Save this look' }, el('span', { className: 'pic' }, el('b', { textContent: '+' })), el('span', { className: 'code', textContent: 'SAVE' }), el('span', { className: 'nm', textContent: 'This look' }));
    add.addEventListener('click', () => askName());
    lineStrip.replaceChildren(add, ...kept.map((s) => {
      const open = el('button', { className: 'open', title: `${s.name} · saved ${day(s.at)}` },
        el('span', { className: 'pic', style: s.picture ? `background-image:url(${s.picture})` : '' }), el('span', { className: 'code', textContent: day(s.at).toUpperCase() }), el('span', { className: 'nm', textContent: s.name }));
      open.addEventListener('click', () => openSaved(s));
      const x = el('button', { className: 'remove', textContent: '×', title: `Remove ${s.name}`, ariaLabel: `Remove ${s.name}` });
      x.addEventListener('click', () => {
        const at = removeLook(s.id);
        kept = savedLooks();
        renderLineup();
        const back = el('button', { textContent: 'Put back' });
        back.addEventListener('click', () => { restoreLook(s, at); kept = savedLooks(); removed.replaceChildren(); renderLineup(); renderPanel(); });
        removed.replaceChildren(el('span', { textContent: `Removed ${s.name}.` }), back);
        clearTimeout(removedTimer);
        removedTimer = window.setTimeout(() => removed.replaceChildren(), 8000);
        renderPanel();
      });
      return el('div', { className: `fig saved${now?.id === s.id ? ' on' : ''}` }, open, x);
    }));
  };
  const removed = el('span', { className: 'removed', ariaLive: 'polite' });
  let removedTimer = 0;
  $('#lineup-count').after(removed);
  /** A small picture of the character as the stage shows it now, for the lineup. */
  const thumb = () => {
    const W = 168, H = 220, c = el('canvas', { width: W, height: H }), g = c.getContext('2d')!, src = viewer.canvasElement, r = viewer.characterRect(0.06);
    if (r) {
      const h = Math.max(r.h, (r.w * H) / W), wd = (h * W) / H;
      g.drawImage(src, r.x + r.w / 2 - wd / 2, r.y + r.h / 2 - h / 2, wd, h, 0, 0, W, H);
    } else g.drawImage(src, 0, 0, W, H);
    return c.toDataURL('image/jpeg', 0.82);
  };
  const openSaved = (s: SavedLook) => {
    Object.assign(st, { saved: s.id, look: s.look ?? st.look, view: s.view, mirror: !!s.mirror, mark: s.mark !== false });
    setStage(s.stage);
    frameAs(s.framing ?? 'full');
    viewer.facing = s.view;
    store.replaceAll({ ...DEFAULT_PARAMS, ...s.params });
    play(s.motion);
    renderViews();
    bringIn();
  };
  const saveDialog = $<HTMLDialogElement>('#save-dialog');
  function askName() {
    const l = look(), now = savedNow(), ara = askedNow();
    const input = el('input', { type: 'text', value: now ? now.name : ara ? ara.name : l ? (wearsLook(p(), l) ? l.name : `${l.name}, my way`) : 'My look', maxLength: 48, ariaLabel: 'Name', spellcheck: false });
    const note = el('p', { className: 'muted' });
    const go = el('button', { className: 'pill solid', textContent: 'Save', type: 'submit' });
    const close = el('button', { className: 'capture-close', textContent: '×', type: 'button', ariaLabel: 'Close', title: 'Close' });
    close.addEventListener('click', () => saveDialog.close());
    const form = el('form', { className: 'save-form' },
      el('div', { className: 'capture-head' }, el('span', { className: 'kicker', textContent: 'Save this look' }), close),
      el('label', { className: 'gtitle' }, el('b', { textContent: 'Name' })), input,
      el('p', { className: 'muted', textContent: 'Kept in this browser with its pose and set, under Saved in the lineup.' }), note,
      el('div', { className: 'save-foot' }, go));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = input.value.trim() || 'My look';
      go.disabled = true;
      await ctx.whenIdle();
      const s = saveLook({ name, params: structuredClone(p()), look: st.look || undefined, stage: st.stage, motion: st.motion, view: st.view, mirror: st.mirror, framing: st.framing, mark: st.mark, picture: thumb() });
      go.disabled = false;
      if (!s) { note.textContent = 'This browser has no room for another saved look. Remove one under Saved first.'; return; }
      count('style.save');
      kept = savedLooks();
      st.saved = s.id; st.filter = 'saved'; save();
      saveDialog.close();
      renderLineup(); renderPanel();
      lineStrip.scrollLeft = 0;
    });
    saveDialog.replaceChildren(form);
    saveDialog.showModal();
    input.select();
  }
  $('#save-look').addEventListener('click', () => askName());

  // ── The stage ──
  /** Shows the character on a set (the transparent one over a checkerboard). */
  function setStage(id: string) {
    st.stage = STAGES.some((x) => x.id === id) ? id : 'wall';
    save();
    $('#stage').classList.toggle('clear', st.stage === 'clear');
    void showStage(viewer, st.stage);
  }
  function frameAs(f: Framing) {
    st.framing = FRAMINGS.some(([x]) => x === f) ? f : 'full';
    save();
    viewer.framing = st.framing;
    viewer.reframe();
    renderFraming();
  }
  // The framing, on the stage (bottom left); the walk is always filmed full length.
  const framingBox = $('#framing');
  function renderFraming() {
    framingBox.replaceChildren(...FRAMINGS.map(([f, label]) => {
      const b = el('button', { className: st.framing === f ? 'on' : '', textContent: label });
      if (st.motion === 'walk') { b.disabled = true; b.title = 'The walk is always shown full length'; }
      b.addEventListener('click', () => frameAs(f));
      return b;
    }));
  }
  function play(id: string) {
    if (id === 'model_walk') id = 'walk';
    st.motion = id; save(); renderMoves(); renderFraming();
    // The pieces' labels rest while the character walks.
    document.body.classList.toggle('walking', id === 'walk');
    viewer.turnSpeed = id === 'turn' ? 36 : 0;
    viewer.mirror = st.mirror && isPose(id);
    // A new move starts playing, at the chosen speed if it is the walk or the turn.
    paused = false;
    pace();
    // A walk goes somewhere and back: down the catwalk towards the audience on the runway, out from the wall on the wall,
    // elsewhere across the set the way the character faces; at the end a moment's pose (women only: men turn straight
    // round), a half turn, the walk back seen from behind, another half turn.
    if (id === 'walk' && st.stage === 'runway') viewer.facing = 0;
    const c = Math.cos((viewer.facing * Math.PI) / 180);
    const span: [number, number] = st.stage === 'runway' ? [-9, 5] : ['wall', 'white', 'clear'].includes(st.stage) ? (c < -0.2 ? [-8, 0] : c > 0.2 ? [0, 8] : [-4, 4]) : [-4.5, 4.5];
    const clip = clipById.get(id === 'turn' ? 'idle' : id) ?? null;
    viewer.route = null;
    if (id === 'walk') void loadMocap().then(() => {
      if (st.motion !== id || !clip) return;
      viewer.play(clip);
      const pose = (p().gender ?? 1) < 0.5 ? { hold: clipById.get('pose_contrapposto'), holdFor: 1.2 } : {};
      viewer.route = { from: span[0], to: span[1], walk: clip, ...pose, turn: clipById.get('turn_left_180')!, turnBack: clipById.get('turn_right_180')! };
    });
    else viewer.play(clip);
  }
  const views = $('#views');
  const renderViews = () => views.replaceChildren(...VIEWS.map(([label, deg]) => {
    const b = el('button', { className: st.motion !== 'turn' && st.view === deg ? 'on' : '', textContent: label });
    b.addEventListener('click', () => { st.view = deg; save(); viewer.facing = deg; play(st.motion === 'turn' ? 'idle' : st.motion); renderViews(); if (st.tab === 'pose') renderPanel(); });
    return b;
  }));

  const moves = $('#moves');
  const renderMoves = () => moves.replaceChildren(...MOVES.map(([label, id]) => {
    const b = el('button', { className: st.motion === id ? 'on' : '', textContent: label });
    b.addEventListener('click', () => { play(id); renderViews(); if (st.tab === 'pose') renderPanel(); });
    return b;
  }));
  // Pause and speed, for the walk and the turn.
  const paceBox = $('#pace');
  const SPEEDS: [number, string][] = [[0.5, '½×'], [1, '1×'], [1.5, '1½×']];
  const ICONS = { pause: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx=".6" fill="currentColor"/><rect x="7.4" y="1.5" width="2.6" height="9" rx=".6" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 1.6v8.8L10.4 6z" fill="currentColor"/></svg>' };
  let paused = false;
  /** Sets the stage's clock for the move playing, and shows its controls while it is the walk or the turn. */
  function pace() {
    const moving = !bringing && (st.motion === 'walk' || st.motion === 'turn');
    if (!SPEEDS.some(([v]) => v === st.speed)) st.speed = 1;
    viewer.timeScale = moving ? (paused ? 0 : st.speed) : 1;
    paceBox.hidden = !moving;
    if (!moving) return;
    const hold = el('button', { className: `hold${paused ? ' on' : ''}`, innerHTML: paused ? ICONS.play : ICONS.pause, title: paused ? 'Play' : 'Pause', ariaLabel: paused ? 'Play' : 'Pause' });
    hold.addEventListener('click', () => { paused = !paused; pace(); });
    paceBox.replaceChildren(hold, ...SPEEDS.map(([v, label]) => {
      const b = el('button', { className: st.speed === v ? 'on' : '', textContent: label, title: `${label} speed` });
      b.addEventListener('click', () => { st.speed = v; paused = false; save(); pace(); });
      return b;
    }));
  }

  // ── Bringing a character in (opening, a look, a muse, a saved look): it stands in the middle at rest under a
  // spotlight, the set dimmed and the stage's controls off, until it is built; then the set's light comes back up and
  // the controls and the move with it ──
  /** The longest the spotlight waits for the character, in ms. */
  const BRING_IN_MAX_MS = 25000;
  const controls = ['.stage-top', '.top-nav', '#phone-bar'].map((q) => document.querySelector<HTMLElement>(q)).filter((x): x is HTMLElement => !!x);
  let bringing = false, built = false, bringTimer = 0;
  // Under the spotlight, a line says how far it has got.
  const bringBox = $('#bring'), bringText = bringBox.querySelector<HTMLElement>('.bring-text')!, bringLine = bringBox.querySelector<HTMLElement>('.bring-line i')!;
  const showProgress = () => {
    if (!bringing) return;
    // before the first character is on the stage, the page's own loading line speaks
    bringBox.classList.toggle('wait', !store.current);
    bringText.textContent = built ? 'Ready' : 'Dressing the muse';
    bringLine.style.transform = `scaleX(${built ? 1 : 0.08})`;
    requestAnimationFrame(showProgress);
  };
  function bringIn() {
    if (!bringing) requestAnimationFrame(showProgress);
    bringing = true; built = false;
    document.body.classList.add('bringing');
    for (const c of controls) c.inert = true;
    viewer.spot = 1;
    viewer.route = null;
    viewer.turnSpeed = 0;
    viewer.mirror = false;
    viewer.play(clipById.get('idle') ?? null);
    pace();
    clearTimeout(bringTimer);
    bringTimer = window.setTimeout(broughtIn, BRING_IN_MAX_MS);
  }
  function broughtIn() {
    if (!bringing) return;
    bringing = false;
    clearTimeout(bringTimer);
    document.body.classList.remove('bringing');
    for (const c of controls) c.inert = false;
    viewer.spot = 0;
    play(st.motion);
  }
  // Built as now asked for (not a build begun before): the character is in.
  store.on('character', (_ch: unknown, q: HumanParams) => {
    if (!bringing || pictureKey(q) !== pictureKey(p())) return;
    built = true;
    setTimeout(() => { if (bringing && built) broughtIn(); }, 0);
  });

  const undo = $<HTMLButtonElement>('#undo'), redo = $<HTMLButtonElement>('#redo');
  undo.addEventListener('click', () => hist.undo());
  redo.addEventListener('click', () => hist.redo());
  const syncUndo = () => { undo.disabled = !hist.canUndo(); redo.disabled = !hist.canRedo(); };
  hist.onChange(syncUndo);

  // ── On a phone: labels on the character, a bar for the muse and the pose, and a sheet ──
  const labels = $('#labels'), sheet = $('#sheet'), bar = $('#phone-bar');
  const phone = matchMedia('(max-width: 760px)');
  let sheetFor: Slot | 'muse' | 'pose' | 'extras' | null = null;
  function openSheet(what: Slot | 'muse' | 'pose' | 'extras' | null) {
    sheetFor = what;
    sheet.hidden = !what;
    document.body.classList.toggle('sheet-open', !!what);
    if (!what) return;
    const close = el('button', { className: 'close', textContent: 'Done', ariaLabel: 'Close' });
    close.addEventListener('click', () => openSheet(null));
    const body = el('div', { className: 'sheet-body' });
    if (what === 'muse') museTab(body);
    else if (what === 'pose') poseTab(body);
    else if (what === 'extras') extrasTab(body);
    else if (what === 'shoes') body.append(strip('tiles shoes', swapTiles('shoes'), 4 / 3, 20, 96, 60, 120));
    else {
      const c = colours(what, false), m = what === 'top' || what === 'jacket' ? markRow([what]) : undefined;
      body.append(group('Ways to wear'), waysStrip([what], 150), ...(c ? [c] : []), ...(m ? [m] : []), group(worn(what) === 'none' ? `Add a ${slotName(what).toLowerCase()}` : 'Swap for'), strip(`tiles ${what}`, swapTiles(what), 0.75, 32, 92, 64, 130));
    }
    const title = what === 'muse' ? 'Muse' : what === 'pose' ? 'Pose & set' : what === 'extras' ? 'Accessories' : slotName(what);
    sheet.replaceChildren(el('div', { className: 'grab' }), el('div', { className: 'sheet-head' }, el('b', { textContent: title }), close), body);
    for (const st of body.querySelectorAll<HTMLElement>('.hstrip')) { st.dataset.h ??= '300'; requestAnimationFrame(() => fit([st], +st.dataset.h!)); }
  }
  const museBtn = el('button', { className: 'muse-btn', ariaLabel: 'Muse' });
  museBtn.addEventListener('click', () => openSheet('muse'));
  const poseBtn = el('button', { className: 'pose-btn', textContent: 'Pose & set' });
  poseBtn.addEventListener('click', () => openSheet('pose'));
  const extrasBtn = el('button', { className: 'pose-btn', textContent: 'Accessories' });
  extrasBtn.addEventListener('click', () => openSheet('extras'));
  const barLeft = el('div', { className: 'bar-left' }, museBtn);
  bar.append(barLeft, el('div', { className: 'bar-right' }, extrasBtn, poseBtn));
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
      // The top's label to the left of its point, the others to the right, unless that side runs off the stage.
      const wd = b.offsetWidth, room = labels.clientWidth, fitsLeft = pt.x - wd >= 4, fitsRight = pt.x + wd <= room - 4;
      b.classList.toggle('left', b.dataset.slot === 'top' ? fitsLeft || !fitsRight : !fitsRight && fitsLeft);
      // The shoes' label sits above the ankle, clear of the bar at the foot of the stage.
      b.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y - (b.dataset.slot === 'shoes' ? 40 : 0))}px)`;
    }
    requestAnimationFrame(place);
  };
  requestAnimationFrame(place);

  const renderAll = () => {
    renderPanel(); renderLineup(); renderViews(); renderMoves(); renderLabels(); syncUndo();
    const l = look();
    $('#collection').textContent = l ? `Collection 01 · ${l.kind}` : 'Collection 01';
  };
  store.on('sync', renderAll);
  store.on('params', () => { renderPanel(); renderLineup(); renderLabels(); syncUndo(); });

  // ── Capture ──
  const capture = captureBar({
    viewer, whenIdle: ctx.whenIdle,
    name: () => look()?.id ?? 'look',
    clear: () => st.stage === 'clear',
    onStage: async (set, make) => {
      if (!set || set === st.stage) return make();
      await showStage(viewer, set);
      try { return await make(); } finally { await showStage(viewer, st.stage); }
    },
    shown: (open) => { document.body.classList.toggle('capture-open', open); if (open) openSheet(null); $('#capture').classList.toggle('on', open); },
  });
  $('#capture').addEventListener('click', () => capture.toggle());

  // ── Fit check: the poster ──
  const posterLook = (): PosterLook => {
    const l = look(), kept = savedNow(), q = p(), mine = !!l && wearsLook(q, l);
    const pieces = SLOTS.filter((sl) => worn(sl) !== 'none').map((sl) => {
      const id = worn(sl), pc = piece(id), ways = wear(id).filter((x) => states(id).includes(x)).map((x) => WEAR_WORDS[x]);
      return { slot: slotName(sl), name: pc?.name ?? id, colour: colourOf(id), hex: dyeOf(id) ?? pc?.hex, worn: ways.join(', ') };
    });
    const label = (list: { id: string; label: string }[], id: string) => (id !== 'none' ? list.find((o) => o.id === id)?.label : undefined);
    const extras = [
      label(GLASSES, glassesOf(q)), label(STYLE_HATS, hatOf(q))?.toLowerCase(), label(STYLE_BAGS, q.carry)?.toLowerCase(),
      ...packOutfits().filter((o) => ((o.slot === 'belt' || o.slot === 'neck' || o.slot === 'pocket' || o.slot === 'bag' || o.slot === 'wrist' || o.slot === 'ears' || o.slot === 'necklace') && q.accessories.includes(o.id)) || (o.slot === 'hat' && q.hat === o.id)).map((o) => o.name.toLowerCase() + (o.slot === 'wrist' ? ' on the left wrist' : '')),
      ...packOutfits().filter((o) => o.slot === 'wrist' && q.accessories.includes(o.id + RIGHT_WRIST)).map((o) => `${o.name.toLowerCase()} on the right wrist`),
      ...STYLE_JEWELLERY.filter((j) => q.accessories.includes(j.id)).map((j) => j.label.toLowerCase()),
    ].filter((x): x is string => !!x).map((x, i) => (i ? x : x[0].toUpperCase() + x.slice(1)));
    const title = kept ? kept.name : l ? (mine ? l.name : `${l.name}, my way`) : 'My look';
    return {
      kicker: kept ? `Saved look · ${day(kept.at)}` : l ? (mine ? `Look ${l.id} · ${l.kind}` : `My look · from ${l.id}`) : 'My look',
      title, pieces, extras, file: (kept ? kept.name : l?.id ?? 'look').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'look',
    };
  };
  $('#fit-check').addEventListener('click', async () => { count('style.fit-check'); await ctx.whenIdle(); void fitCheck(viewer, posterLook()); });

  // Opening: the saved set and pose; the first visit wears the first look.
  if (p().earrings !== 'none') store.set({ earrings: 'none' });
  setStage(st.stage);
  frameAs(st.framing);
  viewer.facing = st.view;
  play(st.motion);
  bringIn();
  const first = look();
  if (first && firstVisit) wearLook(first);
  renderAll();
  opened = true;
  // Ara's belts, bags and hats load after the first look: their rows fill in as each pack arrives.
  onPacksChange(renderAll);

  // Ask Ara, the chat in the corner, comes once the page is ready (it's not needed to show a look).
  const dress = async (l: AskLook, m?: Muse) => {
    await ctx.whenIdle();
    const before = structuredClone(p()), lookBefore = st.look, musesBefore = { ...st.muses };
    const patch: Partial<HumanParams> = {};
    const now = museNow(), who = m ?? (now && wearerOf(now) === l.wearer ? undefined
      : w.muses.find((x) => x.id === st.muses[l.wearer]) ?? w.muses.find((x) => wearerOf(x) === l.wearer));
    if (who && !hasBody(p(), bodyOf(who))) { Object.assign(patch, bodyOf(who)); st.muses[l.wearer] = who.id; }
    Object.assign(patch, lookParams({ ...p(), ...patch } as HumanParams, l));
    st.look = ''; // not one of the lineup's looks
    // sunglasses and earrings: the look's, or none
    patch.accessories = [...(patch.accessories ?? p().accessories).filter((a) => packSlot(a) !== 'glasses' && packSlot(a) !== 'ears' && !GLASSES.some((g) => g.id === a)),
      ...(l.glasses ? [l.glasses] : []), ...(l.earrings ? [l.earrings] : [])];
    save();
    const was = pictureKey(p());
    change(patch);
    if (pictureKey(p()) !== was) bringIn();
    asked = { name: l.name.slice(0, 48), key: pictureKey(p()) };
    renderAll();
    await ctx.whenIdle();
    return async () => { asked = undefined; st.look = lookBefore; st.muses = musesBefore; save(); store.replaceAll(before); store.emit('sync'); renderAll(); await ctx.whenIdle(); };
  };
  const mountAsk = () => setTimeout(() => void import('./ask').then((a) => a.mountStyleAskAra({
    wardrobe: w, params: p, lookNow: look, museNow,
    accessories: () => packOutfits().map((o) => ({ id: o.id, name: o.name, slot: o.slot ?? '', tags: o.tags })),
    dress,
  })).then(() => {
    // On a phone, Ask Ara's button sits in the stage's bar by the muse, clear of the lineup.
    const fab = document.getElementById('ask-ara');
    if (!fab) return;
    const placeFab = () => (phone.matches ? barLeft.append(fab) : document.body.append(fab));
    placeFab();
    phone.addEventListener('change', placeFab);
  }), 600);
  // It knows Ara's accessories, so it comes once their packs have loaded (or failed to).
  const askWhenReady = () => void Promise.resolve(accessories).finally(mountAsk);
  if (document.readyState === 'complete') askWhenReady(); else addEventListener('load', askWhenReady, { once: true });
}
