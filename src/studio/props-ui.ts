/**
 * The set's props in Studio's set panel: add one (it's placed somewhere clear of the cast and the set's furniture),
 * move it with X, Z and Turn, or remove it. Each edit is an ordinary film edit (undo brings it back).
 */
import './props-ui.css';
import { MAX_SCENE_PROPS, SCENE_PROP_KINDS, SCENE_PROP_LABELS, scenePropId, type SceneProp, type ScenePropKind } from './scene-props';
import { freeSpot } from './prop-spots';
import type { StudioProject } from './project';

interface PropsUIHost {
  project(): StudioProject;
  edit(change: (p: StudioProject) => void): unknown;
  canEdit(): boolean;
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
  (document.getElementById('set-weather') ?? document.getElementById('set-time') ?? document.getElementById('set-current'))?.after(root);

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
