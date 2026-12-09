/**
 * The sets pages: the list's search and group filters work on the cards already in the page (scripts/set-pages.ts
 * writes them); a set's own page only needs the site menu.
 */
import { siteMenu } from '../landing/nav';

siteMenu();
const grid = document.querySelector<HTMLElement>('#sets-grid'), input = document.querySelector<HTMLInputElement>('#sets-q');
if (grid && input) {
  const cards = [...grid.querySelectorAll<HTMLLIElement>('.set')];
  const groups = [...new Set(cards.map((c) => c.dataset.category!))];
  const params = new URLSearchParams(location.search);
  let filter = groups.includes(params.get('filter') ?? '') ? params.get('filter')! : 'all';
  input.value = params.get('q') ?? '';
  const filters = document.querySelector<HTMLElement>('#sets-filters')!;
  for (const [id, text] of [['all', 'All'], ...groups.map((g) => [g, g])]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.dataset.filter = id;
    b.onclick = () => { filter = id; render(); };
    filters.append(b);
  }
  function render() {
    const words = input!.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const show = (filter === 'all' || c.dataset.category === filter) && words.every((w) => c.dataset.search!.includes(w));
      c.hidden = !show;
      if (show) shown++;
    }
    for (const b of filters.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
    const filtered = shown < cards.length;
    document.querySelector('#sets-count')!.textContent = filtered && shown ? `${shown} ${shown === 1 ? 'set matches' : 'sets match'}` : '';
    document.querySelector<HTMLElement>('#sets-empty')!.hidden = shown > 0;
    // Keep the search and filter in the address, so a filtered list can be shared.
    const q = new URLSearchParams();
    if (input!.value.trim()) q.set('q', input!.value.trim());
    if (filter !== 'all') q.set('filter', filter);
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  }
  input.addEventListener('input', render);
  render();
}
