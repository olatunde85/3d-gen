/**
 * Landing page: the film in the hero, the Ara Play promo playing muted while on screen or with sound in a lightbox, scroll
 * reveals and counting numbers.
 */
import { lowMemory } from './device';
import { siteMenu } from './nav';
siteMenu();
// Served with the site (CDN-cached), so viral traffic costs nothing extra.
const REELS: Record<string, { src: string; poster: string; label: string }> = {
  studio: { src: `${import.meta.env.BASE_URL}media/ara-studio-reel.mp4`, poster: `${import.meta.env.BASE_URL}media/ara-studio-reel-poster.jpg`, label: 'Ara 3D Studio reel' },
  play: { src: `${import.meta.env.BASE_URL}media/ara-play-promo.mp4`, poster: `${import.meta.env.BASE_URL}media/ara-play-promo-poster.jpg`, label: 'Ara Play promo' },
};
(window as unknown as { __landing: boolean }).__landing = true;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const modal = document.querySelector<HTMLDialogElement>('.video-modal')!;
const video = modal.querySelector('video')!;
const reels = [...document.querySelectorAll<HTMLVideoElement>('.reel-video')];

function open(name: string) {
  const r = REELS[name] ?? REELS.studio;
  if (video.getAttribute('src') !== r.src) { video.src = r.src;video.poster = r.poster; }
  modal.setAttribute('aria-label', r.label);
  for (const reel of reels) reel.pause();
  modal.showModal();
  void video.play().catch(() => {
    /* autoplay blocked: the controls are there */
  });
}
function close() {
  video.pause();
  modal.close();
}

document.querySelectorAll<HTMLElement>('[data-video]').forEach((b) => b.addEventListener('click', () => open(b.dataset.video ?? 'studio')));
modal.querySelector('.close')!.addEventListener('click', close);
// Click outside the video closes it; Esc closes the dialog natively.
modal.addEventListener('click', (e) => e.target === modal && close());
modal.addEventListener('close', () => {
  video.pause();
  for (const reel of reels) if (reel.dataset.visible === 'true' && !still) void reel.play().catch(() => {});
});

// Style: each look shows in its three poses; the looks take turns while the section is in view, until one is picked.
const looks = document.querySelector<HTMLElement>('.looks');
if (looks) {
  const tabs = [...looks.querySelectorAll<HTMLButtonElement>('.looks-tab')], bar = looks.querySelector<HTMLElement>('.looks-progress')!;
  const how = looks.querySelector<HTMLElement>('.looks-how p')!, MS = 6000;
  let at = 0, timer = 0, picked = false, seen = false;
  const show = (i: number) => {
    at = i;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));t.tabIndex = k === i ? 0 : -1;
      const pane = document.getElementById(t.getAttribute('aria-controls')!)!;
      pane.hidden = k !== i;
      if (k === i) how.textContent = pane.dataset.how ?? '';
    });
    bar.classList.remove('run');void bar.offsetWidth;
    clearTimeout(timer);
    if (!picked && seen && !still) { bar.style.setProperty('--looks-ms', `${MS}ms`);bar.classList.add('run');timer = window.setTimeout(() => show((at + 1) % tabs.length), MS); }
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { picked = true;show(i); });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();picked = true;show((i + d + tabs.length) % tabs.length);tabs[at].focus();
    });
  });
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) show(at);else { clearTimeout(timer);bar.classList.remove('run'); }
  }, { threshold: 0.35 }).observe(looks);
}

// Each reel loads when it comes near the screen and plays muted only while it is visible.
for (const reel of reels) {
  const src = REELS[reel.dataset.reel ?? 'studio']?.src ?? REELS.studio.src;
  if (still) {
    reel.preload = 'metadata';
    reel.src = src;
    reel.controls = true;
  } else {
    new IntersectionObserver(([entry]) => {
      reel.dataset.visible = String(entry.isIntersecting);
      if (entry.isIntersecting) {
        if (!reel.getAttribute('src')) reel.src = src;
        if (!modal.open) void reel.play().catch(() => {});
      } else reel.pause();
    }, { rootMargin: '200px 0px' }).observe(reel);
  }
}

