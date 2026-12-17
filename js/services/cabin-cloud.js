import * as sdk from './firebase-sdk.js';
import { getVisitor } from './firebase-client.js';
import { createCabinCloud } from './cabin-cloud-core.js';
export const cabinCloud = createCabinCloud(sdk, getVisitor);
