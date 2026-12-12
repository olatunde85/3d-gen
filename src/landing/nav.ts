import '../account/load';

/** The site menu on small screens: the button opens the links under the bar; a link, Escape or a tap outside closes it. */
export function siteMenu() {
  navDropdowns();
  const bar = document.querySelector<HTMLElement>('.nav'), button = bar?.querySelector<HTMLButtonElement>('.nav-menu');
  if (!bar || !button) return;
  const set = (open: boolean) => { bar.classList.toggle('open', open);button.setAttribute('aria-expanded', String(open));button.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); };
  button.addEventListener('click', () => set(!bar.classList.contains('open')));
  bar.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('open')) { set(false);button.focus(); } });
  addEventListener('pointerdown', (e) => { if (bar.classList.contains('open') && !bar.contains(e.target as Node)) set(false); });
  matchMedia('(min-width: 1081px)').addEventListener('change', (m) => { if (m.matches) set(false); });
}

/** The bar's Products and Library lists on wide screens: open on hover (with a short grace period so the pointer can travel to the list) or on click, and close on a click elsewhere or Escape. */
export function navDropdowns() {
  const groups = [...document.querySelectorAll<HTMLElement>('.nav-group')];
  const set = (g: HTMLElement, open: boolean) => { g.classList.toggle('open', open);g.querySelector('.nav-drop-btn')?.setAttribute('aria-expanded', String(open)); };
  const wide = matchMedia('(min-width: 1081px)');
  const timers = new Map<HTMLElement, number>();
  const cancelClose = (g: HTMLElement) => { clearTimeout(timers.get(g));timers.delete(g); };
  for (const g of groups) {
    g.querySelector('.nav-drop-btn')?.addEventListener('click', (e) => {
      if (!wide.matches) return;
      cancelClose(g);
      // With a mouse the hover has already opened it, so a click keeps it open rather than toggling it shut.
      const open = (e as PointerEvent).pointerType === 'mouse' ? true : !g.classList.contains('open');
      groups.forEach((o) => set(o, false));set(g, open);
    });
    g.addEventListener('pointerenter', (e) => { if (!wide.matches || e.pointerType !== 'mouse') return;cancelClose(g);groups.forEach((o) => { if (o !== g) set(o, false); });set(g, true); });
    g.addEventListener('pointerleave', (e) => { if (!wide.matches || e.pointerType !== 'mouse') return;timers.set(g, window.setTimeout(() => set(g, false), 220)); });
    g.addEventListener('focusout', (e) => { if (!g.contains(e.relatedTarget as Node)) set(g, false); });
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' || !wide.matches) return;
      e.preventDefault();set(g, true);g.querySelector<HTMLAnchorElement>('.nav-drop a')?.focus();
    });
  }
  addEventListener('pointerdown', (e) => { for (const g of groups) if (!g.contains(e.target as Node)) set(g, false); });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') return;const open = groups.find((g) => g.classList.contains('open'));if (open) { set(open, false);open.querySelector<HTMLButtonElement>('.nav-drop-btn')?.focus(); } });
}
