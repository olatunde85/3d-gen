/**
 * Diagrams for teaching code, drawn on a board by hand: an array, a stack, a queue, a linked list or a binary tree,
 * with values highlighted and named pointers. A diagram that follows another of its kind changes into it: values that
 * stay slide to their new places, new ones appear, old ones fade away. Written as plain text:
 *
 *   array  3, 8, 1, 9             (positions shown under the cells, from 0)
 *   stack  1, 2, 3                (bottom to top)
 *   queue  a, b, c                (front to back)
 *   list   3 -> 8 -> 1            (or 3, 8, 1; ends in null)
 *   tree   8(3(1, 6), 10(, 14))   (a value, then its left and right children in brackets; empty for none)
 *
 *   highlight  8, 3        values; [2] is the cell at position 2 of an array
 *   pointers   i=0, j=3    a label and where it points: a position in an array, a value elsewhere
 *
 * Measured in ems of the diagram's size, as writing is. Node-safe.
 */
export const DIAGRAM_KINDS = ['array', 'stack', 'queue', 'list', 'tree'] as const;
export type DiagramKind = typeof DIAGRAM_KINDS[number];
export const DIAGRAM_LABELS: Record<DiagramKind, string> = { array: 'Array', stack: 'Stack', queue: 'Queue', list: 'Linked list', tree: 'Tree' };
/** A diagram as written; `rows`, for a stack, is the height it keeps room for, so its bottom stays put as it grows. */
export interface DiagramState { kind: DiagramKind; text: string; highlight?: string; pointers?: string; rows?: number }

/** One value in a diagram: its box (or circle in a tree), where it is, and whether it's highlighted. */
export interface DiagramNode { key: string; label: string; x: number; y: number; w: number; h: number; round: boolean; box: boolean; lit: boolean }
/** An array's cell: a box that stays put while values move through it. */
export interface DiagramSlot { key: string; x: number; y: number; w: number; h: number; index: string; lit: boolean }
/** A pointer: its label, and the point its arrow ends at. */
export interface DiagramPointer { key: string; label: string; x: number; y: number; toX: number; toY: number }
export interface DiagramLayout {
  w: number; h: number; nodes: DiagramNode[]; slots: DiagramSlot[]; pointers: DiagramPointer[];
  /** Arrows (a list) or lines (a tree) between nodes, by their keys. */
  edges: { from: string; to: string; arrow: boolean }[];
  /** Words written beside the diagram: top, front, back, null. */
  notes: { key: string; text: string; x: number; y: number; scale: number }[];
  /** For a stack: the sides and bottom of its container. */
  walls: [number, number][][];
}

const CELL = 1.6, ROW = 1.25, GAP = 1.1;

interface TreeNode { value: string; left?: TreeNode; right?: TreeNode }
/** Reads a tree written as 8(3(1, 6), 10(, 14)). */
export function parseTree(text: string): TreeNode | undefined {
  const s = text.trim();
  let i = 0;
  const space = () => { while (s[i] === ' ') i++; };
  const node = (): TreeNode | undefined => {
    space();
    let value = '';
    while (i < s.length && !'(),'.includes(s[i])) value += s[i++];
    value = value.trim();
    space();
    if (!value) { if (s[i] === '(') throw Error('A tree node needs a value before its brackets.');return undefined; }
    const n: TreeNode = { value };
    if (s[i] === '(') {
      i++;n.left = node();space();
      if (s[i] === ',') { i++;n.right = node();space(); }
      if (s[i] !== ')') throw Error('A tree’s brackets don’t match: write it as 8(3(1, 6), 10(, 14)).');
      i++;space();
    }
    return n;
  };
  if (!s) return undefined;
  const root = node();
  if (i < s.length) throw Error('Write a tree as one value with its children in brackets, like 8(3(1, 6), 10(, 14)).');
  return root;
}
/** The values of a linear diagram, in order. */
export const diagramValues = (state: Pick<DiagramState, 'kind' | 'text'>) =>
  state.text.split(state.kind === 'list' ? /\s*(?:->|→|,)\s*/ : /\s*,\s*/).map((v) => v.trim()).filter(Boolean).slice(0, 24);

