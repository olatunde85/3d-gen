/**
 * Art for Ara Play's original mission locations (the freight depot, the military base, the desert compound, the market
 * street and the city block), built in code with the venue kit. Collision and staging stay with each location's blocks
 * (src/play/locations.ts): this draws every block in place, at its exact size, as the thing it stands for (a perimeter
 * wall, a building, a shipping container, a stair, sandbags, a market stall), and dresses the ground and the land
 * beyond the walls. Walls and roofs are sections of their own, so Play fades them when they hide the player.
 */
import * as THREE from 'three';
import { VenueBuilder, type Look } from './kit';
import { GLASS, IRON, CHROME } from './architecture';
import { tree, palm, lampPost, car } from './furniture';
import { seeded } from './textures';

export const DRESSED_LOCATIONS = ['depot', 'military-base', 'desert-compound', 'market-street', 'urban-block'] as const;
export type DressedLocation = typeof DRESSED_LOCATIONS[number];
export const isDressedLocation = (id: string): id is DressedLocation => (DRESSED_LOCATIONS as readonly string[]).includes(id);

interface Block { id: string; x: number; z: number; w: number; d: number; h: number; baseY?: number; kind: string; color: string }
interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
export interface DressWorld { location: string; blocks: readonly Block[]; bounds: Rect; gate: { x: number; z: number }; gateWidth: number }

type WallStyle = 'panel' | 'twall' | 'adobe' | 'plaster' | 'brick';
type CrateStyle = 'wood' | 'ammo' | 'produce';
type CoverStyle = 'jersey' | 'sandbag' | 'adobe' | 'produce';
export interface Theme {
  ground: Look; yard: Look; lane: Look; line: Look;
  wall: WallStyle; wallLook: Look; cap: Look;
  facade: Look; facadeTrim: Look; roof: Look; floor: Look; tread: Look;
  crate: CrateStyle; cover: CoverStyle; window: Look; frame: Look; door: Look;
}
const CONCRETE: Look = { surface: 'concrete', color: '#b4b3ad', rough: .9 };
const STEEL: Look = { surface: 'brushed', color: '#8b9399', rough: .4, metal: .8 };
const STEEL_DARK: Look = { surface: 'brushed', color: '#4b5257', rough: .45, metal: .75 };
const WOOD: Look = { surface: 'deck', color: '#b08a5c', rough: .8 };
const WOOD_DARK: Look = { surface: 'deck', color: '#7d5f3f', rough: .85 };
const YELLOW: Look = { color: '#e0b42c', rough: .6 };
const BLACK: Look = { color: '#202224', rough: .6 };
const PAINT: Look = { color: '#ecebe2', rough: .7 };
const SANDBAG: Look = { surface: 'linen', color: '#b8a57d', rough: 1 };
const OLIVE: Look = { surface: 'brushed', color: '#5d6b4a', rough: .7, metal: .2 };
const WINDOW_DARK: Look = { ...GLASS, color: '#5b7480', opacity: .75 };

const THEMES: Record<DressedLocation, Theme> = {
  depot: {
    ground: { surface: 'concrete', color: '#b9b7ae', rough: .92 }, yard: { surface: 'concrete', color: '#a9a8a1', rough: .9 }, lane: { surface: 'asphalt', color: '#77797a' }, line: YELLOW,
    wall: 'panel', wallLook: { surface: 'concrete', color: '#b8b7b0', rough: .9 }, cap: { surface: 'concrete', color: '#9e9d97' },
    facade: { surface: 'concrete', color: '#c3c1b9' }, facadeTrim: STEEL_DARK, roof: { surface: 'roof', color: '#6b7075' }, floor: { surface: 'concrete', color: '#9fa09c' }, tread: { surface: 'concrete', color: '#a7a7a2' },
    crate: 'wood', cover: 'jersey', window: WINDOW_DARK, frame: STEEL_DARK, door: { color: '#3d5147', rough: .5, metal: .3 },
  },
  'military-base': {
    ground: { surface: 'gravel', color: '#a8a68d', rough: 1 }, yard: { surface: 'concrete', color: '#a3a294', rough: .9 }, lane: { surface: 'asphalt', color: '#6f726c' }, line: PAINT,
    wall: 'twall', wallLook: { surface: 'concrete', color: '#bcb8a8', rough: .92 }, cap: { surface: 'concrete', color: '#a6a291' },
    facade: { surface: 'stucco', color: '#c9c4a8' }, facadeTrim: { color: '#55634f', rough: .6 }, roof: { surface: 'roof', color: '#58654f' }, floor: { surface: 'concrete', color: '#9c9b8c' }, tread: { surface: 'concrete', color: '#a19f8f' },
    crate: 'ammo', cover: 'sandbag', window: WINDOW_DARK, frame: { color: '#4b5844', rough: .6 }, door: { color: '#4b5844', rough: .55, metal: .3 },
  },
  'desert-compound': {
    ground: { surface: 'gravel', color: '#dcc596', rough: 1 }, yard: { surface: 'stucco', color: '#d6bd8c', rough: 1 }, lane: { surface: 'gravel', color: '#c8ad7e' }, line: { color: '#b89a6c', rough: 1 },
    wall: 'adobe', wallLook: { surface: 'stucco', color: '#d4b283', rough: .95 }, cap: { surface: 'stucco', color: '#c8a576' },
    facade: { surface: 'stucco', color: '#d9bb8c' }, facadeTrim: { surface: 'stucco', color: '#c19b6b' }, roof: { surface: 'stucco', color: '#c9a979' }, floor: { surface: 'paving', color: '#c8ad84' }, tread: { surface: 'stucco', color: '#c9aa7c' },
    crate: 'wood', cover: 'adobe', window: { color: '#2c2620', rough: .9 }, frame: WOOD_DARK, door: { surface: 'deck', color: '#6e4f33', rough: .8 },
  },
  'market-street': {
    ground: { surface: 'cobble', color: '#b9ad99', rough: .9 }, yard: { surface: 'paving', color: '#c7bba7' }, lane: { surface: 'cobble', color: '#9e9282' }, line: { color: '#d8cdb8', rough: .8 },
    wall: 'plaster', wallLook: { surface: 'plaster', color: '#e0cfae', rough: .92 }, cap: { surface: 'brick', color: '#a8644a' },
    facade: { surface: 'plaster', color: '#e7d3ad' }, facadeTrim: { surface: 'plaster', color: '#f3ece0' }, roof: { surface: 'roof', color: '#a85b43' }, floor: { surface: 'tile-white', color: '#d9cfc0' }, tread: { surface: 'brick', color: '#b07258' },
    crate: 'produce', cover: 'produce', window: WINDOW_DARK, frame: { color: '#f3ece0', rough: .5 }, door: { color: '#2f6d74', rough: .5 },
  },
  'urban-block': {
    ground: { surface: 'asphalt', color: '#77797b' }, yard: { surface: 'paving', color: '#a9a9a5' }, lane: { surface: 'asphalt', color: '#5f6264' }, line: PAINT,
    wall: 'brick', wallLook: { surface: 'brick', color: '#a5674f', rough: .9 }, cap: { surface: 'concrete', color: '#a7a6a0' },
    facade: { surface: 'brick', color: '#9c5f49' }, facadeTrim: { surface: 'concrete', color: '#c9c7c0' }, roof: { surface: 'roof', color: '#55595d' }, floor: { surface: 'concrete', color: '#8e8f8c' }, tread: { surface: 'concrete', color: '#9d9e9a' },
    crate: 'wood', cover: 'jersey', window: WINDOW_DARK, frame: { color: '#2d3236', rough: .5, metal: .4 }, door: { color: '#51656d', rough: .45, metal: .35 },
  },
};

