/**
 * Picture mode: one to three saved looks together in one of Ara Style's sets, sitting on its furniture where there are
 * seats for them and standing beside it or behind it where there aren't, and the picture taken at full size.
 *
 * The models are the user's saved looks (one at least; each at most once). The first models in the list take the
 * arrangement's seats; the rest stand. Each model has a pose: a seated one on a seat, a standing one on its feet. The
 * arrangements on offer are the set's: every piece of furniture with chair-height seats, with as many seated as it
 * has room for and fewer, the rest standing beside it or behind it where a body fits. The camera faces the
 * furniture; the view turns it, raises it and moves it in. The choices are kept for next time.
 */
import { $, el } from '../app/ui/dom';
import { count } from '../core/usage';
import type { Engine } from '../app/engine';
import type { AssetLibrary } from '../core/assets';
import type { SetId } from '../studio/catalog';
import { savedLooks, type SavedLook } from './saved';
import { SIZES, type Size } from './capture';
import type { Arrangement } from './group';
import type { Model, PictureStage, View } from './picture-scene';

const MAX = 3;
const SEATED: [string, string][] = [['sit_upright', 'Upright'], ['sit_idle', 'Relaxed'], ['sit_legs_crossed', 'Legs crossed'], ['sit_legs_aside', 'Legs to one side'], ['sit_lean_in', 'Leaning in'], ['sit_at_ease', 'At ease']];
const STANDING: [string, string][] = [['pose_contrapposto', 'Contrapposto'], ['pose_hand_on_hip', 'Hand on hip'], ['pose_over_shoulder', 'Over the shoulder'], ['idle', 'At ease']];
/** Poses the models take until the user picks: a different one each, so a group doesn't look cloned. */
const SEATED_START = ['sit_legs_crossed', 'sit_upright', 'sit_legs_aside'], STANDING_START = ['pose_contrapposto', 'pose_hand_on_hip', 'idle'];

interface Kept { looks: string[]; poses: Record<string, string>; set: SetId; arrangement?: string; size: string; view: View }
const KEY = 'ara.style.picture';
const DEFAULT: Kept = { looks: [], poses: {}, set: 'portrait' as SetId, size: '16x9', view: { turn: 0, height: 8, zoom: 1 } };

export interface PictureHost { lib: AssetLibrary; engine: Engine; whenIdle: () => Promise<void> }

