/**
 * Ara Educate's rooms: the classroom, laboratory, office and home library as lessons have them. The board hangs on
 * the back wall (Educate draws it: see LESSON_SETS), the floor in front of it is clear for the teacher and a student,
 * and the room faces the board: desks, benches or chairs in rows, the teacher's desk front right. The walls are painted
 * in two colours with a rail between and posters hang on them, named for decor (see set-decor.ts), so a lesson can
 * choose its colours and posters.
 *
 * Studio's axes: the back wall at z = -5.5, side walls at x = ±6, the camera's side toward +z. Kept clear for the
 * lesson: x -2.4..2.4, z -5.5..-3.6 (the teacher along the board, the student at its left).
 */
import * as THREE from 'three';
import type { SetBuilder } from './builder';
import type { SetId } from '../catalog';

const HALF_TURN = Math.PI, LEFT = Math.PI / 2, RIGHT = -Math.PI / 2;
const H = 4.5, DADO = 0.95, BACK = -5.5, SIDE = 6;
const WINDOWS = [-2.6, 0.6, 3.8];      // along the left wall (z), each 2.2 wide
const WIN_W = 2.2, SILL = DADO, HEAD = 2.9;

/** The rooms laid out for lessons, and their walls' own colours (upper, lower). */
const ROOMS: Partial<Record<SetId, { upper: string; lower: string; floor: string; furnish: (b: SetBuilder) => void }>> = {
  classroom: { upper: '#7b8c9f', lower: '#46556a', floor: '#b8a58a', furnish: classroom },
  laboratory: { upper: '#86aaa8', lower: '#3c686d', floor: '#c9cfcd', furnish: laboratory },
  office: { upper: '#ac9a80', lower: '#5c5043', floor: '#9b8268', furnish: office },
  'home-library': { upper: '#a98468', lower: '#663f31', floor: '#8a6b4f', furnish: library },
};
export const hasLessonRoom = (id: SetId) => !!ROOMS[id];

export function lessonRoom(b: SetBuilder, id: SetId) {
  const room = ROOMS[id]!;
  walls(b, room.upper, room.lower, room.floor);
  room.furnish(b);
}

// ---- The room: painted walls, a rail, skirting, windows down the left wall ----

function painted(name: string, colour: string) { return new THREE.MeshStandardMaterial({ name, color: colour, roughness: 0.92 }); }
function panel(b: SetBuilder, width: number, height: number, pos: number[], material: THREE.Material, yaw = 0) {
  const m = b.mesh(b.geometry('wall', () => new THREE.PlaneGeometry()), material, pos, [width, height, 1]);m.rotation.y = yaw;return m;
}

function walls(b: SetBuilder, upper: string, lower: string, floor: string) {
  b.group.userData.roomBounds = { minX: -SIDE, maxX: SIDE, minZ: BACK, maxZ: 5.5 };
  b.floor(floor);
  const paint = painted('Wall paint', upper), low = painted('Wall lower', lower);
  // The back wall, bare for the board.
  panel(b, 12, H - DADO, [0, DADO + (H - DADO) / 2, BACK], paint);panel(b, 12, DADO, [0, DADO / 2, BACK], low);
  // The right wall, solid.
  panel(b, 11, H - DADO, [SIDE, DADO + (H - DADO) / 2, 0], paint, -LEFT);panel(b, 11, DADO, [SIDE, DADO / 2, 0], low, -LEFT);
  // The left wall round its windows: the dado below them, the paint between and above.
  panel(b, 11, DADO, [-SIDE, DADO / 2, 0], low, LEFT);
  const edges = [BACK, ...WINDOWS.flatMap((z) => [z - WIN_W / 2, z + WIN_W / 2]), 5.5];
  for (let i = 0; i < edges.length; i += 2) panel(b, edges[i + 1] - edges[i], H - DADO, [-SIDE, DADO + (H - DADO) / 2, (edges[i] + edges[i + 1]) / 2], paint, LEFT);
  for (const z of WINDOWS) {
    panel(b, WIN_W, H - HEAD, [-SIDE, (HEAD + H) / 2, z], paint, LEFT);
    // The window: glass, a white frame and bars, a deep sill.
    b.box([0.06, HEAD - SILL, WIN_W], [-SIDE - 0.02, (SILL + HEAD) / 2, z], b.mood === 'night' ? '#354655' : '#9fb7c4', 0.15);
    for (const dz of [-WIN_W / 2, 0, WIN_W / 2]) b.box([0.08, HEAD - SILL, 0.06], [-SIDE + 0.02, (SILL + HEAD) / 2, z + dz], '#eceeec', 0.4);
    for (const y of [SILL, 2.05, HEAD]) b.box([0.08, 0.06, WIN_W + 0.06], [-SIDE + 0.02, y, z], '#eceeec', 0.4);
    b.box([0.22, 0.04, WIN_W + 0.16], [-SIDE + 0.1, SILL - 0.02, z], '#f0eee8', 0.4);
    // A radiator under it.
    for (let k = 0; k < 16; k++) b.box([0.06, 0.5, 0.04], [-SIDE + 0.12, 0.42, z - 0.6 + k * 0.08], '#eeeeea', 0.4);
  }
  // Skirting and a wooden rail where the colours meet, round the three walls.
  const rail = '#8a6a4a', skirt = '#ece9e2';
  b.box([12, 0.05, 0.03], [0, DADO, BACK + 0.015], rail, 0.5);b.box([12, 0.1, 0.02], [0, 0.05, BACK + 0.01], skirt, 0.5);
  for (const side of [-1, 1]) { b.box([0.03, 0.05, 11], [side * (SIDE - 0.015), DADO, 0], rail, 0.5);b.box([0.02, 0.1, 11], [side * (SIDE - 0.01), 0.05, 0], skirt, 0.5); }
}

