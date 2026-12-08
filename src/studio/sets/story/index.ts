/** Explicit recipes add locations without changing existing families or saved set IDs. */
import type {SetId} from '../../catalog';
import type {SetBuilder} from '../builder';
import {elevator,interrogation,prisonCell,prisonYard} from './civic';
import {bathroom,publicRestroom} from './interiors';
import {airlinerCabin,cityBus,privateJet,trainCarriage} from './cabins';
export const STORY_SETS:Partial<Record<SetId,(builder:SetBuilder)=>void>>={
 'interrogation-room':interrogation,
 'prison-cell':prisonCell,'prison-yard':prisonYard,'public-restroom':publicRestroom,'private-bathroom':bathroom,
 'elevator':elevator,
 'train-carriage':trainCarriage,'city-bus':cityBus,'private-jet':privateJet,'airliner-cabin':airlinerCabin,
};
