import { packHead, packHeads, type LoadedHead } from '../../core/packs/heads';
import { onPacksChange } from '../../core/packs/registry';
import type { Ctx } from './context';
import { el } from './dom';

/** The requested style stays selected when the body changes, even if only one variant exists. */
export function packHeadPanel({ store }: Ctx) {
  const box = el('div', { id: 'head-styles' });
  const select = el('select', { id: 'head-style' });
  const row = el('label', { className: 'ctl wide' }, el('span', { textContent: 'Head style' }), select);
  const hint = el('div', { className: 'hint', role: 'status' });
  const clear = el('button', { type: 'button', textContent: 'Use Human' });
  const choose = (id?: string) => store.set({ headStyle: id });
  select.addEventListener('change', () => choose(select.value || undefined));
  clear.addEventListener('click', () => choose());

  let styles = packHeads(), active: LoadedHead | undefined;
  const show = () => {
    const { headStyle, gender } = store.params;
    const body = gender >= 0.5 ? 'male' : 'female';
    active = packHead(headStyle, body);
    const missing = !!headStyle && !styles.some((style) => style.id === headStyle);
    select.value = missing ? '' : headStyle ?? '';
    box.hidden = !styles.length && !missing;
    let message = '';
    if (missing) message = `Using Human. Reload the pack for ${headStyle} to restore your style.`;
    else if (headStyle && !active) message = `Using Human. This style has no ${body === 'male' ? 'masculine' : 'feminine'} version.`;
    else if (active) message = 'Choose Human to use your hair, hat, eyes and teeth settings again.';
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
  return box;
}