/** The building names each location gives its buildings (signs above their doors). */
const SIGNS: Record<DressedLocation, Record<string, string>> = {
  depot: {},
  'military-base': { hangar: 'HANGAR 04', barracks: 'BARRACKS', command: 'OPERATIONS' },
  'desert-compound': { hangar: 'STORES', barracks: 'QUARTERS', command: 'HQ' },
  'market-street': { hangar: 'MARKET HALL', barracks: 'GENERAL STORE', command: 'POST OFFICE' },
  'urban-block': { hangar: 'GARAGE', barracks: 'APARTMENTS', command: 'OFFICES', 'apartment-annex': 'ANNEX', shopfront: 'CORNER SHOP' },
};

/** Ids that the scene draws itself (download terminals, floodlights, the city hub's roads and shops). */
const SKIP = /^(objective-terminal-|floodlight-|road-|city-block-|shop-)/;

/** The location's art, and the ids of the blocks it draws. */
/**
 * `extra` adds more sections before the build is finished (Studio's sets add the open gate and wider land); `compact`
 * false keeps every piece its own mesh, for measuring.
 */
export function dressLocation(w: DressWorld, extra?: (b: VenueBuilder, t: Theme) => void, compact = true): { group: THREE.Group; drawn: Set<string> } | undefined {
  if (!isDressedLocation(w.location)) return;
  const id = w.location, t = THEMES[id], b = new VenueBuilder(id), drawn = new Set<string>(), rnd = seeded(id.length * 97 + 11);
  ground(b, w, t);
  // Open buildings: walls, a mezzanine reached by a stair, and a roof over the lot (its own section).
  const open = new Map<string, Block[]>();
  for (const blk of w.blocks) { const m = /^(hangar|barracks)-(west|east|rear|entry-left|entry-right|roof|stair-\d+|upper-floor|upper-ceiling)$/.exec(blk.id);if (m) open.set(m[1], [...(open.get(m[1]) ?? []), blk]); }
  for (const blk of w.blocks) {
    if (SKIP.test(blk.id)) continue;
    const name = blk.id;
    // A front wall in pieces (`south-*`, Studio's military base has a gateway in it) is drawn like the whole one.
    if (['west', 'east', 'north', 'south'].includes(name) || /^(partition|courtyard-arc|south)-/.test(name)) b.section(`wall-${name}`, 'wall', () => perimeterWall(b, blk, t, /^south(-|$)/.test(name) ? 'low' : name.startsWith('courtyard') ? 'arc' : 'full'));
    else if (/-(west|east|rear|entry-left|entry-right)$/.test(name) && open.has(name.split('-')[0])) b.section(`wall-${name}`, 'wall', () => buildingWall(b, blk, t, name, rnd));
    else if (/-roof$/.test(name) && open.has(name.split('-')[0])) b.section(`mezzanine-${name}`, 'static', () => mezzanine(b, blk, t, open.get(name.split('-')[0])!));
    else if (/-stair-\d+$/.test(name)) b.section('stairs', 'static', () => tread(b, blk, t));
    else if (/-upper-(floor|ceiling)$/.test(name)) b.section(`floor-${name}`, name.endsWith('ceiling') ? 'roof' : 'upper', () => slab(b, blk, t));
    else if (blk.kind === 'building') b.section(`building-${name}`, 'wall', () => building(b, blk, t, id, SIGNS[id][name] ?? '', rnd));
    else if (blk.kind === 'container') b.section(`container-${name}`, 'wall', () => container(b, blk, rnd));
    else if (/^yard-step-|^training-step$/.test(name)) b.section('steps', 'static', () => step(b, blk, t));
    else if (name === 'vault-rail') b.section('rail', 'static', () => crashRail(b, blk));
    else if (/^stall-lane-/.test(name)) b.section(`stall-${name}`, 'wall', () => stall(b, blk, rnd));
    else if (/cover/.test(name)) b.section(`cover-${name}`, 'wall', () => cover(b, blk, t, rnd));
    else if (name === 'ammo-store') b.section('ammo-store', 'static', () => id === 'market-street' ? crates(b, blk, 'produce', rnd) : id === 'urban-block' ? dumpster(b, blk) : bunker(b, blk, t, rnd));
    else if (name === 'training-platform') b.section('platform', 'static', () => platform(b, blk, t));
    else if (blk.kind === 'crate' && !blk.baseY) b.section(`crates-${name}`, 'wall', () => id === 'urban-block' && /^crates-0/.test(name) ? dumpster(b, blk) : crates(b, blk, t.crate, rnd));
    else continue;
    drawn.add(name);b.group.children.at(-1)!.userData.blockId = name;
  }
  for (const [name, parts] of open) b.section(`roof-${name}`, 'roof', () => roofOver(b, parts, t));
  b.section('surroundings', 'static', () => surroundings(b, w, id, t, rnd));
  extra?.(b, t);
  b.finish(compact);
  return { group: b.group, drawn };
}

/** Along-the-block helper: draws in a frame turned so the block's long side runs along x. */
function along(b: VenueBuilder, blk: Block, run: (len: number, th: number) => void) {
  const alongX = blk.w >= blk.d;
  b.at(blk.x, blk.baseY ?? 0, blk.z, alongX ? 0 : Math.PI / 2, () => run(alongX ? blk.w : blk.d, alongX ? blk.d : blk.w));
}

function ground(b: VenueBuilder, w: DressWorld, t: Theme) {
  const { minX, maxX, minZ, maxZ } = w.bounds, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, W = maxX - minX, D = maxZ - minZ;
  b.section('ground', 'static', () => {
    b.box([220, .04, 220], [cx, -.04, cz], t.ground, { cast: false });
    b.box([W, .02, D], [cx, -.005, cz], t.yard, { cast: false });
    // The lane through the gate, and the cross lane behind it.
    b.box([6, .02, D], [w.gate.x, .002, cz], t.lane, { cast: false });
    b.box([W, .02, 4], [cx, .003, w.gate.z - 7], t.lane, { cast: false });
    for (let z = minZ + 2; z < maxZ - 1; z += 4) b.box([.14, .01, 1.6], [w.gate.x, .014, z], t.line, { cast: false });
    for (const s of [-1, 1]) b.box([.1, .01, D], [w.gate.x + s * 2.85, .014, cz], t.line, { cast: false });
    // A stop line and a painted box at the gate.
    b.box([w.gateWidth + 1.2, .01, .25], [w.gate.x, .015, w.gate.z + 1.4], PAINT, { cast: false });
    // Drain covers and patches along the lanes.
    for (let z = minZ + 5; z < maxZ - 3; z += 9) { b.box([.7, .012, .45], [w.gate.x + 3.2, .016, z], STEEL_DARK, { cast: false });for (let i = 0; i < 5; i++) b.box([.66, .014, .03], [w.gate.x + 3.2, .02, z - .18 + i * .09], BLACK, { cast: false }); }
    const rnd = seeded(W * 13 + D);
    for (let i = 0; i < 14; i++) { const x = minX + 3 + rnd() * (W - 6), z = minZ + 3 + rnd() * (D - 6), r = .5 + rnd() * 1.2;b.cylinder(r, r, .008, [x, .009 + i * .0004, z], { color: '#000000', rough: 1, opacity: .08 + rnd() * .08 }, { seg: 18, cast: false }); }
  });
}

