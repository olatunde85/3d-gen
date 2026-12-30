/** Sidebar: separate clothing pieces, garment styles, underwear and accessories. */
import { GARMENTS, garmentById, type GarmentDef, OUTFIT_SETS, PATTERNS, sewnStates, setById, sharedPieces, WEAR_EXCLUSIVE, WEAR_LABELS, type WearState, wearSeparates } from '../../core/garments';
import { ageToYears, type HumanParams } from '../../core/params';
import { CARRY_STYLES } from '../../core/props/carry';
import type { Ctx } from './context';
import { picker, selectRow, thumb, type PickerExtra } from './controls';
import { packOutfits, packSlot, wearPackGarment } from '../../core/packs/garments';
import type { GarmentSlot } from '../../core/packs/format';
import { onPacksChange } from '../../core/packs/registry';
import { el } from './dom';

/** Pattern + colour controls for whichever garment currently fills a slot. */
export function styleControls(ctx: Ctx, current: () => string) {
  const { store } = ctx;
  const box = el('div', { className: 'style-box' });
  let shown = '';
  const render = () => {
    const id = current();
    if (id === shown) {
      box.querySelectorAll<HTMLElement>('[data-sync]').forEach((e) => e.dispatchEvent(new Event('sync')));
      return;
    }
    shown = id;
    box.replaceChildren();
    // A garment, a set whose pieces share one style (sets that don't show their pieces' controls),
    // or a bag carried in the hand.
    const set = setById.get(id);
    const def: { patterns: GarmentDef['patterns']; color: string; color2: string; colorLabels?: [string, string]; number?: number } | undefined =
      garmentById.get(id) ?? (set?.patterns ? { patterns: set.patterns, color: set.color!, color2: set.color2! } : CARRY_STYLES[id as keyof typeof CARRY_STYLES]);
    if (!def) return;
    const st = () => store.params.garmentStyles[id] ?? {};
    const put = (patch: Record<string, string | number>) =>
      store.set({ garmentStyles: { ...store.params.garmentStyles, [id]: { ...st(), ...patch } } });
    if (def.patterns.length > 1) {
      const sel = el('select');
      sel.dataset.sync = '1';
      for (const p of def.patterns.filter((x) => PATTERNS.includes(x))) sel.append(new Option(p, p));
      sel.value = st().pattern ?? def.patterns[0];
      sel.addEventListener('change', () => put({ pattern: sel.value }));
      sel.addEventListener('sync', () => (sel.value = st().pattern ?? def.patterns[0]));
      box.append(el('div', { className: 'ctl wide' }, el('span', { textContent: 'Pattern' }), sel));
    }
    const [l1, l2] = def.colorLabels ?? ['Colour', 'Accent'];
    for (const [key, label, fallback] of [['color', l1, def.color], ['color2', l2, def.color2]] as const) {
      const input = el('input', { type: 'color', value: st()[key] ?? fallback });
      input.dataset.sync = '1';
      input.addEventListener('input', () => put({ [key]: input.value }));
      input.addEventListener('sync', () => (input.value = st()[key] ?? fallback));
      box.append(el('div', { className: 'ctl wide' }, el('span', { textContent: label }), input));
    }
    if (def.number !== undefined) {
      const input = el('input', { type: 'number', min: '0', max: '99', step: '1', value: String(st().number ?? def.number) });
      input.dataset.sync = '1';
      input.addEventListener('change', () => { const n = Math.round(Number(input.value)); if (Number.isFinite(n)) put({ number: Math.min(99, Math.max(0, n)) }); });
      input.addEventListener('sync', () => (input.value = String(st().number ?? def.number)));
      box.append(el('div', { className: 'ctl wide' }, el('span', { textContent: 'Number' }), input));
    }
  };
  store.on('sync', render);
  render();
  return box;
}

