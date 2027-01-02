import type { Catalog } from './assets';
import { HEAD_AREAS, ITEM_ID, MAX_HEAD_SHAPES, PACK_ITEM_ID, type HeadAreaId } from './packs/format';
import { rng } from './math';
import type { RigType } from './rig/skeletons';
import { CARRIED, type CarryId } from './props/carry';
import { DEFAULT_VEHICLE_STYLE, VEHICLE_CHOICES, sanitizeVehicleStyle, type VehicleChoice, type VehicleStyle } from './props/vehicles';
import { WEAPONS, type WeaponId } from './props/weapons';
import { EARRINGS, FACIAL_HAIR, HAIR_SIDES, HAIRLINES, TATTOOS, type EarringId, type FacialHairId, type HairSides, type Hairline, type Metal, type TattooId } from './looks';
import { EXPRESSIONS, type ExpressionId } from './face';
import { EYE_MAKEUP, LIPSTICKS, type EyeMakeup, type Lipstick } from './looks/makeup';
import { BROW_SHAVES, type BrowShave } from './looks/brows';
import { wearStates, type WearState } from './garments/sewn';

/** A MakeHuman outfit's fabric (see HumanParams.outfitPattern). */
export const OUTFIT_PATTERNS = ['as-made', 'solid'] as const;
export type OutfitPattern = (typeof OUTFIT_PATTERNS)[number];
export const OUTFIT_PATTERN_LABELS: Record<OutfitPattern, string> = { 'as-made': 'As made', solid: 'Solid colour' };
export const DETAILS = ['low', 'medium', 'high'] as const;
export type Detail = (typeof DETAILS)[number];

export interface HumanParams {
  name: string;
  seed: number;
  /** A full pack item ID. Missing styles and unsupported bodies use the human head. */
  headStyle?: string;
  /** Per-style customization, separate from animated expressions and human modifiers. */
  headShapes?: Record<string, number>;
  /** The style's hair cut, by its ID within the style. Left out, or no longer offered: the body's default cut. */
  headHair?: string;
  /** The style's face style, by its ID within the style. Left out, or no longer offered: the body's default face. */
  headFace?: string;
  /** Colours for the style's painted areas (hair, skin, eyes). Left out: as painted. */
  headColors?: Partial<Record<HeadAreaId, string>>;
  // Macro body controls, 0..1 (MakeHuman conventions)
  gender: number; // 0 female .. 1 male
  age: number; // 0.1875 = 11y, 0.5 = 25y, 1 = 90y
  muscle: number;
  weight: number;
  height: number;
  proportions: number; // 0 uncommon .. 1 idealised
  /** 0 plain .. 0.5 as built .. 1 striking (adults only; see attractiveness.ts). */
  attractiveness: number;
  /** Makeup, 0 none .. 1 full: lipstick, eyeshadow and blush in shades that suit the skin (adults only; see looks/makeup.ts). */
  makeup: number;
  /** Lipstick colour with makeup ('auto' suits the skin). */
  lipstick: Lipstick;
  /** Eye makeup style with makeup. */
  eyeMakeup: EyeMakeup;
  /** Shaved eyebrows: none, one or two slits through each brow, or shaved off (a faint stubble shadow). */
  browShave: BrowShave;
  african: number;
  asian: number;
  caucasian: number;
  breastSize: number;
  breastFirmness: number;
  /** Detail sliders: slider id -> value (-1..1 bipolar, 0..1 unipolar). */
  modifiers: Record<string, number>;
  // Appearance ('auto' / 'none' where noted)
  skin: string; // skin id or 'auto'
  skinTint: string;
  eyes: string;
  eyebrows: string; // id or 'none'
  eyelashes: string;
  /** MakeHuman hair id, a procedural style (HAIRSTYLES in looks/hair.ts: buzz cut, crop with taper, 360 waves…) or 'none'. */
  hair: string;
  hairTint: string;
  /** Colour of procedural hairstyles (buzz cut, spikes, braids). */
  hairColor: string;
  /** A short cut's sides (buzz cut, crop, waves): as styled, full, taper or skin fade. */
  hairSides: HairSides;
  /** A short cut's front hairline: natural or straight (a line-up). */
  hairline: Hairline;
  facialHair: FacialHairId;
  beardColor: string;
  /** Tattoo designs (adults 18+ only; ignored for younger characters). */
  tattoos: TattooId[];
  tattooInk: string;
  earrings: EarringId;
  earringMetal: Metal;
  /** MakeHuman outfit id, or 'none' to dress with separate pieces below. */
  outfit: string;
  /** Procedural top / bottom garment ids or 'none' (used when outfit is 'none'). 'none' top = shirtless/topless. */
  top: string;
  /** Procedural jacket worn over the top (used with separate pieces or an outfit set), or 'none'. */
  jacket: string;
  bottom: string;
  /**
   * Briefs under (or instead of) bottoms. Can be switched off for adult (18+)
   * characters only; under-18 characters always keep them.
   */
  underwear: boolean;
  /** Procedural accessories (garment ids). */
  accessories: string[];
  /**
   * Per-garment pattern / colour overrides, and how a sewn piece is worn (`wear`: tucked in, or a variant the piece
   * has, such as open or with rolled sleeves; see garments/sewn).
   */
  garmentStyles: Record<string, { pattern?: string; color?: string; color2?: string; number?: number; wear?: WearState[] }>;
  /** MakeHuman shoes id, 'sandals', 'combat_boots' or 'none' (barefoot). */
  shoes: string;
  hat: string;
  outfitTint: string;
  /** A MakeHuman outfit's fabric: as made (its print), or solid (one plain colour: the outfit tint, or its own average colour). */
  outfitPattern: OutfitPattern;
  // Output
  detail: Detail;
  // Rigging
  rig: RigType;
  /** Add jaw + eye bones (for facial animation). */
  faceBones: boolean;
  /** Bind pose: MakeHuman's natural A-pose, or a T-pose (Mixamo / Unity Humanoid style). */
  restPose: 'A' | 'T';
  /** Include the animation clips in GLB / FBX exports. */
  animations: boolean;
  /** Weapon held in the right hand (attached to the WeaponR socket). */
  weapon: WeaponId;
  /** A bag carried in the left hand. */
  carry: CarryId;
  /** Fitted vehicle prop, shown with compatible riding clips and exported separately. */
  vehicle: VehicleChoice;
  vehicleStyle:VehicleStyle;
  /** Resting facial expression (applied in the viewer and in every exported clip). */
  expression: ExpressionId;
  /** Export facial blend shapes (expressions, blinking). Off: the expression is baked into the mesh. */
  faceShapes: boolean;
  /** With faceShapes: also export the speech mouth shapes (visemes) for lip-sync. */
  speechShapes: boolean;
  /** Teeth variant id or 'none'; the tongue sits behind them. */
  teeth: string;
  tongue: boolean;
  /**
   * An imported character (a model file kept in the browser) the recipe stands for, by its ID: its own look and
   * skeleton replace the body and clothing settings, while its name and props (weapon, carry, vehicle) apply.
   */
  imported?: string;
}

export const DEFAULT_PARAMS: HumanParams = {
  name: 'character',
  seed: 1,
  gender: 1,
  age: 0.5,
  muscle: 0.6,
  weight: 0.5,
  height: 0.5,
  proportions: 0.7,
  attractiveness: 0.5,
  makeup: 0,
  lipstick: 'auto',
  eyeMakeup: 'soft',
  browShave: 'none',
  african: 0.1,
  asian: 0.1,
  caucasian: 0.8,
  breastSize: 0.5,
  breastFirmness: 0.5,
  modifiers: {},
  skin: 'auto',
  skinTint: '#ffffff',
  eyes: 'brownlight',
  eyebrows: 'eyebrow001',
  eyelashes: 'eyelashes01',
  hair: 'short02',
  hairTint: '#ffffff',
  hairColor: '#2a1e16',
  hairSides: 'auto',
  hairline: 'natural',
  facialHair: 'none',
  beardColor: '#241a13',
  tattoos: [],
  tattooInk: '#1c2128',
  earrings: 'none',
  earringMetal: 'gold',
  outfit: 'male_casualsuit01',
  top: 'none',
  jacket: 'none',
  bottom: 'none',
  underwear: true,
  accessories: [],
  garmentStyles: {},
  shoes: 'shoes01',
  hat: 'none',
  outfitTint: '#ffffff',
  outfitPattern: 'as-made',
  detail: 'medium',
  rig: 'game',
  faceBones: true,
  restPose: 'A',
  animations: true,
  weapon: 'none',
  carry: 'none',
  vehicle: 'none',
  vehicleStyle:DEFAULT_VEHICLE_STYLE,
  expression: 'neutral',
  faceShapes: true,
  speechShapes: true,
  teeth: 'teeth_base',
  tongue: true,
};

/** MakeHuman age value <-> years. */
export function ageToYears(a: number): number {
  if (a < 0.1875) return 1 + (a / 0.1875) * 10;
  if (a < 0.5) return 11 + ((a - 0.1875) / 0.3125) * 14;
  return 25 + ((a - 0.5) / 0.5) * 65;
}
export function yearsToAge(y: number): number {
  if (y < 11) return ((y - 1) / 10) * 0.1875;
  if (y < 25) return 0.1875 + ((y - 11) / 14) * 0.3125;
  return 0.5 + ((y - 25) / 65) * 0.5;
}