/** A perimeter or partition wall in the location's style, exactly its block. */
function perimeterWall(b: VenueBuilder, blk: Block, t: Theme, height: 'full' | 'low' | 'arc') {
  along(b, blk, (len, th) => {
    const h = blk.h, rnd = seeded(Math.round(blk.x * 7 + blk.z * 13 + len));
    switch (height === 'arc' ? 'adobe' : t.wall) {
      case 'panel': {
        // Precast concrete panels between steel posts, a chain-link screen and barbed wire above.
        const n = Math.max(1, Math.round(len / 3)), seg = len / n;
        for (let i = 0; i < n; i++) { const x = -len / 2 + (i + .5) * seg;b.box([seg - .06, h - .05, th * .8], [x, (h - .05) / 2, 0], t.wallLook);for (const s of [-1, 1]) b.box([seg - .4, .03, .02], [x, h * .55, s * th * .41], { ...t.cap, color: '#a3a29b' }, { cast: false }); }
        for (let i = 0; i <= n; i++) { const x = -len / 2 + i * seg;b.box([.2, h + 1.25, .2], [x, (h + 1.25) / 2, 0], STEEL_DARK);b.box([.05, .5, .05], [x, h + 1.45, -.18], STEEL_DARK, { rx: .6 }); }
        b.box([len, .08, th + .04], [0, h, 0], t.cap);
        for (let i = 0; i < 6; i++) b.box([len, .012, .012], [0, h + .15 + i * .2, 0], STEEL, { cast: false });
        for (let i = 0; i < 3; i++) b.box([len, .016, .016], [0, h + 1.35 + i * .12, -.05 - i * .12], STEEL, { cast: false });
        break;
      }
      case 'twall': {
        // Concrete T-walls with a footing, stencilled numbers and razor wire along the top.
        const n = Math.max(1, Math.round(len / 1.25)), seg = len / n;
        for (let i = 0; i < n; i++) { const x = -len / 2 + (i + .5) * seg;b.box([seg - .05, h, th], [x, h / 2, 0], t.wallLook, { round: .03 });b.box([seg - .05, .28, th + .3], [x, .14, 0], t.cap);if (i % 3 === 1) for (const s of [-1, 1]) b.box([.34, .2, .01], [x, 1.4, s * (th / 2 + .006)], { color: '#3a3d33', rough: .9 }, { cast: false }); }
        const coil = new THREE.TorusGeometry(.22, .012, 4, 12), step = .32;
        for (let x = -len / 2 + .2; x < len / 2; x += step) { const g = coil.clone();g.rotateY(Math.PI / 2 + (rnd() - .5) * .3);g.translate(x, h + .22, 0);b.mesh(g, STEEL, { cast: false }); }
        coil.dispose();
        break;
      }
      case 'adobe': {
        // Mud-brick under stucco: a rounded coping, merlons, buttresses and wooden waterspouts.
        b.box([len, h, th], [0, h / 2, 0], t.wallLook);
        b.cylinder(th / 2, th / 2, len, [0, h, 0], t.cap, { rz: Math.PI / 2, seg: 10 });
        if (height !== 'low') for (let x = -len / 2 + .6; x < len / 2 - .3; x += 1.5) b.box([.6, .35, th * .9], [x, h + .2, 0], t.wallLook, { round: .05 });
        for (let x = -len / 2 + 3; x < len / 2 - 1; x += 6) { for (const s of [-1, 1]) b.box([.5, h * .8, .18], [x, h * .4, s * (th / 2 + .09)], t.cap, { round: .06 });b.box([.12, .1, .6], [x + 1.5, h - .25, 0], WOOD_DARK); }
        for (let i = 0; i < len / 2.5; i++) { const x = -len / 2 + rnd() * len, y = .3 + rnd() * (h - .8);for (const s of [-1, 1]) if (rnd() > .5) b.box([.3 + rnd() * .5, .14, .01], [x, y, s * (th / 2 + .006)], { surface: 'brick', color: '#b79065' }, { cast: false }); }
        break;
      }
      case 'plaster': {
        // Lime plaster over brick: a painted dado, a brick coping, bills pasted on the street side.
        b.box([len, h, th], [0, h / 2, 0], t.wallLook);
        for (const s of [-1, 1]) b.box([len, .9, .012], [0, .45, s * (th / 2 + .007)], { surface: 'plaster', color: '#9d6b4b' }, { cast: false });
        b.box([len + .02, .14, th + .1], [0, h + .07, 0], t.cap);
        for (let x = -len / 2 + 2; x < len / 2 - 1; x += 3.4) { for (const s of [-1, 1]) if (rnd() > .35) b.box([.6 + rnd() * .4, .8 + rnd() * .3, .006], [x + rnd(), 1.5, s * (th / 2 + .016)], { color: ['#c94f3b', '#e4c35a', '#3f7fa2', '#eae3d4', '#6a9c62'][Math.floor(rnd() * 5)], rough: .9 }, { cast: false }); }
        for (let i = 0; i < len / 3; i++) { const x = -len / 2 + rnd() * len;for (const s of [-1, 1]) if (rnd() > .6) b.box([.5 + rnd() * .6, .25, .01], [x, 1.1 + rnd() * (h - 1.5), s * (th / 2 + .006)], { surface: 'brick', color: '#b9775c' }, { cast: false }); }
        break;
      }
      case 'brick': {
        // Brick with a concrete coping and piers every four metres.
        b.box([len, h, th], [0, h / 2, 0], t.wallLook);b.box([len + .04, .12, th + .12], [0, h + .06, 0], t.cap);
        for (let x = -len / 2; x <= len / 2 + .01; x += Math.max(2, len / Math.max(1, Math.round(len / 4)))) { b.box([.5, h + .25, th + .2], [x, (h + .25) / 2, 0], t.wallLook);b.box([.6, .1, th + .3], [x, h + .3, 0], t.cap); }
        b.box([len, .25, th + .04], [0, .125, 0], { surface: 'concrete', color: '#8e8d88' });
        break;
      }
    }
  });
}

/** A wall of an open building (its rooms have no ceiling: the roof over the lot is drawn apart). */
function buildingWall(b: VenueBuilder, blk: Block, t: Theme, name: string, rnd: () => number) {
  along(b, blk, (len, th) => {
    const h = blk.h, side = /-(west|east)$/.test(name), entry = /-entry-/.test(name);
    b.box([len, h, th], [0, h / 2, 0], t.facade);
    // Plinth, string course and cornice on both faces.
    for (const s of [-1, 1]) { b.box([len, .35, .04], [0, .175, s * (th / 2 + .02)], t.facadeTrim);if (h > 3) b.box([len, .14, .06], [0, Math.min(h - .4, 2.6), s * (th / 2 + .03)], t.facadeTrim);b.box([len + .02, .2, .1], [0, h - .1, s * (th / 2 + .05)], t.facadeTrim); }
    if (side || name.endsWith('-rear')) {
      // Windows (glazed, framed, with sills) on both faces, one storey or more.
      const n = Math.max(1, Math.floor(len / 2.6)), seg = len / n;
      for (let f = 0; f * 3 + 2.4 < h; f++) for (let i = 0; i < n; i++) {
        const x = -len / 2 + (i + .5) * seg, y = .9 + f * 3 + .6;
        for (const s of [-1, 1]) { b.box([.95, 1.2, .02], [x, y, s * (th / 2 + .012)], t.window, { cast: false });for (const dx of [-.5, .5]) b.box([.07, 1.3, .05], [x + dx, y, s * (th / 2 + .025)], t.frame);b.box([1.07, .07, .05], [x, y + .63, s * (th / 2 + .025)], t.frame);b.box([1.15, .06, .14], [x, y - .64, s * (th / 2 + .06)], t.facadeTrim); }
      }
    }
    if (entry) {
      // The door jamb on the side of the entry gap.
      const toward = name.endsWith('left') ? 1 : -1;
      b.box([.16, 2.5, th + .12], [toward * (len / 2 - .08), 1.25, 0], t.facadeTrim);
      if (h > 3) b.box([.5, .1, .5], [toward * (len / 2 + .2), 2.6, th / 2 + .25], t.facadeTrim);
    }
    void rnd;
  });
}