export function pictureMode(host: PictureHost) {
  const kept: Kept = (() => { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEFAULT }; } })();
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* storage unavailable */ } };

  const canvas = el('canvas', { className: 'pic-canvas' });
  const note = el('div', { className: 'pic-note' });
  const busy = el('div', { className: 'pic-busy', hidden: true }, el('span', { className: 'spin' }), el('span', { className: 'pic-busy-text' }));
  const viewBar = el('div', { className: 'seg pic-view', role: 'group', ariaLabel: 'View' });
  const frame = el('div', { className: 'pic-frame' }, canvas, note);
  const stageBox = el('div', { className: 'pic-stage' }, frame, viewBar, busy);
  const panel = el('div', { className: 'pic-panel' });
  const dialog = el('dialog', { className: 'picture', ariaLabel: 'Picture mode' }, stageBox, panel);
  document.body.append(dialog);

  let stage: PictureStage | undefined, sets: { id: SetId; name: string }[] = [];
  let actors: Awaited<ReturnType<PictureStage['cast']>> = [], options: Arrangement[] = [], project: ReturnType<PictureStage['project']> | undefined;
  /** Each change waits for the one before; a newer one makes an older one's result moot, and does what it was to do. */
  let turn = 0, chain = Promise.resolve();
  const pending = { cast: false, set: false };

  const looks = () => { const all = savedLooks(); return kept.looks.map((id) => all.find((l) => l.id === id)).filter((l): l is SavedLook => !!l); };
  const size = (): Size => SIZES.find((s) => s.id === kept.size) ?? SIZES[3];
  const arrangement = () => options.find((a) => a.id === kept.arrangement) ?? options[0];
  const poseOf = (look: SavedLook, i: number, seated: boolean) => {
    const p = kept.poses[look.id], list = seated ? SEATED : STANDING;
    const seats = arrangement()?.seated ?? 0;
    return p && list.some(([id]) => id === p) ? p : seated ? SEATED_START[i % 3] : STANDING_START[(i - seats) % 3];
  };
  const models = (): Model[] => { const a = arrangement(); return looks().map((look, i) => ({ look, pose: poseOf(look, i, !!a && i < a.seated) })); };

  /** Sizes the preview to the picture's shape inside the stage, at the screen's resolution. */
  const fit = () => {
    const s = size(), box = stageBox.getBoundingClientRect(), room = { w: box.width - 32, h: box.height - 84 };
    const scale = Math.min(room.w / s.w, room.h / s.h), w = Math.max(64, Math.floor(s.w * scale)), h = Math.max(64, Math.floor(s.h * scale));
    frame.style.width = `${w}px`; frame.style.height = `${h}px`;
    const dpr = Math.min(2, devicePixelRatio || 1);
    stage?.scene.resize(Math.round(w * dpr), Math.round(h * dpr));
  };
  const draw = () => { if (stage && project) stage.draw(project); };

  /** Builds what changed (the models, the set's arrangements) and draws the picture again. */
  const update = (asked: { cast?: boolean; set?: boolean } = {}) => {
    const mine = ++turn;
    pending.cast ||= !!asked.cast; pending.set ||= !!asked.set;
    chain = chain.then(async () => {
      if (mine !== turn) return;
      const what = { ...pending };
      pending.cast = pending.set = false;
      const chosen = looks();
      note.textContent = chosen.length ? '' : 'Choose up to three saved looks to pose them here.';
      note.hidden = !!chosen.length;
      if (!stage) {
        show('Setting up the picture mode…');
        const m = await import('./picture-scene');
        stage = new m.PictureStage(canvas, host.lib, host.engine); sets = m.pictureSets();
        // A set kept from before that Ara Style no longer offers gives way to its first.
        if (!sets.some((s) => s.id === kept.set) && sets.length) { kept.set = sets[0].id; kept.arrangement = undefined; remember(); }
        stage.scene.onSetReady = draw; void stage.marked.then(draw); fit(); what.cast = what.set = true;
      }
      if (what.cast || what.set || !options.length) options = stage.arrangements(kept.set, Math.max(1, chosen.length));
      // The models, in the chosen order (each model's actor goes with its place).
      if (what.cast || actors.length !== chosen.length) {
        await host.whenIdle();
        actors = await stage.cast(chosen, show);
      }
      renderPanel();
      const a = arrangement();
      if (!a || !chosen.length) { project = undefined; hide(); stage.scene.render(emptyProject(kept.set), 0); return; }
      project = stage.project(kept.set, a, models(), actors, kept.view);
      await stage.stage(project, actors);
      if (mine === turn) { draw(); hide(); renderPanel(); }
    }).catch((e) => { hide(); note.hidden = false; note.textContent = (e as Error).message; console.error(e); });
  };
  const emptyProject = (set: SetId) => { const p = stage!.project(set, { id: '', label: '', seated: 0, places: [], piece: { seats: [], yaw: 0, x: 0, z: 0, label: '' } }, [], [], kept.view); return p; };
  const show = (text: string) => { busy.hidden = false; busy.querySelector('.pic-busy-text')!.textContent = text; };
  const hide = () => { busy.hidden = true; };

  const section = (title: string, hint: string, ...kids: Node[]) => el('section', { className: 'pic-sec' }, el('div', { className: 'gtitle' }, el('b', { textContent: title }), el('span', { className: 'muted', textContent: hint })), ...kids);
  const button = (label: string, on: boolean, go: () => void, extra = '') => { const b = el('button', { className: `opt${on ? ' on' : ''}${extra}`, textContent: label }); b.addEventListener('click', go); return b; };

  function renderPanel() {
    const all = savedLooks(), chosen = looks(), a = arrangement();
    // The saved looks to choose from.
    const grid = el('div', { className: 'pic-looks' });
    if (!all.length) grid.append(el('p', { className: 'muted', textContent: 'No saved looks yet. Save a look (Save look, at the top) and it appears here.' }));
    for (const look of all) {
      const on = kept.looks.includes(look.id), full = !on && kept.looks.length >= MAX;
      const b = el('button', { className: `pic-look${on ? ' on' : ''}`, title: full ? 'Three models at most' : look.name, disabled: full },
        look.picture ? el('img', { src: look.picture, alt: '' }) : el('span', { className: 'pic-look-blank' }), el('span', { textContent: look.name }));
      b.addEventListener('click', () => {
        kept.looks = on ? kept.looks.filter((id) => id !== look.id) : [...kept.looks, look.id];
        remember(); update({ cast: true });
      });
      grid.append(b);
    }
    // The chosen models in order: the first ones sit. Each with its pose.
    const list = el('div', { className: 'pic-cast' });
    chosen.forEach((look, i) => {
      const seated = !!a && i < a.seated, poses = seated ? SEATED : STANDING, pose = poseOf(look, i, seated);
      const select = el('select', { className: 'pic-pose', ariaLabel: `${look.name}'s pose` }, ...poses.map(([id, name]) => el('option', { value: id, textContent: name, selected: id === pose })));
      select.addEventListener('change', () => { kept.poses[look.id] = select.value; remember(); update(); });
      const move = (d: number, label: string, text: string) => {
        const b = el('button', { className: 'pic-move', textContent: text, ariaLabel: label, title: label, disabled: i + d < 0 || i + d >= chosen.length });
        b.addEventListener('click', () => { const ids = chosen.map((l) => l.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; kept.looks = ids; remember(); update({ cast: true }); });
        return b;
      };
      list.append(el('div', { className: 'pic-model' },
        look.picture ? el('img', { src: look.picture, alt: '' }) : el('span', { className: 'pic-look-blank' }),
        el('div', { className: 'pic-model-text' }, el('b', { textContent: look.name }), el('span', { className: 'muted', textContent: seated ? 'Sits' : 'Stands' })),
        select, move(-1, 'Move up (sits sooner)', '↑'), move(1, 'Move down', '↓')));
    });
    // The set, then its arrangements for this many models.
    const setSelect = el('select', { className: 'pic-select', ariaLabel: 'Set' });
    setSelect.append(...sets.map((s) => el('option', { value: s.id, textContent: s.name, selected: s.id === kept.set })));
    setSelect.addEventListener('change', () => { kept.set = setSelect.value as SetId; kept.arrangement = undefined; remember(); update({ set: true }); });
    const ways = el('div', { className: 'pic-ways' }, ...options.map((o) => button(o.label, o === a, () => { kept.arrangement = o.id; remember(); update(); })));
    if (!options.length) ways.append(el('p', { className: 'muted', textContent: 'This set has no seats for a picture. Choose another.' }));
    // The size, and the picture.
    const sizes = el('div', { className: 'seg pic-sizes', role: 'group', ariaLabel: 'Size' }, ...SIZES.map((s) => { const b = el('button', { className: s === size() ? 'on' : '', textContent: s.label, title: s.about }); b.addEventListener('click', () => { kept.size = s.id; remember(); fit(); renderPanel(); draw(); }); return b; }));
    const take = el('button', { className: 'pill solid pic-take', textContent: 'Take the picture', disabled: !project });
    take.addEventListener('click', takePicture);
    const close = el('button', { className: 'pic-close', textContent: '×', ariaLabel: 'Close the picture mode' });
    close.addEventListener('click', () => dialog.close());
    panel.replaceChildren(
      el('div', { className: 'pic-head' }, el('span', { className: 'kicker', textContent: 'Picture mode' }), close),
      section('Models', `${chosen.length} of ${MAX}`, grid),
      ...(chosen.length ? [section('Places and poses', 'The first ones sit', list)] : []),
      section('Set', '', setSelect),
      section('Arrangement', a ? (a.seated ? `${a.seated} seated` : 'Everyone standing') : '', ways),
      section('Picture', `${size().w * 2} × ${size().h * 2}`, sizes, take),
    );
  }

  /** Turn, height and distance: small steps, kept. Moving in stops while everyone is still whole in the frame. */
  const views: [string, string, (v: View) => void][] = [
    ['↺ Turn', 'Turn left', (v) => { v.turn -= 12; }], ['Turn ↻', 'Turn right', (v) => { v.turn += 12; }],
    ['Higher', 'Look from higher', (v) => { v.height = Math.min(40, v.height + 6); }], ['Lower', 'Look from lower', (v) => { v.height = Math.max(-10, v.height - 6); }],
    ['Closer', 'Move in', (v) => { v.zoom = Math.max(0.92, +(v.zoom - 0.1).toFixed(2)); }], ['Further', 'Move out', (v) => { v.zoom = Math.min(2, +(v.zoom + 0.1).toFixed(2)); }],
    ['Reset', 'Face the furniture again', (v) => { Object.assign(v, DEFAULT.view); }],
  ];
  for (const [text, label, go] of views) {
    const b = el('button', { textContent: text, title: label, ariaLabel: label });
    b.addEventListener('click', () => { go(kept.view); remember(); update(); });
    viewBar.append(b);
  }

  async function takePicture() {
    if (!stage || !project) return;
    const s = size();
    flash();
    show('Taking the picture…');
    try {
      await chain;
      const blob = await stage.picture(project, s.w * 2, s.h * 2), url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: `ara-picture-${looks().map((l) => l.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-')}-${s.id}.png` });
      a.click();
      count('style.capture', `picture:${looks().length}:${s.id}`);
      hide();
      await print(url);
      URL.revokeObjectURL(url);
    } catch (e) {
      count('style.capture-failed', 'picture');
      throw e;
    } finally { hide(); }
  }
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** The camera's flash over the picture. */
  function flash() {
    const f = el('div', { className: 'pic-flash' });
    frame.append(f);
    f.animate([{ opacity: 0 }, { opacity: still() ? 0.35 : 0.9, offset: 0.18 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }).finished.then(() => f.remove(), () => f.remove());
  }
  /**
   * The picture taken: it settles into a white frame over the stage, then drifts down into the stage's corner, turning
   * a little, holds there a moment and fades away.
   */
  async function print(url: string) {
    const box = stageBox.getBoundingClientRect(), from = frame.getBoundingClientRect();
    const card = el('div', { className: 'pic-print' }, el('img', { src: url, alt: 'The picture taken' }));
    Object.assign(card.style, { left: `${from.left - box.left}px`, top: `${from.top - box.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    stageBox.append(card);
    await (card.querySelector('img') as HTMLImageElement).decode().catch(() => {});
    const scale = Math.min(0.3, 220 / from.width), dx = box.right - 24 - (from.left + from.width * (1 + scale) / 2), dy = box.bottom - 80 - (from.top + from.height * (1 + scale) / 2);
    const end = `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-4deg)`;
    const moves = still()
      ? [[{ opacity: 0 }, { opacity: 1 }], [{ opacity: 1 }, { opacity: 1 }], [{ opacity: 1 }, { opacity: 0 }]]
      : [[{ transform: 'scale(1)', opacity: 0.4 }, { transform: 'scale(0.94) rotate(-1deg)', opacity: 1 }],
        [{ transform: 'scale(0.94) rotate(-1deg)' }, { transform: end }],
        [{ transform: end, opacity: 1 }, { transform: `${end} translateY(30px)`, opacity: 0 }]];
    const timing = [{ duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }, { duration: 760, easing: 'cubic-bezier(.65,0,.25,1)', delay: 160 }, { duration: 420, easing: 'ease-in', delay: 1500 }];
    try { for (let i = 0; i < 3; i++) await card.animate(moves[i] as Keyframe[], { ...timing[i], fill: 'forwards' }).finished; }
    finally { card.remove(); }
  }

  addEventListener('resize', () => { if (dialog.open) { fit(); draw(); } });
  return {
    open() {
      // Saved looks removed since are let go.
      const ids = new Set(savedLooks().map((l) => l.id)); kept.looks = kept.looks.filter((id) => ids.has(id)).slice(0, MAX);
      dialog.showModal(); renderPanel(); fit(); update({ cast: true });
    },
  };
}

export const openPicture = (host: PictureHost) => { const mode = pictureMode(host); $('#picture').addEventListener('click', () => mode.open()); };