export const PRESETS: Record<string, Partial<HumanParams>> = {
  // Newest characters first.
  'The Resort Guest': {
    gender: 1, age: 0.53, muscle: 0.48, weight: 0.48, height: 0.59,
    african: 0.72, asian: 0.08, caucasian: 0.2, eyes: 'brown', hair: 'short02', facialHair: 'stubble',
    outfit: 'none', top: 'tropical_short_shirt', bottom: 'resort_shorts', shoes: 'slides', accessories: ['sunglasses', 'watch_gold'],
    garmentStyles: { tropical_short_shirt: { pattern: 'resort_geo', color: '#22324f', color2: '#c9653f' }, resort_shorts: { pattern: 'linen', color: '#a8865a' }, slides: { pattern: 'leather', color: '#6d4630' } },
  },
  'The Lifeguard': {
    gender: 1, age: 0.48, muscle: 0.82, weight: 0.44, height: 0.61,
    african: 0.35, asian: 0.1, caucasian: 0.55, eyes: 'brownlight', hair: 'buzz', expression: 'neutral',
    outfit: 'none', top: 'singlet', bottom: 'resort_shorts', shoes: 'flipflops', accessories: ['sunglasses'],
    garmentStyles: { singlet: { pattern: 'rib', color: '#f7f7f4' }, resort_shorts: { pattern: 'solid', color: '#d62e32', color2: '#f4eee3' } },
  },
  'The Paramedic': {
    gender: 0, age: 0.52, muscle: 0.62, weight: 0.47, height: 0.57,
    african: 0.65, asian: 0.1, caucasian: 0.25, eyes: 'brown', hair: 'ponytail01', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    outfit: 'none', top: 'tropical_short_shirt', bottom: 'suit_trousers', shoes: 'sneakers', accessories: ['epaulette_accent', 'medical_emblem', 'gloves'], carry: 'briefcase',
    garmentStyles: { tropical_short_shirt: { pattern: 'solid', color: '#e6edf0', color2: '#e6edf0' }, epaulette_accent: { pattern: 'solid', color: '#137e86' }, suit_trousers: { pattern: 'suiting', color: '#1b4b58', color2: '#284e59' }, sneakers: { pattern: 'workwear', color: '#e9ecef' }, gloves: { pattern: 'nappa', color: '#293d53' }, briefcase: { pattern: 'nappa', color: '#d94a50' } },
  },
  'The Nurse': {
    gender: 0, age: 0.46, muscle: 0.45, weight: 0.5, height: 0.55, proportions: 0.85,
    african: 0.78, asian: 0.04, caucasian: 0.18, eyes: 'blackbrown', hair: 'ponytail01', hairTint: '#1f1712', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'scrub_top', bottom: 'suit_trousers', shoes: 'sneakers', accessories: ['stethoscope', 'watch_silver'],
    garmentStyles: { scrub_top: { pattern: 'solid', color: '#1f9aa2', color2: '#1c8f97' }, suit_trousers: { pattern: 'suiting', color: '#1c8890', color2: '#1c8890' }, stethoscope: { pattern: 'solid', color: '#17181b', color2: '#c9ccd1' }, sneakers: { pattern: 'workwear', color: '#eef0f2' } },
  },
  'The Doctor': {
    gender: 1, age: 0.58, muscle: 0.5, weight: 0.5, height: 0.6,
    african: 0.2, asian: 0.62, caucasian: 0.18, eyes: 'darkbrown', hair: 'short02', expression: 'neutral',
    outfit: 'none', top: 'scrub_top', jacket: 'overcoat', bottom: 'suit_trousers', shoes: 'shoes02', accessories: ['stethoscope', 'watch_silver'],
    garmentStyles: { scrub_top: { pattern: 'solid', color: '#3d5f8f', color2: '#38598a' }, overcoat: { pattern: 'solid', color: '#f3f4f2', color2: '#e6e8e6' }, suit_trousers: { pattern: 'suiting', color: '#38598a', color2: '#38598a' }, stethoscope: { pattern: 'solid', color: '#17181b', color2: '#c9ccd1' } },
  },
  'The Lab Scientist': {
    gender: 0, age: 0.5, muscle: 0.42, weight: 0.45, height: 0.54, proportions: 0.85,
    african: 0.08, asian: 0.12, caucasian: 0.8, eyes: 'green', hair: 'bob02', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'silk_blouse', jacket: 'overcoat', bottom: 'suit_trousers', shoes: 'shoes03', accessories: ['watch_silver'],
    garmentStyles: { silk_blouse: { pattern: 'solid', color: '#9fb6cc' }, overcoat: { pattern: 'solid', color: '#f3f4f2', color2: '#e6e8e6' }, suit_trousers: { pattern: 'suiting', color: '#2b2f36', color2: '#30343b' } },
  },
  'The Chef': {
    gender: 1, age: 0.55, muscle: 0.5, weight: 0.6, height: 0.55,
    african: 0.3, asian: 0.05, caucasian: 0.65, eyes: 'brown', hair: 'short01', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'chef_jacket', bottom: 'suit_trousers', shoes: 'sneakers', hat: 'chef_hat', accessories: ['apron'],
    garmentStyles: { chef_jacket: { pattern: 'solid', color: '#f4f4f1', color2: '#1d1f24' }, suit_trousers: { pattern: 'suiting', color: '#2b2d31', color2: '#3a3c41' }, apron: { pattern: 'solid', color: '#1d1f24', color2: '#1d1f24' }, sneakers: { pattern: 'workwear', color: '#1c1d20' } },
  },
  'The Photographer': {
    gender: 0, age: 0.48, muscle: 0.45, weight: 0.45, height: 0.56, proportions: 0.85,
    african: 0.1, asian: 0.75, caucasian: 0.15, eyes: 'darkbrown', hair: 'ponytail01', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'camp_shirt', bottom: 'cargo_pants', shoes: 'sneakers', accessories: ['camera', 'watch_silver'],
    garmentStyles: { camp_shirt: { pattern: 'linen', color: '#5f6b52', color2: '#5f6b52' }, cargo_pants: { pattern: 'khaki', color: '#b5a383', color2: '#8c7b5e' }, sneakers: { pattern: 'workwear', color: '#e6e3dc' } },
  },
  'The Flight Attendant': {
    gender: 0, age: 0.5, muscle: 0.46, weight: 0.48, height: 0.58, proportions: 0.9, breastSize: 0.72, breastFirmness: 0.67,
    modifiers: { 'torso/torso-scale-horiz': -0.22, 'hip/hip-scale-horiz': 0.45, 'buttocks/buttocks-volume': 0.38 },
    african: 0.18, asian: 0.58, caucasian: 0.24, eyes: 'brown', hair: 'ponytail01', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'uniform_camp_shirt', bottom: 'fitted_mini_skirt', shoes: 'heels', accessories: ['watch_silver', 'neck_scarf'],
    garmentStyles: { neck_scarf: { pattern: 'solid', color: '#b52f3c', color2: '#b52f3c' }, uniform_camp_shirt: { pattern: 'solid', color: '#f4f0e8', color2: '#d0a267' }, fitted_mini_skirt: { pattern: 'suiting', color: '#253e60', color2: '#253e60' }, heels: { pattern: 'nappa', color: '#253e60', color2: '#171c29' } },
  },
  'The Airline Pilot': {
    gender: 1, age: 0.62, muscle: 0.55, weight: 0.5, height: 0.62, proportions: 0.6,
    african: 0.12, asian: 0.08, caucasian: 0.8, eyes: 'brown', hair: 'short02', eyebrows: 'eyebrow001', facialHair: 'none', expression: 'neutral',
    outfit: 'none', top: 'uniform_camp_shirt', bottom: 'suit_trousers', shoes: 'oxfords', accessories: ['aviators', 'watch_silver'],
    garmentStyles: { uniform_camp_shirt: { pattern: 'solid', color: '#f6f6f3', color2: '#c9a54a' }, suit_trousers: { pattern: 'suiting', color: '#1b2433', color2: '#1b2433' }, oxfords: { pattern: 'patent', color: '#111215' } },
  },
  'The Dispatch Rider': {
    gender: 1, age: 0.49, muscle: 0.62, weight: 0.47, height: 0.56,
    african: 1, asian: 0, caucasian: 0, eyes: 'blackbrown', hair: 'buzz', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'techwear_jacket', bottom: 'fatigue_pants', shoes: 'combat_boots', accessories: ['open_face_helmet', 'sport_gloves'],
    garmentStyles: { techwear_jacket: { pattern: 'techwear', color: '#535a60', color2: '#31383d' }, fatigue_pants: { pattern: 'solid', color: '#3b4045' }, open_face_helmet: { pattern: 'solid', color: '#202123', color2: '#777a7d' } },
    vehicle: 'motorcycle', vehicleStyle: { ...DEFAULT_VEHICLE_STYLE, color: '#e77838', accentColor: '#26343e', seatColor: '#252729', deliveryBox: true },
  },
  'The Road Worker': {
    gender: 1, age: 0.6, muscle: 0.72, weight: 0.6, height: 0.6,
    african: 0.55, asian: 0.05, caucasian: 0.4, eyes: 'brown', hair: 'buzz', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'uniform_shirt_long', bottom: 'baggy_jeans', shoes: 'combat_boots', hat: 'hard_hat', accessories: ['reflective_vest', 'gloves'],
    garmentStyles: { uniform_shirt_long: { pattern: 'solid', color: '#3c4a5c', color2: '#3c4a5c' }, baggy_jeans: { pattern: 'denim', color: '#33475f', color2: '#7d93ad' }, reflective_vest: { pattern: 'solid', color: '#ff7a1c', color2: '#dfe3e8' }, hard_hat: { pattern: 'solid', color: '#f2b51d', color2: '#f2b51d' }, gloves: { pattern: 'leather', color: '#b58a52' } },
  },
  'The Street Racer': {
    gender: 0, age: 0.5, muscle: 0.64, weight: 0.38, height: 0.59, proportions: 0.87,
    african: 0.12, asian: 0.2, caucasian: 0.68, eyes: 'brown', hair: 'ponytail01', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'racer_casual_shirt', jacket: 'racing_jacket', bottom: 'cargo_pants', shoes: 'sneakers', accessories: ['open_face_helmet', 'sport_gloves'],
    garmentStyles: { cargo_pants: { pattern: 'solid', color: '#292b30', color2: '#c52633' }, racing_jacket: { pattern: 'leather', color: '#24262b', color2: '#c52633' }, open_face_helmet: { pattern: 'solid', color: '#202123', color2: '#c52633' }, sneakers: { pattern: 'workwear', color: '#292d35', color2: '#c52633' } },
    vehicle: 'sports_car', vehicleStyle: { ...DEFAULT_VEHICLE_STYLE, color: '#d83c39', accentColor: '#17181d', finish: 'gloss', variant: 'sport', livery: 'racing', number: 7 },
  },
  'The Police Officer (USA)': {
    gender: 1, age: 0.57, muscle: 0.68, weight: 0.54, height: 0.61,
    african: 0.68, asian: 0.04, caucasian: 0.28, eyes: 'brown', hair: 'buzz', facialHair: 'none', expression: 'neutral',
    outfit: 'none', top: 'uniform_camp_shirt', bottom: 'suit_trousers', shoes: 'shoes03', accessories: ['police_badge', 'police_nameplate', 'utility_belt', 'watch_silver'],
    garmentStyles: { uniform_camp_shirt: { pattern: 'solid', color: '#233654', color2: '#c8b479' }, suit_trousers: { pattern: 'suiting', color: '#1d2e49', color2: '#1d2e49' }, police_badge: { pattern: 'solid', color: '#c9ad56' }, police_nameplate: { pattern: 'solid', color: '#c9ad56' }, utility_belt: { pattern: 'leather', color: '#16191e' } },
  },
  'The MMA Fighter': {
    gender: 1, age: 0.5, muscle: 0.95, weight: 0.59, height: 0.61, proportions: 0.82,
    african: 0.18, asian: 0.13, caucasian: 0.69, eyes: 'brown', hair: 'buzz', facialHair: 'stubble', tattoos: ['sleeve_r'], expression: 'neutral',
    outfit: 'none', top: 'singlet', bottom: 'resort_shorts', shoes: 'sneakers', accessories: ['sport_gloves'],
    garmentStyles: { singlet: { pattern: 'rib', color: '#202126' }, resort_shorts: { pattern: 'solid', color: '#29292e', color2: '#cb3439' }, sport_gloves: { pattern: 'nappa', color: '#1c1d20', color2: '#35363a' }, sneakers: { pattern: 'workwear', color: '#212429', color2: '#d8d9da' } },
  },
  'The Mob Boss': {
    gender: 1, age: 0.69, muscle: 0.7, weight: 0.77, height: 0.64,
    african: 0, asian: 0.03, caucasian: 0.97, eyes: 'grey', hair: 'buzz', facialHair: 'short_beard', expression: 'neutral',
    outfit: 'none', top: 'fatigue_shirt', jacket: 'fur_jacket', bottom: 'suit_trousers', shoes: 'combat_boots', accessories: ['sunglasses', 'gold_ring', 'watch_gold'],
    garmentStyles: { fatigue_shirt: { pattern: 'solid', color: '#3a3b3e', color2: '#3a3b3e' }, fur_jacket: { pattern: 'leather', color: '#30251f', color2: '#c2a27e' }, suit_trousers: { pattern: 'suiting', color: '#242427' } },
  },
  'The Clown': {
    gender: 1, age: 0.54, muscle: 0.5, weight: 0.58, height: 0.58,
    african: 0.45, asian: 0.08, caucasian: 0.47, eyes: 'lightblue', hair: 'mohawk', hairColor: '#e94735', eyebrows: 'none', expression: 'neutral',
    outfit: 'none', top: 'tropical_short_shirt', jacket: 'suit_jacket', bottom: 'suit_trousers', shoes: 'sneakers', accessories: ['clown_face'],
    garmentStyles: { tropical_short_shirt: { pattern: 'solid', color: '#fff5df', color2: '#e63542' }, suit_jacket: { pattern: 'solid', color: '#6542a4', color2: '#f1c942' }, suit_trousers: { pattern: 'solid', color: '#6542a4', color2: '#f1c942' }, sneakers: { pattern: 'workwear', color: '#f4bc35', color2: '#d83a3e' } },
  },
  'The Masked Robber': {
    gender: 1, age: 0.51, muscle: 0.7, weight: 0.47, height: 0.59,
    african: 0.35, asian: 0.13, caucasian: 0.52, eyes: 'brown', hair: 'none', expression: 'neutral',
    outfit: 'none', top: 'techwear_jacket', bottom: 'techwear_pants', shoes: 'combat_boots', accessories: ['face_mask', 'gloves'], weapon: 'pistol',
    garmentStyles: { techwear_jacket: { pattern: 'solid', color: '#282b31', color2: '#34373d' }, techwear_pants: { pattern: 'solid', color: '#22252a' }, face_mask: { pattern: 'rib', color: '#141518' }, gloves: { pattern: 'nappa', color: '#17191c' } },
  },
  // Bride: a strapless ivory satin ball gown with a sweetheart neckline, pearl-beaded bodice and a
  // chapel train, a sheer fingertip veil on a pearl comb, a pearl necklace, ivory pumps.
  'The Getaway Driver': {
    gender: 1, age: 0.48, muscle: 0.62, weight: 0.5, height: 0.6,
    african: 0.3, asian: 0.1, caucasian: 0.6, eyes: 'brown', hair: 'none', expression: 'neutral',
    outfit: 'none', top: 'racer_casual_shirt', jacket: 'racing_jacket_long', bottom: 'cargo_pants', shoes: 'sneakers', accessories: ['face_mask', 'sport_gloves'],
    garmentStyles: { racer_casual_shirt: { pattern: 'solid', color: '#1b1c1f', color2: '#1b1c1f' }, racing_jacket_long: { pattern: 'solid', color: '#1d1f24', color2: '#e0a21d' }, cargo_pants: { pattern: 'solid', color: '#2a2c31', color2: '#202226' }, face_mask: { pattern: 'rib', color: '#141518' }, sport_gloves: { pattern: 'nappa', color: '#17181b', color2: '#2e3034' }, sneakers: { pattern: 'workwear', color: '#202226', color2: '#e0a21d' } },
    vehicle: 'sports_car', vehicleStyle: { ...DEFAULT_VEHICLE_STYLE, color: '#1e2024', accentColor: '#e0a21d', finish: 'matte', variant: 'sport' },
  },
  'The Security Guard': {
    gender: 1, age: 0.55, muscle: 0.75, weight: 0.62, height: 0.63,
    african: 0.82, asian: 0.03, caucasian: 0.15, eyes: 'blackbrown', hair: 'buzz', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'uniform_camp_shirt', bottom: 'suit_trousers', shoes: 'combat_boots', accessories: ['police_badge', 'utility_belt', 'earpiece', 'watch_silver'],
    garmentStyles: { uniform_camp_shirt: { pattern: 'solid', color: '#1b1c20', color2: '#3a3c42' }, suit_trousers: { pattern: 'suiting', color: '#17181b', color2: '#17181b' }, police_badge: { pattern: 'solid', color: '#c9ccd1' }, utility_belt: { pattern: 'leather', color: '#101114' } },
  },
  'The Motorcycle Cop': {
    gender: 1, age: 0.52, muscle: 0.7, weight: 0.52, height: 0.62,
    african: 0.2, asian: 0.12, caucasian: 0.68, eyes: 'brown', hair: 'buzz', facialHair: 'mustache_stubble', expression: 'neutral',
    outfit: 'none', top: 'uniform_camp_shirt', bottom: 'suit_trousers', shoes: 'combat_boots', accessories: ['open_face_helmet', 'aviators', 'police_badge', 'utility_belt', 'gloves'],
    garmentStyles: { uniform_camp_shirt: { pattern: 'solid', color: '#2b3e5e', color2: '#c8b479' }, suit_trousers: { pattern: 'suiting', color: '#1d2e49', color2: '#1d2e49' }, open_face_helmet: { pattern: 'solid', color: '#eef0f2', color2: '#1d2e49' }, police_badge: { pattern: 'solid', color: '#c9ad56' }, utility_belt: { pattern: 'leather', color: '#16191e' } },
    vehicle: 'motorcycle', vehicleStyle: { ...DEFAULT_VEHICLE_STYLE, color: '#eef0f2', accentColor: '#1d2e49', finish: 'gloss', variant: 'sport' },
  },
  'The Army Medic': {
    gender: 1, age: 0.5, muscle: 0.68, weight: 0.5, height: 0.6,
    african: 0.25, asian: 0.2, caucasian: 0.55, eyes: 'brown', hair: 'buzz', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'fatigue_shirt', bottom: 'fatigue_pants', shoes: 'combat_boots', accessories: ['helmet', 'medical_emblem', 'belt'],
    garmentStyles: { fatigue_shirt: { pattern: 'camo', color: '#5b6b3a', color2: '#8a7d55' }, fatigue_pants: { pattern: 'camo', color: '#5b6b3a', color2: '#8a7d55' }, helmet: { pattern: 'solid', color: '#4d5634', color2: '#6c7048' }, medical_emblem: { pattern: 'solid', color: '#d23a45' }, belt: { pattern: 'leather', color: '#2b2a24' } },
  },
  'The Bride': {
    gender: 0, age: 0.53, muscle: 0.45, weight: 0.42, height: 0.55, proportions: 0.9, breastSize: 0.55,
    african: 0.7, asian: 0, caucasian: 0.3, eyes: 'brown', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'bob02', hairTint: '#3a2820', earrings: 'pearl_drops', earringMetal: 'silver', expression: 'neutral',
    outfit: 'set_wedding_gown', shoes: 'heels', accessories: ['bridal_veil', 'pearl_necklace'],
    garmentStyles: { heels: { pattern: 'nappa', color: '#efe7d8' } },
  },
  // Spy on a covert mission: a long black halter gown with a flared train, a discreet earpiece and
  // black patent pumps.
  'The Covert Spy': {
    gender: 0, age: 0.56, muscle: 0.55, weight: 0.38, height: 0.62, proportions: 0.95, breastSize: 0.6, breastFirmness: 0.65,
    african: 0.05, asian: 0.1, caucasian: 0.85, eyes: 'green', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'long01', hairTint: '#2a1a14', earrings: 'studs', earringMetal: 'gold', expression: 'neutral',
    outfit: 'toigo_halter_dress_with_fluted_skirt', shoes: 'heels', accessories: ['earpiece'],
    garmentStyles: { heels: { pattern: 'patent', color: '#141416' } },
  },
  // Professional hitman: slim black suit, white shirt and black tie, black leather gloves, polished
  // oxfords, a steel watch and a discreet earpiece; shaved head, a pistol in hand.
  'The Professional Hitman': {
    gender: 1, age: 0.64, muscle: 0.7, weight: 0.45, height: 0.6, proportions: 0.75,
    african: 0.12, asian: 0.1, caucasian: 0.78, eyes: 'grey', eyebrows: 'eyebrow007',
    hair: 'none', facialHair: 'none', expression: 'neutral',
    modifiers: { 'chin/chin-prominent': 0.3, 'cheek/cheek-bones': 0.3, 'cheek/cheek-bones:decr|incr': 0.3 },
    outfit: 'set_suit_tie', shoes: 'oxfords', weapon: 'pistol', accessories: ['gloves', 'watch_silver', 'earpiece'],
    garmentStyles: { set_suit_tie: { pattern: 'suiting', color: '#141416', color2: '#26262c' }, suit_shirt_tie: { pattern: 'solid', color: '#f4f4f2', color2: '#101012' } },
  },
  // Hired bodyguard: a big, heavy-set man in a black suit, white shirt and black tie, earpiece and
  // dark sunglasses; shaved head.
  'The Bodyguard': {
    gender: 1, age: 0.6, muscle: 1, weight: 0.85, height: 0.64, proportions: 0.5,
    african: 0, asian: 0, caucasian: 1, eyes: 'lightblue', eyebrows: 'eyebrow001',
    hair: 'none', facialHair: 'stubble', beardColor: '#6a5242', expression: 'neutral',
    modifiers: { 'neck/neck-scale-horiz': 0.5, 'chin/chin-width': 0.3, 'head/head-square': 0.4 },
    outfit: 'set_suit_tie', shoes: 'oxfords', accessories: ['earpiece', 'sunglasses', 'watch_silver'],
    garmentStyles: { set_suit_tie: { pattern: 'suiting', color: '#17181b', color2: '#2a2c32' }, suit_shirt_tie: { pattern: 'solid', color: '#f4f4f2', color2: '#121214' }, sunglasses: { pattern: 'solid', color: '#121212', color2: '#151515' } },
  },
  // Corporate high-flier: a charcoal suit, pale blue shirt and burgundy repp tie, brown oxfords, a gold
  // watch and a leather briefcase; neat short hair.
  'The Corporate High-Flier': {
    gender: 1, age: 0.62, muscle: 0.5, weight: 0.5, height: 0.6, proportions: 0.7,
    african: 0.1, asian: 0.1, caucasian: 0.8, eyes: 'brown', eyebrows: 'eyebrow001',
    hair: 'short04', hairTint: '#4a3a30', facialHair: 'none', expression: 'neutral',
    outfit: 'set_suit_tie', shoes: 'oxfords', carry: 'briefcase', accessories: ['watch_gold'],
    garmentStyles: {
      set_suit_tie: { pattern: 'suiting', color: '#34373e', color2: '#4a4e57' },
      suit_shirt_tie: { pattern: 'striped', color: '#d6e4f3', color2: '#6e1724' },
      oxfords: { pattern: 'nappa', color: '#4a2a18', color2: '#2a1a10' },
    },
  },
  // Priest with a dark secret: black clerical shirt and tab collar, a long black overcoat, black
  // trousers, a silver cross on a long chain, black leather gloves and polished oxfords.
  'The Priest': {
    gender: 1, age: 0.6, muscle: 0.62, weight: 0.48, height: 0.62, proportions: 0.7,
    african: 0.05, asian: 0.05, caucasian: 0.9, eyes: 'brown', eyebrows: 'eyebrow007',
    hair: 'short04', hairTint: '#3a2e26', facialHair: 'stubble', beardColor: '#2a2018', expression: 'neutral',
    modifiers: { 'chin/chin-prominent': 0.3, 'cheek/cheek-bones': 0.25, 'cheek/cheek-bones:decr|incr': 0.25 },
    outfit: 'set_clergy', shoes: 'oxfords', accessories: ['silver_cross', 'gloves'],
  },
  // Executive: a cream tailored pantsuit over a champagne silk blouse, pointed nude heels, an ivory
  // top-handle handbag, a fine gold pendant, gold watch and studs, and aviators.
  'The Female Executive': {
    gender: 0, age: 0.52, muscle: 0.65, weight: 0.38, height: 0.58, proportions: 0.85, breastSize: 0.55,
    african: 0.24, asian: 0.68, caucasian: 0, eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', hair: 'long01',
    earrings: 'studs', earringMetal: 'gold',
    outfit: 'set_pantsuit', shoes: 'heels', carry: 'handbag', accessories: ['fine_pendant', 'watch_gold', 'aviators'],
    garmentStyles: { heels: { pattern: 'patent', color: '#e2c6ab' } },
  },
  // Gulf oil tycoon: a white thobe, red-and-white keffiyeh with a black agal, gold chain, gold watch
  // and signet ring, dark sunglasses and black leather slides.
  'The Arabian Oil Tycoon': {
    gender: 1, age: 0.56, muscle: 0.6, weight: 0.58, height: 0.6, proportions: 0.6,
    african: 0.15, asian: 0.25, caucasian: 0.6, eyes: 'blackbrown', eyebrows: 'eyebrow001',
    hair: 'short02', facialHair: 'stubble', beardColor: '#1a120d', expression: 'neutral',
    outfit: 'set_thobe', shoes: 'slides', hat: 'keffiyeh', accessories: ['gold_necklace_long', 'watch_gold', 'gold_ring', 'sunglasses'],
    garmentStyles: { sunglasses: { pattern: 'solid', color: '#151311', color2: '#161616' } },
  },
  // 80s Miami: a pastel pink suit worn open over a tropical-print shirt unbuttoned to the chest,
  // layered gold chains, a gold watch, aviators and oxblood horsebit loafers without socks.
  'The Miami Dealer': {
    gender: 1, age: 0.5, muscle: 0.6, weight: 0.48, height: 0.62, proportions: 0.6,
    african: 0.1, asian: 0.05, caucasian: 0.85, eyes: 'brown', eyebrows: 'eyebrow001',
    hair: 'short02', facialHair: 'mustache_stubble', beardColor: '#5e4130', expression: 'neutral',
    outfit: 'set_pastel_suit', shoes: 'loafers', accessories: ['gold_chains', 'aviators', 'watch_gold'],
  },
  // Orange DOC jumpsuit, sleeves and legs rolled, worn grey sneakers and a makeshift canvas pack;
  // messy hair, stubble and inked arms.
  'The Prison Escapee': {
    gender: 1, age: 0.55, muscle: 0.6, weight: 0.5, height: 0.6, proportions: 0.6,
    african: 0.05, asian: 0.05, caucasian: 0.9, eyes: 'brown', eyebrows: 'eyebrow001',
    hair: 'short02', facialHair: 'stubble', beardColor: '#2a1e16', expression: 'neutral',
    tattoos: ['sleeve_r', 'forearm_l'],
    outfit: 'set_prison_jumpsuit', shoes: 'sneakers', accessories: [], carry: 'backpack',
    garmentStyles: { sneakers: { pattern: 'workwear', color: '#8e8a82', color2: '#6f6b64' } },
  },
  'The Gangster': {
    gender: 1, age: 0.6, muscle: 0.62, weight: 0.78, height: 0.62, proportions: 0.6,
    african: 1, asian: 0, caucasian: 0, eyes: 'blackbrown', eyebrows: 'eyebrow001',
    hair: 'buzz', facialHair: 'stubble', beardColor: '#15100c', expression: 'neutral',
    outfit: 'set_street_tee_jeans', shoes: 'sneakers', hat: 'baseball_cap', accessories: ['cuban_chain', 'watch_gold'],
    earrings: 'studs', earringMetal: 'gold',
  },
  'The Beach Dude': {
    gender: 1, age: 0.47, muscle: 0.68, weight: 0.42, height: 0.6,
    african: 0.25, asian: 0.05, caucasian: 0.7, eyes: 'brownlight', hair: 'short03', hairTint: '#b88a4a', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'none', bottom: 'resort_shorts', shoes: 'flipflops', accessories: ['sunglasses'],
    garmentStyles: { resort_shorts: { pattern: 'tropical', color: '#1f5f8b', color2: '#f2c14e' } },
  },
  'The Beach Girl': {
    gender: 0, age: 0.5, muscle: 0.42, weight: 0.56, height: 0.55, proportions: 0.85, breastSize: 0.72, breastFirmness: 0.7,
    african: 1, asian: 0, caucasian: 0, eyes: 'blackbrown', eyebrows: 'eyebrow001', eyelashes: 'eyelashes02',
    hair: 'long01', hairTint: '#2a1d16', earrings: 'small_hoops', earringMetal: 'gold',
    outfit: 'set_gold_bikini', shoes: 'flipflops', accessories: ['sunglasses'], carry: 'straw_tote',
  },
  'Athletic man': {},
  'Athletic woman': {
    gender: 0, muscle: 0.6, weight: 0.45, height: 0.55, african: 0.15, asian: 0.15, caucasian: 0.7, breastSize: 0.55, hair: 'ponytail01',
    outfit: 'female_sportsuit01', shoes: 'shoes03', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', eyes: 'green',
  },
  // Gala guest: a floor-length red halter gown with a train, long straight hair, red lips and winged liner,
  // pearl drops and a fine gold chain.
  'The Gala Guest': {
    gender: 0, age: 0.54, muscle: 0.5, weight: 0.4, height: 0.62, proportions: 0.95, breastSize: 0.55, attractiveness: 0.7,
    african: 0.1, asian: 0.05, caucasian: 0.85, eyes: 'brown', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'culturalibre_hair_01', hairTint: '#3a2418', earrings: 'pearl_drops', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.8, lipstick: 'red', eyeMakeup: 'winged',
    outfit: 'toigo_halter_dress_with_fluted_skirt', outfitTint: '#b0182a', outfitPattern: 'solid', shoes: 'heels', accessories: ['fine_pendant'],
    garmentStyles: { heels: { pattern: 'patent', color: '#7a0e1a' } },
  },
  // Jazz singer: a black flapper dress, a curled-under bob with a fringe, berry lips and smoky eyes, a pearl necklace.
  'The Jazz Singer': {
    gender: 0, age: 0.56, muscle: 0.45, weight: 0.42, height: 0.55, proportions: 0.9, breastSize: 0.5, attractiveness: 0.65,
    african: 0.9, asian: 0, caucasian: 0.1, eyes: 'blackbrown', eyebrows: 'eyebrow011', eyelashes: 'eyelashes02',
    hair: 'toigo_curled_under_bob_with_bangs', hairTint: '#1a120e', earrings: 'pearl_drops', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.6, lipstick: 'berry', eyeMakeup: 'smoky',
    outfit: 'aethelraed_flapper_dress', outfitTint: '#1a1a1e', outfitPattern: 'solid', shoes: 'heels', accessories: ['pearl_necklace', 'bangles'],
    garmentStyles: { heels: { pattern: 'patent', color: '#1a1a1e' } },
  },
  // Power lawyer: a charcoal herringbone double-breasted suit, a sharp blunt bob, nude lips and soft eye makeup, a gold watch
  // and a briefcase.
  'The Power Lawyer': {
    gender: 0, age: 0.62, muscle: 0.5, weight: 0.42, height: 0.62, proportions: 0.85, breastSize: 0.5, attractiveness: 0.72,
    african: 0.05, asian: 0.85, caucasian: 0.1, eyes: 'darkbrown', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'toigo_blunt_bob', hairTint: '#141010', earrings: 'studs', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.5, lipstick: 'nude', eyeMakeup: 'soft',
    outfit: 'toigo_female_double-breasted_suit', shoes: 'heels', carry: 'briefcase', accessories: ['watch_gold'],
    garmentStyles: { heels: { pattern: 'patent', color: '#141416' } },
  },
  // Newsreader: a black skirt suit with a white blouse and a cameo brooch, an inverted bob, pink lips and soft eye makeup, pearl drops.
  'The Newsreader': {
    gender: 0, age: 0.6, muscle: 0.45, weight: 0.45, height: 0.58, proportions: 0.85, breastSize: 0.5, attractiveness: 0.62,
    african: 0.55, asian: 0.05, caucasian: 0.4, eyes: 'brown', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'toigo_inverted_bob', hairTint: '#2a1a12', earrings: 'pearl_drops', earringMetal: 'silver', expression: 'neutral',
    makeup: 0.6, lipstick: 'pink', eyeMakeup: 'soft',
    outfit: 'toigo_female_suit', shoes: 'heels',
    garmentStyles: { heels: { pattern: 'nappa', color: '#141416' } },
  },
  // Party girl: a black strapless ruffle dress, a braided bun, pink lips and winged liner, small gold hoops.
  'The Party Girl': {
    gender: 0, age: 0.5, muscle: 0.5, weight: 0.38, height: 0.56, proportions: 0.95, breastSize: 0.55, attractiveness: 0.7,
    african: 0.1, asian: 0.1, caucasian: 0.8, eyes: 'bluegreen', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'elvs_reverse_french_braid_bun', hairTint: '#8a5a30', earrings: 'small_hoops', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.8, lipstick: 'pink', eyeMakeup: 'winged',
    outfit: 'toigo_strapless_ruffle_top_dress', outfitTint: '#1a1a1e', outfitPattern: 'solid', shoes: 'heels', accessories: ['bangles'],
    garmentStyles: { heels: { pattern: 'patent', color: '#141416' } },
  },
  // Garden party guest: the tiered floral dress as made, a French braid, coral lips and soft eye makeup.
  'The Garden Party Guest': {
    gender: 0, age: 0.55, muscle: 0.45, weight: 0.45, height: 0.55, proportions: 0.85, breastSize: 0.5, attractiveness: 0.6,
    african: 0.05, asian: 0.2, caucasian: 0.75, eyes: 'lightblue', eyebrows: 'eyebrow011', eyelashes: 'eyelashes02',
    hair: 'elvs_french_braid_variation', hairTint: '#c8a070', earrings: 'studs', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.45, lipstick: 'coral', eyeMakeup: 'soft',
    outfit: 'toigo_dress_with_tiered_skirt', shoes: 'sandals', carry: 'straw_tote', accessories: ['sunglasses_sleek'],
  },
  // Gallery owner: a black cut-out dress, a blunt bob with a fringe, plum lips and winged liner, a long gold chain.
  'The Gallery Owner': {
    gender: 0, age: 0.64, muscle: 0.45, weight: 0.4, height: 0.62, proportions: 0.9, breastSize: 0.45, attractiveness: 0.62,
    african: 0.6, asian: 0.3, caucasian: 0.1, eyes: 'blackbrown', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'toigo_blunt_bob_with_bangs', hairTint: '#100c0a', earrings: 'big_hoops', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.75, lipstick: 'plum', eyeMakeup: 'winged',
    outfit: 'toigo_cut_out_dress', outfitTint: '#18181c', outfitPattern: 'solid', shoes: 'heels', accessories: ['gold_necklace_long'],
    garmentStyles: { heels: { pattern: 'patent', color: '#141416' } },
  },
  // Bridesmaid: the lace bodice dress in blush pink, long straight hair, rose-pink lips and soft eye makeup, pearls.
  'The Bridesmaid': {
    gender: 0, age: 0.52, muscle: 0.45, weight: 0.45, height: 0.56, proportions: 0.9, breastSize: 0.5, attractiveness: 0.62,
    african: 0.3, asian: 0.05, caucasian: 0.65, eyes: 'green', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    hair: 'culturalibre_hair_01', hairTint: '#5a3a24', earrings: 'pearl_drops', earringMetal: 'silver', expression: 'neutral',
    makeup: 0.55, lipstick: 'pink', eyeMakeup: 'soft',
    outfit: 'toigo_bodice_dress_with_lace_ruffle_skirt', outfitTint: '#f0c4cc', outfitPattern: 'solid', shoes: 'heels', accessories: ['pearl_necklace'],
    garmentStyles: { heels: { pattern: 'nappa', color: '#ead6cc' } },
  },
  // Oracle of an ancient temple: an ivory tunic, double braids, winged liner, gold necklace, arm cuffs and bangles,
  // sandals.
  'The Oracle': {
    gender: 0, age: 0.6, muscle: 0.45, weight: 0.42, height: 0.6, proportions: 0.85, breastSize: 0.45, attractiveness: 0.6,
    african: 0.35, asian: 0.1, caucasian: 0.55, eyes: 'grey', eyebrows: 'eyebrow011', eyelashes: 'eyelashes02',
    hair: 'elvs_double_mh_braid', hairTint: '#2a1a12', earrings: 'big_hoops', earringMetal: 'gold', expression: 'neutral',
    makeup: 0.55, lipstick: 'nude', eyeMakeup: 'winged',
    outfit: 'wdg_mycenaean_tunic', outfitTint: '#f2ece0', outfitPattern: 'solid', shoes: 'sandals', accessories: ['gold_necklace', 'arm_cuffs', 'bangles'],
  },
  // A slow Sunday at home: a kimono robe, hair in a low bun, no makeup, slides and a phone.
  'The Sunday Lounger': {
    gender: 0, age: 0.58, muscle: 0.4, weight: 0.5, height: 0.54, proportions: 0.75, breastSize: 0.5, attractiveness: 0.6,
    african: 0.75, asian: 0.05, caucasian: 0.2, eyes: 'darkbrown', eyebrows: 'eyebrow011', eyelashes: 'eyelashes01',
    hair: 'rehmanpolanski_hair_bun_brown', hairTint: '#1e1410', expression: 'neutral',
    outfit: 'mindfront_kimono', shoes: 'slides', carry: 'phone',
  },
  // Gentleman at a black-tie evening: a white dinner jacket, short combed hair, polished oxfords, a gold watch.
  'The Gentleman': {
    gender: 1, age: 0.6, muscle: 0.6, weight: 0.45, height: 0.64, proportions: 0.8, attractiveness: 0.62,
    african: 0.1, asian: 0.05, caucasian: 0.85, eyes: 'blue', eyebrows: 'eyebrow007',
    hair: 'short02', hairTint: '#2a1c14', facialHair: 'none', expression: 'neutral',
    outfit: 'toigo_suit_with_dinner_jacket', shoes: 'oxfords', accessories: ['watch_gold'],
  },
  // Best man at a wedding: a dark suit with a bow tie, short tousled hair, oxfords and a silver watch.
  'The Best Man': {
    gender: 1, age: 0.55, muscle: 0.6, weight: 0.5, height: 0.62, proportions: 0.75, attractiveness: 0.58,
    african: 0.85, asian: 0, caucasian: 0.15, eyes: 'blackbrown', eyebrows: 'eyebrow001',
    hair: 'culturalibre_hair_05', hairTint: '#141010', facialHair: 'stubble', beardColor: '#141010', expression: 'neutral',
    outfit: 'toigo_suit_with_jacket_and_bowtie', shoes: 'oxfords', accessories: ['watch_silver'],
  },
  // Father Christmas: a red velvet suit trimmed with white fur, a broad black belt with a gold buckle, a stocking cap,
  // white gloves and tall black boots; a long white beard, white hair and a portly build.
  'Santa Claus': {
    gender: 1, age: 0.83, muscle: 0.35, weight: 1, height: 0.5, proportions: 0.45, attractiveness: 0.5,
    african: 0, asian: 0, caucasian: 1, eyes: 'blue', eyebrows: 'eyebrow006',
    hair: 'short04', hairTint: '#efece6', facialHair: 'long_beard', beardColor: '#f1eee8', expression: 'neutral',
    outfit: 'set_santa', shoes: 'tall_boots', hat: 'santa_hat', accessories: ['gloves'],
    garmentStyles: { gloves: { pattern: 'nappa', color: '#f1efe9', color2: '#000000' } },
    modifiers: { 'stomach/stomach-pregnant': 1, 'torso/torso-scale-depth': 0.45, 'torso/torso-scale-horiz': 0.2, 'hip/hip-scale-horiz': 0.2, 'head/head-fat': 0.3, 'neck/neck-scale-horiz': 0.3 },
  },
  'Businesswoman': {
    eyes: 'blackbrown',
    gender: 0, age: 0.6, muscle: 0.45, weight: 0.5, height: 0.6, hair: 'bob02', outfit: 'female_elegantsuit01',
    shoes: 'shoes02', eyebrows: 'eyebrow001', eyelashes: 'eyelashes03', african: 0.8, asian: 0.1, caucasian: 0.1,
  },
  'Heavy brute': {
    eyes: 'blackbrown',
    gender: 1, age: 0.62, muscle: 0.95, weight: 0.85, height: 0.72, proportions: 0.4, african: 0.85, asian: 0.05, caucasian: 0.1, hair: 'none',
    outfit: 'male_worksuit01', shoes: 'shoes04', eyebrows: 'eyebrow001', facialHair: 'full_beard', beardColor: '#16110d',
    modifiers: { 'head/head-fat': 0.4, 'chin/chin-width': 0.5, 'neck/neck-scale-horiz': 0.5, 'chin/chin-prominent': 0.4 },
  },
  Elder: {
    gender: 1, age: 0.95, muscle: 0.35, weight: 0.55, height: 0.4, hair: 'short04', outfit: 'male_elegantsuit01',
    shoes: 'shoes02', hat: 'fedora01', eyebrows: 'eyebrow006', african: 0.1, asian: 0.1, caucasian: 0.8,
    facialHair: 'mustache', beardColor: '#b9b2a8',
  },
  Teen: {
    gender: 0.1, age: 0.42, muscle: 0.45, weight: 0.4, height: 0.5, hair: 'long01', outfit: 'female_casualsuit02',
    shoes: 'shoes03', eyes: 'lightblue', african: 0.05, asian: 0.75, caucasian: 0.2,
  },
  'The Adventurer': {
    gender: 0, age: 0.52, muscle: 0.65, weight: 0.38, height: 0.58, proportions: 0.85, breastSize: 0.55,
    african: 0.05, asian: 0.05, caucasian: 0.9, hair: 'braid01', eyes: 'brownlight', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02',
    outfit: 'none', top: 'tank_top', bottom: 'cargo_shorts', shoes: 'combat_boots', accessories: ['utility_belt'],
    garmentStyles: { tank_top: { pattern: 'solid', color: '#3b6f73' }, cargo_shorts: { pattern: 'khaki', color: '#8f7a55' } },
  },
  'The Explorer': {
    gender: 1, age: 0.5, muscle: 0.72, weight: 0.42, height: 0.62,
    african: 0.55, asian: 0.05, caucasian: 0.4, eyes: 'brown', hair: 'short02', hairTint: '#1c1611', facialHair: 'stubble', expression: 'neutral',
    outfit: 'none', top: 'singlet', bottom: 'cargo_pants', shoes: 'combat_boots', accessories: ['utility_belt', 'watch_silver'], carry: 'backpack',
    garmentStyles: { singlet: { pattern: 'rib', color: '#24324f' }, cargo_pants: { pattern: 'camo', color: '#26324a', color2: '#5b3f27' } },
  },
  'The Basketball Player': {
    gender: 1, age: 0.45, muscle: 0.75, weight: 0.42, height: 0.9,
    african: 0.9, asian: 0, caucasian: 0.1, eyes: 'blackbrown', hair: 'buzz', expression: 'neutral',
    outfit: 'none', top: 'basketball_jersey', bottom: 'resort_shorts', shoes: 'sneakers', accessories: [],
    garmentStyles: { basketball_jersey: { pattern: 'solid', color: '#1d4fa8', color2: '#f2f2ef', number: 23 }, resort_shorts: { pattern: 'solid', color: '#1d4fa8', color2: '#f2f2ef' }, sneakers: { pattern: 'workwear', color: '#f2f2ef', color2: '#1d4fa8' } },
  },
  'The Footballer': {
    gender: 1, age: 0.42, muscle: 0.7, weight: 0.4, height: 0.6,
    african: 0.8, asian: 0, caucasian: 0.2, eyes: 'brown', hair: 'short04', expression: 'neutral',
    outfit: 'none', top: 'football_shirt', bottom: 'resort_shorts', shoes: 'shoes06', accessories: ['sport_socks'],
    garmentStyles: { football_shirt: { pattern: 'solid', color: '#1e7a3c', color2: '#f2f2ef', number: 10 }, resort_shorts: { pattern: 'solid', color: '#f2f2ef', color2: '#1e7a3c' }, sport_socks: { pattern: 'rib', color: '#1e7a3c', color2: '#f2f2ef' } },
  },
  'The Gym Instructor': {
    gender: 0, age: 0.42, muscle: 0.74, weight: 0.38, height: 0.6, proportions: 0.85, breastSize: 0.5,
    african: 0.75, asian: 0.05, caucasian: 0.2, eyes: 'brown', hair: 'ponytail01', hairTint: '#1a130e', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'tank_top', bottom: 'techwear_pants', shoes: 'sneakers', accessories: ['watch'], carry: 'gym_weights',
    garmentStyles: { tank_top: { pattern: 'solid', color: '#e4572e' }, techwear_pants: { pattern: 'solid', color: '#1b1c20', color2: '#e4572e' }, sneakers: { pattern: 'workwear', color: '#f2f2ef', color2: '#e4572e' } },
  },
  'The Powerlifter': {
    gender: 1, age: 0.45, muscle: 1, weight: 0.78, height: 0.72, proportions: 0.85,
    african: 1, asian: 0, caucasian: 0, eyes: 'blackbrown', hair: 'buzz', eyebrows: 'eyebrow003', expression: 'neutral',
    outfit: 'none', top: 'none', bottom: 'resort_shorts', shoes: 'sneakers', accessories: [], carry: 'gym_weights',
    garmentStyles: { resort_shorts: { pattern: 'solid', color: '#1b1c20', color2: '#c8381f' }, sneakers: { pattern: 'workwear', color: '#1c1d20', color2: '#c8381f' } },
    modifiers: {
      // Huge and cut: a thick neck, broad back and chest, big defined arms and legs, a tight waist.
      'torso/torso-vshape': 0.55, 'torso/torso-muscle-dorsi': 0.8, 'torso/torso-muscle-pectoral': 0.85, 'torso/torso-scale-horiz': 0.2, 'neck/neck-scale-horiz': 0.5,
      'armslegs/upperarm-muscle': 1, 'armslegs/lowerarm-muscle': 0.9, 'armslegs/upperarm-scale-horiz': 0.5, 'armslegs/upperarm-scale-depth': 0.5, 'armslegs/lowerarm-scale-horiz': 0.3,
      'armslegs/upperleg-muscle': 1, 'armslegs/lowerleg-muscle': 0.9, 'armslegs/upperleg-scale-depth': 0.25, 'armslegs/lowerleg-scale-horiz': 0.2, 'hip/hip-scale-horiz': -0.25,
    },
  },
  'The DJ': {
    gender: 0, age: 0.44, muscle: 0.45, weight: 0.45, height: 0.57, proportions: 0.9,
    african: 0.85, asian: 0, caucasian: 0.15, eyes: 'blackbrown', hair: 'afro01', eyebrows: 'eyebrow010', eyelashes: 'eyelashes02', expression: 'neutral',
    outfit: 'none', top: 'oversized_tee', bottom: 'baggy_jeans', shoes: 'sneakers', accessories: ['headphones', 'cuban_chain'],
    garmentStyles: { oversized_tee: { pattern: 'jersey', color: '#f2f2ef', color2: '#f2f2ef' }, baggy_jeans: { pattern: 'denim', color: '#37557f', color2: '#8aa4c6' }, headphones: { pattern: 'solid', color: '#17181b', color2: '#3a3c41' }, sneakers: { pattern: 'workwear', color: '#f2f2ef' } },
  },
  'The Secret Agent': {
    gender: 1, age: 0.6, muscle: 0.62, weight: 0.45, height: 0.5, proportions: 0.9,
    african: 0.05, asian: 0.05, caucasian: 0.9, hair: 'short04', eyes: 'lightblue', eyebrows: 'eyebrow007',
    outfit: 'male_elegantsuit01', shoes: 'shoes02', accessories: ['watch'],
  },
  'The Soldier': {
    gender: 1, age: 0.55, muscle: 0.8, weight: 0.55, height: 0.5, african: 0.3, asian: 0.1, caucasian: 0.6,
    hair: 'buzz', facialHair: 'stubble', eyebrows: 'eyebrow003', outfit: 'none', top: 'fatigue_shirt', bottom: 'fatigue_pants',
    shoes: 'combat_boots', accessories: ['tactical_vest', 'helmet', 'belt'],
  },
  'The Gamer': {
    gender: 1, age: 0.36, muscle: 0.4, weight: 0.52, height: 0.56,
    african: 0.1, asian: 0.7, caucasian: 0.2, eyes: 'darkbrown', hair: 'short04', expression: 'neutral',
    outfit: 'none', top: 'oversized_tee', bottom: 'baggy_jeans', shoes: 'sneakers', accessories: ['headphones'],
    garmentStyles: { oversized_tee: { pattern: 'jersey', color: '#17181c', color2: '#17181c' }, baggy_jeans: { pattern: 'denim', color: '#3c3f46', color2: '#7d838d' }, headphones: { pattern: 'solid', color: '#e9e9ec', color2: '#2fd27a' }, sneakers: { pattern: 'workwear', color: '#1c1d20', color2: '#2fd27a' } },
  },
  'The Schoolboy': {
    gender: 1, age: 0.232, muscle: 0.4, weight: 0.42, height: 0.5,
    african: 0.95, asian: 0, caucasian: 0.05, eyes: 'blackbrown', hair: 'buzz', expression: 'neutral',
    outfit: 'none', top: 'school_shirt', bottom: 'resort_shorts', shoes: 'shoes01', accessories: [], carry: 'backpack',
    garmentStyles: { school_shirt: { pattern: 'solid', color: '#9fc3e7', color2: '#9fc3e7' }, resort_shorts: { pattern: 'solid', color: '#26324f', color2: '#26324f' }, backpack: { pattern: 'solid', color: '#141518', color2: '#141518' } },
  },
  'The Schoolgirl': {
    gender: 0, age: 0.232, muscle: 0.4, weight: 0.42, height: 0.48,
    african: 0.9, asian: 0, caucasian: 0.1, eyes: 'blackbrown', hair: 'braid01', hairTint: '#17110d', eyebrows: 'eyebrow010', expression: 'neutral',
    outfit: 'none', top: 'school_shirt', bottom: 'fitted_mini_skirt', shoes: 'shoes01', accessories: [], carry: 'backpack',
    garmentStyles: { school_shirt: { pattern: 'solid', color: '#f3dc9a', color2: '#f3dc9a' }, fitted_mini_skirt: { pattern: 'solid', color: '#7a1f2b', color2: '#7a1f2b' }, backpack: { pattern: 'solid', color: '#e83f8f', color2: '#e83f8f' } },
  },
  'The Cool Kid': {
    gender: 0, age: 0.277, muscle: 0.4, weight: 0.45, height: 0.5,
    african: 0.05, asian: 0.85, caucasian: 0.1, eyes: 'darkbrown', hair: 'bob01', hairTint: '#1d1712', eyebrows: 'eyebrow010', expression: 'neutral',
    outfit: 'none', top: 'oversized_tee', bottom: 'techwear_pants', shoes: 'sneakers', accessories: ['headphones'],
    garmentStyles: { oversized_tee: { pattern: 'jersey', color: '#7a5bd1', color2: '#7a5bd1' }, techwear_pants: { pattern: 'solid', color: '#1d1f24', color2: '#1d1f24' }, headphones: { pattern: 'solid', color: '#f0c6dc', color2: '#ffffff' } },
  },
  'The Cyberpunk Hacker': {
    gender: 0.15, age: 0.45, muscle: 0.45, weight: 0.35, height: 0.5, african: 0.05, asian: 0.85, caucasian: 0.1,
    hair: 'bob02', hairTint: '#d080ff', eyes: 'ice', eyebrows: 'eyebrow012', eyelashes: 'eyelashes03',
    outfit: 'none', top: 'techwear_jacket', bottom: 'techwear_pants', shoes: 'combat_boots', accessories: ['visor', 'neon_accents'],
    earrings: 'studs', earringMetal: 'silver',
  },
  'The Wasteland Survivor': {
    gender: 0.9, age: 0.62, muscle: 0.75, weight: 0.4, height: 0.5, proportions: 0.45, african: 0.15, asian: 0.1, caucasian: 0.75,
    hair: 'mohawk', facialHair: 'short_beard', tattoos: ['sleeve_r'], earrings: 'small_hoops', earringMetal: 'silver',
    eyebrows: 'eyebrow005', outfit: 'none', top: 'tattered_shirt', bottom: 'tattered_pants', shoes: 'combat_boots',
    accessories: ['leather_armor', 'goggles', 'arm_wraps', 'belt', 'crossed_straps'],
    modifiers: { 'chin/chin-prominent': 0.3, 'head/head-square': 0.3 },
  },
  'The African Warrior': {
    eyes: 'blackbrown',
    gender: 1, age: 0.55, muscle: 1, weight: 0.55, height: 0.55, proportions: 1, african: 1, asian: 0, caucasian: 0,
    hair: 'none', eyebrows: 'eyebrow001', outfit: 'none', top: 'none', bottom: 'loincloth', underwear: false, shoes: 'none',
    accessories: [],
    garmentStyles: { loincloth: { pattern: 'adire', color: '#13234f', color2: '#3b9cff' } },
    modifiers: {
      // Balanced torso (not too triangular), big defined limbs.
      'torso/torso-vshape': 0.15, 'torso/torso-muscle-dorsi': 0.2, 'torso/torso-muscle-pectoral': 0.45, 'neck/neck-scale-horiz': 0.3,
      'armslegs/upperarm-muscle': 0.9, 'armslegs/lowerarm-muscle': 0.8, 'armslegs/upperarm-scale-horiz': 0.35, 'armslegs/upperarm-scale-depth': 0.35,
      'armslegs/lowerarm-scale-horiz': 0.2, 'armslegs/upperleg-muscle': 0.9, 'armslegs/lowerleg-muscle': 0.85,
      'armslegs/upperleg-scale-depth': 0.1, 'armslegs/lowerleg-scale-horiz': 0.15, 'hip/hip-scale-horiz': -0.35,
    },
  },
  'The Yoruba Warrior': {
    eyes: 'blackbrown',
    gender: 1, age: 0.55, muscle: 0.75, weight: 0.5, height: 0.48, african: 1, asian: 0, caucasian: 0,
    hair: 'none', eyebrows: 'eyebrow001', outfit: 'none', top: 'long_tunic', bottom: 'trousers', shoes: 'sandals',
    tattoos: ['face_marks'], facialHair: 'short_beard', beardColor: '#120e0b', tattooInk: '#1a1210',
    accessories: ['crossed_straps', 'cowrie_necklace', 'cowrie_armbands', 'amulets', 'fila_cap'],
    garmentStyles: {
      long_tunic: { pattern: 'asooke', color: '#4b1d3f', color2: '#d9b25f' },
      trousers: { pattern: 'asooke', color: '#4b1d3f', color2: '#d9b25f' },
      fila_cap: { pattern: 'asooke', color: '#4b1d3f', color2: '#d9b25f' },
    },
  },
  'The Maasai Warrior': {
    eyes: 'blackbrown',
    gender: 1, age: 0.45, muscle: 0.6, weight: 0.3, height: 0.6, proportions: 0.8, african: 1, asian: 0, caucasian: 0,
    hair: 'none', eyebrows: 'eyebrow001', outfit: 'none', top: 'none', bottom: 'wrapper_knee', shoes: 'sandals',
    accessories: ['shoulder_drape', 'bead_collar', 'bead_armbands', 'bead_headband'],
    garmentStyles: { wrapper_knee: { pattern: 'shuka', color: '#c81e1e', color2: '#1a2a6a' }, shoulder_drape: { pattern: 'shuka', color: '#c81e1e', color2: '#1a2a6a' } },
  },
  'The Zulu Warrior': {
    eyes: 'blackbrown',
    gender: 1, age: 0.5, muscle: 0.9, weight: 0.5, height: 0.5, african: 1, asian: 0, caucasian: 0,
    hair: 'none', eyebrows: 'eyebrow001', outfit: 'none', top: 'none', bottom: 'hide_aprons', shoes: 'none',
    accessories: ['fur_bands', 'feather_headband', 'bead_necklace'],
    garmentStyles: { hide_aprons: { pattern: 'hide', color: '#5a3a22', color2: '#1a1410' }, feather_headband: { pattern: 'leopard' } },
  },
  'The Dahomey Warrior': {
    gender: 0, age: 0.5, muscle: 0.8, weight: 0.42, height: 0.5, proportions: 0.85, breastSize: 0.45, african: 1, asian: 0, caucasian: 0,
    hair: 'cornrows', hairColor: '#17120f', earrings: 'small_hoops', eyes: 'blackbrown', eyebrows: 'eyebrow001', eyelashes: 'eyelashes02', outfit: 'none',
    top: 'tunic', bottom: 'wrapper_knee', shoes: 'sandals', accessories: ['waist_sash', 'amulet_bandolier', 'arm_guards', 'amulets'],
    garmentStyles: {
      tunic: { pattern: 'asooke', color: '#1f2f5c', color2: '#c9a24a' },
      wrapper_knee: { pattern: 'kente', color: '#1d6b3a', color2: '#a61b1b' },
      waist_sash: { pattern: 'solid', color: '#9b1c1c' },
    },
  },
  // Nigeria Police Force, general duty: all-black uniform (black shirt and trousers), black boots and duty belt.
  'The Police Officer (Nigeria)': {
    eyes: 'blackbrown',
    gender: 1, age: 0.56, muscle: 0.62, weight: 0.55, height: 0.52, african: 1, asian: 0, caucasian: 0,
    hair: 'buzz', facialHair: 'stubble', eyebrows: 'eyebrow001', outfit: 'none',
    top: 'uniform_shirt', bottom: 'uniform_trousers', shoes: 'combat_boots', accessories: ['beret', 'utility_belt'],
    garmentStyles: {
      uniform_shirt: { pattern: 'solid', color: '#141519', color2: '#24262c' },
      uniform_shirt_long: { pattern: 'solid', color: '#141519', color2: '#24262c' },
      uniform_trousers: { pattern: 'solid', color: '#141519' },
      beret: { pattern: 'solid', color: '#141519', color2: '#c9ccd2' },
      utility_belt: { pattern: 'leather', color: '#111111' },
    },
  },
  // FRSC marshal, No. 5b dress (FRSC dress code, 2025 compendium): beige short-sleeve shirt tucked into
  // black trousers, service belt, black boots; maroon beret with cap badge and maroon epaulettes.
  'The FRSC Officer (Nigeria)': {
    eyes: 'blackbrown',
    gender: 1, age: 0.52, muscle: 0.55, weight: 0.5, height: 0.55, african: 1, asian: 0, caucasian: 0,
    hair: 'buzz', eyebrows: 'eyebrow001', outfit: 'none',
    top: 'uniform_shirt', bottom: 'uniform_trousers', shoes: 'combat_boots', accessories: ['beret', 'belt'],
    garmentStyles: {
      uniform_shirt: { pattern: 'solid', color: '#c9b48c', color2: '#6a1b2a' },
      uniform_shirt_long: { pattern: 'solid', color: '#c9b48c', color2: '#6a1b2a' },
      uniform_trousers: { pattern: 'solid', color: '#141519' },
      beret: { pattern: 'solid', color: '#6a1b2a', color2: '#d4a845' },
      belt: { pattern: 'leather', color: '#111111' },
      reflective_vest: { pattern: 'solid', color: '#c6e82a', color2: '#d9dee4' },
    },
  },
  // American county sheriff: tan short-sleeve uniform with twin flap pockets and gold star,
  // dark olive trousers with a gold outer seam, a light felt cowboy hat, sunglasses and duty belt.
  'The American Sheriff': {
    gender: 1, age: 0.58, muscle: 0.72, weight: 0.58, height: 0.58, proportions: 0.68,
    african: 0.2, asian: 0.05, caucasian: 0.75, eyes: 'brown', eyebrows: 'eyebrow001',
    hair: 'short02', hairTint: '#2a2018', facialHair: 'stubble', beardColor: '#30251d', expression: 'neutral',
    outfit: 'none', top: 'sheriff_shirt', bottom: 'sheriff_trousers', shoes: 'shoes03', hat: 'none',
    accessories: ['cowboy_hat', 'utility_belt', 'sunglasses', 'watch'],
    garmentStyles: {
      sheriff_shirt: { pattern: 'khaki', color: '#b7a487', color2: '#4c3626' },
      sheriff_trousers: { pattern: 'solid', color: '#34352d', color2: '#d1ae61' },
      cowboy_hat: { pattern: 'solid', color: '#d3bea0', color2: '#5a3926' },
      utility_belt: { pattern: 'leather', color: '#241910', color2: '#b58a49' },
      shoes03: { pattern: 'nappa', color: '#59351f', color2: '#24170f' },
      sunglasses: { pattern: 'solid', color: '#171311', color2: '#30251d' },
      watch: { pattern: 'solid', color: '#4a3322', color2: '#c4a25a' },
    },
  },
  Detective: {
    gender: 0.95, age: 0.65, muscle: 0.55, weight: 0.5, height: 0.55, african: 0.2, asian: 0.6, caucasian: 0.2, hair: 'short01', outfit: 'male_casualsuit05',
    hat: 'fedora_cocked', shoes: 'shoes06', eyes: 'grey', eyebrows: 'eyebrow007', facialHair: 'stubble', beardColor: '#1a1410',
  },
};

