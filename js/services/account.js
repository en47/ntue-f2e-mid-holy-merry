import * as sdk from './firebase-sdk.js';
import { getVisitor } from './firebase-client.js';
import { createAccount } from './account-core.js';
export const account = createAccount(sdk, getVisitor);
