/**
 * The Text to speech page: a line spoken by one of Ara's voices (Supertonic 3, the voices Studio uses), on this device,
 * and downloaded as an MP3 or a WAV. Each voice has a ready-made sample, so a visitor can choose before the model downloads.
 */
import { count as countUsage, startUsage } from '../core/usage';
import { siteMenu } from '../landing/nav';
import { speakLocally, araVoicesSaved } from '../studio/audio/tts';
import { mp3Blob, wavBlob } from '../studio/audio/encode';
import { ARA_VOICE_IDS, VOICE_DOWNLOAD, VOICE_LANGUAGES, type AraVoice } from '../studio/audio/voices';
import { EXPRESSIONS } from '../studio/audio/expressions';

siteMenu();
startUsage('tts');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = import.meta.env.BASE_URL;
const MAX = 600;

const text = $<HTMLTextAreaElement>('tts-text'), lang = $<HTMLSelectElement>('tts-lang'), count = $<HTMLSpanElement>('tts-count');
const voices = $<HTMLDivElement>('tts-voices'), tags = $<HTMLParagraphElement>('tts-tags');
const speak = $<HTMLButtonElement>('tts-speak'), save = $<HTMLButtonElement>('tts-save'), status = $<HTMLParagraphElement>('tts-status');
const audio = $<HTMLAudioElement>('tts-audio'), canvas = $<HTMLCanvasElement>('tts-canvas'), empty = $<HTMLParagraphElement>('tts-empty'), first = $<HTMLParagraphElement>('tts-first');

let voice: AraVoice = 'F3';
let busy = false;
/** The last line spoken: its samples, its WAV (played on the page), the file name without its extension, and its MP3
 *  once made. */
let result: { samples: Float32Array; sampleRate: number; blob: Blob; stem: string; url: string; mp3?: Blob } | undefined;
const format = () => (document.querySelector<HTMLInputElement>('input[name="tts-format"]:checked')?.value ?? 'mp3') as 'mp3' | 'wav';
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="tts-format"]')) r.addEventListener('change', () => { save.textContent = `Download ${format().toUpperCase()}`; });

const voiceLabel = (id: AraVoice) => `${id[0] === 'F' ? 'Female' : 'Male'} ${id[1]}`;
const say = (message: string, error = false) => { status.textContent = message;status.classList.toggle('error', error); };

// --- Words -------------------------------------------------------------------------------------------------------

lang.append(...VOICE_LANGUAGES.map(([code, english, own]) => new Option(own === english ? english : `${own} · ${english}`, code)));
const counted = () => { count.textContent = `${text.value.length} / ${MAX}`;count.classList.toggle('full', text.value.length >= MAX); };
text.addEventListener('input', counted);
text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault();void run(); } });

/** Which sounds the chosen voice makes well. */
function showTags() {
  const made = (Object.keys(EXPRESSIONS) as (keyof typeof EXPRESSIONS)[]).filter((k) => (EXPRESSIONS[k] as readonly string[]).includes(voice));
  tags.textContent = made.length
    ? `${voiceLabel(voice)} can ${made.map((k) => (k === 'laugh' ? 'laugh (write <laugh> at the start of a line)' : 'breathe (write <breath>)')).join(' and ')}.`
    : `Write <laugh> or <breath> for the voices that make them (${[...new Set(Object.values(EXPRESSIONS).flat())].sort().map((id) => voiceLabel(id as AraVoice)).join(', ')}).`;
}

// --- Voices ------------------------------------------------------------------------------------------------------

const sample = new Audio();
let sampleButton: HTMLButtonElement | undefined;
for (const ev of ['ended', 'pause']) sample.addEventListener(ev, () => sampleButton?.classList.remove('on'));

