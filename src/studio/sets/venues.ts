/**
 * The venue sets, built by src/venues and shared with Ara Play: the mansion, the bank and the harbour, and Play's
 * mission locations (the military base, the desert compound, the freight depot, the market street and the city block).
 */
import { buildMansion } from '../../venues/mansion';
import { buildBank } from '../../venues/bank';
import { buildHarbour } from '../../venues/harbour';
import { buildLocationSet, LOCATION_SETS, isLocationSet } from '../../venues/location-sets';
import type { StudioSet } from '../sets';

export const VENUE_SETS = ['mansion', 'bank', 'harbour', ...Object.keys(LOCATION_SETS) as (keyof typeof LOCATION_SETS)[]] as const;
export const isVenueSet = (id: string): id is typeof VENUE_SETS[number] => (VENUE_SETS as readonly string[]).includes(id);

/** Light for each location: Play's own times of day (the desert at golden hour, the city block in hazy afternoon). */
const LOCATION_LIGHT: Record<keyof typeof LOCATION_SETS, Omit<StudioSet, 'group' | 'seats'>> = {
  'military-base': { background: '#bfcdd2', floor: '#a9a691', key: '#fff2da', fill: '#d6e3e6', exposure: 1.04 },
  'desert-outpost': { background: '#d9c7a6', floor: '#c9ae80', key: '#ffe3b4', fill: '#e8dcc6', exposure: 1.02 },
  'freight-depot': { background: '#bccad2', floor: '#a3a49f', key: '#fff1db', fill: '#d4e2ea', exposure: 1.04 },
  'market-street': { background: '#c6d3d6', floor: '#c0b39b', key: '#fff0d6', fill: '#dfe7e4', exposure: 1.03 },
  'city-block': { background: '#b9c6ce', floor: '#9e9b96', key: '#ffeeda', fill: '#d2dde6', exposure: 1.03 },
};

export function createVenueSet(id: typeof VENUE_SETS[number], options: { compact?: boolean } = {}): StudioSet {
  if (isLocationSet(id)) {
    const { group } = buildLocationSet(id, options);
    group.userData.venue = true;group.userData.performanceBounds = { minX: -180, maxX: 180, minZ: -180, maxZ: 180 };
    return { group, seats: [], ...LOCATION_LIGHT[id] };
  }
  // The harbour in the late afternoon sun, its quay's edge at z -7.5 (see harbour.ts).
  if (id === 'harbour') {
    const b = buildHarbour({ compact: options.compact, studio: true });b.group.userData.venue = true;
    return { group: b.group, seats: b.seats, background: '#d6c6b2', floor: '#bdb6a8', key: '#ffe2b8', fill: '#d3e0e8', exposure: 1.04 };
  }
  const b = (id === 'bank' ? buildBank : buildMansion)({ compact: options.compact });
  b.group.userData.venue = true;
  return id === 'bank'
    ? { group: b.group, seats: b.seats, background: '#c3d0d8', floor: '#c9c6bf', key: '#fff1dc', fill: '#d8e4ec', exposure: 1.02 }
    : { group: b.group, seats: b.seats, background: '#b8ccd6', floor: '#b2aa96', key: '#fff3de', fill: '#d4e7ef', exposure: 1.04 };
}
