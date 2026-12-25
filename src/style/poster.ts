/**
 * Fit check: the look as a poster to save and share. The character as the viewer shows it now (set, pose, angle),
 * with the look's name, its pieces and their colours, and the Ara mark.
 */
import type { Viewer } from '../app/viewer';
import { $, el } from '../app/ui/dom';
import type { Look, Piece } from './looks';

const W = 1080, H = 1350;

export function fitCheck(viewer: Viewer, look: Look | undefined, pieces: Piece[], asIs: boolean) {
  const src = viewer.canvasElement, rect = viewer.characterRect(0.18);
  const c = el('canvas', { width: W, height: H }), g = c.getContext('2d')!;
  // Under the transparent set, a dark ground.
  g.fillStyle = '#17171b'; g.fillRect(0, 0, W, H);
  // The character fills the poster's height, centred on it (cropped from the live view).
  if (rect) {
    const s = Math.min((H * 0.86) / rect.h, (W * 1.4) / rect.w), cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    const sw = W / s, sh = H / s;
    g.drawImage(src, cx - sw / 2, cy - sh / 2 + sh * 0.04, sw, sh, 0, 0, W, H);
  } else g.drawImage(src, 0, 0, W, H);
  const shade = g.createLinearGradient(0, H * 0.62, 0, H);
  shade.addColorStop(0, 'rgba(9,9,11,0)'); shade.addColorStop(1, 'rgba(9,9,11,0.72)');
  g.fillStyle = shade; g.fillRect(0, 0, W, H);
  const top = g.createLinearGradient(0, 0, 0, H * 0.3);
  top.addColorStop(0, 'rgba(9,9,11,0.55)'); top.addColorStop(1, 'rgba(9,9,11,0)');
  g.fillStyle = top; g.fillRect(0, 0, W, H * 0.3);

  const font = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillStyle = '#f4f4f5';
  g.font = `700 26px ${font}`;
  g.letterSpacing = '5px';
  g.fillText(`ARA STYLE${look ? `  ·  ${look.id}` : ''}`.toUpperCase(), 64, 92);
  g.letterSpacing = '-2px';
  g.font = `800 92px ${font}`;
  const title = look ? (asIs ? look.name : `${look.name}, my way`) : 'My look';
  wrap(g, title, 64, 196, W - 128, 96);
  g.letterSpacing = '0px';
  let y = H - 64 - pieces.length * 52;
  g.font = `600 30px ${font}`;
  for (const p of pieces) {
    g.fillStyle = p.hex ?? '#888';
    g.fillRect(64, y - 24, 28, 28);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.strokeRect(64, y - 24, 28, 28);
    g.fillStyle = '#f4f4f5';
    g.fillText(`${p.name}${p.colour ? `  ·  ${p.colour}` : ''}`, 112, y);
    y += 52;
  }
  g.font = `800 34px ${font}`;
  g.letterSpacing = '6px';
  g.textAlign = 'right';
  g.fillText('ARA', W - 64, H - 64);
  g.textAlign = 'left';
  g.letterSpacing = '0px';

  const dialog = $<HTMLDialogElement>('#poster-dialog');
  const img = el('img', { src: c.toDataURL('image/png'), alt: `Fit check: ${title}` });
  const save = el('a', { className: 'pill solid', textContent: 'Save image', href: img.src, download: `${(look?.id ?? 'look').toLowerCase()}-fit-check.png` });
  const close = el('button', { className: 'pill', textContent: 'Close' });
  close.addEventListener('click', () => dialog.close());
  dialog.replaceChildren(img, el('div', { className: 'poster-actions' }, save, close));
  dialog.showModal();
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  g.fillText(line, x, y);
}
