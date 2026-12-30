/**
 * Ways-to-wear cards as fashion flats: a line drawing of the outfit as it would be worn (tucked, half tucked or out,
 * open or closed, sleeves rolled, collar buttoned), in the pieces' own colours. Drawn as SVG, so a card costs nothing
 * to make and is there at once; the character on the stage shows the way chosen.
 */
import type { HumanParams } from '../core/params';
import type { WearState } from '../core/garments';
import type { Piece } from './looks';

type Sleeve = 'none' | 'short' | 'rolled' | 'long';
interface Top { hex: string; kind: 'tee' | 'tank' | 'polo' | 'shirt' | 'hoodie' | 'vest'; sleeve: Sleeve; collar?: 'closed' | 'open'; tuck: 'out' | 'in' | 'half'; stripes: boolean; hood: boolean; turtle?: boolean }
/** Stripes run down a shirt and across a tee or a polo. */
const downward = (x: { kind: string }) => x.kind === 'shirt';
interface Layer { hex: string; kind: 'varsity' | 'trucker' | 'anorak' | 'racer' | 'shirt' | 'sweater'; open: boolean; sleeve: Sleeve; trim: string; stripes: boolean; turtle?: boolean }
interface Bottom { hex: string; kind: 'trousers' | 'wide' | 'skirt' | 'maxi' | 'shorts' | 'briefs'; cuffed: boolean }
interface Dress { hex: string; sleeve: Sleeve; collar: boolean }
export interface Flat { top?: Top; layer?: Layer; bottom?: Bottom; dress?: Dress }

const TANKS = new Set(['rib-tank', 'scoop-tank', 'mock-tank', 'shell-top', 'one-shoulder', 'one-shoulder-crop', 'tie-front-top', 'sleeveless-hoodie']);
const SHIRTS = new Set(['oxford', 'camp', 'camp-studio', 'crochet-shirt', 'stripe-shirt', 'overshirt', 'trucker', 'dress-shirt', 'stripe-dress-shirt', 'tux-shirt', 'oxford-dress-shirt']);
/** Knits pulled on over the head, drawn closed with a crew neck when worn as the layer. */
const SWEATERS = new Set(['cable-crew', 'rib-turtleneck']);
const LONG = new Set(['oxford', 'hoodie', 'trucker', 'anorak', 'racer', 'varsity', 'dress-shirt', 'stripe-dress-shirt', 'tux-shirt', 'oxford-dress-shirt', 'cable-crew', 'rib-turtleneck', 'suit-jacket']);
const WIDE = /wide|barrel|cargo|pleat$|suit|track|carpenter|utility/;