/** The raised platform at the back of an open building, reached by its stair. */
function mezzanine(b: VenueBuilder, blk: Block, t: Theme, parts: Block[]) {
  const top = blk.h, x0 = blk.x - blk.w / 2, x1 = blk.x + blk.w / 2, front = blk.z + blk.d / 2;
  b.box([blk.w, .2, blk.d], [blk.x, top - .1, blk.z], t.floor);
  b.box([blk.w, top - .2, blk.d - .2], [blk.x, (top - .2) / 2, blk.z - .1], { ...t.facade, color: shade(t.facade.color ?? '#cccccc', .92) });
  // A railing along the front, open where the stair arrives.
  const stair = parts.filter((p) => /-stair-/.test(p.id)), sx = stair[0]?.x ?? blk.x, half = .8;
  for (const [a, c] of [[x0 + .05, sx - half], [sx + half, x1 - .05]]) if (c - a > .2) {
    b.box([c - a, .05, .05], [(a + c) / 2, top + .98, front - .04], STEEL_DARK);b.box([c - a, .03, .03], [(a + c) / 2, top + .5, front - .04], STEEL_DARK);
    for (let x = a; x <= c + .01; x += Math.max(.5, (c - a) / Math.max(1, Math.round((c - a) / 1.1)))) b.box([.05, 1, .05], [x, top + .5, front - .04], STEEL_DARK);
  }
  // Shelving and stores on the platform's back wall.
  b.box([blk.w * .6, 1.6, .4], [blk.x - blk.w * .15, top + .8, blk.z - blk.d / 2 + .25], WOOD_DARK);
  for (let i = 0; i < 3; i++) b.box([blk.w * .58, .03, .38], [blk.x - blk.w * .15, top + .3 + i * .5, blk.z - blk.d / 2 + .25], WOOD);
}

/** One tread of an interior stair: a riser block with a nosing. */
function tread(b: VenueBuilder, blk: Block, t: Theme) {
  b.box([blk.w, blk.h, blk.d], [blk.x, blk.h / 2, blk.z], t.tread);
  b.box([blk.w + .02, .04, .06], [blk.x, blk.h - .02, blk.z + blk.d / 2 - .03], STEEL_DARK);
  for (const s of [-1, 1]) b.box([.04, .9, .04], [blk.x + s * (blk.w / 2 - .02), blk.h + .45, blk.z], STEEL_DARK);
  for (const s of [-1, 1]) b.box([.05, .05, blk.d + .02], [blk.x + s * (blk.w / 2 - .02), blk.h + .92, blk.z], WOOD_DARK);
}

/** An upper floor (or its ceiling) inside a tall open building. */
function slab(b: VenueBuilder, blk: Block, t: Theme) {
  const y = blk.baseY ?? 0;
  b.box([blk.w, blk.h - y, blk.d], [blk.x, (y + blk.h) / 2, blk.z], t.floor);
  b.box([blk.w, .02, blk.d], [blk.x, y - .01, blk.z], { surface: 'plaster', color: '#e9e6df', emissive: '#fff6e8', glow: .15 }, { cast: false });
}

/** The roof over an open building: a slab with a parapet, plant and a skylight. */
function roofOver(b: VenueBuilder, parts: Block[], t: Theme) {
  const walls = parts.filter((p) => /-(west|east|rear|entry-left|entry-right)$/.test(p.id));if (!walls.length) return;
  const minX = Math.min(...walls.map((p) => p.x - p.w / 2)), maxX = Math.max(...walls.map((p) => p.x + p.w / 2)), minZ = Math.min(...walls.map((p) => p.z - p.d / 2)), maxZ = Math.max(...walls.map((p) => p.z + p.d / 2)), h = Math.max(...walls.map((p) => p.h));
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, W = maxX - minX, D = maxZ - minZ;
  b.box([W + .3, .25, D + .3], [cx, h + .125, cz], t.roof);
  b.box([W - .2, .02, D - .2], [cx, h - .01, cz], { surface: 'plaster', color: '#ebe7df', emissive: '#fff4e2', glow: .2 }, { cast: false });
  for (const [w, d, x, z] of [[W + .3, .25, cx, minZ - .02], [W + .3, .25, cx, maxZ + .02], [.25, D + .3, minX - .02, cz], [.25, D + .3, maxX + .02, cz]]) b.box([w, .55, d], [x, h + .5, z], t.facadeTrim);
  b.box([1.4, .7, 1], [cx + W * .22, h + .6, cz - D * .2], STEEL);for (let i = 0; i < 2; i++) b.cylinder(.3, .3, .05, [cx + W * .22 - .35 + i * .7, h + .97, cz - D * .2], STEEL_DARK, { seg: 14 });
  b.box([1.8, .3, 1.8], [cx - W * .2, h + .4, cz + D * .1], { ...GLASS, opacity: .35 });
  b.cylinder(.08, .08, 1.2, [cx - W * .35, h + .85, cz - D * .35], STEEL_DARK, { seg: 8 });
}