export function piecesPanel(ctx: Ctx) {
  const { store } = ctx;
  // Sewn pieces from the asset catalog (a polo, chinos) come first, then the generated garments. A dress is picked as a
  // top and an outer layer as a jacket; a piece's variants (worn open, rolled) come from how it is worn, not the list.
  const sewn = ctx.lib.catalog.outfits, variants = new Set(sewn.flatMap((o) => Object.values(o.states ?? {})));
  // A loaded pack's tops, bottoms, outer layers and dresses follow, under the pack's name.
  const slots = { top: ['top', 'dress'], jacket: ['outer'], bottom: ['bottom'] } as const;
  const opts = (slot: 'top' | 'jacket' | 'bottom', none: string): [string, string][] => [
    ['none', none],
    ...sewn.filter((o) => o.slot && (slots[slot] as readonly string[]).includes(o.slot) && !variants.has(o.id)).map((o) => [o.id, o.name] as [string, string]),
    ...GARMENTS.filter((g) => g.slot === slot && g.id !== 'briefs' && !g.setOnly).map((g) => [g.id, g.label] as [string, string]),
    ...packOutfits().filter((o) => (slots[slot] as readonly string[]).includes(o.slot)).map((o) => [o.id, `${o.name} (${o.pack.name})`] as [string, string]),
  ];
  const row = (label: string, key: 'top' | 'jacket' | 'bottom', none: string) => {
    const r = selectRow(ctx, label, opts(key, none), () => store.params[key], (v) => pick({ [key]: v }));
    const sel = r.querySelector('select')!;
    onPacksChange(() => { sel.replaceChildren(...opts(key, none).map(([v, l]) => new Option(l, v))); sel.value = store.params[key]; });
    return r;
  };
  // Always available: picking a top or bottom while a full outfit is worn switches to separate pieces
  // (an outfit set's pieces and colours carry over; a plain tee or trousers fill in for a ready-made outfit).
  const pick = (patch: Pick<Partial<HumanParams>, 'top' | 'jacket' | 'bottom'>) => {
    store.set(wearSeparates(store.params, patch));
    store.emit('sync');
  };
  const note = el('div', { className: 'hint' });
  const panel = el('div', { className: 'pieces' },
    note,
    el('div', { className: 'sub', textContent: 'Top' }),
    row('Top', 'top', 'None (shirtless / topless)'),
    wearToggles(ctx, 'top'),
    styleControls(ctx, () => store.params.top),
    el('div', { className: 'hint', textContent: 'Topless is available for adult characters; under-18 female characters automatically get a top.' }),
    el('div', { className: 'sub', textContent: 'Jacket' }),
    row('Jacket', 'jacket', 'None'),
    wearToggles(ctx, 'jacket'),
    styleControls(ctx, () => store.params.jacket),
    el('div', { className: 'sub', textContent: 'Bottom' }),
    row('Bottom', 'bottom', 'None'),
    wearToggles(ctx, 'bottom'),
    styleControls(ctx, () => store.params.bottom),
    underwearToggle(ctx),
  );
  const show = () => {
    const outfit = store.params.outfit !== 'none';
    panel.classList.toggle('inactive', outfit);
    note.textContent = outfit ? 'A full outfit is selected. Choosing a top or bottom switches to separate pieces, with a plain tee or trousers for the other half where none was chosen.' : '';
    note.style.display = outfit ? '' : 'none';
  };
  store.on('sync', show);
  show();
  return panel;
}


/**
 * How the sewn piece in a slot is worn: a box for each state it can be worn in (a top tucked in or half tucked, worn over a bottom; a
 * shirt open, its sleeves rolled; trousers cuffed), shown only for those. The states are kept per piece.
 */
function wearToggles(ctx: Ctx, key: 'top' | 'jacket' | 'bottom') {
  const { store } = ctx;
  const box = el('div', { className: 'wear' });
  let shown = '';
  const render = () => {
    const p = store.params, id = p.outfit === 'none' ? p[key] : '';
    const states = id ? sewnStates(id).filter((w) => (w !== 'tucked' && w !== 'halfTucked') || (p.bottom !== 'none' && p.bottom !== 'briefs')) : [];
    const key2 = `${id}:${states.join(',')}`;
    if (key2 !== shown) {
      shown = key2;
      box.replaceChildren(...states.map((w) => {
        const input = el('input', { type: 'checkbox' });
        input.dataset.wear = w;
        input.addEventListener('change', () => {
          // Ticking one of a pair worn one at a time (tucked, half tucked) unticks the other.
          const st = store.params.garmentStyles[id] ?? {}, apart = WEAR_EXCLUSIVE.find((g) => g.includes(w)) ?? [w];
          const wear = (st.wear ?? []).filter((x) => x !== w && !(input.checked && apart.includes(x)));
          store.set({ garmentStyles: { ...store.params.garmentStyles, [id]: { ...st, wear: input.checked ? [...wear, w] : wear } } });
          render();
        });
        return el('label', { className: 'acc' }, input, WEAR_LABELS[w]);
      }));
    }
    const on = store.params.garmentStyles[id]?.wear ?? [];
    box.querySelectorAll<HTMLInputElement>('input').forEach((i) => (i.checked = on.includes(i.dataset.wear as WearState)));
  };
  store.on('sync', render);
  render();
  return box;
}