// Sections rise into place once, starting a little before they scroll into view so they are there by the time
// you reach them; grids follow one card after another.
document.querySelectorAll<HTMLElement>('.stagger').forEach((grid) => [...grid.children].forEach((c, i) => (c as HTMLElement).style.setProperty('--i', String(i))));
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px 12% 0px' });
document.querySelectorAll('.reveal, .stagger').forEach((el) => reveal.observe(el));

// Numbers count up the first time they are seen.
const count = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    count.unobserve(e.target);
    const el = e.target as HTMLElement, target = Number(el.dataset.count), start = performance.now();
    // 3.9 counts up in tenths; what follows the number (M+) stays put.
    const places = el.dataset.count!.split('.')[1]?.length ?? 0, after = el.dataset.after ?? '';
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1200);
      el.textContent = (target * (1 - (1 - t) ** 3)).toFixed(places) + after;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}, { threshold: 0.6 });
if (!still) document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => count.observe(el));

// --- Ara for Developers: each tab shows real code next to the character that code makes -------------------------
type Tab = { file: string; code: string; lang: 'js' | 'html' | 'sh' | 'chat'; character: Record<string, string>; caption: string };
const TABS: Record<string, Tab> = {
  library: {
    file: 'main.js', lang: 'js',
    code: `import { createCharacter } from 'ara3d';

const hero = await createCharacter('The Soldier', {
  animations: ['rifle_idle'],
  weapon: 'rifle',
});
scene.add(hero.scene);

const mixer = new THREE.AnimationMixer(hero.scene);
mixer.clipAction(hero.clip('rifle_idle')).play();`,
    character: { preset: 'The Soldier', animation: 'rifle_idle', weapon: 'rifle' },
    caption: 'Live: the character this code makes, built in your browser.',
  },
  embed: {
    file: 'index.html', lang: 'html',
    code: `<script type="module"
  src="https://cdn.jsdelivr.net/npm/ara3d@0/dist/embed.js">
</script>

<ara-character
  preset="The Priest"
  animation="walk 3s, look_around, talk_gestures"
  expression="happy"></ara-character>`,
    character: { preset: 'The Priest', animation: 'walk 3s, look_around, talk_gestures', expression: 'happy' },
    caption: 'Live: this exact tag, running on this page.',
  },
  cli: {
    file: 'Terminal', lang: 'sh',
    code: `$ npx ara3d export --preset "The Female Executive" \\
    --animations model_walk --formats glb,fbx

The Female Executive: 171 cm, 64,374 triangles, 3.1 s
  -> The_Female_Executive.glb (7.4 MB)
  -> The_Female_Executive.fbx (6.5 MB)
Done: 1 character, 2 files (14.0 MB) in 3.3 s`,
    character: { preset: 'The Female Executive', animation: 'model_walk' },
    caption: 'Live: the character in those files, ready for Unity, Unreal, Godot or Blender.',
  },
  mcp: {
    file: 'Claude', lang: 'chat',
    code: `You
Make a cyberpunk hacker with a rifle,
walking, as a GLB for my game.

Claude  ·  ara3d create_character
Made The Cyberpunk Hacker: 151 cm tall,
44,660 triangles, 1 animation, in 1.5 s.
~/ara3d-characters/The_Cyberpunk_Hacker.glb

$ claude mcp add ara3d -- npx -y ara3d mcp`,
    character: { preset: 'The Cyberpunk Hacker', animation: 'rifle_walk', weapon: 'rifle' },
    caption: 'Live: what the assistant made, from one sentence.',
  },
};

