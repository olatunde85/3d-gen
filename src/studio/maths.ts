/**
 * Maths in handwriting: a line of a board's writing laid out as it would be written by hand, with fractions stacked
 * over a bar, powers raised, subscripts lowered and roots under a root sign.
 *
 *   3/8   x/2   (x+1)/(x−1)   a fraction: a number, a single letter or a bracketed group on each side ("km/h" and
 *                             "and/or" stay as they are, being words)
 *   x^2   e^(i·π)   x^-1      a power          x_1   a_(n+1)      a subscript
 *   √x   √(x+1)   sqrt(x+1)   a root           \/  \^  \_       the sign itself
 *
 * Brackets that only group a fraction's top or bottom, a power, a subscript or a root aren't written; others are.
 * Everything is measured in ems of the writing's size, with widths from a measure function: the canvas's when
 * drawing, an estimate elsewhere (laying out a lesson, following the pen). Plain writing lays out exactly as a line
 * of text, so only lines with maths in them change.
 */

type Node =
  | { k: 'text'; s: string }
  | { k: 'frac'; num: Node[]; den: Node[] }
  | { k: 'sup' | 'sub' | 'root'; body: Node[] }
  | { k: 'paren'; open: string; close: string; body: Node[] };

const LETTER = /\p{L}/u, DIGIT = /[0-9]/, RAISED = /[²³¹⁰⁴⁵⁶⁷⁸⁹⁺⁻]/;
const CLOSE: Record<string, string> = { '(': ')', '[': ']' };
const isMaths = (nodes: Node[]): boolean => nodes.some((n) => n.k !== 'text' && (n.k !== 'paren' || isMaths(n.body)));

/** Reads one line into what's written: text, fractions, powers, subscripts, roots and brackets. */
function parse(line: string): Node[] {
  const c = [...line];
  let i = 0;
  const raised = () => { let s = '';while (i < c.length && RAISED.test(c[i])) s += c[i++];return s; };
  const group = (): Node[] | undefined => {
    const open = c[i], close = CLOSE[open];
    if (!close) return undefined;
    const from = i;i++;
    const body = row(close);
    if (c[i] !== close) { i = from;return undefined; }
    i++;return body;
  };
  // What a power, subscript, root or fraction applies to: a bracketed group (its brackets not written), a root, a
  // number or a single letter (with a sign, for a power or subscript), with its own powers and subscripts.
  const operand = (signed: boolean): Node[] | undefined => {
    const from = i;
    let nodes: Node[] | undefined;
    if (c[i] === '(' || c[i] === '[') nodes = group();
    else if (c[i] === '√' || c.slice(i, i + 5).join('') === 'sqrt(') nodes = root();
    else if (signed && /[-−+]/.test(c[i] ?? '') && (DIGIT.test(c[i + 1] ?? '') || LETTER.test(c[i + 1] ?? ''))) {
      const sign = c[i++] === '-' ? '−' : c[i - 1];const rest = operand(false);
      nodes = rest ? [{ k: 'text', s: sign }, ...rest] : undefined;
    } else if (DIGIT.test(c[i] ?? '')) { let s = '';while (i < c.length && (DIGIT.test(c[i]) || (c[i] === '.' && DIGIT.test(c[i + 1] ?? '')))) s += c[i++];nodes = [{ k: 'text', s: s + raised() }]; }
    else if (LETTER.test(c[i] ?? '')) nodes = [{ k: 'text', s: c[i++] + raised() }];
    if (!nodes) { i = from;return undefined; }
    return signed ? nodes : scripts(nodes);
  };
  const root = (): Node[] | undefined => {
    const from = i;
    if (c[i] === '√') i++;else i += 4;
    const body = c[i] === '(' ? group() : operand(false);
    if (!body) { i = from;return undefined; }
    return [{ k: 'root', body }];
  };
  const scripts = (nodes: Node[]): Node[] => {
    for (;;) {
      if (c[i] !== '^' && c[i] !== '_') return nodes;
      const from = i, k = c[i++] === '^' ? 'sup' : 'sub', body = operand(true);
      if (!body) { i = from;return nodes; }
      nodes = [...nodes, { k, body }];
    }
  };
  function row(close?: string): Node[] {
    const out: Node[] = [];
    while (i < c.length && c[i] !== close) {
      const at = i;
      let nodes: Node[], top = false;
      if (c[i] === '\\' && /[/^_]/.test(c[i + 1] ?? '')) { nodes = [{ k: 'text', s: c[i + 1] }];i += 2; }
      else if (c[i] === '(' || c[i] === '[') {
        const open = c[i], body = group();
        if (body) { nodes = scripts([{ k: 'paren', open, close: CLOSE[open], body }]);top = true; } else nodes = [{ k: 'text', s: c[i++] }];
      } else if (c[i] === '√' || c.slice(i, i + 5).join('') === 'sqrt(') {
        const r = root();
        if (r) { nodes = scripts(r);top = true; } else nodes = [{ k: 'text', s: c[i++] }];
      } else if (DIGIT.test(c[i])) { const n = operand(false)!;nodes = n;top = true; }
      else if (LETTER.test(c[i])) {
        // A single letter can be a fraction's top; a letter in a word ("km/h") can't.
        top = !LETTER.test(c[i - 1] ?? '') && !LETTER.test(c[i + 1] ?? '');
        nodes = top ? operand(false)! : [{ k: 'text', s: c[i++] }];
      } else nodes = [{ k: 'text', s: c[i++] }];
      if (!top && i > at) nodes = scripts(nodes);
      // A fraction: what was just read over what follows the slash.
      if (top && c[i] === '/') {
        const from = i;i++;
        const den = operand(false);
        if (den) nodes = [{ k: 'frac', num: nodes.length === 1 && nodes[0].k === 'paren' ? nodes[0].body : nodes, den }];else i = from;
      }
      out.push(...nodes);
    }
    return out;
  }
  return row();
}