/** A poster in a thin black frame: its picture is the decor's (Poster k), facing +z before turning. */
function poster(b: SetBuilder, k: number, x: number, y: number, z: number, yaw = 0, width = 0.62) {
  const height = width * 1.4;
  b.at(x, z, yaw, () => {
    b.box([width + 0.05, height + 0.05, 0.03], [x, y, z + 0.015], '#1d2023', 0.5);
    // The picture's texture coordinates run top to bottom, as a set file's do, so decor's posters fit both.
    const geometry = b.geometry('poster', () => { const g = new THREE.PlaneGeometry();const uv = g.attributes.uv;for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));return g; });
    const m = b.mesh(geometry, new THREE.MeshStandardMaterial({ name: `Poster ${k}`, color: '#ffffff', roughness: 0.75 }), [x, y, z + 0.032], [width, height, 1]);m.castShadow = false;
  });
}

// ---- Furniture, room by room ----

function classroom(b: SetBuilder) {
  // Pupils' desks in three rows facing the board, each with its chair, a sheet and a pencil.
  for (const x of [-3.3, -1.1, 1.1, 3.3]) for (const z of [-2.5, -0.9, 0.7]) {
    b.table(x, z, '#c4a574', 1.1, 0.6, 0.72);b.chair(x, z + 0.62, '#3f6f8f', HALF_TURN);
    b.box([0.3, 0.015, 0.22], [x - 0.15, 0.77, z + 0.08], '#ece6d6');b.box([0.012, 0.012, 0.15], [x + 0.08, 0.775, z + 0.08], '#2b4fa3');
  }
  // The teacher's desk at the front right, facing the class: a laptop, books and a mug.
  b.table(4.3, -3.9, '#7a5f45', 1.7, 0.8);b.chair(4.3, -4.6, '#3e4a52');
  b.box([0.34, 0.02, 0.24], [4.0, 0.8, -3.85], '#2f3336');const lid = b.box([0.34, 0.22, 0.015], [4.0, 0.91, -3.97], '#2f3336');lid.rotation.x = -0.25;
  for (let i = 0; i < 3; i++) b.box([0.26, 0.04, 0.2], [4.8, 0.82 + i * 0.045, -3.85], ['#b0583f', '#41698a', '#d1b25b'][i]);
  b.cylinder(0.05, 0.1, [4.45, 0.85, -3.6], '#b93f35');
  b.bookshelf(5.75, 1.6, 2.4, 1.6, RIGHT);b.bookshelf(5.75, 4.2, 2.4, 1.6, RIGHT);
  b.clock(3.1, 3.25, -5.46);
  poster(b, 1, -3.4, 2.1, BACK);poster(b, 2, 3.2, 2.15, BACK);poster(b, 3, SIDE, 2.0, -3.6, RIGHT);poster(b, 4, SIDE, 2.0, -1.0, RIGHT);poster(b, 5, -SIDE, 3.55, -2.6, LEFT, 0.5);poster(b, 6, -SIDE, 3.55, 3.8, LEFT, 0.5);
  b.plant(-5.4, -4.9, 1.5);b.plant(5.4, 5.0, 1.4);
}