/** Captions for the recordings phones show instead of a live character. */
const RECORDED: Record<string, string> = {
  library: 'The character this code makes.', embed: 'The character this tag shows.',
  cli: 'The character in those files, ready for Unity, Unreal, Godot or Blender.', mcp: 'What the assistant made, from one sentence.',
};
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Just enough colour for each kind of snippet: keywords, strings, comments, tags, prompts and speakers. */
function highlight(code: string, lang: Tab['lang']) {
  if (lang === 'js') return code.replace(/('(?:[^'\\]|\\.)*')|\b(import|from|const|await|new)\b|\b([A-Za-z_]\w*)(?=\()|([^'\w]+|\w+)/g,
    (m, str, kw, fn) => str ? `<span class="tok-s">${esc(str)}</span>` : kw ? `<span class="tok-k">${kw}</span>` : fn ? `<span class="tok-f">${fn}</span>` : esc(m));
  if (lang === 'html') return code.replace(/("[^"]*")|(<\/?)([\w-]+)|\b([a-z-]+)(?==)|([^"<\w]+|\w+|<)/g,
    (m, str, open, tag, attr) => str ? `<span class="tok-s">${esc(str)}</span>` : tag ? `${esc(open)}<span class="tok-t">${tag}</span>` : attr ? `<span class="tok-a">${attr}</span>` : esc(m));
  if (lang === 'sh') return code.split('\n').map((line) => line.startsWith('$') ? `<span class="tok-p">$</span>${esc(line.slice(1))}` : `<span class="tok-c">${esc(line)}</span>`).join('\n');
  return code.split('\n').map((line) => line === 'You' || line.startsWith('Claude') ? `<span class="tok-u">${esc(line)}</span>`
    : line.startsWith('$') ? `<span class="tok-p">$</span>${esc(line.slice(1))}` : line.startsWith('~/') ? `<span class="tok-o">${esc(line)}</span>` : esc(line)).join('\n');
}

const devx = document.querySelector<HTMLElement>('.devx');
if (devx) {
  const tabs = [...devx.querySelectorAll<HTMLButtonElement>('[role="tab"]')], panel = devx.querySelector<HTMLElement>('[role="tabpanel"]')!;
  const code = document.getElementById('devx-code')!, file = document.getElementById('devx-file')!, caption = document.getElementById('devx-caption')!;
  const character = document.getElementById('devx-character')!, copy = document.getElementById('devx-copy') as HTMLButtonElement;
  // Phones, tablets and low-memory devices show recordings of these characters (scripts/develop-clips.ts) instead.
  const recorded = lowMemory;
  let video: HTMLVideoElement | undefined;
  if (recorded) {
    video = document.createElement('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, autoplay: true, preload: 'none', className: 'devx-video' });
    video.setAttribute('aria-hidden', 'true');
    character.replaceWith(video);
  }
  const ATTRS = ['preset', 'animation', 'weapon', 'expression'];
  let current = 'library';
  const show = (name: string, focus = false) => {
    const tab = TABS[name];current = name;devx.dataset.tab = name;
    for (const t of tabs) { const on = t.dataset.tab === name;t.setAttribute('aria-selected', String(on));t.tabIndex = on ? 0 : -1;if (on && focus) t.focus(); }
    panel.setAttribute('aria-labelledby', `devx-tab-${name}`);
    file.textContent = tab.file;code.innerHTML = highlight(tab.code, tab.lang);caption.textContent = tab.caption;
    if (video) { video.src = `${import.meta.env.BASE_URL}media/develop/${name}.mp4`;caption.textContent = RECORDED[name];void video.play().catch(() => {});return; }
    for (const a of ATTRS) { const v = tab.character[a];if (v) character.setAttribute(a, v);else character.removeAttribute(a); }
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.dataset.tab!));
    // Arrow keys move between tabs, as in any tab list.
    t.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (step) { e.preventDefault();show(tabs[(i + step + tabs.length) % tabs.length].dataset.tab!, true); }
    });
  });
  copy.addEventListener('click', async () => {
    // The copy is what you'd type or paste: commands without their output, the tag, or the code.
    const tab = TABS[current], text = tab.lang === 'sh' ? tab.code.split('\n\n')[0].replace(/^\$ /gm, '') : tab.lang === 'chat' ? 'claude mcp add ara3d -- npx -y ara3d mcp' : tab.code;
    await navigator.clipboard.writeText(text).catch(() => {});
    copy.dataset.copied = '';copy.textContent = 'Copied';
    setTimeout(() => { delete copy.dataset.copied;copy.textContent = 'Copy'; }, 1500);
  });
  show('library');
  // The live character loads when the section comes near the screen, from the site's own copy of the data.
  character.setAttribute('assets-url', `${import.meta.env.BASE_URL}assets/`);
  if (!recorded) new IntersectionObserver((entries, observer) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    observer.disconnect();void import('../../packages/cli/src/embed');
  }, { rootMargin: '400px 0px' }).observe(devx);
}