/** A solid building in the location's style: storeys of windows, a door with a canopy, a parapet and plant. */
function building(b: VenueBuilder, blk: Block, t: Theme, location: DressedLocation, label: string, rnd: () => number) {
  const { x, z, w, d, h } = blk, front = z + d / 2;
  const facade: Look = location === 'market-street' ? { ...t.facade, color: ['#e7d3ad', '#d7a58a', '#c9d6c4', '#e3c78e'][Math.floor(rnd() * 4)] } : t.facade;
  if (location === 'military-base' && blk.id === 'hangar') return hangar(b, blk, t);
  b.box([w, h - .25, d], [x, (h - .25) / 2, z], facade);
  b.box([w + .06, .4, d + .06], [x, .2, z], t.facadeTrim);
  // Parapet and cornice.
  b.box([w + .14, .25, d + .14], [x, h - .125, z], t.facadeTrim);
  // Windows on every face, one row per storey.
  const faces: [number, number, number, number][] = [[0, d / 2, w, 0], [0, -d / 2, w, Math.PI], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, -Math.PI / 2]];
  for (const [fx, fz, len, yaw] of faces) b.at(x + fx, 0, z + fz, yaw, () => {
    const n = Math.max(1, Math.floor(len / 2.2)), seg = len / n, frontFace = yaw === 0;
    for (let f = 0; f * 3 + 2.3 < h - .3; f++) for (let i = 0; i < n; i++) {
      const wx = -len / 2 + (i + .5) * seg, y = 1.55 + f * 3;
      if (frontFace && f === 0 && Math.abs(wx) < seg * .6) continue;
      b.box([.95, 1.25, .02], [wx, y, .012], t.window, { cast: false });
      b.box([1.09, .07, .05], [wx, y + .66, .025], t.frame);b.box([1.15, .07, .14], [wx, y - .66, .06], t.facadeTrim);
      for (const dx of [-.51, .51]) b.box([.07, 1.32, .05], [wx + dx, y, .025], t.frame);
      if (location === 'market-street') for (const dx of [-.78, .78]) b.box([.5, 1.3, .03], [wx + dx, y, .03], { color: ['#2f6d74', '#4f7b4a', '#7a3b2e'][f % 3], rough: .6 });
      if (location === 'desert-compound' && f === 0) b.box([1.3, .12, .3], [wx, y + .8, .15], WOOD_DARK);
    }
    if (frontFace) {
      // The door, its frame, a canopy and a lamp; a sign over it.
      b.box([1.1, 2.2, .04], [0, 1.1, .02], t.door);b.box([1.3, .1, .06], [0, 2.25, .03], t.frame);for (const dx of [-.6, .6]) b.box([.1, 2.25, .06], [dx, 1.12, .03], t.frame);
      b.box([.04, .12, .04], [.4, 1.05, .06], CHROME);
      b.box([1.9, .08, .9], [0, 2.4, .45], t.facadeTrim);for (const dx of [-.85, .85]) b.box([.04, .3, .6], [dx, 2.22, .3], STEEL_DARK, { rx: .5 });
      b.sphere(.08, [.8, 2.35, .1], { color: '#fff4dc', emissive: '#ffd99a', glow: 1.4 }, { seg: 8, cast: false });
      if (label) b.panel(Math.min(w * .7, label.length * .32 + .6), .42, [0, Math.max(2.78, Math.min(h - .5, 3.3)), .08], signMaterial(label, location));
    }
  });
  // Downpipes at the front corners, and plant, aerials and tanks on the roof.
  for (const s of [-1, 1]) b.cylinder(.05, .05, h - .3, [x + s * (w / 2 - .12), (h - .3) / 2, front + .06], STEEL_DARK, { seg: 8 });
  b.box([1.2, .6, .8], [x - w * .2, h + .3, z - d * .15], STEEL);b.box([.8, .4, .8], [x + w * .25, h + .2, z + d * .2], STEEL_DARK);
  if (location === 'military-base' && blk.id === 'command') { b.cylinder(.04, .06, 4, [x + w * .3, h + 2, z - d * .3], STEEL, { seg: 6 });b.sphere(.5, [x - w * .25, h + .7, z + d * .25], { color: '#e9e9e4', rough: .5, side: 'double' }, { scale: [1, 1, .35], seg: 16 });sandbagRow(b, x - w / 2 + .3, front + .55, w - .6, .7); }
  if (location === 'urban-block') { b.cylinder(.7, .7, 1.5, [x + w * .22, h + 1.05, z - d * .2], WOOD_DARK, { seg: 14 });b.lathe([[0, 0], [.75, 0], [.3, .45], [0, .5]], [x + w * .22, h + 1.8, z - d * .2], { color: '#5a5f62', rough: .6 }, 14);for (const s of [-1, 1]) b.box([.06, .9, .06], [x + w * .22 + s * .5, h + .45, z - d * .2], STEEL_DARK); fireEscape(b, x + w / 2, z, d, h); }
}
function hangar(b: VenueBuilder, blk: Block, t: Theme) {
  // An arched hangar: a corrugated barrel roof on low walls, big sliding doors, a band of skylights.
  const { x, z, w, d, h } = blk, front = z + d / 2, wallH = h * .55, r = w / 2;
  const tin: Look = { surface: 'brushed', color: '#7d8a78', rough: .55, metal: .5 };
  b.box([w, wallH, d], [x, wallH / 2, z], tin);
  const arch = new THREE.CylinderGeometry(r, r, d, 32, 1, true, Math.PI / 2, Math.PI);arch.rotateX(Math.PI / 2);arch.scale(1, (h - wallH) / r, 1);arch.translate(x, wallH, z);b.mesh(arch, tin);
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI, rib = new THREE.TorusGeometry(r + .02, .04, 4, 32, Math.PI);rib.rotateZ(0);rib.scale(1, (h - wallH) / r, 1);rib.translate(x, wallH, z - d / 2 + i / 8 * d);b.mesh(rib, STEEL_DARK, { cast: false });void a; }
  for (let i = 0; i < 6; i++) b.box([.05, wallH, .02], [x - w / 2 + .6 + i * (w - 1.2) / 5, wallH / 2, front + .015], STEEL_DARK);
  b.box([w * .78, wallH * .95, .05], [x, wallH * .475, front + .03], { color: '#3f514c', rough: .5, metal: .4 });
  for (let y = .3; y < wallH; y += .35) b.box([w * .78, .03, .02], [x, y, front + .06], { color: '#6a7c75' }, { cast: false });
  b.box([w * .8, .12, .2], [x, wallH + .06, front + .08], STEEL_DARK);
  b.panel(2.6, .5, [x, wallH + .5, front + .02], signMaterial('HANGAR 04', 'military-base'));
  for (const s of [-1, 1]) b.box([.02, .5, d * .8], [x + s * (w / 2 + .01), wallH - .4, z], t.window, { cast: false });
}
function fireEscape(b: VenueBuilder, x: number, z: number, d: number, h: number) {
  for (let y = 3; y < h - .5; y += 3) {
    b.box([.9, .05, d * .6], [x + .45, y, z], IRON);
    for (const dz of [-d * .3, d * .3]) b.box([.04, 1, .04], [x + .88, y + .5, z + dz], IRON);
    b.box([.04, .04, d * .6], [x + .88, y + 1, z], IRON);
    const g = new THREE.BoxGeometry(.6, .04, Math.hypot(3, d * .5));g.rotateX(Math.atan2(3, d * .5));g.translate(x + .45, y - 1.5, z);b.mesh(g, IRON);
  }
}

/** A shipping container: corrugated sides, corner castings, cargo doors with locking bars, a stencilled number. */
function container(b: VenueBuilder, blk: Block, rnd: () => number) {
  along(b, blk, (len, th) => {
    const h = blk.h, paint: Look = { surface: 'brushed', color: blk.color, rough: .55, metal: .45 }, dark: Look = { color: shade(blk.color, .7), rough: .6, metal: .4 };
    b.box([len - .04, h - .04, th - .04], [0, h / 2, 0], paint);
    for (let x = -len / 2 + .15; x < len / 2 - .1; x += .28) for (const s of [-1, 1]) b.box([.1, h - .32, .04], [x, h / 2, s * (th / 2 - .01)], paint, { cast: false });
    for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) b.box([.18, .15, .18], [sx * (len / 2 - .09), .075 + sy * (h - .15), sz * (th / 2 - .09)], dark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.12, h, .12], [sx * (len / 2 - .06), h / 2, sz * (th / 2 - .06)], dark);
    for (const sy of [0, 1]) for (const sz of [-1, 1]) b.box([len, .1, .08], [0, .05 + sy * (h - .1), sz * (th / 2 - .04)], dark);
    // Doors at the +x end: two leaves, four locking bars.
    b.box([.03, h - .3, th - .3], [len / 2 + .005, h / 2, 0], dark);
    for (const s of [-1, 1]) for (const k of [.25, .75]) { const zc = s * (th / 2 - .15) * k * 1.2;b.cylinder(.025, .025, h - .35, [len / 2 + .04, h / 2, zc], STEEL, { seg: 6 });b.box([.04, .06, .14], [len / 2 + .05, 1.1, zc + .07], STEEL); }
    b.panel(Math.min(th - .4, 2), .3, [len / 2 + .025, h - .45, 0], signMaterial(`ARA ${String(Math.floor(rnd() * 900000 + 100000))}`, 'depot', true), Math.PI / 2);
    for (const s of [-1, 1]) b.panel(Math.min(len * .5, 2.4), .45, [0, h - .6, s * (th / 2 + .02)], signMaterial('ARA LOGISTICS', 'depot', true), s > 0 ? 0 : Math.PI);
  });
}