const pick = <T,>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)];

/** Random but plausible human. Keeps output settings from `base`. */
export function randomParams(seed: number, cat: Catalog, base: HumanParams = DEFAULT_PARAMS): HumanParams {
  const r = rng(seed);
  const range = (lo: number, hi: number) => lo + (hi - lo) * r();
  const bell = (s: number) => (r() + r() + r() - 1.5) * s; // ~normal, mean 0
  const female = r() < 0.5;
  const ids = (items: { id: string; tags: string[] }[], tag?: string) =>
    items.filter((i) => !tag || i.tags.some((t) => t.toLowerCase() === tag) || !i.tags.some((t) => /^(male|female)$/i.test(t))).map((i) => i.id);
  const FEMALE_HAIR = ['bob01', 'bob02', 'braid01', 'long01', 'ponytail01', 'afro01', 'short02'];
  const MALE_HAIR = ['short01', 'short02', 'short03', 'short04', 'afro01', 'none', 'buzz', 'cornrows', 'box_braids'];
  const NATURAL = ['#15100c', '#241a13', '#3b2a1d', '#5a3e27', '#7a5a38', '#a8875c'];
  const FACIAL: HumanParams['facialHair'][] = ['none', 'none', 'none', 'stubble', 'stubble', 'mustache', 'goatee', 'short_beard', 'full_beard'];
  const TATTOO_POOL: HumanParams['tattoos'][number][] = ['armband_l', 'sleeve_r', 'forearm_l', 'chest', 'back'];
  // Ethnic mix: usually dominated by one group.
  const mix = [r() ** 3, r() ** 3, r() ** 3];
  mix[Math.floor(r() * 3)] += 1;
  const sum = mix[0] + mix[1] + mix[2];

  const modifiers: Record<string, number> = {};
  const sliders = cat.sliders.filter((g) => /face|head|nose|mouth|eye|ear|chin|cheek|forehead/i.test(g.category + g.group)).flatMap((g) => g.sliders);
  for (let i = 0; i < 18 && sliders.length; i++) {
    const s = pick(r, sliders);
    modifiers[s.id] = s.bipolar ? Math.max(-1, Math.min(1, bell(0.55))) : range(0, 0.5);
  }
  const outfits = ids(cat.outfits.filter((o) => !o.slot), female ? 'female' : 'male');
  // Ara Style's pieces and shoes (served with the site, not in the library's data) stay out, so a seed makes the same
  // character everywhere.
  const shoes = cat.shoes.filter((s) => !s.id.startsWith('ara_'));
  return {
    ...base,
    seed,
    gender: female ? range(0, 0.15) : range(0.85, 1),
    age: yearsToAge(range(18, 70)),
    muscle: range(0.3, 0.9),
    weight: range(0.3, 0.8),
    height: range(0.3, 0.8),
    proportions: range(0.4, 0.9),
    african: mix[0] / sum,
    asian: mix[1] / sum,
    caucasian: mix[2] / sum,
    breastSize: range(0.3, 0.8),
    breastFirmness: range(0.3, 0.8),
    modifiers,
    skin: 'auto',
    skinTint: '#ffffff',
    eyes: eyesFor(r(), mix[0] / sum, mix[1] / sum, cat.eyes),
    // African-led faces get the soft, natural eyebrow001 (the drawn styles look carved on them).
    eyebrows: (() => {
      const id = pick(r, cat.eyebrows).id;
      return mix[0] / sum >= 0.6 && cat.eyebrows.some((e) => e.id === 'eyebrow001') ? 'eyebrow001' : id;
    })(),
    eyelashes: pick(r, cat.eyelashes).id,
    hair: pick(r, female ? FEMALE_HAIR : MALE_HAIR),
    hairTint: '#ffffff',
    hairColor: pick(r, NATURAL),
    facialHair: female ? 'none' : pick(r, FACIAL),
    beardColor: pick(r, NATURAL),
    tattoos: r() < 0.2 ? [pick(r, TATTOO_POOL)] : [],
    earrings: r() < (female ? 0.5 : 0.12) ? pick(r, ['studs', 'small_hoops', 'big_hoops'] as const) : 'none',
    earringMetal: r() < 0.6 ? 'gold' : 'silver',
    outfit: outfits.length ? pick(r, outfits) : 'none',
    shoes: pick(r, shoes.length ? shoes : cat.shoes).id,
    hat: r() < 0.15 && cat.hats.length ? pick(r, cat.hats).id : 'none',
    outfitTint: '#ffffff',
  };
}

