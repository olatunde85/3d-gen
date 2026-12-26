/**
 * The runway: one to five saved looks walk the runway show one after another (out from the lit doorway, a pose at the
 * end, a turn, back), then all come out again and stand side by side at the runway's end. The show plays in the
 * dialog; Save video makes it an MP4 at full size. Each model has a walk and a pose; the order is the order they walk
 * in. The choices are kept for next time.
 */
import { $, el } from '../app/ui/dom';
import type { Engine } from '../app/engine';
import type { AssetLibrary } from '../core/assets';
import { savedLooks, type SavedLook } from './saved';
import type { StudioProject } from '../studio/project';
import type { RunwayStage, Walker } from './runway-scene';

const MAX = 5;
const WALKS: [string, string][] = [['model_walk', 'Catwalk'], ['walk_brisk', 'Brisk'], ['walk_relaxed', 'Relaxed'], ['walk_swagger', 'Swagger'], ['walk_hip_wiggle', 'Hip sway']];
const POSES: [string, string][] = [['pose_hands_on_hips', 'Hands on hips'], ['pose_hand_on_hip', 'Hand on hip'], ['stand_tall', 'Stand tall'], ['pose_contrapposto', 'Contrapposto'], ['pose_arms_folded', 'Arms folded']];
/** Poses the models take until the user picks: a different one each. */
const POSE_START = ['pose_hands_on_hips', 'pose_hand_on_hip', 'stand_tall', 'pose_contrapposto', 'pose_arms_folded'];
const FRAMES = [{ id: '16x9', label: '16:9', w: 1920, h: 1080, about: 'Widescreen' }, { id: '9x16', label: '9:16', w: 1080, h: 1920, about: 'Story or reel' }];

interface Kept { looks: string[]; walks: Record<string, string>; poses: Record<string, string>; frame: string }
const KEY = 'ara.style.runway';
const DEFAULT: Kept = { looks: [], walks: {}, poses: {}, frame: '16x9' };

export interface RunwayHost { lib: AssetLibrary; engine: Engine; whenIdle: () => Promise<void> }

