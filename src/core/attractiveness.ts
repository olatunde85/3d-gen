/**
 * Attractiveness: a character's own face and body, nudged towards what research on faces finds attractive across
 * cultures, or away from it. 0.5 is the character as built; 1 is striking; 0 is plain.
 *
 * Up, it eases the face's most distinctive features towards the average (averageness), adds the definition of the
 * character's gender (fuller lips and higher cheekbones; a firmer chin and jaw), opens the eyes a little and rests
 * them (fewer bags), and idealises the body's proportions. Down, it does the reverse, from the character's own
 * features: their distinctive ones a little stronger, tired eyes, plainer proportions.
 *
 * It never changes what makes someone who they are or where they're from: skin, ethnicity, age, weight, height or
 * the nose's width are left alone. Children are never changed: under 18 it does nothing.
 */
import { ageToYears, type HumanParams } from './params';

/** Face slider groups whose distinctive values averageness eases (by slider ID prefix). */
const FACE = ['head/', 'forehead/', 'eyebrows/', 'eyes/', 'nose/', 'mouth/', 'ears/', 'chin/', 'cheek/', 'neck/'];

/** How far each slider moves at full strength, for a woman (f) and a man (m), as the setting goes up. */
const DEFINITION: Record<string, { f: number; m: number }> = {
  'eyes/eye-scale': { f: 0.45, m: 0.25 },
  'eyes/eye-height2': { f: 0.35, m: 0.25 },
  'eyes/eye-bag': { f: -0.8, m: -0.8 },
  'mouth/mouth-upperlip-volume': { f: 0.7, m: 0.2 },
  'mouth/mouth-lowerlip-volume': { f: 0.75, m: 0.3 },
  'mouth/mouth-cupidsbow': { f: 0.5, m: 0.2 },
  'cheek/cheek-bones': { f: 0.3, m: 0.6 },
  'cheek/cheek-volume': { f: -0.45, m: -0.3 },
  'chin/chin-prominent': { f: 0.1, m: 0.6 },
  'chin/chin-width': { f: -0.5, m: 0.45 },
  'chin/chin-jaw-drop': { f: 0, m: 0.3 },
  'neck/neck-double': { f: -0.8, m: -0.8 },
  'head/head-fat': { f: -0.5, m: -0.35 },
};

/** Whether the setting does anything for this character (an adult, set away from 0.5). */
export const attractivenessApplies = (p: Pick<HumanParams, 'age' | 'attractiveness'>) => ageToYears(p.age) >= 18 && Math.abs((p.attractiveness ?? 0.5) - 0.5) > 1e-3;

/** The face sliders and body proportions the character is built with, the setting applied. */
export function withAttractiveness(p: HumanParams): Pick<HumanParams, 'modifiers' | 'proportions'> {
  if (!attractivenessApplies(p)) return { modifiers: p.modifiers, proportions: p.proportions };
  const a = (p.attractiveness - 0.5) * 2, up = Math.max(0, a), down = Math.max(0, -a), m = p.gender, f = 1 - m;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(p.modifiers)) {
    // Averageness: distinctive face features ease towards the middle going up, and grow a little going down.
    out[id] = FACE.some((g) => id.startsWith(g)) && !id.startsWith('nose/nose-scale-horiz') ? v * (1 - 0.55 * up + 0.4 * down) : v;
  }
  for (const [id, d] of Object.entries(DEFINITION)) out[id] = (out[id] ?? 0) + a * (d.f * f + d.m * m);
  for (const id of Object.keys(out)) out[id] = Math.max(-1, Math.min(1, out[id]));
  return { modifiers: out, proportions: Math.max(0, Math.min(1, p.proportions + 0.35 * a)) };
}
