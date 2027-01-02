/**
 * Ask Ara in Ara Style: the chat in the corner, with the visitor's own AI. It knows the wardrobe (the finished looks,
 * the muses, every piece in the colours it is made in, how each can be worn, and Ara's accessories) and what the
 * character wears now; it answers styling and how-to questions, and a look it writes is put on straight away, with
 * Undo on its card. Loaded once the page is ready.
 */
import { mountAskAra } from '../app/keys/chat';
import type { HumanParams } from '../core/params';
import { TIE_TOPS, type Look, type Muse, type Wardrobe } from './looks';

/** A look Ask Ara writes: a finished look's fields, with sunglasses, earrings and the muse to wear it. */
export interface AskLook extends Look {
  glasses?: string;
  earrings?: string;
}

export interface StyleAskHost {
  wardrobe: Wardrobe;
  params(): HumanParams;
  /** The finished look shown now, and the muse worn (undefined for a character brought in from the builder). */
  lookNow(): Look | undefined;
  museNow(): Muse | undefined;
  /** Ara's accessories loaded now: pack garment ids ("ara-belts/black"), names, slots and tags. */
  accessories(): { id: string; name: string; slot: string; tags: string[] }[];
  /** Puts the look on (on its muse, if given); resolves to a function that puts back what was worn before. */
  dress(look: AskLook, muse?: Muse): Promise<() => Promise<void>>;
}

const ACCESSORY_FIELDS: [keyof AskLook, string, string][] = [
  ['belt', 'belt', 'a belt, worn in the bottom\'s waistband (shows only if the top is tucked in or half tucked, or the top is cropped)'],
  ['tie', 'neck', 'a tie or bow tie, only with a dress shirt, tuxedo shirt or Oxford dress shirt (family dress-shirt, tux-shirt, oxford-dress-shirt)'],
  ['pocket', 'pocket', 'a pocket square, only with a suit jacket (family suit-jacket)'],
  ['wrist', 'wrist', 'a watch or bracelet, on the left wrist'],
  ['bag', 'bag', 'a bag'],
  ['hat', 'hat', 'a hat or cap'],
  ['necklace', 'necklace', 'a necklace'],
  ['glasses', 'glasses', 'sunglasses'],
  ['earrings', 'ears', 'earrings'],
];