/** Stacked crates filling the block: wooden freight crates, olive ammunition boxes, or produce crates of fruit. */
function crates(b: VenueBuilder, blk: Block, style: CrateStyle, rnd: () => number) {
  const { x, z, w, d, h } = blk;
  if (style === 'produce') {
    // A stall table stacked with produce crates.
    const layers = Math.max(1, Math.round(h / .32)), ch = h / layers;
    for (let l = 0; l < layers; l++) for (let i = 0; i < Math.max(1, Math.round(w / .55)); i++) for (let k = 0; k < Math.max(1, Math.round(d / .45)); k++) {
      const nx = Math.max(1, Math.round(w / .55)), nz = Math.max(1, Math.round(d / .45)), cw = w / nx, cd = d / nz, cx = x - w / 2 + (i + .5) * cw, cz = z - d / 2 + (k + .5) * cd, y = l * ch;
      b.box([cw - .03, ch - .04, cd - .03], [cx, y + ch / 2, cz], WOOD);
      for (const s of [-1, 1]) b.box([cw - .02, .03, .012], [cx, y + ch * .55, cz + s * (cd / 2 - .01)], WOOD_DARK, { cast: false });
      if (l === layers - 1) { const fruit: Look = { color: ['#d9452f', '#f0a02c', '#8cbf3f', '#e6d248', '#7a3d6b'][Math.floor(rnd() * 5)], rough: .5 };for (let f = 0; f < 4; f++) b.sphere(.07, [cx + (f % 2 - .5) * cw * .4, y + ch - .02, cz + (Math.floor(f / 2) - .5) * cd * .4], fruit, { seg: 8, cast: false }); }
    }
    return;
  }
  if (style === 'ammo') {
    const nx = Math.max(1, Math.round(w / 1)), nz = Math.max(1, Math.round(d / .55)), layers = Math.max(1, Math.round(h / .42)), cw = w / nx, cd = d / nz, ch = h / layers;
    for (let l = 0; l < layers; l++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const cx = x - w / 2 + (i + .5) * cw, cz = z - d / 2 + (k + .5) * cd, y = l * ch;
      b.box([cw - .04, ch - .03, cd - .04], [cx, y + ch / 2, cz], OLIVE, { round: .02 });
      b.box([cw - .02, .04, cd - .02], [cx, y + ch - .05, cz], { color: '#4a5639', rough: .7 });
      for (const s of [-1, 1]) b.box([.16, .05, .03], [cx + s * cw * .3, y + ch * .55, cz + cd / 2 - .01], BLACK);
      b.box([cw * .5, .08, .005], [cx, y + ch * .4, cz + cd / 2 - .017], { color: '#e3dfc2', rough: .9 }, { cast: false });
    }
    b.box([w + .1, .12, d + .1], [x, .06, z], WOOD_DARK);
    return;
  }
  // Freight crates: plank faces, a frame on every edge, diagonal braces, a pallet underneath.
  const pallet = .14, n = w > 1.9 || d > 1.9 ? 2 : 1, top = h - pallet;
  b.box([w, pallet, d], [x, pallet / 2, z], WOOD_DARK);
  const bodies: [number, number, number, number, number][] = n === 2 && w >= d ? [[x - w / 4, z, w / 2, d, top], [x + w / 4, z, w / 2, d, top * (.75 + rnd() * .25)]] : n === 2 ? [[x, z - d / 4, w, d / 2, top], [x, z + d / 4, w, d / 2, top * (.75 + rnd() * .25)]] : [[x, z, w, d, top]];
  for (const [cx, cz, cw, cd, ch] of bodies) {
    b.box([cw - .04, ch - .02, cd - .04], [cx, pallet + ch / 2, cz], WOOD);
    const edge = (sx: number[], pos: number[]) => b.box(sx, pos, WOOD_DARK);
    for (const sy of [pallet + .05, pallet + ch - .05]) { edge([cw, .1, .06], [cx, sy, cz + cd / 2 - .03]);edge([cw, .1, .06], [cx, sy, cz - cd / 2 + .03]);edge([.06, .1, cd], [cx + cw / 2 - .03, sy, cz]);edge([.06, .1, cd], [cx - cw / 2 + .03, sy, cz]); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) edge([.08, ch, .08], [cx + sx * (cw / 2 - .04), pallet + ch / 2, cz + sz * (cd / 2 - .04)]);
    const diag = Math.hypot(cw - .2, ch - .2), ang = Math.atan2(ch - .2, cw - .2);
    for (const s of [-1, 1]) b.box([diag, .08, .03], [cx, pallet + ch / 2, cz + s * (cd / 2 + .005)], WOOD_DARK, { rz: s * ang });
    b.panel(Math.min(cw * .5, .7), .22, [cx, pallet + ch * .62, cz + cd / 2 + .025], signMaterial('FRAGILE', 'depot', true));
  }
}
function dumpster(b: VenueBuilder, blk: Block) {
  const { x, z, w, d, h } = blk, body: Look = { surface: 'brushed', color: blk.id === 'ammo-store' ? '#2f5d3f' : '#3f6077', rough: .55, metal: .4 };
  b.box([w - .1, h - .25, d - .1], [x, .2 + (h - .25) / 2, z], body);b.box([w, .1, d], [x, h - .02, z], { color: '#1f2326', rough: .6 }, { rx: .04 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.08, .08, .06, [x + sx * (w / 2 - .2), .1, z + sz * (d / 2 - .2)], BLACK, { rz: Math.PI / 2, seg: 10 });
  for (const s of [-1, 1]) b.box([.06, .06, d - .2], [x + s * (w / 2 - .02), h * .7, z], STEEL);
  b.panel(Math.min(w * .5, .9), .25, [x, h * .55, z + d / 2 - .03], signMaterial('RECYCLE', 'urban-block', true));
}
/** Sandbags laid in courses along a line. */
function sandbagRow(b: VenueBuilder, x0: number, z: number, len: number, h: number, alongX = true) {
  const courses = Math.max(1, Math.round(h / .16)), ch = h / courses;
  for (let c = 0; c < courses; c++) for (let u = (c % 2) * .3; u < len - .1; u += .6) {
    const l = Math.min(.58, len - u), cx = x0 + u + l / 2;
    b.box(alongX ? [l, ch + .02, .36] : [.36, ch + .02, l], alongX ? [cx, c * ch + ch / 2, z] : [z, c * ch + ch / 2, cx], SANDBAG, { round: .07 });
  }
}
function cover(b: VenueBuilder, blk: Block, t: Theme, rnd: () => number) {
  along(b, blk, (len, th) => {
    const h = blk.h;
    switch (t.cover) {
      case 'jersey': {
        // Concrete barriers in 2 m lengths with hazard stripes.
        const n = Math.max(1, Math.round(len / 2)), seg = len / n;
        for (let i = 0; i < n; i++) { const x = -len / 2 + (i + .5) * seg;b.box([seg - .04, h * .35, th], [x, h * .175, 0], CONCRETE);b.box([seg - .04, h * .65, th * .55], [x, h * .35 + h * .325, 0], CONCRETE);for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box([.25, h * .25, .01], [x - seg / 2 + .3 + k * (seg - .6) / 2, h * .8, s * th * .28], k % 2 ? BLACK : YELLOW, { cast: false }); }
        break;
      }
      case 'sandbag': case 'adobe': {
        if (t.cover === 'adobe') { b.box([len, h, th], [0, h / 2, 0], t.wallLook, { round: .08 });b.cylinder(th / 2, th / 2, len, [0, h, 0], t.cap, { rz: Math.PI / 2, seg: 8 });break; }
        const rows = Math.max(1, Math.round(th / .36));
        for (let r = 0; r < rows; r++) sandbagRow(b, -len / 2, -th / 2 + (r + .5) * th / rows, len, h);
        break;
      }
      case 'produce': {
        b.at(0, 0, 0, 0, () => crates(b, { ...blk, x: 0, z: 0, w: len, d: th }, 'produce', rnd));
        break;
      }
    }
  });
}
function bunker(b: VenueBuilder, blk: Block, t: Theme, rnd: () => number) {
  // A sandbagged store: bags round three sides, a tarp roof on poles, ammunition boxes inside.
  const { x, z, w, d, h } = blk;
  sandbagRow(b, x - w / 2, z - d / 2 + .18, w, h);sandbagRow(b, z - d / 2 + .36, x - w / 2 + .18, d - .36, h, false);sandbagRow(b, z - d / 2 + .36, x + w / 2 - .18, d - .36, h, false);
  crates(b, { ...blk, x, z: z + .2, w: w - .9, d: d - 1.2, h: h * .8 }, t.crate === 'wood' ? 'wood' : 'ammo', rnd);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.04, .04, 2.2, [x + sx * (w / 2 - .2), 1.1, z + sz * (d / 2 - .2)], WOOD_DARK, { seg: 6 });
  b.box([w + .2, .04, d + .2], [x, 2.2, z], { surface: 'linen', color: t.cover === 'adobe' ? '#c2a77a' : '#5d6a48', rough: 1, side: 'double' }, { rx: .05 });
}
function step(b: VenueBuilder, blk: Block, t: Theme) {
  b.box([blk.w, blk.h, blk.d], [blk.x, blk.h / 2, blk.z], t.tread, { round: .02 });
  b.box([blk.w + .01, .05, .05], [blk.x, blk.h - .025, blk.z + blk.d / 2 - .02], YELLOW);
}
function platform(b: VenueBuilder, blk: Block, t: Theme) {
  const { x, z, w, d, h } = blk;
  b.box([w, .1, d], [x, h - .05, z], t.crate === 'produce' ? WOOD : t.floor);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([.12, h - .1, .12], [x + sx * (w / 2 - .06), (h - .1) / 2, z + sz * (d / 2 - .06)], STEEL_DARK);
  for (const s of [-1, 1]) b.box([w - .1, .06, .03], [x, h * .45, z + s * (d / 2 - .02)], STEEL_DARK, { rz: s * .4 });
  b.box([w - .2, h - .2, d - .2], [x, (h - .2) / 2, z], { ...t.tread, color: shade(t.tread.color ?? '#999999', .85) });
}
function crashRail(b: VenueBuilder, blk: Block) {
  along(b, blk, (len) => {
    for (const x of [-len / 2 + .15, 0, len / 2 - .15]) b.box([.12, blk.h, .12], [x, blk.h / 2, 0], STEEL_DARK);
    b.box([len, .3, .08], [0, blk.h - .2, 0], STEEL);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box([len / 8 - .02, .28, .01], [-len / 2 + (i + .5) * len / 8, blk.h - .2, s * .05], i % 2 ? BLACK : YELLOW, { cast: false });
  });
}
/** A market stall: a counter of produce under a striped awning on poles. */
function stall(b: VenueBuilder, blk: Block, rnd: () => number) {
  const { x, z, w, d, h } = blk, stripe = ['#c94f3b', '#2f6d74', '#e4b04a', '#5d7d3c'][Math.floor(rnd() * 4)];
  crates(b, { ...blk, h: .95, w: w - .1, d: d - .1 }, 'produce', rnd);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(.03, .03, h + .6, [x + sx * (w / 2 - .04), (h + .6) / 2, z + sz * (d / 2 - .04)], WOOD_DARK, { seg: 6 });
  for (let i = 0; i < 6; i++) b.box([w + .3, .03, (d + .3) / 6], [x, h + .62, z - (d + .3) / 2 + (i + .5) * (d + .3) / 6], { surface: 'linen', color: i % 2 ? '#f1ece1' : stripe, rough: 1, side: 'double' }, { rx: .12 });
  b.box([w + .3, .25, .02], [x, h + .45, z + (d + .3) / 2], { surface: 'linen', color: stripe, rough: 1 });
  // Baskets on the ground at the front, inside the block.
  for (let i = 0; i < 2; i++) b.cylinder(.22, .16, .25, [x - w / 4 + i * w / 2, 1.08, z + d / 4], { color: '#b8945c', rough: .9 }, { seg: 12 });
}