voices.replaceChildren(...ARA_VOICE_IDS.map((id) => {
  const card = Object.assign(document.createElement('div'), { className: 'tts-voice' });
  const pick = Object.assign(document.createElement('button'), { type: 'button', className: 'tts-pick', textContent: voiceLabel(id) });
  pick.setAttribute('role', 'radio');
  pick.dataset.voice = id;
  pick.addEventListener('click', () => choose(id));
  const play = Object.assign(document.createElement('button'), { type: 'button', className: 'tts-play', ariaLabel: `Hear ${voiceLabel(id)}`, title: `Hear ${voiceLabel(id)}` });
  play.addEventListener('click', () => {
    const again = sampleButton === play && !sample.paused;
    sample.pause();sampleButton?.classList.remove('on');
    if (again) return;
    sample.src = `${BASE}media/voice-samples/${id}.mp3`;
    sampleButton = play;play.classList.add('on');
    void sample.play().catch(() => play.classList.remove('on'));
    choose(id);
  });
  card.append(play, pick);
  return card;
}));

function choose(id: AraVoice) {
  voice = id;
  for (const b of voices.querySelectorAll<HTMLButtonElement>('.tts-pick')) b.setAttribute('aria-checked', String(b.dataset.voice === id));
  showTags();
}

// --- Speaking ----------------------------------------------------------------------------------------------------

async function run() {
  if (busy) return;
  const words = text.value.trim();
  if (!words) return say('Type something to speak.', true);
  busy = true;speak.disabled = true;speak.textContent = 'Speaking…';sample.pause();
  say('Loading Ara’s voices…');
  try {
    const spoken = await speakLocally(words, voice, (message) => say(message), undefined, lang.value);
    const blob = wavBlob([spoken.samples], spoken.sampleRate);
    if (result) URL.revokeObjectURL(result.url);
    const stem = words.replace(/<[^>]*>/g, ' ').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'speech';
    result = { samples: spoken.samples, sampleRate: spoken.sampleRate, blob, stem: `${stem}-${voiceLabel(voice).toLowerCase().replace(' ', '')}`, url: URL.createObjectURL(blob) };
    draw(spoken.samples);
    audio.src = result.url;audio.hidden = false;empty.hidden = true;
    void audio.play().catch(() => {});
    save.disabled = false;
    // On a phone the result is below the voices: bring it up.
    if (matchMedia('(max-width: 900px)').matches) $('tts-wave').scrollIntoView({ behavior: 'smooth', block: 'center' });
    say(`${(spoken.samples.length / spoken.sampleRate).toFixed(1)} s · ${voiceLabel(voice)} · ${lang.selectedOptions[0].text}`);
    first.textContent = '';
  } catch (error) { say((error as Error).message, true);countUsage('tool.failed', 'tts'); }
  busy = false;speak.disabled = false;speak.textContent = 'Speak';
}
speak.addEventListener('click', () => void run());

save.addEventListener('click', async () => {
  const r = result;
  if (!r) return;
  let blob = r.blob;
  if (format() === 'mp3') {
    if (!r.mp3) { save.disabled = true;r.mp3 = await mp3Blob(r.samples, r.sampleRate);save.disabled = false; }
    blob = r.mp3;
  }
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: `${r.stem}.${format()}` }).click();
  countUsage('tool.download', `tts:${format()}`);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
});

/** The speech's waveform: the loudest sample in each column. */
function draw(samples: Float32Array) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
  canvas.width = w * dpr;canvas.height = h * dpr;
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);g.clearRect(0, 0, w, h);g.fillStyle = '#8ea6ff';
  const bars = Math.floor(w / 3), per = samples.length / bars;
  let peak = 0.01;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  for (let i = 0; i < bars; i++) {
    let m = 0;
    for (let j = Math.floor(i * per); j < Math.floor((i + 1) * per); j++) m = Math.max(m, Math.abs(samples[j]));
    const bar = Math.max(1.5, (m / peak) * (h - 8));
    g.fillRect(i * 3, (h - bar) / 2, 2, bar);
  }
}

// The first line downloads the model; say so before it happens.
void araVoicesSaved().then((saved) => { if (!saved) first.textContent = `The first line downloads Ara’s voices (${VOICE_DOWNLOAD}) once. They’re kept on this device, so later lines start at once.`; });

choose(voice);
counted();