function laboratory(b: SetBuilder) {
  // Lab benches in two rows facing the board, with stools, glassware and a screen each.
  for (const z of [-2.4, -0.2]) for (const x of [-2.3, 2.3]) {
    b.table(x, z, '#d4dedd', 2.2, 0.9, 0.9);
    for (let i = 0; i < 4; i++) b.cylinder(0.07, 0.22 + i * 0.05, [x - 0.65 + i * 0.32, 1.05 + i * 0.025, z - 0.2], i % 2 ? '#85b7c3' : '#adbdc2');
    for (const dx of [-0.55, 0.55]) b.stool(x + dx, z + 0.75, 0.68, '#3f4a50', Math.PI);
    b.screen(x + 0.8, 1.2, z - 0.25, 0.45, '#4f8d9b');
  }
  // The demonstration bench at the front right, and the fume cupboard on the right wall.
  b.table(4.4, -3.9, '#cfd8d7', 1.9, 0.8, 0.9);
  for (let i = 0; i < 3; i++) b.cylinder(0.08, 0.26 + i * 0.06, [3.9 + i * 0.35, 1.05, -3.95], '#9fc3c9');
  b.at(5.55, 1.8, RIGHT, () => { b.box([2.4, 2.2, 0.8], [5.55, 1.1, 1.8], '#c9d2d2');b.box([2.0, 1.0, 0.05], [5.55, 1.45, 2.21], '#9fc3c9', 0.15); });
  b.bookshelf(5.75, 4.4, 1.8, 1.8, RIGHT, '#8b9496');
  poster(b, 1, -3.4, 2.1, BACK);poster(b, 2, 3.2, 2.15, BACK);poster(b, 3, SIDE, 2.0, -3.8, RIGHT);poster(b, 4, SIDE, 2.2, -0.6, RIGHT);poster(b, 5, -SIDE, 3.55, -2.6, LEFT, 0.5);poster(b, 6, -SIDE, 3.55, 3.8, LEFT, 0.5);
  b.plant(-5.4, -4.9, 1.4);
}

function office(b: SetBuilder) {
  // A tutoring room: two rows of chairs facing the board, the desk at the front right.
  for (const x of [-2.4, -0.8, 0.8, 2.4]) for (const z of [-1.4, 0.4]) b.chair(x, z, '#5d6a72', HALF_TURN);
  b.workstation(4.3, -4.1, 0, '#6b4b33', '#2f2a28', '#4f7286');
  b.rug(0, -0.5, 6.4, 3.4, '#7b6a5a', '#5d4f42');
  b.sofa(-0.2, 3.6, '#63736f', HALF_TURN);b.table(-0.2, 2.5, '#a48e6d', 1.2, 0.6, 0.42);
  b.bookshelf(5.75, 1.6, 2.4, 2.2, RIGHT);b.lamp(-4.9, 3.8);
  poster(b, 1, -3.4, 2.1, BACK);poster(b, 2, 3.2, 2.15, BACK);poster(b, 3, SIDE, 2.0, -3.4, RIGHT);poster(b, 4, SIDE, 2.0, 4.2, RIGHT);poster(b, 5, -SIDE, 3.55, -2.6, LEFT, 0.5);poster(b, 6, -SIDE, 3.55, 3.8, LEFT, 0.5);
  b.clock(3.1, 3.25, -5.46);b.plant(-5.4, -4.9, 1.6);b.plant(5.3, 4.8, 1.5);
}

function library(b: SetBuilder) {
  // Shelves either side of the board, armchairs facing it, a reading table and a lamp.
  for (const x of [-4.1, 4.1]) b.bookshelf(x, -5.25, 2.6, 3);
  b.bookshelf(5.75, 0.4, 2.6, 2.6, RIGHT);b.bookshelf(5.75, 3.4, 2.6, 2.6, RIGHT);
  b.rug(0, -1.2, 5.6, 3.6, '#8a4f42', '#5f3a32');
  b.armchair(-1.5, -1.6, '#84735d', HALF_TURN + 0.35);b.armchair(1.5, -1.6, '#84735d', HALF_TURN - 0.35);b.armchair(0, 0.3, '#7b6a55', HALF_TURN);
  b.table(-3.2, 1.6, '#6b5440', 1.4, 0.8, 0.74);b.chair(-3.2, 2.3, '#6b5440', HALF_TURN);b.lamp(-4.6, 0.2, 1.5);
  b.clock(0, 3.45, -5.46);
  poster(b, 1, -2.0, 2.4, BACK, 0, 0.5);poster(b, 2, 2.0, 2.4, BACK, 0, 0.5);poster(b, 3, SIDE, 2.0, -3.4, RIGHT);poster(b, 4, -SIDE, 3.55, -2.6, LEFT, 0.5);poster(b, 5, -SIDE, 3.55, 0.6, LEFT, 0.5);poster(b, 6, -SIDE, 3.55, 3.8, LEFT, 0.5);
  b.plant(-5.4, 4.9, 1.5);
}