/** Underwear on/off. Off (bottomless) is only possible for adult characters. */
function underwearToggle(ctx: Ctx) {
  const { store } = ctx;
  const box = el('input', { type: 'checkbox' });
  const note = el('div', { className: 'hint' });
  box.addEventListener('change', () => store.set({ underwear: box.checked }));
  const show = () => {
    const minor = ageToYears(store.params.age) < 18;
    box.checked = store.params.underwear || minor;
    box.disabled = minor;
    note.textContent = minor
      ? 'Under-18 characters always wear underwear.'
      : 'Untick for no underwear (bottomless), adults only. Also applies under wrappers, aprons and loincloths.';
  };
  store.on('sync', show);
  show();
  return el('div', {}, el('label', { className: 'acc' }, box, 'Underwear (briefs)'), note);
}

export function accessoriesPanel(ctx: Ctx) {
  const { store } = ctx;
  const wrap = el('div', {});
  for (const g of GARMENTS.filter((x) => x.slot === 'acc')) {
    const box = el('input', { type: 'checkbox' });
    box.addEventListener('change', () => {
      const has = store.params.accessories.includes(g.id);
      store.set({ accessories: has ? store.params.accessories.filter((a) => a !== g.id) : [...store.params.accessories, g.id] });
    });
    store.on('sync', () => (box.checked = store.params.accessories.includes(g.id)));
    box.checked = store.params.accessories.includes(g.id);
    wrap.append(el('label', { className: 'acc' }, box, g.label));
    // Colour controls for every accessory except beadwork (fixed bead palettes).
    if (!g.patterns.includes('beadbands')) wrap.append(styleControls(ctx, () => (store.params.accessories.includes(g.id) ? g.id : '')));
  }
  return wrap;
}

/** Outfit sets (paired top and bottom) as entries in the full-outfit picker. */
export function outfitSetEntries(ctx: Ctx) {
  const { store } = ctx;
  return OUTFIT_SETS.map((set) => ({
    id: set.id,
    name: set.label,
    src: thumb(`outfit-thumbs/${set.id}.png`),
    pick: () => {
      const p = store.params;
      store.set({
        outfit: set.id,
        accessories: [...p.accessories, ...set.accessories.filter((a) => !p.accessories.includes(a))],
        ...(set.shoes ? { shoes: set.shoes } : {}),
        ...(set.hat ? { hat: set.hat } : {}),
        ...(set.carry ? { carry: set.carry } : {}),
      });
      store.emit('sync');
    },
  }));
}

/**
 * Pattern and colours of the selected outfit set: one set of controls for the pieces sharing a
 * style (plus the shirt under a suit jacket), otherwise controls for the top and for the bottom.
 */
export function outfitSetStyle(ctx: Ctx) {
  const set = () => setById.get(ctx.store.params.outfit);
  const shared = styleControls(ctx, () => (set()?.patterns ? set()!.id : ''));
  const top = styleControls(ctx, () => (set() && !(set()!.patterns && sharedPieces(set()!).includes(set()!.top)) ? set()!.top : ''));
  const bottom = styleControls(ctx, () => (set() && !set()!.patterns && set()!.bottom !== 'none' ? set()!.bottom : ''));
  return el('div', {}, shared, top, bottom);
}

/** Colours of a generated hat (the baseball cap), when worn. */
export function hatStyle(ctx: Ctx) {
  return styleControls(ctx, () => (garmentById.get(ctx.store.params.hat)?.slot === 'hat' ? ctx.store.params.hat : ''));
}