/** The land beyond the walls: neighbours, plant and light, in the location's character. Nothing here is inside the play area. */
function surroundings(b: VenueBuilder, w: DressWorld, id: DressedLocation, _t: Theme, rnd: () => number) {
  const { minX, maxX, minZ, maxZ } = w.bounds;
  const ring = (gap: number, step: number, run: (x: number, z: number, side: 'w' | 'e' | 'n' | 's', i: number) => void) => {
    let i = 0;
    for (let z = minZ - gap; z <= maxZ + gap; z += step) { run(minX - gap, z, 'w', i++);run(maxX + gap, z, 'e', i++); }
    for (let x = minX; x <= maxX; x += step) run(x, minZ - gap, 'n', i++);
  };
  // Lamps along the outside of the walls.
  for (let z = minZ + 4; z < maxZ; z += 10) for (const x of [minX - 1.2, maxX + 1.2]) lampPost(b, x, z, 4.2);
  switch (id) {
    case 'depot': {
      // Warehouses, stacks of containers and a gantry crane.
      ring(9, 13, (x, z, side, i) => {
        if (i % 3 === 0) { const h = 7 + rnd() * 3;b.box([10, h, 12], [x, h / 2, z], { surface: 'brushed', color: ['#8c949a', '#a7a395', '#6f8088'][i % 3], rough: .55, metal: .4 }, { cast: false });b.box([10.4, .3, 12.4], [x, h, z], { surface: 'roof', color: '#5d6266' }, { cast: false });if (side !== 'n') b.box([.05, 4, 4], [x + (side === 'w' ? 5.02 : -5.02), 2, z], { color: '#3f4e52', metal: .4 }, { cast: false }); }
        else for (let k = 0; k < 2 + (i % 3); k++) b.at(0, k * 2.6, 0, 0, () => container(b, { id: 'stack', x, z, w: 2.4, d: 6, h: 2.6, kind: 'container', color: ['#a5462f', '#2f5d74', '#b58b2c', '#416166', '#7d3b52'][(i + k) % 5] }, rnd));
        void side;
      });
      for (let k = 1; k < 3; k++) for (const [x, z] of [[minX - 9, minZ + 6], [maxX + 9, minZ + 19]]) b.at(0, k * 2.6, 0, 0, () => container(b, { id: 'stack', x, z, w: 2.4, d: 6, h: 2.6, kind: 'container', color: ['#2f5d74', '#a5462f'][k % 2] }, rnd));
      b.at(0, 0, minZ - 14, 0, () => { for (const x of [-12, 12]) { b.box([.8, 16, .8], [x, 8, -4], YELLOW);b.box([.8, 16, .8], [x, 8, 4], YELLOW); }b.box([26, 1.4, 1.4], [0, 16.3, 0], YELLOW);b.box([3, 2, 3], [4, 14.6, 0], { color: '#3d4a52', metal: .3 });for (let i = 0; i < 4; i++) b.box([.04, 4, .04], [4 + (i - 1.5) * .3, 12, 0], STEEL, { cast: false }); });
      break;
    }
    case 'military-base': {
      // Watchtowers at the corners, fuel tanks, tents and a radar.
      for (const [x, z] of [[minX - 2.5, minZ - 2.5], [maxX + 2.5, minZ - 2.5], [minX - 2.5, maxZ + 1.5], [maxX + 2.5, maxZ + 1.5]]) {
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) b.box([.18, 5.2, .18], [x + dx, 2.6, z + dz], WOOD_DARK);
        for (let y = 1.2; y < 5; y += 1.4) for (const s of [-1, 1]) b.box([2.1, .06, .06], [x, y, z + s], WOOD_DARK, { rz: .5 });
        b.box([2.8, .15, 2.8], [x, 5.1, z], WOOD);sandbagRow(b, x - 1.3, z + 1.2, 2.6, .8);b.at(0, 5.2, 0, 0, () => { sandbagRow(b, x - 1.3, z + 1.25, 2.6, .8);sandbagRow(b, x - 1.3, z - 1.25, 2.6, .8); });
        for (const dx of [-1.25, 1.25]) for (const dz of [-1.25, 1.25]) b.box([.1, 1.6, .1], [x + dx, 5.95, z + dz], WOOD_DARK);
        const roof = new THREE.ConeGeometry(2.2, 1, 4);roof.rotateY(Math.PI / 4);roof.translate(x, 7.2, z);b.mesh(roof, { surface: 'roof', color: '#54604c' });
        b.cylinder(.18, .25, .3, [x + .8, 6.1, z + .8], { color: '#2d2f2c', metal: .5 }, { rx: -.5, seg: 10 });
      }
      for (const [x, z] of [[minX - 11, -8], [minX - 11, 2]]) { b.cylinder(2.6, 2.6, 4.2, [x, 2.1, z], { surface: 'brushed', color: '#cfd2c8', metal: .4 }, { seg: 24 });b.cylinder(2.7, 2.7, .2, [x, 4.25, z], STEEL_DARK, { seg: 24 }); }
      for (const [x, z] of [[maxX + 10, -14], [maxX + 10, -2], [maxX + 10, 10]]) { const g = new THREE.CylinderGeometry(3, 3, 7, 16, 1, false, 0, Math.PI);g.rotateZ(Math.PI / 2);g.rotateY(Math.PI / 2);g.scale(1, .8, 1);g.translate(x, 0, z);b.mesh(g, { surface: 'linen', color: '#6b7556', rough: 1, side: 'double' }); }
      b.at(0, 0, minZ - 12, 0, () => { b.box([1, 6, 1], [6, 3, 0], STEEL_DARK);b.sphere(2.2, [6, 7, .6], { color: '#e6e7e1', rough: .5, side: 'double' }, { scale: [1, 1, .3], seg: 20 }); });
      for (const [x, z, yaw] of [[minX - 6, maxZ - 6, .3], [maxX + 6, maxZ - 10, -.2]] as const) car(b, x, z, yaw, '#5b6648', 'suv');
      break;
    }
    case 'desert-compound': {
      // Dunes, palms, a water tower and neighbouring mud houses.
      // Each dune sits far enough out that where it meets the ground (its widest way, 1.6 times its radius) stays
      // beyond the walls and the houses round them, so no dune rises inside the yard.
      const reach = Math.max(maxX - minX, maxZ - minZ) / 2 + 14;
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, out = 55 + rnd() * 25, R = 10 + rnd() * 10, y = -6 - rnd() * 3, foot = 1.6 * R * Math.sqrt(Math.max(0, 1 - (y / (.45 * R)) ** 2)), r = Math.max(out, reach + foot);b.sphere(R, [Math.cos(a) * r, y, (minZ + maxZ) / 2 + Math.sin(a) * r], { surface: 'gravel', color: '#d8bd8a', rough: 1 }, { scale: [1.6, .45, 1], seg: 18, cast: false }); }
      ring(7, 9, (x, z, side, i) => { if (i % 2) palm(b, x + (rnd() - .5) * 2, z, 6 + rnd() * 3);else { const h = 3 + rnd() * 2.5, s = 5 + rnd() * 3;b.box([s, h, s], [x + (side === 'w' ? -3 : side === 'e' ? 3 : 0), h / 2, z + (side === 'n' ? -3 : 0)], { surface: 'stucco', color: ['#d6b688', '#c9a473', '#e0c69a'][i % 3] }, { cast: false });for (let k = 0; k < 4; k++) b.box([.12, .12, .7], [x + (side === 'w' ? -3 : side === 'e' ? 3 : 0) - s / 2 + .6 + k * (s - 1.2) / 3, h - .3, z + s / 2], WOOD_DARK); } });
      b.at(maxX + 8, 0, minZ - 6, 0, () => { for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) b.box([.15, 7, .15], [dx, 3.5, dz], STEEL_DARK);b.cylinder(2, 2, 2.6, [0, 8.3, 0], { surface: 'brushed', color: '#b9b6ab', metal: .5 }, { seg: 20 });b.lathe([[0, 0], [2.1, 0], [0, .9]], [0, 9.6, 0], STEEL_DARK, 20); });
      break;
    }
    case 'market-street': {
      // Shophouses all round: arcaded ground floors, awnings, balconies with laundry, trees.
      ring(8, 8.5, (x, z, side, i) => {
        const h = 6 + (i % 3) * 2.5, c = ['#e3c78e', '#d7a58a', '#c9d6c4', '#e7d3ad', '#b9cbd6'][i % 5], face = side === 'w' ? Math.PI / 2 : side === 'e' ? -Math.PI / 2 : 0;
        b.at(x, 0, z, face, () => {
          b.box([8, h, 8], [0, h / 2, -2], { surface: 'plaster', color: c }, { cast: false });b.box([8.3, .3, 8.3], [0, h + .15, -2], { surface: 'roof', color: '#a85b43' }, { cast: false });
          b.box([7.6, .1, 1.6], [0, 2.9, 2.8], { surface: 'linen', color: ['#c94f3b', '#2f6d74', '#e4b04a'][i % 3], side: 'double' }, { rx: .25, cast: false });
          for (let k = 0; k < 3; k++) { b.box([1.3, 1.5, .03], [-2.6 + k * 2.6, 4.6, 2.02], WINDOW_DARK, { cast: false });b.box([1.7, .08, .7], [-2.6 + k * 2.6, 3.85, 2.35], { surface: 'plaster', color: '#f3ece0' });b.box([1.7, .6, .03], [-2.6 + k * 2.6, 4.2, 2.7], IRON, { cast: false }); }
          b.box([7, 2.4, .03], [0, 1.2, 2.02], { color: '#3a2f28', rough: .9 }, { cast: false });
        });
      });
      for (let x = minX + 3; x < maxX; x += 9) tree(b, x, maxZ + 3, 5 + rnd() * 2, Math.floor(rnd() * 5));
      break;
    }
    case 'urban-block': {
      // Towers with lit windows, rooftop tanks, a street with parked cars.
      ring(10, 12, (x, z, side, i) => {
        const h = 14 + (i * 7 % 22), s = 10, c = ['#9fa4a6', '#b39a83', '#8b8f95', '#c2b8a6'][i % 4];
        b.box([s, h, s], [x, h / 2, z], { surface: i % 2 ? 'brick' : 'concrete', color: c }, { cast: false });
        for (let y = 3; y < h - 2; y += 3.2) for (const f of [-1, 1]) b.box([s + .04, 1.3, .04], [x, y, z + f * (s / 2 + .01)], { ...WINDOW_DARK, emissive: '#f4dca0', glow: rnd() > .7 ? .4 : 0 }, { cast: false });
        b.cylinder(1.2, 1.2, 2.4, [x + 2, h + 2.5, z], WOOD_DARK, { seg: 14, cast: false });for (const dx of [-.8, .8]) b.box([.08, 1.3, .08], [x + 2 + dx, h + .65, z], STEEL_DARK, { cast: false });
        void side;
      });
      for (let x = minX + 4; x < maxX - 2; x += 7) car(b, x, maxZ + 3.5, Math.PI / 2, ['#b3202a', '#d9d6cf', '#20324a', '#5d6d55', '#1d1f24'][Math.floor(rnd() * 5)], rnd() > .7 ? 'suv' : 'saloon');
      break;
    }
  }
}