/**
 * The face features a new face varies, and how far (roughly one standard deviation, on the -1..1 slider). Small,
 * even changes across the whole face make a believable new person; features that read as age, weight, a mood or
 * fantasy (eye bags, a double chin, a brow angle that frowns, pointed ears) are left as they are.
 */
const FACE_SPREAD: Record<string, number> = {
  'forehead/forehead-scale-vert': 0.3, 'forehead/forehead-temple': 0.3,
  'eyebrows/eyebrows-trans': 0.2,
  'eyes/eye-height2': 0.3, 'eyes/eye-scale': 0.25, 'eyes/eye-trans': 0.25, 'eyes/eye-corner1': 0.3, 'eyes/eye-corner2': 0.3,
  'eyes/eye-eyefold': 0.3, 'eyes/eye-push1': 0.2,
  'nose/nose-scale-horiz': 0.3, 'nose/nose-scale-vert': 0.3, 'nose/nose-scale-depth': 0.25, 'nose/nose-point-width': 0.3,
  'nose/nose-nostrils-width': 0.3, 'nose/nose-hump': 0.35, 'nose/nose-curve': 0.3, 'nose/nose-volume': 0.3, 'nose/nose-point': 0.3,
  'nose/nose-flaring': 0.3,
  'mouth/mouth-scale-horiz': 0.3, 'mouth/mouth-scale-vert': 0.25, 'mouth/mouth-upperlip-volume': 0.35, 'mouth/mouth-lowerlip-volume': 0.35,
  'mouth/mouth-cupidsbow': 0.35, 'mouth/mouth-angles': 0.3, 'mouth/mouth-upperlip-height': 0.25, 'mouth/mouth-lowerlip-height': 0.25,
  'chin/chin-prominent': 0.3, 'chin/chin-width': 0.25, 'chin/chin-height': 0.25, 'chin/chin-bones': 0.2, 'chin/chin-jaw-drop': 0.2,
  'cheek/cheek-bones': 0.3, 'cheek/cheek-volume': 0.2,
  'ears/ear-scale': 0.25, 'ears/ear-rot': 0.25, 'ears/ear-lobe': 0.3,
};
/** Brows a new face picks from: fuller, straighter ones for men, finer, arched ones for women. */
const FACE_BROWS = { man: ['eyebrow001', 'eyebrow003', 'eyebrow004', 'eyebrow008', 'eyebrow009', 'eyebrow012'], woman: ['eyebrow002', 'eyebrow003', 'eyebrow005', 'eyebrow006', 'eyebrow010', 'eyebrow011'] };
/** Head shapes a new face may lean towards, a little. */
const HEAD_SHAPES = ['oval', 'round', 'rectangular', 'square', 'triangular', 'invertedtriangular', 'diamond'].map((s) => `head/head-${s}`);

