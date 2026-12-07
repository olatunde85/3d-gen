/**
 * Screens for the venues, painted in code: a study computer, a family-room television, security monitors, a teller's
 * banking screen, departure-style boards; and live terminal screens for Ara Play's download objectives (redrawn as the
 * download runs).
 */
import * as THREE from 'three';

export type ScreenKind = 'study' | 'family' | 'security' | 'teller' | 'vault' | 'rates' | 'terminal';
const cache = new Map<ScreenKind, THREE.Material>();

/** A glowing screen material showing `kind`'s picture. Cached for the page: disposing it frees only the GPU copy. */
export function screenMaterial(kind: ScreenKind): THREE.Material {
  let m = cache.get(kind);if (m) return m;
  if (typeof document === 'undefined') m = new THREE.MeshBasicMaterial({ color: '#1b2a33' });
  else {
    const c = document.createElement('canvas');c.width = 512;c.height = 300;
    // A canvas without full 2D drawing (Node's measuring stand-in) leaves the screen dark.
    try { PAINT[kind](c.getContext('2d')!, c.width, c.height, 0); } catch { /* no drawing */ }
    const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;t.anisotropy = 4;
    m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  }
  cache.set(kind, m);return m;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647;return (seed - 1) / 2147483646; };

const PAINT: Record<ScreenKind, (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void> = {
  study(g, w, h) {
    const grad = g.createLinearGradient(0, 0, w, h);grad.addColorStop(0, '#1f3b4d');grad.addColorStop(1, '#0f1d27');g.fillStyle = grad;g.fillRect(0, 0, w, h);
    window_(g, 24, 22, 300, 200, 'Portfolio');
    const r = rnd(7);g.strokeStyle = '#5fd0a8';g.lineWidth = 2.5;g.beginPath();let y = 170;for (let x = 40; x < 310; x += 10) { y = Math.max(70, Math.min(200, y - 4 + (r() - .4) * 18));x === 40 ? g.moveTo(x, y) : g.lineTo(x, y); }g.stroke();
    g.fillStyle = 'rgba(95,208,168,.12)';g.lineTo(310, 210);g.lineTo(40, 210);g.fill();
    window_(g, 340, 22, 150, 120, 'Mail');for (let i = 0; i < 5; i++) { g.fillStyle = i ? '#c8d3da' : '#ffffff';g.fillRect(352, 58 + i * 16, 90 - i * 9, 6); }
    window_(g, 340, 154, 150, 68, 'Notes');g.fillStyle = '#d7dee3';for (let i = 0; i < 3; i++) g.fillRect(352, 188 + i * 10, 110 - i * 20, 4);
    dock(g, w, h);
  },
  family(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h * .62);sky.addColorStop(0, '#2a4f86');sky.addColorStop(.6, '#f2a35e');sky.addColorStop(1, '#ffd8a0');g.fillStyle = sky;g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe7b8';g.beginPath();g.arc(w * .62, h * .56, 34, 0, Math.PI * 2);g.fill();
    const sea = g.createLinearGradient(0, h * .6, 0, h);sea.addColorStop(0, '#305f86');sea.addColorStop(1, '#0d2238');g.fillStyle = sea;g.fillRect(0, h * .6, w, h * .4);
    g.fillStyle = 'rgba(255,220,160,.55)';for (let i = 0; i < 14; i++) g.fillRect(w * .62 - 40 + (i % 3) * 14 - i * 1.5, h * .63 + i * 7, 80 - i * 4, 2);
    g.fillStyle = '#0c1820';g.beginPath();g.moveTo(0, h * .62);for (let x = 0; x <= w * .4; x += 8) g.lineTo(x, h * .62 - Math.sin(x / 40) * 18 - 22 + x * .05);g.lineTo(w * .4, h * .62);g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)';g.fillRect(0, h - 34, w, 34);g.fillStyle = '#fff';g.font = `600 15px ${FONT}`;g.fillText('Evening on the coast', 18, h - 12);
    g.fillStyle = 'rgba(255,255,255,.3)';g.fillRect(w - 170, h - 20, 150, 4);g.fillStyle = '#fff';g.fillRect(w - 170, h - 20, 64, 4);
  },
  security(g, w, h) {
    g.fillStyle = '#05080a';g.fillRect(0, 0, w, h);
    const names = ['HALL', 'VAULT', 'DOCK', 'LOBBY'];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * w / 2 + 3, y = Math.floor(i / 2) * h / 2 + 3, cw = w / 2 - 6, ch = h / 2 - 6, r = rnd(i + 3);
      const grad = g.createLinearGradient(x, y, x, y + ch);grad.addColorStop(0, '#2d3a36');grad.addColorStop(1, '#111815');g.fillStyle = grad;g.fillRect(x, y, cw, ch);
      // A room in perspective: floor lines and a few shapes.
      g.strokeStyle = 'rgba(160,200,170,.35)';g.lineWidth = 1;for (let k = 0; k < 6; k++) { g.beginPath();g.moveTo(x + cw / 2, y + ch * .35);g.lineTo(x + k * cw / 5, y + ch);g.stroke(); }
      g.fillStyle = 'rgba(170,210,180,.35)';for (let k = 0; k < 3; k++) g.fillRect(x + 20 + r() * (cw - 60), y + ch * .45 + r() * ch * .3, 18 + r() * 30, 20 + r() * 25);
      for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${r() * .08})`;g.fillRect(x + r() * cw, y + r() * ch, 1, 1); }
      g.fillStyle = '#d9f2e1';g.font = `600 11px ${MONO}`;g.fillText(`CAM ${i + 1}  ${names[i]}`, x + 8, y + 16);g.fillStyle = '#ff4d4d';g.beginPath();g.arc(x + cw - 14, y + 12, 4, 0, Math.PI * 2);g.fill();
    }
  },
  teller(g, w, h) {
    g.fillStyle = '#f3f5f7';g.fillRect(0, 0, w, h);g.fillStyle = '#1e3a5f';g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff';g.font = `700 14px ${FONT}`;g.fillText('Teller  ·  Account summary', 14, 22);
    g.fillStyle = '#1e3a5f';g.font = `600 13px ${FONT}`;g.fillText('Balance', 20, 64);g.font = `700 28px ${FONT}`;g.fillText('48,210.55', 20, 98);
    const r = rnd(11);for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e9eef3';g.fillRect(14, 120 + i * 26, w - 28, 26);g.fillStyle = '#3a4a5c';g.font = `13px ${FONT}`;g.fillText(['Deposit', 'Transfer', 'Card', 'Cheque', 'Transfer', 'Deposit'][i], 24, 138 + i * 26);g.textAlign = 'right';g.fillText((r() * 900 + 20).toFixed(2), w - 24, 138 + i * 26);g.textAlign = 'left'; }
    g.fillStyle = '#2f8f6b';g.fillRect(w - 150, 50, 130, 40);g.fillStyle = '#fff';g.font = `700 13px ${FONT}`;g.fillText('Approve', w - 112, 75);
  },
  vault(g, w, h) {
    g.fillStyle = '#0a0f12';g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3ad0a0';g.lineWidth = 3;g.beginPath();g.arc(w / 2, h / 2 - 10, 70, 0, Math.PI * 2);g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;g.beginPath();g.moveTo(w / 2 + Math.cos(a) * 58, h / 2 - 10 + Math.sin(a) * 58);g.lineTo(w / 2 + Math.cos(a) * 70, h / 2 - 10 + Math.sin(a) * 70);g.stroke(); }
    g.fillStyle = '#3ad0a0';g.font = `700 20px ${MONO}`;g.textAlign = 'center';g.fillText('VAULT SEALED', w / 2, h - 34);g.font = `12px ${MONO}`;g.fillText('time lock  ·  08:00', w / 2, h - 14);g.textAlign = 'left';
  },
  rates(g, w, h) {
    g.fillStyle = '#0d1418';g.fillRect(0, 0, w, h);g.fillStyle = '#e8c66a';g.font = `700 18px ${FONT}`;g.fillText('Savings & loans', 18, 32);
    const rows = [['Easy saver', '3.10%'], ['Fixed 1 year', '4.25%'], ['Fixed 2 years', '4.05%'], ['Home loan', '5.40%'], ['Car loan', '6.90%']];
    rows.forEach(([a, b2], i) => { g.fillStyle = i % 2 ? '#131c21' : '#182329';g.fillRect(12, 48 + i * 46, w - 24, 42);g.fillStyle = '#e6edf0';g.font = `600 17px ${FONT}`;g.fillText(a, 26, 76 + i * 46);g.fillStyle = '#7fe0b8';g.textAlign = 'right';g.fillText(b2, w - 26, 76 + i * 46);g.textAlign = 'left'; });
  },
  terminal(g, w, h, t) { drawTerminal(g, w, h, { progress: 0, active: false, time: t, label: 'Secure terminal' }); },
};

function window_(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  g.fillStyle = 'rgba(0,0,0,.25)';g.fillRect(x + 3, y + 4, w, h);g.fillStyle = '#f5f7f8';g.fillRect(x, y, w, h);g.fillStyle = '#e1e6e9';g.fillRect(x, y, w, 20);
  for (let i = 0; i < 3; i++) { g.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][i];g.beginPath();g.arc(x + 10 + i * 13, y + 10, 4, 0, Math.PI * 2);g.fill(); }
  g.fillStyle = '#4a5560';g.font = `600 11px ${FONT}`;g.fillText(title, x + 50, y + 14);
}
function dock(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = 'rgba(255,255,255,.2)';g.fillRect(w / 2 - 110, h - 40, 220, 32);
  for (let i = 0; i < 7; i++) { g.fillStyle = ['#4b8bf4', '#5fd0a8', '#f4b84b', '#e2645a', '#9b7bf4', '#47c1e0', '#f0f0f0'][i];g.fillRect(w / 2 - 100 + i * 30, h - 35, 22, 22); }
}

export interface TerminalState { progress: number; active: boolean; time: number; label: string; done?: boolean }
/**
 * A terminal's screen: a file-transfer window with a progress bar, scrolling log lines and a percentage. The same picture
 * is drawn on the 3D monitor and (bigger) in the on-screen overlay while the player holds Interact.
 */
export function drawTerminal(g: CanvasRenderingContext2D, w: number, h: number, s: TerminalState) {
  const p = Math.max(0, Math.min(1, s.progress)), accent = s.done ? '#62e3a6' : s.active ? '#5cc8ff' : '#8fb3c4';
  const bg = g.createLinearGradient(0, 0, 0, h);bg.addColorStop(0, '#0b1820');bg.addColorStop(1, '#07100f');g.fillStyle = bg;g.fillRect(0, 0, w, h);
  const u = h / 300;g.save();g.scale(u, u);const W = w / u, H = 300;
  // Title bar.
  g.fillStyle = '#132631';g.fillRect(0, 0, W, 30);g.fillStyle = accent;g.fillRect(0, 29, W, 1);
  g.fillStyle = '#d7e8ef';g.font = `700 13px ${FONT}`;g.fillText(s.label.toUpperCase(), 12, 20);
  g.textAlign = 'right';g.font = `600 11px ${MONO}`;g.fillStyle = s.active || s.done ? accent : '#6c8794';g.fillText(s.done ? 'COMPLETE' : s.active ? 'TRANSFERRING' : 'STANDBY', W - 12, 20);g.textAlign = 'left';
  // File list on the left.
  const files = ['records.db', 'ledger_q4.csv', 'keys.vault', 'floorplan.dwg', 'access.log', 'cameras.cfg'];
  g.font = `11px ${MONO}`;
  files.forEach((f, i) => {
    const done = p * files.length > i + .999, now = !done && p * files.length > i;
    g.fillStyle = now ? 'rgba(92,200,255,.14)' : 'transparent';g.fillRect(8, 40 + i * 22, 150, 20);
    g.fillStyle = done ? '#62e3a6' : now ? '#d7f2ff' : '#5b7480';g.fillText(`${done ? '✓' : now ? '›' : '·'} ${f}`, 14, 54 + i * 22);
  });
  // Big percentage and the bar.
  g.fillStyle = '#e9f6fb';g.font = `800 54px ${FONT}`;g.textAlign = 'center';g.fillText(`${Math.round(p * 100)}%`, (170 + W) / 2, 120);g.textAlign = 'left';
  const bx = 176, bw = W - bx - 14;g.fillStyle = '#163240';g.fillRect(bx, 140, bw, 14);
  const bar = g.createLinearGradient(bx, 0, bx + bw, 0);bar.addColorStop(0, s.done ? '#3fcf8e' : '#2f9be0');bar.addColorStop(1, s.done ? '#8ff0c4' : '#7fe0ff');g.fillStyle = bar;g.fillRect(bx, 140, bw * p, 14);
  if (s.active && !s.done) { const x = bx + ((s.time * 160) % Math.max(1, bw * p));g.fillStyle = 'rgba(255,255,255,.35)';g.fillRect(x, 140, 24, 14); }
  g.fillStyle = '#7f9aa6';g.font = `11px ${MONO}`;g.fillText(`${(p * 248.6).toFixed(1)} / 248.6 MB`, bx, 172);g.textAlign = 'right';g.fillText(s.active && !s.done ? `${(4.1 + Math.sin(s.time * 3) * .6).toFixed(1)} MB/s` : '— MB/s', bx + bw, 172);g.textAlign = 'left';
  // Log lines.
  g.fillStyle = '#0c1c24';g.fillRect(176, 184, bw, 100);g.font = `10px ${MONO}`;
  const lines = Math.floor(p * 40), r = rnd(5);
  for (let i = 0; i < 7; i++) {
    const n = lines - 6 + i;if (n < 0) continue;
    for (let k = 0; k < n % 5; k++) r();
    g.fillStyle = i === 6 && s.active ? '#d7f2ff' : '#4f6e7a';
    g.fillText(`[${String(n).padStart(3, '0')}] ${['chunk', 'verify', 'decrypt', 'write'][n % 4]} 0x${(n * 2654435761 >>> 0).toString(16).slice(0, 6)} ok`, 184, 200 + i * 13);
  }
  if (!s.active && !s.done) { g.fillStyle = 'rgba(7,16,15,.6)';g.fillRect(176, 184, bw, 100);g.fillStyle = '#9fc0cc';g.font = `600 13px ${FONT}`;g.textAlign = 'center';g.fillText('Hold Interact to download', 176 + bw / 2, 240);g.textAlign = 'left'; }
  // Scanlines.
  g.fillStyle = 'rgba(255,255,255,.025)';for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.restore();
}

/** A live terminal screen for one terminal in Play: its own canvas, redrawn by update(). */
export function liveTerminal(label: string) {
  if (typeof document === 'undefined') return { material: new THREE.MeshBasicMaterial({ color: '#0b1820' }), update: (_: Partial<TerminalState>) => {}, dispose: () => {} };
  const c = document.createElement('canvas');c.width = 512;c.height = 300;const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);t.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  let last = '';
  const update = (s: Partial<TerminalState>) => {
    const state: TerminalState = { progress: 0, active: false, time: 0, label, ...s };
    const key = `${state.progress.toFixed(3)}:${state.active}:${state.done}:${state.active ? Math.floor(state.time * 10) : 0}`;if (key === last) return;last = key;
    drawTerminal(g, c.width, c.height, state);t.needsUpdate = true;
  };
  update({});
  return { material, update, dispose: () => { t.dispose();material.dispose(); } };
}
