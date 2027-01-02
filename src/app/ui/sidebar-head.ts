import { HEAD_AREAS, type HeadAreaId, type HeadVariant } from '../../core/packs/format';
import { headChoicesFor, headDesign, headShapeValue, packHead, packHeads, setHeadShape, type LoadedHead } from '../../core/packs/heads';
import { onPacksChange } from '../../core/packs/registry';
import { openPacks } from '../packs/dialog';
import { loadLantern } from '../packs/lantern';
import type { Ctx } from './context';
import { sliderControl } from './controls';
import { el } from './dom';

/** The requested style stays selected when the body changes, even if only one variant exists. */
export function packHeadPanel({ store }: Ctx) {
  const box = el('div', { id: 'head-styles' });
  const shapes = el('div', { id: 'head-shapes' });
  const select = el('select', { id: 'head-style' });
  const row = el('label', { className: 'ctl wide' }, el('span', { textContent: 'Head style' }), select);
  const hint = el('div', { className: 'hint', role: 'status' });
  const clear = el('button', { type: 'button', textContent: 'Use Human' });
  const add = el('button', { id: 'head-import', type: 'button', textContent: 'Import head style…' });
  const lantern = el('button', { id: 'head-lantern', type: 'button', textContent: 'Try an example head style' });
  const status = el('div', { className: 'hint', role: 'status' });
  // A style's own choices: its hair cuts, face styles and the colours of its painted areas.
  const pick = (id: string, label: string) => {
    const input = el('select', { id });
    return { input, row: el('label', { className: 'ctl wide' }, el('span', { textContent: label }), input) };
  };
  const cut = pick('head-hair', 'Hair cut'), face = pick('head-face', 'Face style');
  const labels: Record<HeadAreaId, string> = { hair: 'Hair colour', skin: 'Skin tone', eyes: 'Eye colour' };
  const paints = HEAD_AREAS.map((area) => {
    const input = el('input', { type: 'color', id: `head-color-${area}` });
    // On release: each colour repaints the style's texture.
    input.addEventListener('change', () => store.set({ headColors: { ...store.params.headColors, [area]: input.value } }));
    return { area, input, row: el('label', { className: 'ctl wide' }, el('span', { textContent: labels[area] }), input) };
  });
  const painted = el('button', { id: 'head-painted', type: 'button', textContent: 'Use painted colours' });
  const choices = el('div', { id: 'head-choices' }, cut.row, face.row, ...paints.map((p) => p.row), painted);
  box.append(row, choices, hint, clear, el('div', { className: 'head-actions' }, add, lantern), status);
  const choose = (id?: string) => store.set({ headStyle: id, headShapes: undefined, headHair: undefined, headFace: undefined, headColors: undefined });
  cut.input.addEventListener('change', () => store.set({ headHair: cut.input.value }));
  face.input.addEventListener('change', () => store.set({ headFace: face.input.value }));
  painted.addEventListener('click', () => store.set({ headColors: undefined }));
  const fill = (select: HTMLSelectElement, list: readonly { id: string; name: string }[], value?: string) => {
    const ids = list.map((c) => c.id).join('\n');
    if (select.dataset.ids !== ids) {
      select.replaceChildren(...list.map((c) => new Option(c.name, c.id)));
      select.dataset.ids = ids;
    }
    select.value = value ?? '';
    return list.length > 1;
  };
  const showChoices = (body: 'male' | 'female') => {
    const design = active && headDesign(active, body, store.params);
    cut.row.hidden = !design || !fill(cut.input, headChoicesFor(active!.head.hair, body), design.hair?.id);
    face.row.hidden = !design || !fill(face.input, headChoicesFor(active!.head.faces, body), design.face?.id);
    for (const { area, input, row: line } of paints) {
      const own = design?.variant.areas?.[area]?.color;
      line.hidden = !own;
      if (own) input.value = design!.colors[area] ?? own;
    }
    painted.hidden = !design || !Object.keys(design.colors).length;
    choices.hidden = cut.row.hidden && face.row.hidden && paints.every((p) => p.row.hidden);
  };
  select.addEventListener('change', () => choose(select.value || undefined));
  clear.addEventListener('click', () => choose());

  add.addEventListener('click', () => openPacks());
  lantern.addEventListener('click', async () => {
    const before = store.params;
    lantern.disabled = true;
    status.textContent = 'Loading Lantern…';
    try {
      const id = await loadLantern();
      // Keep a new preset or a saved Lantern character's adjustments intact.
      if (store.params === before && before.headStyle !== id) choose(id);
      status.textContent = store.params.headStyle === id ? '' : 'Lantern is ready. Choose Dawn under Head style.';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Could not load Lantern. Try again.';
    } finally {
      lantern.disabled = false;
    }
  });

  // Reuse the current rows while dragging. Discard old ones on a style, body or pack change.
  let styles = packHeads(), active: LoadedHead | undefined;
  let variant: HeadVariant | undefined;
  let sliders: ReturnType<typeof sliderControl>[] = [];
  const showShapes = (next: HeadVariant | undefined) => {
    if (next === variant) {
      for (const s of sliders) s.show();
      return;
    }
    variant = next;
    const controls = variant?.shapes ?? [];
    sliders = controls.map((shape) => sliderControl(
      shape.name, () => headShapeValue(shape, store.params.headShapes),
      (value) => store.set({ headShapes: setHeadShape(controls, store.params.headShapes, shape.id, value) }),
      shape.min, shape.max, 'any', undefined, shape.default,
    ));
    shapes.replaceChildren();
    if (sliders.length && active) shapes.append(el('div', { className: 'sub', textContent: active.name }), ...sliders.map((s) => s.row));
  };

  const show = () => {
    const { headStyle, gender } = store.params;
    const body = gender >= 0.5 ? 'male' : 'female';
    if (headStyle && styles.some((style) => style.id === headStyle)) status.textContent = '';
    active = packHead(headStyle, body);
    showShapes(active?.head.variants[body]);
    showChoices(body);
    const missing = !!headStyle && !styles.some((style) => style.id === headStyle);
    select.value = missing ? '' : headStyle ?? '';
    let message = '';
    if (missing) message = `Using Human. Reload the pack for ${headStyle} to restore your style.`;
    else if (headStyle && !active) message = `Using Human. This style has no ${body === 'male' ? 'masculine' : 'feminine'} version.`;
    else if (active) message = 'Choose Human to use your hair, hat, eyes and teeth settings again.';
    if (sliders.length) message = 'Adjust this style in Face details. ' + message;
    if (hint.textContent !== message) hint.textContent = message;
    clear.hidden = !missing;
  };
  const render = () => {
    select.replaceChildren(new Option('Human', ''), ...styles.map((s) => new Option(`${s.name} · ${s.pack.name}`, s.id)));
    select.disabled = !styles.length;
    lantern.hidden = !!styles.length;
    status.textContent = '';
    show();
  };
  render();
  store.on('sync', show);
  store.on('params', show);
  onPacksChange(() => {
    const previous = active;
    styles = packHeads();
    render();
    // A new version can replace the geometry even if the style ID stayed the same.
    if (active !== previous) store.emit('params');
  });
  return { box, shapes };
}