/** Brackets with no maths inside are just their letters again, and neighbouring text is one piece. */
function tidy(nodes: Node[]): Node[] {
  const out: Node[] = [];
  const push = (n: Node) => { const last = out[out.length - 1];if (n.k === 'text' && last?.k === 'text') last.s += n.s;else out.push(n); };
  for (const n of nodes) {
    if (n.k === 'paren' && !isMaths(n.body)) { push({ k: 'text', s: n.open });for (const m of tidy(n.body)) push(m);push({ k: 'text', s: n.close });continue; }
    if (n.k === 'text') push({ ...n });
    else if (n.k === 'frac') out.push({ k: 'frac', num: tidy(n.num), den: tidy(n.den) });
    else out.push({ ...n, body: tidy(n.body) } as Node);
  }
  return out;
}

// ---- Layout ----

/** A width in ems for text at size 1. */
export type Measure = (text: string) => number;
/** The estimate used where there's no canvas: half an em a letter. */
export const estimateMeasure: Measure = (text) => [...text].length * 0.5;
/** Something written, in writing order: letters at a baseline, or a stroke (a fraction's bar, a root sign, a bracket). */
export type Mark =
  | { kind: 'text'; text: string; x: number; y: number; scale: number; w: number; weight: number }
  | { kind: 'stroke'; points: [number, number][]; width: number; weight: number };
interface Laid { w: number; asc: number; desc: number; marks: Mark[] }
const shift = (laid: Laid, dx: number, dy: number): Mark[] => laid.marks.map((m) => (m.kind === 'text' ? { ...m, x: m.x + dx, y: m.y + dy } : { ...m, points: m.points.map(([x, y]) => [x + dx, y + dy] as [number, number]) }));

function lay(nodes: Node[], scale: number, measure: Measure): Laid {
  let x = 0, asc = 0.72 * scale, desc = 0.22 * scale;
  const marks: Mark[] = [], line = 0.065 * scale;
  const add = (laid: Laid, dy = 0) => { marks.push(...shift(laid, x, dy));asc = Math.max(asc, laid.asc - dy);desc = Math.max(desc, laid.desc + dy);x += laid.w; };
  for (const n of nodes) {
    if (n.k === 'text') {
      const w = measure(n.s) * scale;
      marks.push({ kind: 'text', text: n.s, x, y: 0, scale, w, weight: [...n.s].length });x += w;
    } else if (n.k === 'sup' || n.k === 'sub') {
      const b = lay(n.body, scale * 0.62, measure);
      add(b, n.k === 'sup' ? -0.42 * scale : 0.2 * scale);
      x += 0.04 * scale;
    } else if (n.k === 'frac') {
      const s = Math.max(0.55, scale * 0.85), num = lay(n.num, s, measure), den = lay(n.den, s, measure);
      const pad = 0.1 * scale, w = Math.max(num.w, den.w) + pad * 2, axis = -0.3 * scale, gap = 0.12 * scale;
      const numBase = axis - gap - num.desc, denBase = axis + gap + den.asc;
      const fraction: Laid = {
        w: w + 0.08 * scale, asc: -(numBase - num.asc), desc: denBase + den.desc,
        marks: [...shift(num, 0.04 * scale + (w - num.w) / 2, numBase), { kind: 'stroke', points: [[0.04 * scale + 0.03 * scale, axis], [0.04 * scale + w - 0.03 * scale, axis + 0.01 * scale]], width: line, weight: 1.2 },
          ...shift(den, 0.04 * scale + (w - den.w) / 2, denBase)],
      };
      add(fraction);
    } else if (n.k === 'root') {
      const b = lay(n.body, scale, measure), top = -(b.asc + 0.14 * scale), bottom = b.desc + 0.04 * scale, inset = 0.42 * scale;
      const sign: Mark = { kind: 'stroke', width: line, weight: 2, points: [[0.02 * scale, -0.3 * scale], [0.1 * scale, -0.36 * scale], [0.2 * scale, bottom], [inset - 0.04 * scale, top], [inset + b.w + 0.08 * scale, top]] };
      add({ w: inset + b.w + 0.14 * scale, asc: -top + 0.05 * scale, desc: bottom, marks: [sign, ...shift(b, inset, 0)] });
    } else {
      // Brackets as tall as what they hold, drawn as curves.
      const b = lay(n.body, scale, measure), hi = -b.asc - 0.04 * scale, lo = b.desc + 0.04 * scale, bow = 0.2 * scale;
      const curve = (from: number, out: number): [number, number][] => Array.from({ length: 9 }, (_, j) => { const t = j / 8;return [from - out * Math.sin(t * Math.PI), hi + (lo - hi) * t] as [number, number]; });
      const square = n.k === 'paren' && n.open === '[';
      const left: Mark = { kind: 'stroke', width: line, weight: 1, points: square ? [[0.26 * scale, hi], [0.1 * scale, hi], [0.1 * scale, lo], [0.26 * scale, lo]] : curve(0.26 * scale, bow * 0.8) };
      const inner = shift(b, 0.32 * scale, 0), end = 0.32 * scale + b.w + 0.06 * scale;
      const right: Mark = { kind: 'stroke', width: line, weight: 1, points: square ? [[end, hi], [end + 0.16 * scale, hi], [end + 0.16 * scale, lo], [end, lo]] : curve(end, -bow * 0.8) };
      add({ w: end + 0.3 * scale, asc: -hi, desc: lo, marks: [left, ...inner, right] });
    }
  }
  return { w: x, asc, desc, marks };
}

