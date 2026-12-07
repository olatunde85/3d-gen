/**
 * Tours of the two large sets, the mansion and the bank: five characters spread through the set, and a cut to each
 * area in turn. They are Studio examples (Assist → Try an example).
 */
import { presetCode, parseProject, type StudioProject } from '../project';
import { decodeCharacter, encodeCharacter } from '../../app/share';
import type { HumanParams } from '../../core/params';

const cast = (name: string, change: Partial<HumanParams> = {}) => encodeCharacter({ ...decodeCharacter(presetCode(name), 'medium')!, ...change } as HumanParams);
/** An action; one longer than Studio's 12 s per action is split into repeats. */
const B = (clip: string, duration: number, move = false, extra: Record<string, unknown> = {}) => ({ clip, duration, move, ...extra });
const long = (clip: string, duration: number) => { const n = Math.ceil(duration / 12);return Array.from({ length: n }, () => B(clip, +(duration / n).toFixed(2))); };
const view = (azimuth: number, elevation: number, zoom = 1) => ({ azimuth, elevation, zoom });
const shot = (duration: number, framing: 'wide' | 'medium' | 'close', target: string, v: ReturnType<typeof view>, camera: 'locked' | 'dolly' | 'orbit' = 'dolly') => ({ duration, shot: framing, target, view: v, camera });
const label = (i: number, text: string, start: number, duration: number) => ({ id: `area-${i + 1}`, text, start, duration, style: 'text', anchor: 'screen', x: 0.5, y: 0.88, size: 34, color: '#ffffff' });
const actor = (id: string, name: string, x: number, y: number, z: number, yaw: number, beats: unknown[], change: Partial<HumanParams> = {}) =>
  ({ id, character: cast(name, change), detail: 'high', x, y, z, yaw, beats });

function film(title: string, template: string, actors: unknown[], shots: { duration: number }[], areas: string[]): StudioProject {
  let t = 0;
  const texts = shots.map((s, i) => { const text = label(i, areas[i], +t.toFixed(2), s.duration);t += s.duration;return text; });
  return parseProject(JSON.stringify({
    kind: 'ara-studio', version: 2, title, template, actors, shots, camera: 'dolly', view: view(0, 0), aspect: 'landscape', caption: false, texts,
    audio: { speech: [], effects: [], music: { track: 'none', volume: 0.2, ducking: false, fadeIn: 0, fadeOut: 0 }, muted: false },
  }));
}

/** The mansion: arriving up the drive, the hall's stair, the indoor pool, the pool garden and the roof terrace. */
export function mansionTour() {
  const actors = [
    actor('guest', 'The Corporate High-Flier', 0, 0, 16, 180, [B('walk', 6.7, true), B('look_around', 3), B('wave', 2), ...long('idle', 20)]),
    actor('host', 'The Female Executive', -15.3, 1.8, -22, 90, [B('idle', 6), B('wave', 2.5), ...long('talk_gestures', 22)]),
    actor('swimmer', 'The Covert Spy', -19.4, 0, -29.5, -90, [B('look_around', 12), ...long('phone_call', 18)], { carry: 'phone' }),
    actor('friend', 'The Miami Dealer', 16, 0, -14.6, 180, [...long('texting', 16), B('laugh', 3), B('talk_gestures', 11)], { carry: 'phone' }),
    actor('lookout', 'The Adventurer', -12, 7.2, -20, 90, [...long('look_around', 18), B('point', 3), B('idle', 9)]),
  ];
  const shots = [
    shot(3, 'wide', 'all', view(-30, 55, 1.05), 'orbit'),
    shot(2.6, 'wide', 'guest', view(0, 8, 1.6)),
    shot(2.4, 'wide', 'guest', view(180, 10, 2.2)),
    shot(2.6, 'wide', 'host', view(90, 12, 1.5)),
    shot(2.2, 'medium', 'host', view(70, 4, 1.1)),
    shot(2.6, 'wide', 'host', view(140, 25, 2)),
    shot(2.6, 'wide', 'swimmer', view(-60, 14, 1.6)),
    shot(2.4, 'wide', 'swimmer', view(-120, 22, 2.2)),
    shot(2.6, 'wide', 'friend', view(110, 22, 2.4)),
    shot(2.4, 'wide', 'friend', view(150, 20, 2.4)),
    shot(2.6, 'wide', 'lookout', view(60, 18, 1.8)),
    shot(3, 'wide', 'all', view(150, 45, 1.05), 'orbit'),
  ];
  return film('Mansion tour', 'mansion', actors, shots, [
    'The estate', 'The drive', 'The main gates', 'The grand hall', 'The double stair', 'The gallery',
    'The indoor pool', 'Under the glass roof', 'The pool garden', 'The pergola and the pool house', 'The roof terrace', 'The grounds']);
}

/** The bank: the plaza and its cash machines, the banking hall, the vault, the boardroom upstairs and the secure yard. */
export function bankTour() {
  const actors = [
    actor('customer', 'The Miami Dealer', -7.9, .45, -4.2, 180, [B('use_press', 4), B('idle', 1), ...long('texting', 25)], { carry: 'phone' }),
    actor('teller', 'The Female Executive', -19.1, 0, -17.6, 0, [...long('talk_gestures', 14), B('point', 2), ...long('talk_gestures', 14)]),
    actor('guard', 'The Bodyguard', -21, 0, -27.4, 180, [...long('look_around', 16), ...long('idle', 14)]),
    actor('director', 'The Corporate High-Flier', -16.4, 4.2, -29.6, -90, [...long('talk_gestures', 18), B('point', 4), B('idle', 8)]),
    actor('driver', 'The Adventurer', 12.6, 0, -20.8, -90, [...long('look_around', 20), B('wave', 3), B('idle', 7)]),
  ];
  const shots = [
    shot(3, 'wide', 'all', view(-40, 55, 1.05), 'orbit'),
    shot(2.6, 'wide', 'customer', view(10, 10, 2.2)),
    shot(2.4, 'medium', 'customer', view(-30, 6, 1.2)),
    shot(2.6, 'wide', 'teller', view(0, 18, 2.2)),
    shot(2.2, 'medium', 'teller', view(20, 4, 1.1)),
    shot(2.6, 'wide', 'guard', view(0, 10, 1.6)),
    shot(2.4, 'wide', 'guard', view(160, 18, 1.4)),
    shot(2.6, 'wide', 'director', view(-30, 14, 1.8)),
    shot(2.4, 'wide', 'director', view(-150, 20, 2)),
    shot(2.6, 'wide', 'driver', view(70, 28, 2.2)),
    shot(2.4, 'wide', 'driver', view(-40, 45, 3)),
    shot(3, 'wide', 'all', view(140, 50, 1.05), 'orbit'),
  ];
  return film('Bank tour', 'bank', actors, shots, [
    'The bank on its plaza', 'The plaza', 'Cash machines', 'The banking hall', 'The teller windows', 'The vault door',
    'Inside the vault', 'The boardroom', 'Upstairs offices', 'The secure yard', 'Armoured vans and the loading dock', 'The city block']);
}
