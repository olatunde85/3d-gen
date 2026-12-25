/**
 * Fit check: the look as a poster to save and share. The character as the viewer shows it now (set, pose, angle) takes
 * the left of the page; a column on the right, set like the Lookbook's pages, holds the look's name, its palette (a
 * chip of each piece's colour, as worn) and the pieces one by one (what each is, its colour and how it is worn), with
 * the extras under them and the Ara mark at the foot.
 */
import type { Viewer } from '../app/viewer';
import { $, el } from '../app/ui/dom';

const W = 1080, H = 1350;
/** Where the column starts, and the page's margin. */
const COL = 640, M = 64;

/** One piece on the poster: its slot ('Top', 'Layer'…), name, colour and how it is worn. */
export interface PosterPiece { slot: string; name: string; colour?: string; hex?: string; worn?: string }
export interface PosterLook {
  /** The small capitals over the name ("Look L15 · Relaxed tailoring"). */
  kicker: string;
  title: string;
  pieces: PosterPiece[];
  /** Glasses, a hat, a bag, earrings, jewellery, by name. */
  extras: string[];
  /** The file's name, without its extension. */
  file: string;
}

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const SERIF = '"Bodoni 72", Didot, Georgia, serif';

export async function fitCheck(viewer: Viewer, look: PosterLook) {
  const c = el('canvas', { width: W, height: H }), g = c.getContext('2d')!;
  // Under the transparent set, a dark ground.
  g.fillStyle = '#17171b'; g.fillRect(0, 0, W, H);
  // The stage drawn again at the page's height, as framed now, and wide enough to put the character (in the middle of
  // the view) in the middle of the page's left part.
  const shift = W / 2 - COL * 0.52, across = W + 2 * shift;
  await viewer.record({ width: across, height: H, frames: 1, fps: 30, crop: false, each: (src) => { g.drawImage(src, -2 * shift, 0); } });

  // The column: dark glass over the set, a hairline at its edge.
  const fade = g.createLinearGradient(COL - 80, 0, COL, 0);
  fade.addColorStop(0, 'rgba(9,9,11,0)'); fade.addColorStop(1, 'rgba(9,9,11,0.74)');
  g.fillStyle = fade; g.fillRect(COL - 80, 0, 80, H);
  g.fillStyle = 'rgba(9,9,11,0.74)'; g.fillRect(COL, 0, W - COL, H);
  g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(COL, 0, 1, H);

  const x = COL + 48, room = W - M - x;
  let y = 104;
  const caps = (text: string, size: number, colour: string, spacing = 5) => {
    g.font = `700 ${size}px ${FONT}`; g.letterSpacing = `${spacing}px`; g.fillStyle = colour;
    g.fillText(fit(g, text.toUpperCase(), room), x, y);
    g.letterSpacing = '0px';
  };
  const rule = () => { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x, y, room, 1); };

  caps('Ara Style', 20, '#8ea6ff');
  y += 34;
  g.font = `700 17px ${FONT}`; g.letterSpacing = '3px'; g.fillStyle = '#a1a1aa';
  y = wrap(g, look.kicker.toUpperCase(), x, y, room, 26, 2) + 78;
  g.letterSpacing = '0px';
  g.fillStyle = '#f4f4f5'; g.font = `800 68px ${FONT}`; g.letterSpacing = '-2px';
  y = wrap(g, look.title, x, y, room, 70, 3) + 50;
  g.letterSpacing = '0px';

  // The palette: a chip per colour worn, named under it.
  const chips = [...new Map(look.pieces.filter((p) => p.hex).map((p) => [p.hex!.toLowerCase(), p])).values()].slice(0, 5);
  if (chips.length) {
    rule(); y += 46;
    caps('Palette', 17, '#f4f4f5', 4);
    y += 26;
    const gap = 12, cw = Math.min(84, (room - gap * (chips.length - 1)) / chips.length), ch = cw * 1.18;
    chips.forEach((p, i) => {
      const cx = x + i * (cw + gap);
      g.fillStyle = p.hex!; g.beginPath(); g.roundRect(cx, y, cw, ch, 6); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#d4d4d8'; g.font = `600 15px ${FONT}`;
      g.fillText(fit(g, p.colour ?? '', cw + gap - 4), cx, y + ch + 26);
    });
    y += ch + 74;
  }

  // The pieces.
  rule(); y += 46;
  caps('The pieces', 17, '#f4f4f5', 4);
  y += 46;
  const left = H - 150 - y, each = Math.min(92, left / Math.max(1, look.pieces.length + (look.extras.length ? 1 : 0)));
  const label = (text: string) => {
    g.fillStyle = '#71717a'; g.font = `700 14px ${FONT}`; g.letterSpacing = '3px';
    g.fillText(text.toUpperCase(), x, y);
    g.letterSpacing = '0px';
  };
  for (const p of look.pieces) {
    label(p.slot);
    g.fillStyle = '#f4f4f5'; g.font = `600 28px ${FONT}`;
    g.fillText(fit(g, p.name, room), x, y + 34);
    const about = [p.colour, p.worn].filter(Boolean).join('  ·  ');
    if (about) { g.fillStyle = '#a1a1aa'; g.font = `400 20px ${FONT}`; g.fillText(fit(g, about, room), x, y + 62); }
    y += each;
  }
  if (look.extras.length) {
    label('With');
    g.fillStyle = '#d4d4d8'; g.font = `italic 400 24px ${SERIF}`;
    wrap(g, look.extras.join(', '), x, y + 34, room, 30, 2);
  }

  // The mark at the foot of the column.
  g.fillStyle = '#f4f4f5'; g.font = `800 34px ${FONT}`; g.letterSpacing = '6px'; g.textAlign = 'right';
  g.fillText('ARA', W - M, H - M);
  g.textAlign = 'left'; g.letterSpacing = '0px';

  const dialog = $<HTMLDialogElement>('#poster-dialog');
  const img = el('img', { src: c.toDataURL('image/png'), alt: `Fit check: ${look.title}` });
  const save = el('a', { className: 'pill solid', textContent: 'Save image', href: img.src, download: `${look.file}-fit-check.png` });
  const close = el('button', { className: 'pill', textContent: 'Close' });
  close.addEventListener('click', () => dialog.close());
  dialog.replaceChildren(img, el('div', { className: 'poster-actions' }, save, close));
  dialog.showModal();
}

/** Writes `text` over as many lines as it needs (at most `lines`), and returns the last line's baseline. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number, lines = 9): number {
  let line = '', n = 1;
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line && n < lines) { g.fillText(line, x, y); line = w; y += lh; n++; } else line = t;
  }
  g.fillText(fit(g, line, max), x, y);
  return y;
}

/** `text`, cut short with an ellipsis if it is wider than `max`. */
function fit(g: CanvasRenderingContext2D, text: string, max: number): string {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