export interface WriteLine { text: string; maths: boolean; w: number; baseline: number; marks: Mark[] }
/** How a write item's lines lie: each line's marks, its baseline (ems from the top), and the whole width and height. */
export interface WriteLayout { lines: WriteLine[]; w: number; h: number; weight: number }

/**
 * Lays out writing, line by line. A plain line sits as a line of text always has (baseline 0.8 em down, 1.25 em a
 * line); a line with maths gets the room its fractions and roots need above and below.
 */
export function layoutWrite(text: string, measure: Measure = estimateMeasure): WriteLayout {
  const lines: WriteLine[] = [];
  let top = 0, w = 0, weight = 0;
  for (const line of text.split('\n')) {
    const nodes = tidy(parse(line)), maths = isMaths(nodes);
    // A plain line is its text (with \/, \^ and \_ as their signs).
    const plain = maths ? '' : nodes.map((n) => (n.k === 'text' ? n.s : '')).join('');
    const laid = maths ? lay(nodes, 1, measure) : { w: measure(plain), asc: 0.72, desc: 0.22, marks: [{ kind: 'text', text: plain, x: 0, y: 0, scale: 1, w: measure(plain), weight: [...plain].length }] as Mark[] };
    const baseline = top + (maths ? Math.max(0.8, laid.asc + 0.1) : 0.8);
    top = baseline + (maths ? Math.max(0.45, laid.desc + 0.12) : 0.45);
    lines.push({ text: line, maths, w: laid.w, baseline, marks: laid.marks });
    w = Math.max(w, laid.w);weight += laid.marks.reduce((s, m) => s + m.weight, 0);
  }
  return { lines, w, h: top, weight };
}

/** Where the pen is after `p` of the writing (0 to 1): ems from the top left of the line's start, and the line. */
export function penInWriting(layout: WriteLayout, p: number): { x: number; y: number; line: number } {
  let left = Math.max(0, Math.min(1, p)) * layout.weight;
  let last = { x: 0, y: 0.69, line: 0 };
  for (const [n, line] of layout.lines.entries()) {
    for (const m of line.marks) {
      const part = Math.min(1, left / m.weight);
      if (m.kind === 'text') last = { x: m.x + m.w * part, y: line.baseline + m.y - 0.11 * m.scale, line: n };
      else { const at = pointAlong(m.points, part);last = { x: at.x, y: line.baseline + at.y, line: n }; }
      if (left <= m.weight) return last;
      left -= m.weight;
    }
  }
  return last;
}
/** The point `t` (0 to 1) of the way along a stroke. */
export function pointAlong(points: [number, number][], t: number): { x: number; y: number } {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1])), total = lengths.reduce((a, b) => a + b, 0);
  let d = t * total;
  for (const [i, l] of lengths.entries()) {
    if (d <= l || i === lengths.length - 1) { const f = l ? Math.min(1, d / l) : 0;return { x: points[i][0] + (points[i + 1][0] - points[i][0]) * f, y: points[i][1] + (points[i + 1][1] - points[i][1]) * f }; }
    d -= l;
  }
  return { x: points[0][0], y: points[0][1] };
}

const SUPERSCRIPT: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '−': '⁻', '+': '⁺', n: 'ⁿ' };
/** Writing as one readable line of text (for a title or a list): x^2 as x², sqrt(x) as √(x), the escapes as their signs. */
export function readableMaths(text: string): string {
  return text.replace(/\^(?:\(([-−+]?[0-9n]+)\)|([-−+]?[0-9n]+))/g, (_, a?: string, b?: string) => [...(a ?? b)!].map((ch) => SUPERSCRIPT[ch] ?? ch).join(''))
    .replace(/sqrt\(/g, '√(').replace(/\\([/^_])/g, '$1');
}