/** Checks a diagram's text, and says what's wrong. */
export function checkDiagram(state: DiagramState): string | undefined {
  if (!DIAGRAM_KINDS.includes(state.kind)) return `diagram is ${DIAGRAM_KINDS.join(', ')}.`;
  try {
    if (state.kind === 'tree') { const count = (n?: TreeNode): number => (n ? 1 + count(n.left) + count(n.right) : 0);if (count(parseTree(state.text)) > 31) return 'A tree has up to 31 values.'; }
    else if (state.text.split(',').length > 24) return 'A diagram has up to 24 values.';
  } catch (error) { return (error as Error).message; }
  return undefined;
}

const parsePointers = (text = '') => text.split(',').map((p) => p.split('=').map((x) => x.trim())).filter((p) => p.length === 2 && p[0] && p[1]).slice(0, 6) as [string, string][];
/** Pointers grouped by where they point, in the order first named. */
function sharing<T>(pointers: [string, string][], where: (at: string) => T): [T, string[]][] {
  const groups = new Map<T, string[]>();
  for (const [label, at] of pointers) { const k = where(at), g = groups.get(k);if (g) g.push(label);else groups.set(k, [label]); }
  return [...groups];
}
const parseLit = (text = '') => text.split(',').map((x) => x.trim()).filter(Boolean);

