/** Explicit recipes add locations without changing existing families or saved set IDs. */
import type {SetId} from '../../catalog';
import type {SetBuilder} from '../builder';
import {elevator,hospital,interrogation,police,prisonCell,prisonYard} from './civic';
import {bathroom,fineDining,nightclub,publicRestroom} from './interiors';
import {airlinerCabin,cityBus,privateJet,trainCarriage} from './cabins';
export const STORY_SETS:Partial<Record<SetId,(builder:SetBuilder)=>void>>={
 'hospital-room':hospital,'police-station':police,'interrogation-room':interrogation,
 'prison-cell':prisonCell,'prison-yard':prisonYard,'public-restroom':publicRestroom,'private-bathroom':bathroom,
 'fine-dining':fineDining,'night-club':nightclub,'elevator':elevator,
 'train-carriage':trainCarriage,'city-bus':cityBus,'private-jet':privateJet,'airliner-cabin':airlinerCabin,
};
