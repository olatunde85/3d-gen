/**
 * The runway's music, from the Ara music library (Studio's recorded tracks): the whole track is loaded once, and the
 * show's soundtrack is made from it, as long as the show, faded in at the start and out at the end. The same soundtrack
 * plays with the show in the dialog and goes into the video.
 */
import { MUSIC_TRACKS, type MusicId } from '../studio/audio/tracks';

export const RUNWAY_MUSIC = MUSIC_TRACKS.filter((t) => t.id !== 'none');
export const isTrack = (id: string): id is MusicId => RUNWAY_MUSIC.some((t) => t.id === id);

const RATE = 48000, VOLUME = 0.8, FADE_IN = 0.4, FADE_OUT = 3;
const tracks = new Map<MusicId, Promise<AudioBuffer>>();
let decoder: OfflineAudioContext | undefined;

function track(id: MusicId): Promise<AudioBuffer> {
  let got = tracks.get(id);
  if (!got) {
    const t = RUNWAY_MUSIC.find((x) => x.id === id)!;
    got = (async () => {
      const response = await fetch(new URL(`${import.meta.env.BASE_URL}media/music/${t.file}`, location.href));
      if (!response.ok) throw new Error(`Could not load “${t.name}”. Please try again (${response.status}).`);
      decoder ??= new OfflineAudioContext(2, 1, RATE);
      return decoder.decodeAudioData(await response.arrayBuffer());
    })();
    got.catch(() => tracks.delete(id));
    tracks.set(id, got);
  }
  return got;
}

/** The show's soundtrack: the track from its start, played round again if the show is longer, faded at both ends. */
export async function soundtrack(id: MusicId, duration: number): Promise<AudioBuffer> {
  const music = await track(id);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(duration * RATE)), RATE);
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = music; source.loop = true;
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(VOLUME, Math.min(FADE_IN, duration / 3));
  gain.gain.setValueAtTime(VOLUME, Math.max(FADE_IN, duration - FADE_OUT));
  gain.gain.linearRampToValueAtTime(0, duration);
  source.connect(gain).connect(ctx.destination);
  source.start(0); source.stop(duration);
  return ctx.startRendering();
}
