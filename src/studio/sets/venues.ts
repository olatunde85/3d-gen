/**
 * The venue sets, built by src/venues: the mansion, the bank and the harbour (shared with Ara Play), the city rooftop, the
 * highway, the warehouse and the street café, and Play's mission locations (the military base, the desert compound, the freight depot, the market street and the city block).
 */
import { buildMansion } from '../../venues/mansion';
import { buildBank } from '../../venues/bank';
import { buildHarbour } from '../../venues/harbour';
import { buildRooftop } from '../../venues/rooftop';
import { buildHighway } from '../../venues/highway';
import { buildWarehouse } from '../../venues/warehouse';
import { buildCafe } from '../../venues/cafe';
import { buildBeach } from '../../venues/beach';
import { buildAlley } from '../../venues/alley';
import { buildGym } from '../../venues/gym';
import { buildDiner } from '../../venues/diner';
import { buildParking } from '../../venues/parking';
import { buildLivingRoom } from '../../venues/living-room';
import { buildKitchen } from '../../venues/kitchen';
import { buildPark } from '../../venues/park';
import { buildForest } from '../../venues/forest';
import { buildLake } from '../../venues/lake';
import { buildPool } from '../../venues/pool';
import { buildVeranda, buildWedding } from '../../venues/garden';
import { buildTerrace } from '../../venues/terrace';
import { buildSpa } from '../../venues/spa';
import { buildStation } from '../../venues/station';
import { buildNeon } from '../../venues/neon';
import { buildPalmBeach } from '../../venues/palm-beach';
import { buildCourt } from '../../venues/court';
import { buildCourtyard } from '../../venues/courtyard';
import { buildSubway } from '../../venues/subway';
import { buildStudio } from '../../venues/studio';
import { buildWorkplace } from '../../venues/workplace';
import { buildHome } from '../../venues/home';
import { buildShop } from '../../venues/shop';
import { buildStadium } from '../../venues/stadium';
import { buildChurch } from '../../venues/church';
import { buildFineDining } from '../../venues/fine-dining';
import { buildNightClub } from '../../venues/night-club';
import { buildHospitalRoom } from '../../venues/hospital-room';
import { buildPoliceStation } from '../../venues/police-station';
import { buildInterrogationRoom } from '../../venues/interrogation-room';
import { buildPrisonCell } from '../../venues/prison-cell';
import { buildPrisonYard } from '../../venues/prison-yard';
import { buildElevator } from '../../venues/elevator';
import { buildPublicRestroom } from '../../venues/public-restroom';
import { buildPrivateBathroom } from '../../venues/private-bathroom';
import { buildTrainCarriage } from '../../venues/train-carriage';
import { buildCityBus } from '../../venues/city-bus';
import { buildPrivateJet } from '../../venues/private-jet';
import { buildAirlinerCabin } from '../../venues/airliner-cabin';
import { buildSchoolRoom } from '../../venues/classroom';
import { buildHomeLibrary } from '../../venues/home-library';
import { buildBlackBox } from '../../venues/black-box';
import { buildLounge } from '../../venues/lounge';
import { buildLocationSet, LOCATION_SETS, isLocationSet } from '../../venues/location-sets';
import type { StudioSet } from '../sets';