export function mountStyleAskAra(host: StyleAskHost) {
  const w = host.wardrobe;
  const describeLook = (l: Partial<AskLook>) => {
    // "Sky stripe" + "Stripe dress shirt" → "sky stripe dress shirt"; "Cap-toe Oxford · brown" → "brown cap-toe oxford"
    const name = (id?: string) => {
      if (!id || id === 'none') return '';
      const x = w.byId.get(id);
      if (!x) return id;
      let [n, c] = [x.name.toLowerCase(), (x.colour ?? '').toLowerCase()];
      if (n.includes(' · ')) { const [a, b] = n.split(' · '); n = a; c ||= b; }
      const last = c.split(' ').pop()!;
      if (c && n.startsWith(`${last} `)) n = n.slice(last.length + 1);
      return c && !n.includes(c) ? `${c} ${n}` : n;
    };
    return [name(l.top), name(l.jacket), name(l.bottom), name(l.shoes)].filter(Boolean).join(', ');
  };
  const wearing = () => {
    const p = host.params(), muse = host.museNow(), look = host.lookNow();
    const acc = host.accessories().filter((a) => p.accessories.includes(a.id) || p.hat === a.id).map((a) => a.name.toLowerCase());
    return `${muse ? `${muse.name} (${muse.about})` : 'a character brought in from the builder'}, a ${p.gender < 0.5 ? 'woman' : 'man'}, wearing ${describeLook({ top: p.top, jacket: p.jacket, bottom: p.bottom, shoes: p.shoes }) || 'nothing from the wardrobe'}${acc.length ? `, with ${acc.join(', ')}` : ''}${look ? `; the look picked last was ${look.id} "${look.name}"` : ''}`;
  };

  /** The reference the AI writes looks from: the JSON, the rules, and every id it may use. */
  function guide(): string {
    const p = host.params(), look = host.lookNow(), muse = host.museNow();
    const pieces = (slot: string) => w.pieces.filter((x) => x.slot === slot && !x.underwear).map((x) =>
      `${x.id} | ${x.name}${x.colour ? ` | ${x.colour}` : ''} | for ${x.wearer}${x.dress ? ' | dress (no bottom)' : ''}${x.states.length ? ` | wear: ${x.states.join(', ')}` : ''}${x.pair ? ` | suit with ${x.pair}` : ''} | family ${x.family}`).join('\n');
    const acc = host.accessories();
    const accList = ACCESSORY_FIELDS.map(([field, slot, about]) => {
      const list = acc.filter((a) => a.slot === slot);
      return list.length ? `${field}: ${about}\n${list.map((a) => `${a.id} | ${a.name}${a.tags.length ? ` | ${a.tags.join(', ')}` : ''}`).join('\n')}` : '';
    }).filter(Boolean).join('\n\n');
    const now: Partial<AskLook> = {
      name: look?.name ?? 'Current look', wearer: p.gender < 0.5 ? 'women' : 'men', muse: muse?.id,
      top: p.top, ...(p.jacket !== 'none' ? { jacket: p.jacket } : {}), bottom: p.bottom, shoes: p.shoes,
      wear: Object.fromEntries([p.top, p.jacket, p.bottom].filter((id) => id !== 'none' && p.garmentStyles[id]?.wear?.length).map((id) => [id, p.garmentStyles[id].wear!])),
    };
    for (const [field, slot] of ACCESSORY_FIELDS) {
      const id = slot === 'hat' ? (p.hat.includes('/') ? p.hat : undefined) : p.accessories.find((a) => acc.some((x) => x.id === a && x.slot === slot));
      if (id) (now as Record<string, unknown>)[field] = id;
    }
    return `ARA STYLE LOOK JSON
A look is one object. Use ids exactly as listed below; never invent ids or colours. Every colour is a piece made in that colour: to change a colour, pick the piece of the same family in another colour (Ara Style has no dyes).
{
  "name": "A short name for the look",
  "wearer": "women" or "men",
  "muse": optional muse id to wear it (one of the muses below, of the same wearer); leave it out to keep the one on screen when they match,
  "top": top or dress id,
  "jacket": optional layer id (a jacket, cardigan, overshirt or coat worn over the top),
  "bottom": bottom id, or "none" under a dress,
  "shoes": shoe id,
  "socks": optional { "id": "ankle_socks" or "crew_socks", "color": "#rrggbb" } (with Ara's shoes only),
  "wear": optional { piece id: [ways it is worn, from that piece's own list] }, e.g. { "ara_shirt_oxford": ["tucked", "rolled"] },
  ${ACCESSORY_FIELDS.map(([f]) => `"${f}"`).join(', ')}: optional accessory ids (see ACCESSORIES)
}
Rules: pieces "for women" go on women and pieces "for men" on men; "for all" on either. A dress takes "bottom": "none". A layer with "open" in its wear list is worn open when "open" is given, closed otherwise. Ways to wear: tucked (in the bottom), halfTucked (front tucked), rolled (sleeves rolled), open (unbuttoned or unzipped), and others as listed per piece. Keep what the user didn't ask to change.

WHAT IS ON SCREEN NOW (as look JSON)
${JSON.stringify(now, null, 1)}

FINISHED LOOKS (id | name | for | kind | what it is: starting points; copy their pieces to build on one)
${w.looks.map((l) => `${l.id} | ${l.name} | ${l.wearer} | ${l.kind} | ${l.lede} | top ${l.top}${l.jacket ? `, jacket ${l.jacket}` : ''}, bottom ${l.bottom}, shoes ${l.shoes}${l.wear ? `, wear ${JSON.stringify(l.wear)}` : ''}${ACCESSORY_FIELDS.map(([f]) => (l as AskLook)[f] ? `, ${f} ${(l as AskLook)[f]}` : '').join('')}${l.socks ? `, socks ${JSON.stringify(l.socks)}` : ''}`).join('\n')}

MUSES (id | name | about | wearer)
${w.muses.map((m) => `${m.id} | ${m.name} | ${m.about} | ${(m.params.gender ?? 1) < 0.5 ? 'women' : 'men'}`).join('\n')}

TOPS AND DRESSES (id | name | colour | for | notes | ways to wear | family)
${pieces('top')}

LAYERS
${pieces('jacket')}

BOTTOMS
${pieces('bottom')}

SHOES (id | name | for)
${w.pieces.filter((x) => x.slot === 'shoes').map((x) => `${x.id} | ${x.name} | for ${x.wearer}`).join('\n')}

ACCESSORIES (id | name | tags)
${accList}`;
  }

  /** Checks a look the AI wrote against the wardrobe, filling what it left out from the one on screen. */
  function parse(json: string): AskLook & { museId?: string } {
    let raw: Record<string, unknown>;
    try { raw = JSON.parse(json); } catch { throw Error('That isn’t valid JSON.'); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('A look is one JSON object.');
    const p = host.params(), str = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string) : undefined);
    const wearer = str('wearer') === 'women' || str('wearer') === 'men' ? (str('wearer') as 'women' | 'men') : p.gender < 0.5 ? 'women' : 'men';
    const piece = (field: 'top' | 'jacket' | 'bottom' | 'shoes', slot: string, optional: boolean) => {
      const id = str(field) ?? (field === 'jacket' ? 'none' : (p[field] as string));
      if (id === 'none' && optional) return 'none';
      const x = w.byId.get(id);
      if (!x) throw Error(`There is no ${field} "${id}" in the wardrobe. Use an id from the guide's lists.`);
      if (x.slot !== slot) throw Error(`"${id}" is a ${x.slot === 'top' ? 'top' : x.slot === 'jacket' ? 'layer' : x.slot}, not a ${field}.`);
      if (x.wearer !== 'all' && x.wearer !== wearer) throw Error(`"${id}" (${x.name}) is for ${x.wearer}, and this look is for ${wearer}.`);
      return id;
    };
    const top = piece('top', 'top', false), dress = !!w.byId.get(top)?.dress;
    const look: AskLook & { museId?: string } = {
      id: 'ask', name: str('name') ?? 'Your look', kind: 'Ask Ara', wearer, lede: '',
      top, jacket: piece('jacket', 'jacket', true), bottom: dress ? 'none' : piece('bottom', 'bottom', false), shoes: piece('shoes', 'shoes', false),
    };
    if (look.jacket === 'none') delete look.jacket;
    if (raw.wear && typeof raw.wear === 'object') {
      look.wear = {};
      for (const [id, states] of Object.entries(raw.wear as Record<string, unknown>)) {
        const x = w.byId.get(id);
        if (!x || ![look.top, look.jacket, look.bottom].includes(id) || !Array.isArray(states)) continue;
        const ok = states.filter((s): s is never => typeof s === 'string' && (x.states as string[]).includes(s));
        if (ok.length) look.wear[id] = ok;
      }
    }
    const socks = raw.socks as { id?: unknown; color?: unknown } | undefined;
    if (socks && (socks.id === 'ankle_socks' || socks.id === 'crew_socks')) look.socks = { id: socks.id, color: typeof socks.color === 'string' && /^#[0-9a-f]{6}$/i.test(socks.color) ? socks.color : '#f2f0ea' };
    const acc = host.accessories();
    for (const [field, slot] of ACCESSORY_FIELDS) {
      const id = str(field);
      if (!id || id === 'none') continue;
      if (!acc.some((a) => a.id === id && a.slot === slot)) throw Error(`There is no ${field} "${id}" among Ara’s accessories. Use an id from the guide's ACCESSORIES.`);
      (look as unknown as Record<string, string>)[field] = id;
    }
    const shirt = w.byId.get(look.top), jacket = look.jacket ? w.byId.get(look.jacket) : undefined;
    if (look.tie && !TIE_TOPS.has(shirt?.family ?? '')) throw Error(`A tie or bow tie goes only under a shirt buttoned at the collar (family ${[...TIE_TOPS].join(', ')}); "${look.top}" is family ${shirt?.family}. Change the top or leave the tie out.`);
    if (look.pocket && jacket?.family !== 'suit-jacket') throw Error('A pocket square goes only in a suit jacket (family suit-jacket). Add one as the jacket or leave the pocket square out.');
    const museId = str('muse');
    if (museId) {
      const m = w.muses.find((x) => x.id === museId);
      if (!m) throw Error(`There is no muse "${museId}".`);
      if (((m.params.gender ?? 1) < 0.5 ? 'women' : 'men') !== wearer) throw Error(`${m.name} doesn’t wear ${wearer}’s looks: pick a muse of the same wearer.`);
      look.museId = museId;
    }
    return look;
  }

  mountAskAra({
    appName: 'Ara Style', noun: 'look', storageKey: 'ara.chat.style.v1',
    primer: () => `Ara Style dresses a 3D character in complete looks on a studio set: ${w.looks.length} finished looks, or any top, layer, bottom, shoes and Ara's accessories (belts, bags, hats, sunglasses, ties, bow ties, pocket squares, necklaces, earrings, watches), each piece in the colours it is made in, worn in its own ways (tucked, half tucked, sleeves rolled, open). On screen now: ${wearing()}. In the app: the lineup at the bottom lists the finished looks (All, Women, Men, Dresses, Underwear, Saved); the Outfit tab changes each piece, its colour and how it is worn; Accessories has Wrists, Earrings & necklaces, Bags & belts, and Hats, glasses, ties; Muse picks who wears it (or the character from the builder); Pose & set picks the pose and the set. Save look keeps it in this browser; Capture makes a picture or a 5 or 10 second video; Picture mode seats up to three saved looks on set furniture; Runway walks up to five saved looks; Fit check makes a card; Open in Studio takes the character to Ara Studio to film. Style advice should be honest and specific, in a fashion editor's words.`,
    guide,
    parse,
    describe: (value) => { const l = value as AskLook; return { headline: `${l.name} · ${describeLook(l)}` }; },
    apply: async (json) => {
      const look = parse(json);
      const undo = await host.dress(look, look.museId ? w.muses.find((m) => m.id === look.museId) : undefined);
      return { undo };
    },
    suggestions: ['Dress this character for a summer wedding', 'Make this look work for the office', 'What goes with these trousers?', 'Style a smart-casual look with sunglasses'],
  });
}
