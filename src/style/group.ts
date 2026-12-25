/**
 * Staging a group picture on a set's own furniture: the set's seats grouped into pieces (a chair, a two-seater, a
 * sofa or a bench: seats side by side facing the same way), and the ways one to three models can be placed at one
 * piece, sitting where there are seats and standing beside it or behind it where there aren't (or where the picture
 * wants it). Places are in the set's metres; facings are radians, 0 facing +Z.
 */
import type { Seat } from '../studio/sets/builder';

/** Seats higher than this are bar stools and counter seats: a chair's sitting pose would leave the feet in the air. */
const CHAIR_HEIGHT = 0.62;
/** Two seats belong to one piece when they're this close, face the same way and stand side by side. */
const NEIGHBOUR = 0.95, SAME_WAY = 0.35, IN_LINE = 0.3;

/** Seats side by side facing one way, ordered from the picture's left to its right (seen from in front). */
export interface Piece { seats: Seat[]; yaw: number; x: number; z: number; label: string }

/** A place in the picture: on a seat, or standing on the floor facing `yaw`. */
export type Place = { kind: 'seat'; seat: Seat } | { kind: 'stand'; x: number; z: number; yaw: number };

/** The seated places first (from the picture's left), then the standing ones: the first `seated` models sit. */
export interface Arrangement { id: string; label: string; piece: Piece; places: Place[]; seated: number }

/** The way a sitter at `yaw` has on their left, which is the picture's right when the camera faces them. */
const leftOf = (yaw: number) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
const facing = (yaw: number) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
const turnDiff = (a: number, b: number) => Math.abs(((a - b) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);

/**
 * The set's chair-height seats as pieces of furniture, the largest first; of each kind, the `most` nearest `centre`
 * (the set's middle, where its light and its scenery are best). Named by their seats, numbered where a kind repeats.
 */
export function pieces(seats: readonly Seat[], keep: (p: Piece) => boolean = () => true, centre = { x: 0, z: 0 }, most = 3): Piece[] {
  const usable = seats.filter((s) => s.y <= CHAIR_HEIGHT), parent = usable.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < usable.length; i++) for (let j = i + 1; j < usable.length; j++) {
    const a = usable[i], b = usable[j], dx = b.x - a.x, dz = b.z - a.z, f = facing(a.yaw);
    if (Math.hypot(dx, dz) < NEIGHBOUR && turnDiff(a.yaw, b.yaw) < SAME_WAY && Math.abs(dx * f.x + dz * f.z) < IN_LINE) parent[root(i)] = root(j);
  }
  const groups = new Map<number, Seat[]>();
  usable.forEach((s, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), s]));
  const all = [...groups.values()].map((group): Piece => {
    const yaw = group[0].yaw, l = leftOf(yaw);
    // The picture's left is the sitters' right: lowest along their left first.
    group.sort((a, b) => a.x * l.x + a.z * l.z - (b.x * l.x + b.z * l.z));
    const x = group.reduce((s, g) => s + g.x, 0) / group.length, z = group.reduce((s, g) => s + g.z, 0) / group.length;
    return { seats: group, yaw, x, z, label: '' };
  }).filter(keep);
  const away = (p: Piece) => Math.hypot(p.x - centre.x, p.z - centre.z), counts = new Map<string, number>();
  const kept = all.sort((a, b) => away(a) - away(b)).filter((p) => { const k = kindOf(p.seats.length), n = (counts.get(k) ?? 0) + 1; counts.set(k, n); return n <= most; });
  const named = new Map<string, number>();
  return kept.sort((a, b) => b.seats.length - a.seats.length || a.x - b.x).map((p) => {
    const kind = kindOf(p.seats.length), n = (named.get(kind) ?? 0) + 1; named.set(kind, n);
    return { ...p, label: Math.min(most, counts.get(kind)!) > 1 ? `${kind} ${n}` : kind };
  });
}

const kindOf = (seats: number) => (seats === 1 ? 'Chair' : seats === 2 ? 'Two-seater' : seats <= 4 ? 'Sofa' : 'Bench');

/**
 * `k` places side by side in the middle of a piece: its own seats when they fill it evenly, otherwise places between
 * them, a seat's width apart (two on a sofa for three sit in its middle, not at one end).
 */