export function runwayMode(host: RunwayHost) {
  const kept: Kept = (() => { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEFAULT }; } })();
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* storage unavailable */ } };

  const canvas = el('canvas', { className: 'pic-canvas' });
  const note = el('div', { className: 'pic-note' });
  const busy = el('div', { className: 'pic-busy', hidden: true }, el('span', { className: 'spin' }), el('span', { className: 'pic-busy-text' }));
  const frame = el('div', { className: 'pic-frame' }, canvas, note);
  const play = el('button', { className: 'run-play', textContent: '❚❚', ariaLabel: 'Pause', title: 'Pause' });
  const scrub = el('input', { className: 'run-scrub', type: 'range', min: '0', max: '1', step: '0.01', value: '0', ariaLabel: 'Time in the show' });
  const clock = el('span', { className: 'run-clock muted', textContent: '0:00' });
  const bar = el('div', { className: 'run-bar' }, play, scrub, clock);
  const stageBox = el('div', { className: 'pic-stage' }, frame, bar, busy);
  const panel = el('div', { className: 'pic-panel' });
  const dialog = el('dialog', { className: 'picture runway', ariaLabel: 'Runway' }, stageBox, panel);
  document.body.append(dialog);

  let stage: RunwayStage | undefined, project: StudioProject | undefined;
  let turn = 0, chain = Promise.resolve(), castAgain = false;
  let time = 0, playing = true, last = 0, raf = 0, filming: AbortController | undefined;

  const looks = () => { const all = savedLooks(); return kept.looks.map((id) => all.find((l) => l.id === id)).filter((l): l is SavedLook => !!l); };
  const size = () => FRAMES.find((f) => f.id === kept.frame) ?? FRAMES[0];
  const walkers = (): Walker[] => looks().map((look, i) => ({
    look,
    walk: WALKS.some(([id]) => id === kept.walks[look.id]) ? kept.walks[look.id] : 'model_walk',
    pose: POSES.some(([id]) => id === kept.poses[look.id]) ? kept.poses[look.id] : POSE_START[i % POSE_START.length],
  }));
  const length = () => (project ? project.shots.reduce((s, x) => s + x.duration, 0) : 0);
  const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  const fit = () => {
    const s = size(), box = stageBox.getBoundingClientRect(), room = { w: box.width - 32, h: box.height - 84 };
    const scale = Math.min(room.w / s.w, room.h / s.h), w = Math.max(64, Math.floor(s.w * scale)), h = Math.max(64, Math.floor(s.h * scale));
    frame.style.width = `${w}px`; frame.style.height = `${h}px`;
    const dpr = Math.min(2, devicePixelRatio || 1);
    stage?.scene.resize(Math.round(w * dpr), Math.round(h * dpr));
  };
  const draw = () => { if (stage && project && !filming) stage.draw(project, time); };
  /** Plays the show in the dialog, round and round. */
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (!dialog.open || !project) return;
    if (playing && !filming) { time += Math.min(0.1, (now - last) / 1000); if (time > length()) time = 0; }
    last = now;
    scrub.value = String(length() ? time / length() : 0); clock.textContent = `${mmss(time)} / ${mmss(length())}`;
    draw();
  };
  const setPlaying = (on: boolean) => { playing = on; play.textContent = on ? '❚❚' : '▶'; play.ariaLabel = play.title = on ? 'Pause' : 'Play'; };
  play.addEventListener('click', () => setPlaying(!playing));
  scrub.addEventListener('input', () => { time = Number(scrub.value) * length(); setPlaying(false); draw(); });

  /** Builds the models and the show again, then plays it from the start. */
  const update = (cast = false) => {
    const mine = ++turn; castAgain ||= cast;
    chain = chain.then(async () => {
      if (mine !== turn) return;
      const again = castAgain; castAgain = false;
      const chosen = walkers();
      note.textContent = 'Choose up to five saved looks to walk the runway.'; note.hidden = !!chosen.length;
      if (!stage) {
        show('Setting up the runway…');
        const m = await import('./runway-scene');
        stage = new m.RunwayStage(canvas, host.lib, host.engine);
        void stage.marked.then(draw); fit();
      }
      const m = await import('./runway-scene');
      if (!chosen.length) { project = undefined; hide(); stage.scene.render(m.showProject([]), 0); renderPanel(); return; }
      if (again || !project) await host.whenIdle();
      const actors = await stage.cast(chosen.map((w) => w.look), show);
      if (mine !== turn) return;
      project = m.showProject(chosen);
      await stage.stage(project, actors);
      time = 0; setPlaying(true);
      hide(); renderPanel(); draw();
    }).catch((e) => { hide(); note.hidden = false; note.textContent = (e as Error).message; console.error(e); });
  };
  const show = (text: string) => { busy.hidden = false; busy.querySelector('.pic-busy-text')!.textContent = text; };
  const hide = () => { busy.hidden = true; };

  const section = (title: string, hint: string, ...kids: Node[]) => el('section', { className: 'pic-sec' }, el('div', { className: 'gtitle' }, el('b', { textContent: title }), el('span', { className: 'muted', textContent: hint })), ...kids);

  function renderPanel() {
    const all = savedLooks(), chosen = walkers();
    const grid = el('div', { className: 'pic-looks' });
    if (!all.length) grid.append(el('p', { className: 'muted', textContent: 'No saved looks yet. Save a look (Save look, at the top) and it appears here.' }));
    for (const look of all) {
      const on = kept.looks.includes(look.id), full = !on && kept.looks.length >= MAX;
      const btn = el('button', { className: `pic-look${on ? ' on' : ''}`, title: full ? 'Five models at most' : look.name, disabled: full },
        look.picture ? el('img', { src: look.picture, alt: '' }) : el('span', { className: 'pic-look-blank' }), el('span', { textContent: look.name }));
      btn.addEventListener('click', () => { kept.looks = on ? kept.looks.filter((id) => id !== look.id) : [...kept.looks, look.id]; remember(); update(true); });
      grid.append(btn);
    }
    const list = el('div', { className: 'pic-cast' });
    chosen.forEach((w, i) => {
      const pick = (options: [string, string][], value: string, label: string, store: Record<string, string>) => {
        const s = el('select', { className: 'pic-pose', ariaLabel: `${w.look.name}'s ${label}` }, ...options.map(([id, name]) => el('option', { value: id, textContent: name, selected: id === value })));
        s.addEventListener('change', () => { store[w.look.id] = s.value; remember(); update(); });
        return s;
      };
      const move = (d: number, label: string, text: string) => {
        const btn = el('button', { className: 'pic-move', textContent: text, ariaLabel: label, title: label, disabled: i + d < 0 || i + d >= chosen.length });
        btn.addEventListener('click', () => { const ids = chosen.map((x) => x.look.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; kept.looks = ids; remember(); update(true); });
        return btn;
      };
      list.append(el('div', { className: 'pic-model run-model' },
        w.look.picture ? el('img', { src: w.look.picture, alt: '' }) : el('span', { className: 'pic-look-blank' }),
        el('div', { className: 'pic-model-text' }, el('b', { textContent: w.look.name }), el('span', { className: 'muted', textContent: `Walks ${['first', 'second', 'third', 'fourth', 'fifth'][i]}` })),
        el('div', { className: 'run-picks' }, pick(WALKS, w.walk, 'walk', kept.walks), pick(POSES, w.pose, 'pose', kept.poses)),
        move(-1, 'Walk sooner', '↑'), move(1, 'Walk later', '↓')));
    });
    const frames = el('div', { className: 'seg pic-sizes', role: 'group', ariaLabel: 'Frame' }, ...FRAMES.map((f) => {
      const btn = el('button', { className: f === size() ? 'on' : '', textContent: f.label, title: f.about });
      btn.addEventListener('click', () => { kept.frame = f.id; remember(); fit(); renderPanel(); draw(); });
      return btn;
    }));
    const save = el('button', { className: 'pill solid pic-take', textContent: filming ? 'Stop' : 'Save video', disabled: !project && !filming });
    save.addEventListener('click', () => (filming ? filming.abort() : saveVideo()));
    const close = el('button', { className: 'pic-close', textContent: '×', ariaLabel: 'Close the runway' });
    close.addEventListener('click', () => dialog.close());
    panel.replaceChildren(
      el('div', { className: 'pic-head' }, el('span', { className: 'kicker', textContent: 'Runway' }), close),
      section('Models', `${chosen.length} of ${MAX}`, grid),
      ...(chosen.length ? [section('Running order', 'Walk and pose for each', list)] : []),
      section('Video', project ? `${size().w} × ${size().h} · ${mmss(length())}` : `${size().w} × ${size().h}`, frames, save),
    );
  }

  async function saveVideo() {
    if (!stage || !project) return;
    await chain;
    const s = size(), controller = new AbortController();
    filming = controller; renderPanel();
    show('Making the video… 0%');
    try {
      const blob = await stage.film(project, s.w, s.h, controller.signal, (done, total) => show(`Making the video… ${Math.round((done / total) * 100)}%`));
      const url = URL.createObjectURL(blob);
      el('a', { href: url, download: `ara-runway-${looks().map((l) => l.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-')}-${s.id}.mp4` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      if (!controller.signal.aborted) { note.hidden = false; note.textContent = (e as Error).message; }
    } finally { filming = undefined; hide(); fit(); renderPanel(); draw(); }
  }

  addEventListener('resize', () => { if (dialog.open) { fit(); draw(); } });
  // For tests (as Studio's #demo): the stage and the show.
  if (new URLSearchParams(location.hash.slice(1)).has('demo')) Object.assign(window, { runway: { get stage() { return stage; }, get project() { return project; } } });
  dialog.addEventListener('close', () => { filming?.abort(); cancelAnimationFrame(raf); });
  return {
    open() {
      const ids = new Set(savedLooks().map((l) => l.id)); kept.looks = kept.looks.filter((id) => ids.has(id)).slice(0, MAX);
      dialog.showModal(); renderPanel(); fit(); update(true);
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    },
  };
}

export const openRunway = (host: RunwayHost) => { const mode = runwayMode(host); $('#runway').addEventListener('click', () => mode.open()); };