/**
 * A different face for the same character: new face features and brows, with everything else kept (body, heritage,
 * age, clothes, hair, lashes, expression, attractiveness, and face settings it doesn't vary). The same seed gives the
 * same face.
 */
export function newFace(p: HumanParams, seed: number, cat: Catalog): HumanParams {
  const r = rng(seed);
  const bell = (sd: number) => (r() + r() + r() - 1.5) * 2 * sd; // ~normal, mean 0, standard deviation ~sd
  // Each varied slider, and any other slider that drives the same morph targets (the left-eye and left-ear groups
  // repeat the right ones under another name), so an old value can't add to the new one.
  const all = cat.sliders.flatMap((g) => g.sliders), key = (s: (typeof all)[number]) => JSON.stringify(s.targets.map((t) => [...t].sort()).sort());
  const varied = all.filter((s) => s.id in FACE_SPREAD || HEAD_SHAPES.includes(s.id)), keys = new Set(varied.map(key));
  const modifiers = Object.fromEntries(Object.entries(p.modifiers).filter(([id]) => { const s = all.find((x) => x.id === id); return !s || !keys.has(key(s)); }));
  for (const s of varied) if (s.id in FACE_SPREAD) modifiers[s.id] = Math.max(-0.9, Math.min(0.9, bell(FACE_SPREAD[s.id])));
  const shapes = varied.filter((s) => HEAD_SHAPES.includes(s.id));
  if (shapes.length) modifiers[shapes[Math.floor(r() * shapes.length)].id] = 0.05 + 0.2 * r();
  // African-led faces keep the soft, natural brows (the drawn styles look carved on them).
  const african = p.african / (p.african + p.asian + p.caucasian || 1) >= 0.6 && cat.eyebrows.some((e) => e.id === 'eyebrow001');
  const brows = FACE_BROWS[p.gender >= 0.5 ? 'man' : 'woman'].filter((id) => id !== p.eyebrows && cat.eyebrows.some((e) => e.id === id));
  return {
    ...p, seed, modifiers,
    eyebrows: p.eyebrows === 'none' ? 'none' : african ? 'eyebrow001' : brows.length ? brows[Math.floor(r() * brows.length)] : p.eyebrows,
  };
}