/** What a card draws for these clothes: the pieces worn and how. */
export function describe(p: HumanParams, piece: (id: string) => Piece | undefined): Flat {
  const wearOf = (id: string): WearState[] => p.garmentStyles[id]?.wear ?? [];
  const hexOf = (id: string) => p.garmentStyles[id]?.color ?? piece(id)?.hex ?? '#8a8a8a';
  const out: Flat = {};
  const t = p.top && p.top !== 'none' ? piece(p.top) : undefined;
  if (t?.dress) {
    const f = t.family, w = wearOf(t.id);
    out.dress = { hex: hexOf(t.id), sleeve: w.includes('long') ? 'long' : f === 'fit-flare-dress' ? 'none' : t.sleeve ?? 'short', collar: f === 'shirt-dress' };
  } else if (t) {
    const f = t.family, w = wearOf(t.id), name = t.name.toLowerCase();
    const tank = TANKS.has(f) || (t.underwear && /tank|cami|bra|bralette/.test(name));
    const kind: Top['kind'] = f === 'waistcoat' ? 'vest' : f.includes('polo') ? 'polo' : SHIRTS.has(f) ? 'shirt' : f === 'hoodie' ? 'hoodie' : tank ? 'tank' : 'tee';
    const sleeve: Sleeve = kind === 'tank' || kind === 'vest' ? 'none' : w.includes('rolled') ? 'rolled' : w.includes('long') ? 'long' : t.sleeve ?? (LONG.has(f) ? 'long' : 'short');
    const buttonedByDefault = !t.states.includes('buttoned');
    const collar = kind === 'polo' || kind === 'shirt' ? ((buttonedByDefault ? !w.includes('unbuttoned') : w.includes('buttoned')) ? 'closed' : 'open') : undefined;
    out.top = { hex: hexOf(t.id), kind, sleeve, collar, tuck: w.includes('tucked') ? 'in' : w.includes('halfTucked') ? 'half' : 'out', stripes: f.includes('stripe'), hood: f === 'sleeveless-hoodie', turtle: f === 'rib-turtleneck' };
  }
  const j = p.jacket && p.jacket !== 'none' ? piece(p.jacket) : undefined;
  if (j) {
    const f = j.family;
    const kind: Layer['kind'] = f === 'varsity' || f === 'trucker' || f === 'anorak' || f === 'racer' ? f : SWEATERS.has(f) ? 'sweater' : 'shirt';
    const open = kind === 'shirt' || wearOf(j.id).includes('open') || /_open$/.test(j.id);
    const hex = hexOf(j.id);
    out.layer = { hex, kind, open, sleeve: j.sleeve ?? (LONG.has(f) ? 'long' : 'short'), trim: kind === 'varsity' ? '#efe6cf' : shade(hex, -0.18), stripes: f.includes('stripe'), turtle: f === 'rib-turtleneck' };
  }
  const b = !out.dress && p.bottom && p.bottom !== 'none' ? piece(p.bottom) : undefined;
  if (b) {
    const f = b.family, name = b.name.toLowerCase();
    const kind: Bottom['kind'] = b.underwear ? (/shorts|trunks|boxer/.test(name) ? 'shorts' : 'briefs') : f.includes('maxi') ? 'maxi' : f.includes('skirt') ? 'skirt' : f.includes('shorts') ? 'shorts' : WIDE.test(f) ? 'wide' : 'trousers';
    out.bottom = { hex: hexOf(b.id), kind, cuffed: wearOf(b.id).includes('cuffed') };
  }
  return out;
}