function middle(piece: Piece, k: number): Seat[] {
  const s = piece.seats, shift = (s.length - k) / 2;
  if (Number.isInteger(shift)) return s.slice(shift, shift + k);
  return Array.from({ length: k }, (_, j) => {
    const a = s[Math.floor(j + shift)], b = s[Math.ceil(j + shift)];
    return { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y), z: (a.z + b.z) / 2, yaw: a.yaw };
  });
}

/**
 * The ways `n` models can be placed at a piece: as many seated as it has seats, then fewer, the rest standing
 * beside it (at its ends, turned a little in) or behind it; then everyone standing, beside it or in front of it.
 * `fits` says whether a standing body fits at a spot.
 */
export function arrangements(piece: Piece, n: number, fits: (x: number, z: number) => boolean): Arrangement[] {
  const out: Arrangement[] = [], l = leftOf(piece.yaw), f = facing(piece.yaw);
  const at = (u: number, w: number, turn: number): Place => ({ kind: 'stand', x: piece.x + l.x * u + f.x * w, z: piece.z + l.z * u + f.z * w, yaw: piece.yaw + turn });
  for (let k = Math.min(n, piece.seats.length); k >= 1; k--) {
    const seats = middle(piece, k), standing = n - k, along = (s: Seat) => (s.x - piece.x) * l.x + (s.z - piece.z) * l.z;
    const lo = along(seats[0]), hi = along(seats[seats.length - 1]);
    const seated: Place[] = seats.map((seat) => ({ kind: 'seat', seat }));
    const words = `${k} seated${standing ? `, ${standing} standing` : ''}`;
    if (!standing) { out.push({ id: `${piece.label}:${k}`, label: `${piece.label} · ${words}`, piece, places: seated, seated: k }); continue; }
    // Beside: one at each end (the picture's right end first when there's one), turned in a little.
    const ends = [at(hi + 0.7, 0.2, -0.25), at(lo - 0.7, 0.2, 0.25), at(hi + 1.3, 0.25, -0.3), at(lo - 1.3, 0.25, 0.3)];
    const beside = ends.filter((p) => p.kind === 'stand' && fits(p.x, p.z)).slice(0, standing);
    if (beside.length === standing) out.push({ id: `${piece.label}:${k}:beside`, label: `${piece.label} · ${words} beside`, piece, places: [...seated, ...beside], seated: k });
    // Behind: over the seat backs, spread across the seated models.
    const mid = (lo + hi) / 2, spread = standing === 1 ? [mid] : [mid - 0.38, mid + 0.38];
    const behind = spread.map((u) => at(u, -0.72, 0));
    if (behind.every((p) => p.kind === 'stand' && fits(p.x, p.z))) out.push({ id: `${piece.label}:${k}:behind`, label: `${piece.label} · ${words} behind`, piece, places: [...seated, ...behind], seated: k });
  }
  // Everyone standing: beside the piece (at its ends, turned a little in) or in front of it, spread across it.
  const along = (q: Seat) => (q.x - piece.x) * l.x + (q.z - piece.z) * l.z, lo = along(piece.seats[0]), hi = along(piece.seats[piece.seats.length - 1]);
  const words = `${n} standing`, stand = (places: Place[]) => places.every((p) => p.kind === 'stand' && fits(p.x, p.z));
  const beside = [at(hi + 0.7, 0.2, -0.25), at(lo - 0.7, 0.2, 0.25), at(hi + 1.3, 0.25, -0.3), at(lo - 1.3, 0.25, 0.3)].filter((p) => p.kind === 'stand' && fits(p.x, p.z)).slice(0, n);
  if (beside.length === n) out.push({ id: `${piece.label}:0:beside`, label: `${piece.label} · ${words} beside`, piece, places: beside, seated: 0 });
  const front = Array.from({ length: n }, (_, j) => at((lo + hi) / 2 + (j - (n - 1) / 2) * 0.7, 0.95, 0));
  if (stand(front)) out.push({ id: `${piece.label}:0:front`, label: `${piece.label} · ${words} in front`, piece, places: front, seated: 0 });
  return out;
}