/**
 * Make untrusted params (e.g. from a shared link) safe to build: unknown keys are dropped,
 * numbers are clamped, and enumerated options fall back to their defaults.
 */
export function sanitizeParams(raw: unknown, base: HumanParams = DEFAULT_PARAMS): HumanParams {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: HumanParams = { ...base };
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const str = (v: unknown, d: string, max = 80) => (typeof v === 'string' && v.length <= max ? v : d);
  const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
  const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
  for (const k of ['gender', 'muscle', 'weight', 'height', 'proportions', 'attractiveness', 'makeup', 'african', 'asian', 'caucasian', 'breastSize', 'breastFirmness'] as const)
    out[k] = num(src[k], 0, 1, base[k]);
  // Same range as the app's age slider (12-90 years).
  out.age = num(src.age, yearsToAge(12), 1, base.age);
  if (typeof src.headStyle === 'string' && PACK_ITEM_ID.test(src.headStyle)) out.headStyle = src.headStyle;
  else if ('headStyle' in src) delete out.headStyle;
  // A style's choices belong to it: another style (or none) starts from its own defaults.
  for (const k of ['headShapes', 'headHair', 'headFace', 'headColors'] as const) if (!out.headStyle || out.headStyle !== base.headStyle || k in src) delete out[k];
  if (out.headStyle && src.headShapes && typeof src.headShapes === 'object' && !Array.isArray(src.headShapes)) {
    const entries = Object.entries(src.headShapes).filter(([id, value]) => id !== 'constructor' && ITEM_ID.test(id) && typeof value === 'number' && Number.isFinite(value));
    if (entries.length) out.headShapes = Object.fromEntries(entries.slice(0, MAX_HEAD_SHAPES).map(([id, value]) => [id, num(value, -4, 4, 0)]));
  }
  for (const k of ['headHair', 'headFace'] as const) {
    const id = src[k];
    if (out.headStyle && typeof id === 'string' && id.length <= 48 && ITEM_ID.test(id)) out[k] = id;
  }
  if (out.headStyle && src.headColors && typeof src.headColors === 'object' && !Array.isArray(src.headColors)) {
    const colors = src.headColors as Record<string, unknown>, picked: Partial<Record<HeadAreaId, string>> = {};
    for (const area of HEAD_AREAS) if (Object.hasOwn(colors, area) && typeof colors[area] === 'string' && /^#[0-9a-fA-F]{6}$/.test(colors[area])) picked[area] = colors[area].toLowerCase();
    if (Object.keys(picked).length) out.headColors = picked;
  }
  out.seed = Math.round(num(src.seed, 0, 1e9, base.seed));
  for (const k of ['name', 'skin', 'eyes', 'eyebrows', 'eyelashes', 'hair', 'outfit', 'top', 'jacket', 'bottom', 'shoes', 'hat'] as const) out[k] = str(src[k], base[k]);
  for (const k of ['skinTint', 'hairTint', 'outfitTint', 'hairColor', 'beardColor', 'tattooInk'] as const) out[k] = color(src[k], base[k]);
  if (typeof src.underwear === 'boolean') out.underwear = src.underwear;
  if (typeof src.faceBones === 'boolean') out.faceBones = src.faceBones;
  if (typeof src.animations === 'boolean') out.animations = src.animations;
  if (typeof src.faceShapes === 'boolean') out.faceShapes = src.faceShapes;
  if (typeof src.speechShapes === 'boolean') out.speechShapes = src.speechShapes;
  if (typeof src.tongue === 'boolean') out.tongue = src.tongue;
  out.teeth = str(src.teeth, base.teeth, 40);
  out.expression = oneOf(src.expression, EXPRESSIONS, base.expression);
  out.detail = oneOf(src.detail, DETAILS, base.detail);
  out.rig = oneOf(src.rig, ['game', 'game_lite', 'full', 'none'] as const, base.rig);
  out.restPose = oneOf(src.restPose, ['A', 'T'] as const, base.restPose);
  if (typeof src.imported === 'string' && /^[a-z0-9]{1,24}$/.test(src.imported)) out.imported = src.imported;
  else delete out.imported;
  out.weapon = oneOf(src.weapon, WEAPONS, base.weapon);
  out.carry = oneOf(src.carry, CARRIED, base.carry);
  out.vehicle = oneOf(src.vehicle, VEHICLE_CHOICES, base.vehicle);
  out.vehicleStyle=sanitizeVehicleStyle(src.vehicleStyle??base.vehicleStyle);
  out.hairSides = oneOf(src.hairSides, HAIR_SIDES, base.hairSides ?? 'auto');
  out.hairline = oneOf(src.hairline, HAIRLINES, base.hairline ?? 'natural');
  out.facialHair = oneOf(src.facialHair, FACIAL_HAIR, base.facialHair);
  out.earrings = oneOf(src.earrings, EARRINGS, base.earrings);
  out.lipstick = oneOf(src.lipstick, LIPSTICKS, base.lipstick ?? 'auto');
  out.eyeMakeup = oneOf(src.eyeMakeup, EYE_MAKEUP, base.eyeMakeup ?? 'soft');
  out.browShave = oneOf(src.browShave, BROW_SHAVES, base.browShave ?? 'none');
  out.outfitPattern = oneOf(src.outfitPattern, OUTFIT_PATTERNS, base.outfitPattern ?? 'as-made');
  out.earringMetal = oneOf(src.earringMetal, ['gold', 'silver'] as const, base.earringMetal);
  out.tattoos = Array.isArray(src.tattoos) ? [...new Set(src.tattoos.filter((t): t is TattooId => TATTOOS.includes(t as TattooId)))] : base.tattoos;
  out.accessories = Array.isArray(src.accessories) ? src.accessories.filter((a): a is string => typeof a === 'string' && a.length <= 40).slice(0, 40) : base.accessories;
  // Older links listed the backpack as an accessory: it's a bag (Props) now.
  if (out.accessories.includes('backpack')) {
    out.accessories = out.accessories.filter((a) => a !== 'backpack');
    if (out.carry === 'none') out.carry = 'backpack';
  }
  const mods: Record<string, number> = {};
  if (src.modifiers && typeof src.modifiers === 'object')
    for (const [k, v] of Object.entries(src.modifiers as Record<string, unknown>).slice(0, 400)) if (k.length <= 80) mods[k] = num(v, -1, 1, 0);
  out.modifiers = mods;
  const styles: HumanParams['garmentStyles'] = {};
  if (src.garmentStyles && typeof src.garmentStyles === 'object')
    for (const [k, v] of Object.entries(src.garmentStyles as Record<string, unknown>).slice(0, 60)) {
      if (k.length > 40 || !v || typeof v !== 'object') continue;
      const o = v as Record<string, unknown>;
      styles[k] = {
        ...(typeof o.pattern === 'string' && o.pattern.length <= 30 ? { pattern: o.pattern } : {}),
        ...(typeof o.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color) ? { color: o.color } : {}),
        ...(typeof o.color2 === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color2) ? { color2: o.color2 } : {}),
        ...(Number.isInteger(o.number) && (o.number as number) >= 0 && (o.number as number) <= 99 ? { number: o.number as number } : {}),
      };
      const wear = Array.isArray(o.wear) ? wearStates((o.wear as unknown[]).filter((w): w is string => typeof w === 'string')) : [];
      if (wear.length) styles[k].wear = wear;
    }
  out.garmentStyles = styles;
  return out;
}

/**
 * Eye colour to suit the ethnicity mix: mostly black-brown, dark brown or brown for African and Asian
 * characters, any colour for Caucasian ones. `x` is one random number in 0..1.
 */
function eyesFor(x: number, african: number, asian: number, eyes: { id: string }[]): string {
  const has = (id: string) => eyes.some((e) => e.id === id);
  const dark = african * 0.95 + asian * 0.85 + (1 - african - asian) * 0.25;
  if (x < dark) {
    const u = x / dark;
    const id = u < 0.25 ? 'blackbrown' : u < 0.65 ? 'darkbrown' : 'brown';
    return has(id) ? id : has('brown') ? 'brown' : eyes[0].id;
  }
  return eyes[Math.min(eyes.length - 1, Math.floor(((x - dark) / (1 - dark)) * eyes.length))].id;
}