const rgb = (h: string) => { const n = parseInt(h.replace('#', '').slice(0, 6).padEnd(6, '0'), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
/** Darker (k < 0) or lighter (k > 0). */
function shade(hex: string, k: number) { return '#' + rgb(hex).map((v) => hex2(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join(''); }
const lum = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

let uid = 0;
/** The flat as an SVG document, 90 × 122. */
export function flatSvg(o: Flat): string {
  const id = `fl${uid++}`, s: string[] = [];
  const W = 56; // the waist
  const line = 'rgba(28,22,16,.62)';
  const seam = (hex: string) => (lum(hex) < 0.32 ? 'rgba(255,255,255,.4)' : 'rgba(28,22,16,.42)');
  const P = (d: string, fill: string) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width=".8" stroke-linejoin="round" stroke-linecap="round"/>`;
  const S = (d: string, hex: string, w = 0.55, dash = '') => `<path d="${d}" fill="none" stroke="${seam(hex)}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const dot = (x: number, y: number, fill: string, r = 0.85) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const fillOf = (key: string, hex: string, stripes: boolean, down: boolean) => {
    const g = `<linearGradient id="${key}${id}" x1="0" x2="1"><stop offset="0" stop-color="${shade(hex, -0.14)}"/><stop offset=".45" stop-color="${shade(hex, 0.05)}"/><stop offset="1" stop-color="${shade(hex, -0.2)}"/></linearGradient>`;
    const st = stripes ? `<pattern id="${key}s${id}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="url(#${key}${id})"/><rect width="${down ? 1.5 : 4}" height="${down ? 4 : 1.5}" fill="${lum(hex) > 0.5 ? shade(hex, -0.45) : shade(hex, 0.55)}" opacity=".8"/></pattern>` : '';
    return { defs: g + st, fill: stripes ? `url(#${key}s${id})` : `url(#${key}${id})` };
  };
  const defs: string[] = [];
  const fills: Record<string, string> = {};
  for (const [k, x] of [['t', o.top ?? o.dress], ['j', o.layer], ['b', o.bottom]] as const) {
    if (!x) continue;
    const f = fillOf(k, x.hex, 'stripes' in x ? !!x.stripes : false, 'kind' in x && downward(x));
    defs.push(f.defs); fills[k] = f.fill;
  }
  // How far down the drawing reaches, so it sits in the middle of the card.
  const b = o.bottom;
  const foot = o.dress ? 104 : b ? ({ trousers: 117, wide: 117, maxi: 117, skirt: 104, shorts: 92, briefs: 72 } as const)[b.kind] : o.top?.tuck === 'out' || !o.top ? 66 : 60;
  const dy = (118 - foot) / 2;
  s.push(`<defs>${defs.join('')}<filter id="sh${id}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.3" flood-color="#3a2a1a" flood-opacity=".22"/></filter></defs><g filter="url(#sh${id})" transform="translate(0 ${dy})">`);

  // ── The bottom ──
  if (b) {
    const c = fills.b, h = b.hex;
    if (b.kind === 'skirt' || b.kind === 'maxi') {
      const end = b.kind === 'maxi' ? 117 : 104;
      s.push(P(`M31 ${W - 1} L59 ${W - 1} Q65 ${W + 25} ${b.kind === 'maxi' ? 66 : 70} ${end} Q45 ${end + 3} ${b.kind === 'maxi' ? 24 : 20} ${end} Q25 ${W + 25} 31 ${W - 1} Z`, c));
      s.push(S(`M45 ${W + 5} L45 ${end}`, h, 0.6, '1.4 1.2'), S(`M38 ${W + 8} Q35 ${W + 28} 31 ${end - 1}`, h, 0.45), S(`M52 ${W + 8} Q55 ${W + 28} 59 ${end - 1}`, h, 0.45));
      if (b.kind === 'maxi') s.push(S(`M36 ${W + 18} Q45 ${W + 21} 54 ${W + 18} M34 ${W + 36} Q45 ${W + 39} 56 ${W + 36}`, h, 0.45));
    } else if (b.kind === 'shorts') {
      s.push(P(`M31 ${W - 1} L59 ${W - 1} L64 92 L47 94 L45 ${W + 14} L43 94 L26 92 Z`, c), S('M27 88 L43.5 89.5 M46.5 89.5 L63 88', h, 0.6, '1.2 1'));
    } else if (b.kind === 'briefs') {
      s.push(P(`M31 ${W - 1} L59 ${W - 1} L60 ${W + 9} Q52 ${W + 12} 47 ${W + 16} L43 ${W + 16} Q38 ${W + 12} 30 ${W + 9} Z`, c));
    } else {
      const [o0, o1] = b.kind === 'wide' ? [64, 49] : [62, 48];
      s.push(P(`M31 ${W - 1} L59 ${W - 1} L${o0} 117 L${o1} 117 L45 ${W + 16} L${90 - o1} 117 L${90 - o0} 117 Z`, c), S(`M37 ${W + 6} L${b.kind === 'wide' ? 34 : 35.5} 116 M53 ${W + 6} L${b.kind === 'wide' ? 56 : 54.5} 116`, h, 0.45));
      if (b.cuffed) s.push(P(`M${90 - o0 + 0.2} 112 L${90 - o1 - 0.2} 112 L${90 - o1} 117 L${90 - o0} 117 Z`, shade(h, -0.1)), P(`M${o1 + 0.2} 112 L${o0 - 0.2} 112 L${o0} 117 L${o1} 117 Z`, shade(h, -0.1)));
    }
    s.push(P(`M30.5 ${W - 3.2} L59.5 ${W - 3.2} L59.5 ${W + 1.2} L30.5 ${W + 1.2} Z`, shade(h, -0.08)));
    if (b.kind !== 'briefs') s.push(S(`M35 ${W - 3.2} L35 ${W + 1.2} M55 ${W - 3.2} L55 ${W + 1.2}`, h, 0.7));
  }

  // ── Sleeves (under the body, at either side) ──
  const SL: Record<Exclude<Sleeve, 'none'>, { o: [number, number]; i: [number, number] }> = { short: { o: [17, 30], i: [24, 33] }, rolled: { o: [12, 44], i: [20, 46] }, long: { o: [9, 63], i: [16.5, 64] } };
  const sleeves = (sleeve: Sleeve, fill: string, hex: string) => {
    if (sleeve === 'none') return '';
    const sl = SL[sleeve];
    return [false, true].map((m) => {
      const X = (x: number) => (m ? 90 - x : x);
      let q = P(`M${X(31)} 12.5 Q${X(sl.o[0] + 3)} ${(12 + sl.o[1]) / 2} ${X(sl.o[0])} ${sl.o[1]} L${X(sl.i[0])} ${sl.i[1]} Q${X(28)} ${(sl.i[1] + 26) / 2} ${X(31.2)} 26 Z`, fill);
      if (sleeve === 'rolled') q += P(`M${X(sl.o[0] + 0.7)} ${sl.o[1] - 4.2} L${X(sl.i[0] + 0.6)} ${sl.i[1] - 4} L${X(sl.i[0])} ${sl.i[1]} L${X(sl.o[0])} ${sl.o[1]} Z`, shade(hex, -0.12)) + S(`M${X(sl.o[0] + 0.4)} ${sl.o[1] - 2.1} L${X(sl.i[0] + 0.3)} ${sl.i[1] - 2}`, hex, 0.45);
      if (sleeve === 'long') q += S(`M${X(sl.o[0] + 0.5)} ${sl.o[1] - 3.5} L${X(sl.i[0] + 0.4)} ${sl.i[1] - 3.4}`, hex, 0.5);
      return q;
    }).join('');
  };
  const collarPts = (hex: string, open: boolean, long: boolean) => {
    const c = shade(hex, 0.03), out = [P(`M38 8.6 L45 ${open ? 20 : 14.5} L45 ${open ? 24 : 17} L39.6 19.5 L36.4 10 Z`, c), P(`M52 8.6 L45 ${open ? 20 : 14.5} L45 ${open ? 24 : 17} L50.4 19.5 L53.6 10 Z`, c)];
    if (open) out.push(P('M42.2 19.2 L45 28 L47.8 19.2 L45 22.5 Z', shade(hex, -0.32)), dot(45, 30, seam(hex)));
    else out.push(S(`M45 17 L45 ${long ? W - 3 : 33}`, hex, 0.55), ...(long ? [22, 30, 38, 46] : [22, 27, 32]).map((y) => dot(45, y, seam(hex))));
    return out.join('');
  };

  // A turtleneck's collar folded down once: the fold standing round the neck, its edge just above the neckline.
  const turtle = (hex: string) => P('M38.6 10 L38.9 3.6 Q45 5.6 51.1 3.6 L51.4 10 Q45 13.6 38.6 10 Z', shade(hex, -0.04))
    + S('M39 4.8 Q45 7 51 4.8', hex, 0.45) + S('M40.8 5.6 L40.6 11 M43 6 L42.9 11.9 M45 6.2 L45 12.2 M47 6 L47.1 11.9 M49.2 5.6 L49.4 11', hex, 0.3);

  // ── The dress ──
  if (o.dress) {
    const d = o.dress, c = fills.t;
    s.push(sleeves(d.sleeve, c, d.hex));
    s.push(P(`M38.5 9 L30.5 12.5 Q32 30 33 ${W - 4} Q24 80 20 104 Q45 107 70 104 Q66 80 57 ${W - 4} Q58 30 59.5 12.5 L51.5 9 Q45 14 38.5 9 Z`, c));
    s.push(S(`M33.5 ${W - 4} Q45 ${W - 1.5} 56.5 ${W - 4}`, d.hex, 0.55), S(`M40 ${W + 2} Q35 80 30 103 M50 ${W + 2} Q55 80 60 103`, d.hex, 0.42));
    if (d.collar) s.push(collarPts(d.hex, false, true));
    else s.push(S('M39.6 9.8 Q45 15.3 50.4 9.8', d.hex, 0.55));
  }

  // ── The top ──
  const t = o.top;
  if (t) {
    const c = fills.t, h = t.hex;
    const X0 = t.kind === 'tank' || t.kind === 'vest' ? 34 : 30.5, X1 = 90 - X0, hemOut = W + 10;
    if (!o.layer) s.push(sleeves(t.sleeve, c, h));
    const shoulder = t.kind === 'tank' ? `M36 9 L${X0} 13` : t.kind === 'vest' ? `M37.5 9 L${X0} 12` : `M38.5 9 L${X0} 12.5`;
    const neck = t.kind === 'tank' ? 'L54 9 Q45 22 36 9 Z' : t.kind === 'vest' ? 'L52.5 9 L45 30 L37.5 9 Z' : 'L51.5 9 Q45 14 38.5 9 Z';
    const side = (y: number) => `Q${X0 + 1.5} ${(13 + y) / 2} ${X0 + 0.5} ${y}`, back = `Q${X1 - 1.5} ${(13 + W) / 2} ${X1} 12.5`;
    const hem = t.tuck === 'in' ? `${side(W - 2)} Q45 ${W - 0.5} ${X1 - 0.5} ${W - 2}`
      // a half tuck: the front tucked in on one side, falling out over the waistband on the other
      : t.tuck === 'half' ? `${side(W - 2)} Q38 ${W - 1} 42 ${W - 1.4} Q47 ${W + 4.5} ${X1 - 0.5} ${hemOut - 1}`
      : `${side(hemOut)} Q45 ${hemOut + 1.4} ${X1 - 0.5} ${hemOut}`;
    s.push(P(`${shoulder} ${hem} ${back} ${neck}`, c));
    if (t.tuck === 'in') s.push(S(`M${X0 + 3} ${W - 6} Q45 ${W - 3} ${X1 - 3} ${W - 6}`, h, 0.5), S(`M40 ${W - 9} L39 ${W - 2.5} M50 ${W - 9} L51 ${W - 2.5}`, h, 0.4));
    if (t.tuck === 'half') s.push(S(`M42 ${W - 1.4} Q40.5 ${W - 7} 38.5 ${W - 11}`, h, 0.45), S(`M44 ${W - 0.8} Q47 ${W - 7} 50 ${W - 12}`, h, 0.42), S(`M47 ${W + 2.5} Q52 ${W + 4} ${X1 - 1.5} ${hemOut - 3}`, h, 0.4, '1.2 1'));
    if (t.tuck === 'out' && t.kind !== 'tank') s.push(S(`M${X0 + 1} ${hemOut - 2.2} Q45 ${hemOut - 0.8} ${X1 - 1} ${hemOut - 2.2}`, h, 0.4, '1.2 1'));
    if (t.kind === 'tank') s.push(S('M36.8 10 Q45 21 53.2 10', h, 0.5));
    else if (t.kind === 'vest') s.push(...[34, 40, 46].map((y) => dot(45, y, seam(h), 0.95)));
    else if (t.turtle) s.push(turtle(h));
    else if (!t.collar) s.push(S('M39.6 9.8 Q45 15.3 50.4 9.8', h, 0.55));
    if (t.collar) s.push(collarPts(h, t.collar === 'open', t.kind === 'shirt'));
    if (t.kind === 'hoodie' || t.hood) s.push(P('M37 10 Q45 0.5 53 10 Q45 16 37 10 Z', shade(h, -0.08)), S('M43 15 L42.5 24 M47 15 L47.5 24', h, 0.5));
    if (t.kind === 'hoodie') s.push(S(`M36 ${W - 14} L54 ${W - 14} L57 ${W - 4} M36 ${W - 14} L33 ${W - 4}`, h, 0.5));
  }

  // ── The layer ──
  const j = o.layer;
  if (j) {
    // A layer ends at the waist (an anorak a little below), so a top worn out shows under it and a tuck can be told.
    const c = fills.j, h = j.hex, hj = j.kind === 'anorak' ? W + 4 : W + 1;
    const gap = j.open ? 8 : 0, front = j.open ? 30 : j.kind === 'sweater' ? 13.5 : 24;
    if (j.sleeve !== 'long') s.push(sleeves(j.sleeve, c, h));
    const half = (m: boolean) => {
      const X = (x: number) => (m ? 90 - x : x);
      let q = j.sleeve === 'long'
        ? P(`M${X(38.5)} 8.5 L${X(27.5)} 12 Q${X(15)} 36 ${X(8.5)} 65 L${X(17)} 67 Q${X(22)} 46 ${X(27.6)} 32 L${X(27.8)} ${hj} L${X(45 - gap)} ${hj} L${X(45 - gap)} ${front} Z`, c)
        : P(`M${X(38.5)} 8.5 L${X(28)} 12 L${X(27.8)} ${hj} L${X(45 - gap)} ${hj} L${X(45 - gap)} ${front} Z`, c);
      if (j.kind === 'varsity') {
        q += `<path d="M${X(9)} 61.5 L${X(17.6)} 63.4" stroke="${j.trim}" stroke-width="2"/><path d="M${X(28)} ${hj - 3.8} L${X(45 - gap)} ${hj - 3.8}" stroke="${j.trim}" stroke-width="2.2"/>`
          + `<path d="M${X(38.7)} 9.2 L${X(45 - gap - 0.6)} ${front} L${X(45 - gap - 0.6)} ${hj - 4}" stroke="${j.trim}" stroke-width="1.4" fill="none"/>`;
      } else {
        q += S(`M${X(28)} ${hj - 3} L${X(45 - gap)} ${hj - 3}`, h, 0.55);
        if (j.sleeve === 'long') q += S(`M${X(9.3)} 61 L${X(17.4)} 63`, h, 0.55);
      }
      if (j.kind === 'trucker') q += P(`M${X(31)} 22 L${X(40 - gap * 0.5)} 22 L${X(40 - gap * 0.5)} 28 L${X(35.5 - gap * 0.25)} 30 L${X(31)} 28 Z`, shade(h, -0.06)) + S(`M${X(30)} 33 L${X(30)} ${hj - 4}`, h, 0.45, '1 1');
      if (j.kind === 'trucker' || j.kind === 'shirt') q += P(`M${X(38.5)} 8.5 L${X(45 - gap)} ${front - 4} L${X(41 - gap)} ${front - 1} L${X(35.5)} 11 Z`, shade(h, 0.04));
      if (j.kind === 'anorak') q += S(`M${X(33)} ${W - 12} L${X(44)} ${W - 12}`, h, 0.6);
      if (j.kind === 'sweater') q += [30, 33, 36, 39, 42].map((x) => S(`M${X(x)} ${hj - 3} L${X(x)} ${hj}`, h, 0.3)).join('');
      return q;
    };
    if (j.open) s.push(S('M37 30 L36 60 M53 30 L54 60', h, 0.35));
    s.push(half(false), half(true));
    if (j.kind === 'anorak') s.push(P('M36 10 Q45 -1 54 10 Q45 15 36 10 Z', shade(h, -0.08)), P(`M37 ${W - 16} L53 ${W - 16} L55 ${W - 5} L35 ${W - 5} Z`, shade(h, -0.05)));
    if (j.kind === 'racer') s.push(P('M38.5 6.5 L51.5 6.5 L52 10 L38 10 Z', shade(h, -0.1)));
    if (j.kind === 'sweater') {
      // one piece of knit: cover where the two halves meet down the middle
      s.push(`<path d="M44.5 14.2 L45.5 14.2 L45.5 ${hj - 0.45} L44.5 ${hj - 0.45} Z" fill="${shade(h, -0.17)}"/>`);
      // the neckline's rib, and a shirt's collar worn under it turned out over it
      s.push(j.turtle ? turtle(h) : S('M39 9.4 Q45 15.6 51 9.4', h, 0.6) + S('M38.2 8.8 Q45 16.8 51.8 8.8', h, 0.35));
      if (!j.turtle && o.top?.collar) s.push(collarPts(o.top.hex, false, false).replace(/<path d="M45 17[^>]*>|<circle[^>]*>/g, ''));
    } else if (!j.open) {
      if (j.kind === 'anorak' || j.kind === 'racer') s.push(`<path d="M45 ${j.kind === 'racer' ? 6.5 : 12} L45 ${hj}" stroke="${seam(h)}" stroke-width=".8" stroke-dasharray=".8 .6"/>`);
      else s.push(...[30, 38, 46, 54].map((y) => `<circle cx="45" cy="${y}" r="1.05" fill="${j.kind === 'varsity' ? j.trim : shade(h, 0.35)}" stroke="${line}" stroke-width=".3"/>`));
    }
  }
  s.push('</g>');
  return `<svg viewBox="0 0 90 122" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s.join('')}</svg>`;
}