// Phones and low-memory devices skip links to the live playground.
if (lowMemory) for (const link of document.querySelectorAll('a[href$="#playground"]')) link.remove();

// Watch the film: the words step aside and the hero's own video plays the whole film with sound, from the start.
{
  const hero = document.querySelector<HTMLElement>('.hero'), film = hero?.querySelector<HTMLVideoElement>('.hero-video');
  const bar = hero?.querySelector<HTMLElement>('.hero-controls'), copy = hero?.querySelector<HTMLElement>('.hero-copy');
  if (hero && film && bar && copy) {
    const LOOP = film.getAttribute('src')!, FILM = '/media/a-world-of-stories.mp4';
    const mute = bar.querySelector<HTMLButtonElement>('[data-act="mute"]')!;
    const label = () => { const text = film.muted ? 'Unmute' : 'Mute';mute.querySelector('span')!.textContent = text;mute.setAttribute('aria-label', text);mute.classList.toggle('is-muted', film.muted); };
    const exit = () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      hero.classList.remove('playing');document.documentElement.classList.remove('film-open');bar.hidden = true;copy.inert = false;
      film.src = LOOP;film.loop = true;film.muted = true;film.controls = false;void film.play().catch(() => {});
    };
    document.querySelector<HTMLButtonElement>('.watch-film')?.addEventListener('click', () => {
      hero.classList.add('playing');document.documentElement.classList.add('film-open');bar.hidden = false;copy.inert = true;
      film.src = FILM;film.loop = false;film.muted = false;film.currentTime = 0;label();
      void film.play().catch(() => { film.muted = true;label();void film.play(); });
      // Bring the whole player into view: the button sits low on phones, so the film would otherwise start half off screen.
      const bar0 = document.querySelector<HTMLElement>('.nav')?.offsetHeight ?? 0;
      scrollTo({ top: Math.max(0, hero.getBoundingClientRect().top + scrollY - bar0), behavior: 'instant' as ScrollBehavior });
      bar.querySelector('button')?.focus({ preventScroll: true });
    });
    mute.addEventListener('click', () => { film.muted = !film.muted;label(); });
    bar.querySelector('[data-act="full"]')!.addEventListener('click', () => {
      const v = film as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
      if (document.fullscreenElement) void document.exitFullscreen();
      else if (hero.requestFullscreen) void hero.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
      else v.webkitEnterFullscreen?.();
    });
    bar.querySelector('[data-act="exit"]')!.addEventListener('click', exit);
    film.addEventListener('ended', () => { if (hero.classList.contains('playing')) exit(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && hero.classList.contains('playing') && !document.fullscreenElement) exit(); });
  }
}
// The product cards glide slowly down to their section instead of jumping.
for (const card of document.querySelectorAll<HTMLAnchorElement>('a.make[href^="#"]')) {
  card.addEventListener('click', (e) => {
    const target = document.querySelector<HTMLElement>(card.hash);
    if (!target || still) return;
    e.preventDefault();
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const from = scrollY, to = target.getBoundingClientRect().top + scrollY - pad, span = to - from;
    const ms = Math.min(2200, Math.max(1200, Math.abs(span) * 0.9));
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const root = document.documentElement, was = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    let stop = false;
    const cancel = () => { stop = true; };
    addEventListener('wheel', cancel, { once: true, passive: true });
    addEventListener('touchstart', cancel, { once: true, passive: true });
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      if (!stop) scrollTo(0, from + span * ease(t));
      if (t < 1 && !stop) requestAnimationFrame(step);
      else {
        root.style.scrollBehavior = was;
        removeEventListener('wheel', cancel); removeEventListener('touchstart', cancel);
        history.replaceState(null, '', card.hash);
        target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true });
      }
    };
    requestAnimationFrame(step);
  });
}
