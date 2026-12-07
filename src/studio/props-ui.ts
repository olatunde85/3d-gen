/**
 * The set's props in Studio's set panel: add one (it's placed somewhere clear of the cast and the set's furniture),
 * move it with X, Z and Turn, or remove it. Each edit is an ordinary film edit (undo brings it back).
 */
import './props-ui.css';
import { MAX_SCENE_PROPS, SCENE_PROP_KINDS, SCENE_PROP_LABELS, SCENE_PROP_RADIUS, scenePropId, type SceneProp, type ScenePropKind } from './scene-props';
import { sceneMap } from './spatial-maps';
import type { StudioProject } from './project';

interface PropsUIHost {
  project(): StudioProject;
  edit(change: (p: StudioProject) => void): unknown;
  canEdit(): boolean;
}

/** A clear spot for a new prop: towards the back of the set, away from the cast, other props and the set's obstacles. */
export function freeSpot(project: StudioProject, kind: ScenePropKind): { x: number; z: number } {
  const map = sceneMap(project), r = SCENE_PROP_RADIUS[kind];
  const [bx0, bz0, bx1, bz1] = map.bounds;
  const clear = (x: number, z: number) =>
    x - r > bx0 + 0.2 && x + r < bx1 - 0.2 && z - r > bz0 + 0.2 && z + r < bz1 - 0.2 &&
    project.actors.every((a) => Math.hypot(a.x - x, a.z - z) > r + 0.9) &&
    map.obstacles.every((o) => o.bottom > 1.8 || x + r < o.bounds[0] || x - r > o.bounds[2] || z + r < o.bounds[1] || z - r > o.bounds[3]);
  // Back corners first (a tree belongs by a wall), then the sides, then anywhere on a grid, nearest the middle first.
  const w = Math.min(6, (bx1 - bx0) / 2 - r - 0.4), d = Math.min(5, (bz1 - bz0) / 2 - r - 0.4);
  const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
  const tries: [number, number][] = [[cx + w * 0.75, cz - d * 0.8], [cx - w * 0.75, cz - d * 0.8], [cx + w * 0.85, cz - d * 0.3], [cx - w * 0.85, cz - d * 0.3], [cx + w * 0.5, cz - d * 0.9], [cx - w * 0.5, cz - d * 0.9]];
  for (let ring = 1; ring <= 12; ring++) for (let i = -ring; i <= ring; i++) for (const [dx, dz] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) tries.push([cx + dx * 0.5, cz + dz * 0.5]);
  for (const [x, z] of tries) if (clear(x, z)) return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
  return { x: 2, z: -2 };
}

export function setupPropsUI(host: PropsUIHost) {
  const root = document.createElement('div');
  root.className = 'set-props';root.id = 'set-props';
  const head = document.createElement('div');head.className = 'set-props-head';
  const title = document.createElement('span');title.textContent = 'Props in the set';
  const add = document.createElement('select');add.id = 'add-prop';add.setAttribute('aria-label', 'Add a prop to the set');
  add.title = 'Stand a prop in the set for this whole scene';
  head.append(title, add);
  const list = document.createElement('div');list.className = 'set-props-list';
  root.append(head, list);
  document.querySelector('.set-files')?.after(root);

  add.addEventListener('change', () => {
    const kind = add.value as ScenePropKind;add.value = '';
    if (!kind || !host.canEdit()) return;
    void host.edit((p) => {
      const props = p.props ?? [];
      if (props.length >= MAX_SCENE_PROPS) return;
      p.props = [...props, { id: scenePropId(props), kind, ...freeSpot(p, kind), yaw: 0 }];
    });
  });
  const change = (id: string, set: (prop: SceneProp) => void) => void host.edit((p) => { const prop = p.props?.find((x) => x.id === id);if (prop) set(prop); });

  function render() {
    const project = host.project(), props = project.props ?? [];
    add.replaceChildren(new Option(props.length >= MAX_SCENE_PROPS ? `Up to ${MAX_SCENE_PROPS} props` : '+ Add a prop…', ''), ...SCENE_PROP_KINDS.map((k) => new Option(SCENE_PROP_LABELS[k], k)));
    add.disabled = props.length >= MAX_SCENE_PROPS || !host.canEdit();
    // Inputs being typed in keep their value until they change.
    const typing = list.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
    list.replaceChildren(...props.map((prop, i) => {
      const row = document.createElement('div');row.className = 'set-prop';
      const name = document.createElement('strong');name.textContent = `${SCENE_PROP_LABELS[prop.kind]}${props.filter((p) => p.kind === prop.kind).length > 1 ? ` ${props.filter((p) => p.kind === prop.kind).indexOf(prop) + 1}` : ''}`;
      const field = (label: string, key: 'x' | 'z' | 'yaw', min: number, max: number, step: number, hint: string) => {
        const wrap = document.createElement('div'), l = document.createElement('label'), input = document.createElement('input');
        input.type = 'number';input.min = String(min);input.max = String(max);input.step = String(step);input.value = String(prop[key]);
        input.id = `prop-${i}-${key}`;input.dataset.key = `${prop.id}:${key}`;l.htmlFor = input.id;l.textContent = label;l.title = hint;
        input.addEventListener('change', () => { const v = Number(input.value);if (input.value === '' || !Number.isFinite(v)) { input.value = String(prop[key]);return; }change(prop.id, (x) => { x[key] = Math.max(min, Math.min(max, v)); }); });
        wrap.append(l, input);
        return wrap;
      };
      const coords = document.createElement('div');coords.className = 'set-prop-coords';
      coords.append(field('X', 'x', -200, 200, 0.1, 'X position in metres'), field('Z', 'z', -200, 200, 0.1, 'Z position in metres'), field('Turn°', 'yaw', -180, 180, 15, 'Turn in degrees'));
      const remove = document.createElement('button');remove.className = 'text-button set-prop-remove';remove.textContent = 'Remove';remove.title = `Remove the ${SCENE_PROP_LABELS[prop.kind].toLowerCase()} from this scene`;
      remove.addEventListener('click', () => void host.edit((p) => { p.props = (p.props ?? []).filter((x) => x.id !== prop.id);if (!p.props.length) delete p.props; }));
      const top = document.createElement('div');top.className = 'set-prop-top';top.append(name, remove);
      row.append(top, coords);
      return row;
    }));
    if (typing) list.querySelector<HTMLInputElement>(`[data-key="${typing}"]`)?.focus();
    for (const el of root.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input,button')) el.disabled = !host.canEdit();
  }
  return { render };
}