/** Lays a diagram out: its values (keyed so a change can be followed), cells, pointers, arrows and words. */
export function layoutDiagram(state: DiagramState, measure: (text: string) => number = (t) => [...t].length * 0.5): DiagramLayout {
  const out: DiagramLayout = { w: 0, h: 0, nodes: [], slots: [], pointers: [], edges: [], notes: [], walls: [] };
  const lit = parseLit(state.highlight), litValues = new Set(lit.filter((x) => !/^\[\d+\]$/.test(x))), litCells = new Set(lit.filter((x) => /^\[\d+\]$/.test(x)).map((x) => Number(x.slice(1, -1))));
  const pointers = parsePointers(state.pointers);
  // The same value twice keeps its own key (8, then 8#2), so a change can tell them apart.
  const seen = new Map<string, number>(), keyOf = (v: string) => { const n = (seen.get(v) ?? 0) + 1;seen.set(v, n);return n === 1 ? v : `${v}#${n}`; };
  const boxW = (label: string) => Math.max(CELL, measure(label) + 0.7);
  if (state.kind === 'tree') {
    const root = parseTree(state.text);
    // Positions across by order (in-order), down by depth; each parent joined to its children.
    let column = 0, deepest = 0;
    const keys = new Map<TreeNode, string>();
    const place = (n: TreeNode | undefined, depth: number) => {
      if (!n) return;
      place(n.left, depth + 1);
      const key = keyOf(n.value);keys.set(n, key);
      out.nodes.push({ key, label: n.value, x: column * 1.45 + 0.8, y: depth * 2 + 0.7, w: Math.max(1.3, measure(n.value) + 0.6), h: 1.3, round: true, box: true, lit: litValues.has(n.value) });
      column++;deepest = Math.max(deepest, depth);
      place(n.right, depth + 1);
    };
    place(root, 0);
    const link = (n?: TreeNode) => { if (!n) return;for (const c of [n.left, n.right]) if (c) out.edges.push({ from: keys.get(n)!, to: keys.get(c)!, arrow: false });link(n.left);link(n.right); };
    link(root);
    out.w = Math.max(1.6, ...out.nodes.map((n) => n.x + n.w / 2 + 0.15));out.h = deepest * 2 + 1.5;
    return out;
  }
  const values = diagramValues(state);
  if (state.kind === 'array') {
    const w = Math.max(CELL, ...values.map((v) => boxW(v)));
    values.forEach((v, i) => {
      const x = i * w;
      out.slots.push({ key: `slot${i}`, x, y: 0, w, h: CELL, index: String(i), lit: litCells.has(i) });
      out.nodes.push({ key: keyOf(v), label: v, x: x + w / 2, y: CELL / 2, w, h: CELL, round: false, box: false, lit: litValues.has(v) || litCells.has(i) });
    });
    // Pointers at the same position share one arrow, their labels together (lo, hi), so neither covers the other.
    sharing(pointers, (at) => Math.max(0, Math.min(values.length - 1, Number(at) || 0))).forEach(([i, labels], n) => {
      const x = i * w + w / 2;
      out.pointers.push({ key: `p:${labels[0]}`, label: labels.join(', '), x, y: CELL + 1.55 + (n % 2) * 0.75, toX: x, toY: CELL + 0.75 });
    });
    out.w = Math.max(values.length * w, 1);out.h = CELL + 0.8 + (pointers.length ? 1.5 + (pointers.length > 1 ? 0.75 : 0) : 0);
    return out;
  }
  if (state.kind === 'stack') {
    const w = Math.max(2.4, ...values.map((v) => boxW(v))), n = Math.max(values.length, state.rows ?? 0), left = 2.2, top = 0.3;
    values.forEach((v, i) => out.nodes.push({ key: keyOf(v), label: v, x: left + w / 2, y: top + (n - 1 - i) * ROW + ROW / 2, w: w - 0.2, h: ROW - 0.15, round: false, box: true, lit: litValues.has(v) }));
    const bottom = top + Math.max(n, 1) * ROW + 0.1;
    out.walls.push([[left - 0.15, top - 0.2], [left - 0.15, bottom], [left + w + 0.15, bottom], [left + w + 0.15, top - 0.2]]);
    if (values.length) { const y = top + (n - values.length) * ROW + ROW / 2;out.pointers.push({ key: 'p:top', label: 'top', x: 0.7, y, toX: left - 0.35, toY: y }); }
    out.w = left + w + 0.3;out.h = bottom + 0.3;
    return out;
  }
  // A queue or a list: boxes in a row, a list's joined by arrows.
  const list = state.kind === 'list', gap = list ? GAP : 0.12;
  let x = 0;
  const top = pointers.length || !list ? 1.4 : 0.2;
  values.forEach((v, i) => {
    const w = boxW(v), key = keyOf(v);
    out.nodes.push({ key, label: v, x: x + w / 2, y: top + ROW / 2, w, h: ROW, round: false, box: true, lit: litValues.has(v) });
    if (list && i > 0) out.edges.push({ from: out.nodes[i - 1].key, to: key, arrow: true });
    x += w + gap;
  });
  if (list) { out.notes.push({ key: 'null', text: 'null', x: x, y: top + ROW / 2, scale: 0.6 });x += measure('null') * 0.6; }
  else if (values.length) {
    const first = out.nodes[0], last = out.nodes[out.nodes.length - 1];
    out.notes.push({ key: 'front', text: 'front', x: first.x - (measure('front') * 0.55) / 2, y: top + ROW + 0.75, scale: 0.55 });
    out.notes.push({ key: 'back', text: 'back', x: last.x - (measure('back') * 0.55) / 2, y: top + ROW + 0.75, scale: 0.55 });
  }
  // A list's pointers name nodes by value, above them.
  for (const [n, [node, labels]] of sharing(pointers, (at) => out.nodes.find((d) => d.label === at) ?? out.nodes[Number(at)] ?? out.nodes[0]).entries()) {
    if (node) out.pointers.push({ key: `p:${labels[0]}`, label: labels.join(', '), x: node.x + (n % 2 ? 0.4 : 0), y: 0.35, toX: node.x, toY: top - 0.1 });
  }
  out.w = Math.max(x, 1);out.h = top + ROW + (list ? 0.3 : 1.1);
  return out;
}

/** How much drawing a diagram is, for its timing: its values and its arrows. */
export const diagramWeight = (state: DiagramState) => { const l = layoutDiagram(state);return l.nodes.length + l.edges.length * 0.5 + l.pointers.length * 0.5; };
