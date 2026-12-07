/**
 * Props in the lesson's room (Preferences, under The room): add one, such as a Christmas tree, choose where it
 * stands from the spots that are clear of the desks, the board and the people, or take it away.
 */
import { MAX_SCENE_PROPS, SCENE_PROP_KINDS, SCENE_PROP_LABELS, SCENE_PROP_RADIUS, scenePropId, type ScenePropKind } from '../studio/scene-props';
import { propSpots } from '../studio/prop-spots';
import type { StudioProject } from '../studio/project';
import { boardSideSpots, type Lesson } from './lesson';

interface Host { lesson(): Lesson; project(): StudioProject | undefined; changed(): void }

export function setupLessonProps(host: Host) {
  const list = document.getElementById('lesson-props')!, add = document.getElementById('add-lesson-prop') as HTMLSelectElement;
  /** The scene the spots are worked out in: the lesson's set and people, with its other props. */
  const scene = () => { const lesson = host.lesson();return { template: lesson.set, props: lesson.props, actors: host.project()?.actors ?? [] }; };
  /** The clear spots for a prop, those beside the board (in the lesson's shots) first. */
  const spotsFor = (kind: ScenePropKind, ignore?: string) => propSpots(scene(), kind, ignore, boardSideSpots(host.lesson(), SCENE_PROP_RADIUS[kind]));

  add.addEventListener('change', () => {
    const kind = add.value as ScenePropKind;add.value = '';
    const lesson = host.lesson(), props = lesson.props ?? [];
    if (!kind || props.length >= MAX_SCENE_PROPS) return;
    const spot = spotsFor(kind)[0];
    if (!spot) { render('There’s no clear spot left in this room.');return; }
    lesson.props = [...props, { id: scenePropId(props), kind, x: spot.x, z: spot.z, yaw: 0 }];
    host.changed();render();
  });

  function render(note = '') {
    const lesson = host.lesson(), props = lesson.props ?? [];
    add.replaceChildren(new Option(props.length >= MAX_SCENE_PROPS ? `Up to ${MAX_SCENE_PROPS} props` : '＋ Add a prop', ''), ...SCENE_PROP_KINDS.map((k) => new Option(SCENE_PROP_LABELS[k], k)));
    add.disabled = props.length >= MAX_SCENE_PROPS;
    list.replaceChildren(...props.map((prop) => {
      const row = document.createElement('div');row.className = 'lesson-prop';
      const same = props.filter((p) => p.kind === prop.kind);
      const name = document.createElement('span');name.textContent = SCENE_PROP_LABELS[prop.kind] + (same.length > 1 ? ` ${same.indexOf(prop) + 1}` : '');
      const where = document.createElement('select');where.setAttribute('aria-label', `Where the ${name.textContent.toLowerCase()} stands`);
      const spots = spotsFor(prop.kind, prop.id), here = spots.find((s) => Math.abs(s.x - prop.x) < 0.05 && Math.abs(s.z - prop.z) < 0.05);
      where.replaceChildren(...(here ? [] : [new Option('Where the lesson file puts it', '')]), ...spots.map((s) => new Option(s.label, s.id)));
      where.value = here?.id ?? '';
      where.addEventListener('change', () => {
        const s = spots.find((x) => x.id === where.value);if (!s) return;
        prop.x = s.x;prop.z = s.z;host.changed();render();
      });
      const remove = document.createElement('button');remove.type = 'button';remove.className = 'link';remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove the ${name.textContent.toLowerCase()}`);
      remove.addEventListener('click', () => { lesson.props = props.filter((p) => p !== prop);if (!lesson.props.length) delete lesson.props;host.changed();render(); });
      row.append(name, where, remove);
      return row;
    }));
    const hint = document.getElementById('props-note')!;hint.textContent = note;hint.hidden = !note;
  }
  /** After the room changes, props that no longer stand clear move to a clear spot. */
  function fit() {
    const lesson = host.lesson();
    for (const prop of lesson.props ?? []) {
      const spots = spotsFor(prop.kind, prop.id);
      if (spots.some((s) => Math.abs(s.x - prop.x) < 0.05 && Math.abs(s.z - prop.z) < 0.05) || !spots[0]) continue;
      prop.x = spots[0].x;prop.z = spots[0].z;
    }
  }
  return { render, fit };
}
