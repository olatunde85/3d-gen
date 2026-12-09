/** Explicit recipes add locations without changing existing families or saved set IDs. */
import type {SetId} from '../../catalog';
import type {SetBuilder} from '../builder';
import {airlinerCabin,cityBus,privateJet,trainCarriage} from './cabins';
export const STORY_SETS:Partial<Record<SetId,(builder:SetBuilder)=>void>>={
 'train-carriage':trainCarriage,'city-bus':cityBus,'private-jet':privateJet,'airliner-cabin':airlinerCabin,
};