export const VENUE_SETS = ['portrait', 'runway', 'cyclorama', 'art-gallery', 'photo-loft', 'office', 'open-office', 'boardroom', 'newsroom', 'recording-studio', 'coworking', 'dining-room', 'bedroom', 'bedroom-night', 'apartment-loft', 'boutique', 'football-stadium', 'church', 'fine-dining', 'night-club', 'hospital-room', 'police-station', 'interrogation-room', 'prison-cell', 'prison-yard', 'elevator', 'public-restroom', 'private-bathroom', 'train-carriage', 'city-bus', 'private-jet', 'airliner-cabin', 'classroom', 'laboratory', 'home-library', 'black-box', 'mansion', 'bank', 'harbour', 'city-rooftop', 'highway', 'warehouse', 'street-cafe', 'sunset-beach', 'back-alley', 'gym', 'diner', 'parking-garage', 'living-room', 'kitchen', 'urban-park', 'forest-trail', 'campsite', 'mountain-lake', 'resort-pool', 'infinity-pool', 'wedding-garden', 'veranda', 'restaurant-terrace', 'rooftop-bar', 'spa', 'train-platform', 'neon-street', 'alley', 'beach', 'sports-court', 'courtyard', 'subway', 'airport-lounge', 'hotel-lobby', ...Object.keys(LOCATION_SETS) as (keyof typeof LOCATION_SETS)[]] as const;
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
  // The rooftop at sunset, 70 m above the streets; the highway in clear midday light.
  if (id === 'city-rooftop') { const b = buildRooftop(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#d9c3ad', floor: '#a9a8a2', key: '#ffd9a8', fill: '#c9d4e2', exposure: 1.05 }; }
  if (id === 'street-cafe') { const b = buildCafe(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c8d6de', floor: '#cfc9bd', key: '#fff1d8', fill: '#d6e2ea', exposure: 1.04 }; }
  if (id === 'warehouse') { const b = buildWarehouse(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#d7d4cc', floor: '#b3b2ab', key: '#fff4e2', fill: '#dfe6ea', exposure: 1.05 }; }
  // The beach at sunset, the sea from z -3.5 out; the alley at midday, its passage x -2..2.
  if (id === 'sunset-beach') { const b = buildBeach(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e3b98f', floor: '#e4c9a0', key: '#ffc98a', fill: '#c9d0e0', exposure: 1.05 }; }
  if (id === 'back-alley') { const b = buildAlley(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cdd3d6', floor: '#8f8a82', key: '#fff1dc', fill: '#d4dde3', exposure: 1.06 }; }
  if (id === 'gym') { const b = buildGym(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfd2d2', floor: '#2c2f32', key: '#fff4e6', fill: '#dfe6ea', exposure: 1.08 }; }
  // The diner and the car park late at night.
  // The living room and the kitchen on a bright day, the garden outside their windows.
  if (id === 'living-room') { const b = buildLivingRoom(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe6e8', floor: '#d9c4a4', key: '#fff4e2', fill: '#e2e8ec', exposure: 1.06 }; }
  if (id === 'kitchen') { const b = buildKitchen(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe6e8', floor: '#e6dccb', key: '#fff4e2', fill: '#e2e8ec', exposure: 1.06 }; }
  // The city park and the forest trail on a clear day.
  if (id === 'urban-park') { const b = buildPark(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c9dbe6', floor: '#7aa25a', key: '#fff2dc', fill: '#d6e4ec', exposure: 1.05 }; }
  if (id === 'forest-trail') { const b = buildForest(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cddbd8', floor: '#5f7d46', key: '#fff0d4', fill: '#cfe0d8', exposure: 1.08 }; }
  // The lakeside camp at golden hour; the mountain lake on a clear day.
  if (id === 'campsite') { const b = buildLake('campsite', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e4bf9c', floor: '#6f8a4c', key: '#ffc98f', fill: '#b8b4cc', exposure: 1.02 }; }
  if (id === 'mountain-lake') { const b = buildLake('mountain-lake', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c3d8e6', floor: '#6f8a4c', key: '#fff4e0', fill: '#d2e2ec', exposure: 1.06 }; }
  // The resort pool on a bright day; the infinity pool over the sea at golden hour.
  if (id === 'resort-pool') { const b = buildPool('resort-pool', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#bcd9ea', floor: '#eee4d2', key: '#fff4e0', fill: '#d4e6f0', exposure: 1.04 }; }
  if (id === 'infinity-pool') { const b = buildPool('infinity-pool', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e8bf98', floor: '#dccdb5', key: '#ffc98f', fill: '#c4bcd6', exposure: 1.02 }; }
  // The wedding garden and the veranda on a clear day.
  if (id === 'wedding-garden') { const b = buildWedding(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c6dbe8', floor: '#7e9f58', key: '#fff4e0', fill: '#d6e4ee', exposure: 1.05 }; }
  if (id === 'veranda') { const b = buildVeranda(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c8dbe6', floor: '#7e9f58', key: '#fff2dc', fill: '#d6e2ea', exposure: 1.05 }; }
  // The restaurant terrace over the valley at golden hour; the rooftop bar at night.
  if (id === 'restaurant-terrace') { const b = buildTerrace('restaurant-terrace', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e6bf9a', floor: '#d9cbb3', key: '#ffc98f', fill: '#c4bcd6', exposure: 1.02 }; }
  if (id === 'rooftop-bar') { const b = buildTerrace('rooftop-bar', options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#1c2230', floor: '#7a5f46', key: '#ffd9b0', fill: '#7d8cb0', exposure: 1.1 }; }
  // The garden spa on a soft, clear day; the railway station in late-morning sun.
  if (id === 'spa') { const b = buildSpa(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfdde2', floor: '#d8d3c6', key: '#fff4e4', fill: '#d8e4e8', exposure: 1.05 }; }
  if (id === 'train-platform') { const b = buildStation(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c6d6e0', floor: '#c9c6bd', key: '#fff2dc', fill: '#d4e0ea', exposure: 1.04 }; }
  // The night district: the neon street and the neon alley behind it.
  if (id === 'neon-street' || id === 'alley') { const b = buildNeon(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#121722', floor: '#33383e', key: '#b8c4ff', fill: '#8a70b8', exposure: 1.12 }; }
  // The palm beach and the park's basketball court on a bright day.
  if (id === 'beach') { const b = buildPalmBeach(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#bfe0f0', floor: '#f1e2c4', key: '#fff6e6', fill: '#d4ecf4', exposure: 1.04 }; }
  if (id === 'sports-court') { const b = buildCourt(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c6dbe8', floor: '#7a9c56', key: '#fff4e0', fill: '#d6e4ee', exposure: 1.05 }; }
  // The stone courtyard at golden hour.
  if (id === 'courtyard') { const b = buildCourtyard(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e6c9a4', floor: '#d8c8aa', key: '#ffd9a0', fill: '#c9c4d8', exposure: 1.04 }; }
  // The subway platform late at night.
  if (id === 'subway') { const b = buildSubway(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#14181e', floor: '#8f8d88', key: '#eef4ff', fill: '#b9c6d6', exposure: 1.1 }; }
  // The photographer's daylight studio and the runway show at night.
  if (id === 'portrait') { const b = buildStudio(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#b8b3aa', floor: '#cbc3b6', key: '#fff5e8', fill: '#e4ebff', exposure: 1.05 }; }
  if (id === 'runway') { const b = buildStudio(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#0f1014', floor: '#25272b', key: '#fff0d8', fill: '#c4d7ff', exposure: 1.12 }; }
  // The white cyclorama and the art gallery.
  if (id === 'cyclorama') { const b = buildStudio(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#eceae4', floor: '#eceae4', key: '#fffaf2', fill: '#eef2f8', exposure: 1.02 }; }
  if (id === 'art-gallery') { const b = buildStudio(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#ece9e2', floor: '#d9d6d0', key: '#fff6ea', fill: '#e8ecf2', exposure: 1.04 }; }
  // The photo loft at sunset and the executive office by day.
  if (id === 'photo-loft') { const b = buildStudio(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e9c49a', floor: '#bdb8b0', key: '#ffd7a8', fill: '#c9c4d8', exposure: 1.04 }; }
  if (id === 'office') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfdbe4', floor: '#77726b', key: '#fff4e6', fill: '#dfe8ee', exposure: 1.05 }; }
  // The open-plan office by day and the boardroom at night.
  if (id === 'open-office') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfdbe4', floor: '#c9c6c0', key: '#fff6ea', fill: '#dfe8ee', exposure: 1.05 }; }
  if (id === 'boardroom') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#0e1218', floor: '#4a4b4f', key: '#ffe9cc', fill: '#9fb4cc', exposure: 1.08 }; }
  // The newsroom and the recording studio at night.
  if (id === 'newsroom') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#0c1016', floor: '#34373d', key: '#eef4ff', fill: '#8fb0d8', exposure: 1.1 }; }
  if (id === 'recording-studio') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#141210', floor: '#8f7a64', key: '#ffe2bc', fill: '#b9a898', exposure: 1.1 }; }
  // The co-working lounge and the dining room at sunset.
  if (id === 'coworking') { const b = buildWorkplace(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e9c49a', floor: '#c4c2bc', key: '#ffd7a8', fill: '#c9c4d8', exposure: 1.04 }; }
  if (id === 'dining-room') { const b = buildHome(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e9c49a', floor: '#b9b8b2', key: '#ffd7a8', fill: '#c9c4d8', exposure: 1.04 }; }
  // The bedroom in the morning and by lamplight at night.
  if (id === 'bedroom') { const b = buildHome(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dbe7ee', floor: '#c4c2bc', key: '#fff2de', fill: '#dfe8ee', exposure: 1.05 }; }
  if (id === 'bedroom-night') { const b = buildHome(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#131a26', floor: '#8f8b84', key: '#ffd9a8', fill: '#8fa0bc', exposure: 1.02 }; }
  // The city loft at night.
  if (id === 'apartment-loft') { const b = buildHome(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#0e1218', floor: '#6f6d69', key: '#ffd9a8', fill: '#8fa0bc', exposure: 1.06 }; }
  // The fashion boutique on a bright day.
  if (id === 'boutique') { const b = buildShop(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e6ecef', floor: '#e9e6e0', key: '#fff6ea', fill: '#e2e8ec', exposure: 1.04 }; }
  // The football stadium on a clear match day.
  if (id === 'football-stadium') { const b = buildStadium(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c6dbe8', floor: '#7c9c62', key: '#fff4e0', fill: '#d6e4ee', exposure: 1.05 }; }
  // The church on a bright day.
  if (id === 'church') { const b = buildChurch(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e6e2da', floor: '#cfc8bb', key: '#fff2de', fill: '#dfe4ea', exposure: 1.05 }; }
  // The fine-dining room and the night club late in the evening.
  if (id === 'fine-dining') { const b = buildFineDining(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#141821', floor: '#b89a7c', key: '#ffdcb0', fill: '#8e9cb8', exposure: 1.05 }; }
  if (id === 'night-club') { const b = buildNightClub(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#0d0e14', floor: '#2a2b30', key: '#c8b8ff', fill: '#5fb4c8', exposure: 1.08 }; }
  // The hospital room and the police station on a weekday.
  if (id === 'hospital-room') { const b = buildHospitalRoom(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe8ec', floor: '#d9dcd5', key: '#fffaf0', fill: '#dfe8ee', exposure: 1.04 }; }
  if (id === 'police-station') { const b = buildPoliceStation(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe4e8', floor: '#b9bdbd', key: '#fff8ee', fill: '#dde4ea', exposure: 1.03 }; }
  // The interrogation room at night and the prison cell by day.
  if (id === 'interrogation-room') { const b = buildInterrogationRoom(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#151a1e', floor: '#5d625f', key: '#ffeacc', fill: '#8a9aa8', exposure: 1.0 }; }
  if (id === 'prison-cell') { const b = buildPrisonCell(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c9cec9', floor: '#8f938c', key: '#fff6e6', fill: '#d4dce0', exposure: 1.02 }; }
  // The prison yard and the elevator on a clear day.
  if (id === 'prison-yard') { const b = buildPrisonYard(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c4d6e2', floor: '#8d8f8c', key: '#fff4e0', fill: '#d6e2ea', exposure: 1.04 }; }
  if (id === 'elevator') { const b = buildElevator(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#d8dadb', floor: '#c8c6c0', key: '#fff6ea', fill: '#e0e4e8', exposure: 1.03 }; }
  // The public restroom and the private bathroom by day.
  if (id === 'public-restroom') { const b = buildPublicRestroom(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe3e0', floor: '#a9aeaa', key: '#f6f8ff', fill: '#e2e8ea', exposure: 1.02 }; }
  if (id === 'private-bathroom') { const b = buildPrivateBathroom(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#ebe3d6', floor: '#c9bea9', key: '#fff3e0', fill: '#ece4d8', exposure: 1.03 }; }
  // The train carriage and the city bus by day.
  if (id === 'train-carriage') { const b = buildTrainCarriage(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfd8de', floor: '#55595d', key: '#fff6e8', fill: '#e2e6ea', exposure: 1.03 }; }
  if (id === 'city-bus') { const b = buildCityBus(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfd8de', floor: '#585d61', key: '#fff6e8', fill: '#e2e6ea', exposure: 1.03 }; }
  // The private jet at sunset and the airliner cabin by day.
  if (id === 'private-jet') { const b = buildPrivateJet(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e0bfa0', floor: '#8a7a66', key: '#ffd9a8', fill: '#e8d6c4', exposure: 1.02 }; }
  if (id === 'airliner-cabin') { const b = buildAirlinerCabin(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfdbe6', floor: '#4a566c', key: '#f6f8ff', fill: '#e2e8f0', exposure: 1.03 }; }
  // The classroom and the laboratory by day (lessons use their own layout: see lesson-rooms.ts).
  if (id === 'classroom' || id === 'laboratory') { const b = buildSchoolRoom(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#dfe4e6', floor: id === 'classroom' ? '#b8a58a' : '#c9cfcd', key: '#fff6ea', fill: '#e2e8ec', exposure: 1.04 }; }
  // The home library at sunset (lessons use their own layout: see lesson-rooms.ts) and the black box with its working lights.
  if (id === 'home-library') { const b = buildHomeLibrary(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#3a2c24', floor: '#8a6b4f', key: '#ffd6a0', fill: '#b9a48c', exposure: 1.08 }; }
  if (id === 'black-box') { const b = buildBlackBox(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#16181c', floor: '#2b2e33', key: '#ffe2b8', fill: '#8a8f9c', exposure: 1.12 }; }
  // The airport lounge and the hotel lobby on a bright day.
  if (id === 'airport-lounge') { const b = buildLounge(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#cfe0ea', floor: '#d6d8d6', key: '#fff6ea', fill: '#dfe8ee', exposure: 1.06 }; }
  if (id === 'hotel-lobby') { const b = buildLounge(id, options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#e6ddd0', floor: '#efebe3', key: '#fff2de', fill: '#e6e2dc', exposure: 1.06 }; }
  if (id === 'diner') { const b = buildDiner(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#1c2230', floor: '#d9d6cc', key: '#ffe6c8', fill: '#9fb0c8', exposure: 1.04 }; }
  if (id === 'parking-garage') { const b = buildParking(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#161b24', floor: '#b9b7b0', key: '#eef4ff', fill: '#b9c6d6', exposure: 1.15 }; }
  if (id === 'highway') { const b = buildHighway(options);b.group.userData.venue = true;return { group: b.group, seats: b.seats, background: '#c4d3dc', floor: '#8fa26a', key: '#fff3dc', fill: '#d4e2ea', exposure: 1.03 }; }
  const b = (id === 'bank' ? buildBank : buildMansion)({ compact: options.compact });
  b.group.userData.venue = true;
  return id === 'bank'
    ? { group: b.group, seats: b.seats, background: '#c3d0d8', floor: '#c9c6bf', key: '#fff1dc', fill: '#d8e4ec', exposure: 1.02 }
    : { group: b.group, seats: b.seats, background: '#b8ccd6', floor: '#b2aa96', key: '#fff3de', fill: '#d4e7ef', exposure: 1.04 };
}
