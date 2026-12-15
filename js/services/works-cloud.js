import * as sdk from './firebase-sdk.js';
import { getVisitor } from './firebase-client.js';
import { createWorksCloud } from './works-cloud-core.js';
export const worksCloud = createWorksCloud(sdk, getVisitor);