/** Generated hats, as extra entries in the Hat picker. */
export const HAT_ENTRIES = GARMENTS.filter((g) => g.slot === 'hat').map((g) => ({ id: g.id, name: g.label, src: thumb(`picker-thumbs/hat-${g.id}.png`) }));

/** Colour (and finish) of generated shoes, when worn: high heels, sneakers, loafers. */
export function shoeStyle(ctx: Ctx) {
  return styleControls(ctx, () => (garmentById.get(ctx.store.params.shoes)?.slot === 'feet' ? ctx.store.params.shoes : ''));
}

/**
 * Outfits from the loaded content packs, under the pack each comes from. The list follows the packs as they are added
 * and removed; a character wearing a removed pack's garment is rebuilt without it.
 */
export function packOutfitsPanel(ctx: Ctx) {
  const box = el('div');
  const render = () => {
    const groups = new Map<string, { name: string; items: PickerExtra[] }>();
    for (const o of packOutfits().filter((x) => x.slot === 'outfit')) {
      const g = groups.get(o.pack.id) ?? groups.set(o.pack.id, { name: o.pack.name, items: [] }).get(o.pack.id)!;
      g.items.push({ id: o.id, name: o.name });
    }
    box.replaceChildren(...[...groups.values()].flatMap((g) => [el('div', { className: 'sub', textContent: `From ${g.name}` }), picker(ctx, [], 'outfit', g.items)]));
  };
  render();
  onPacksChange(() => {
    render();
    if (ctx.store.params.outfit.includes('/')) ctx.store.set({});
  });
  return box;
}

/**
 * A loaded pack's shoes (`feet`, picked as `shoes`) or hats (`hat`), as entries like the built-in ones, under the
 * pack each comes from.
 */
export function packSlotPicker(ctx: Ctx, slot: 'feet' | 'hat') {
  const box = el('div'), key = slot === 'feet' ? 'shoes' : 'hat';
  const render = () => {
    const groups = new Map<string, { name: string; items: PickerExtra[] }>();
    for (const o of packOutfits().filter((x) => x.slot === slot)) (groups.get(o.pack.id) ?? groups.set(o.pack.id, { name: o.pack.name, items: [] }).get(o.pack.id)!).items.push({ id: o.id, name: o.name });
    box.replaceChildren(...[...groups.values()].flatMap((g) => [el('div', { className: 'hint', textContent: `From ${g.name}` }), picker(ctx, [], key, g.items)]));
  };
  render();
  onPacksChange(() => {
    render();
    if (ctx.store.params[key].includes('/')) ctx.store.set({});
  });
  return box;
}

const ACCESSORY_SLOTS: readonly GarmentSlot[] = ['glasses', 'ears', 'wrist', 'belt', 'neck', 'pocket', 'bag', 'necklace'];
/**
 * A loaded pack's glasses, earrings, wristwear, belts, ties, pocket squares, bags and necklaces, each on or off. One of each is worn: another of the same kind takes its
 * place. A bag is held in the left hand, in place of a carried bag the character came with (or worn on the body, as its
 * pack says).
 */
export function packAccessoriesPanel(ctx: Ctx) {
  const { store } = ctx;
  const box = el('div');
  const render = () => {
    box.replaceChildren();
    const list = packOutfits().filter((o) => ACCESSORY_SLOTS.includes(o.slot));
    if (list.length) box.append(el('div', { className: 'sub', textContent: 'From packs' }));
    for (const o of list) {
      const input = el('input', { type: 'checkbox' });
      input.addEventListener('change', () => {
        const p = store.params;
        store.set(p.accessories.includes(o.id) ? { accessories: p.accessories.filter((a) => a !== o.id) } : wearPackGarment(p, o.id));
        store.emit('sync');
      });
      store.on('sync', () => (input.checked = store.params.accessories.includes(o.id)));
      input.checked = store.params.accessories.includes(o.id);
      box.append(el('label', { className: 'acc' }, input, `${o.name} (${o.slot}, ${o.pack.name})`));
    }
  };
  render();
  onPacksChange(() => {
    render();
    if (store.params.accessories.some((a) => a.includes('/') && !packSlot(a))) store.set({ accessories: store.params.accessories.filter((a) => !a.includes('/') || packSlot(a)) });
  });
  return box;
}