const signs = new Map<string, THREE.MeshBasicMaterial>();
/** A painted sign, in the location's colours (cached: signs repeat). */
function signMaterial(text: string, location: DressedLocation, stencil = false) {
  const key = `${location}|${text}|${stencil}`;let m = signs.get(key);if (m) return m;
  if (typeof document === 'undefined') { m = new THREE.MeshBasicMaterial({ color: '#dddddd' });signs.set(key, m);return m; }
  const c = document.createElement('canvas');c.width = 512;c.height = 96;const g = c.getContext('2d')!;
  const [bg, fg] = stencil ? ['rgba(0,0,0,0)', 'rgba(240,238,228,.92)'] : location === 'military-base' ? ['#3f4c38', '#e9e4c9'] : location === 'desert-compound' ? ['#6e4f33', '#f1e2c2'] : location === 'market-street' ? ['#2f6d74', '#fbf3e3'] : location === 'urban-block' ? ['#22282c', '#f1f1ec'] : ['#2f4a52', '#f0eee4'];
  g.fillStyle = bg;g.fillRect(0, 0, 512, 96);if (!stencil) { g.strokeStyle = fg;g.lineWidth = 4;g.strokeRect(8, 8, 496, 80); }
  g.fillStyle = fg;g.font = `${stencil ? '800' : '700'} ${stencil ? 52 : 50}px ${stencil ? '"Courier New", monospace' : 'system-ui, sans-serif'}`;g.textAlign = 'center';g.textBaseline = 'middle';g.fillText(text, 256, 50, 470);
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
  m = new THREE.MeshBasicMaterial({ map: t, transparent: stencil, toneMapped: false, side: THREE.DoubleSide });signs.set(key, m);return m;
}
function shade(hex: string, k: number) { const c = new THREE.Color(hex);c.multiplyScalar(k);return `#${c.getHexString()}`; }
