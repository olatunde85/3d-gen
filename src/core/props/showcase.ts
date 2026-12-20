/** The animation that shows off a prop when it is picked, in the builder and on the tools pages. */
import { GYM_CLIPS } from '../anim/clips/fitness';
import type { CarryId } from './carry';
import type { WeaponId } from './weapons';

/** Clip that shows off each weapon when it is picked. */
export const WEAPON_IDLE: Partial<Record<WeaponId, string>> = { rifle: 'rifle_idle', pistol: 'pistol_idle', sword: 'sword_idle', knife: 'sword_idle', grenade: 'throw_grenade' };

/** Clip that shows off a carried item when it is picked. */
export const carryClip = (v: CarryId): string | undefined => ({ parcel: 'carry_idle', head_load: 'head_load_idle', phone: 'phone_call', broom: 'sweep' } as Partial<Record<CarryId, string>>)[v] ?? GYM_CLIPS[v]?.[0];
