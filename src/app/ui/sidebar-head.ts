import type { HeadVariant } from '../../core/packs/format';
import { headShapeValue, packHead, packHeads, setHeadShape, type LoadedHead } from '../../core/packs/heads';
import { onPacksChange } from '../../core/packs/registry';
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
  const choose = (id?: string) => store.set({ headStyle: id, headShapes: undefined });
  select.addEventListener('change', () => choose(select.value || undefined));
  clear.addEventListener('click', () => choose());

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
    active = packHead(headStyle, body);
    showShapes(active?.head.variants[body]);
    const missing = !!headStyle && !styles.some((style) => style.id === headStyle);
    select.value = missing ? '' : headStyle ?? '';
    box.hidden = !styles.length && !missing;
    let message = '';
    if (missing) message = `Using Human. Reload the pack for ${headStyle} to restore your style.`;
    else if (headStyle && !active) message = `Using Human. This style has no ${body === 'male' ? 'masculine' : 'feminine'} version.`;
    else if (active) message = 'Choose Human to use your hair, hat, eyes and teeth settings again.';
    if (sliders.length) message = 'Adjust this style in Face details. ' + message;
    if (hint.textContent !== message) hint.textContent = message;
    clear.hidden = !missing;
  };
  const render = () => {
    box.replaceChildren();
    if (styles.length) {
      select.replaceChildren(new Option('Human', ''), ...styles.map((s) => new Option(`${s.name} · ${s.pack.name}`, s.id)));
      box.append(row);
    }
    box.append(hint, clear);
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
