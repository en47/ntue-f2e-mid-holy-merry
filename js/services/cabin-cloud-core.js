// Santa's village progress kept with a signed-in visitor's account (users/{uid}/cabin/progress; firestore.rules), so the
// story goes on from where it was on any device signed in with Google (the user, 12/17). One document: the record and the
// corners found exactly as this browser keeps them (JSON text, as the record has lists inside lists), how far it has got
// (`score`, cabin-progress.js `progressScore`) and when it was sent (`at`). A guest (an anonymous session) keeps it in this
// browser only, as before: nothing is sent. A missing network or a refusal leaves this browser's record as it is. The
// SDK and the client are passed in (tests use the emulator).
import { progressScore } from './cabin-progress.js';

export const MOST_RECORD = 30000, MOST_FOUND = 400;
export function createCabinCloud(sdk, getVisitor, now = () => Date.now()) {
  async function account() {
    const client = await getVisitor(), user = client.auth.currentUser;
    return user && !user.isAnonymous ? { client, uid: user.uid } : null;
  }
  const place = ({ client, uid }) => sdk.doc(client.db, 'users', uid, 'cabin', 'progress');
  // The account's copy ({ record, found, at }), or null (a guest, or nothing sent yet, or a copy out of shape).
  async function pull() {
    const signed = await account(); if (!signed) return null;
    const snap = await sdk.getDocFromServer(place(signed)); if (!snap.exists()) return null;
    const { record, found, at } = snap.data();
    return typeof record === 'string' && typeof found === 'string' && Number.isFinite(at) ? { record, found, at } : null;
  }
  // Sends this browser's ({ record, found }); false for a guest or a record too large to keep.
  async function push({ record, found }) {
    const signed = await account(); if (!signed || !record) return false;
    const corners = found ?? '[]'; if (record.length > MOST_RECORD || corners.length > MOST_FOUND) return false;
    await sdk.setDoc(place(signed), { record, found: corners, score: progressScore(record, corners), at: now() }); return true;
  }
  async function remove() { const signed = await account(); if (!signed) return false; await sdk.deleteDoc(place(signed)); return true; }
  return { pull, push, remove };
}
