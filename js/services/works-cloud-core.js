// The coloring workshop's works kept with a signed-in visitor's account (users/{uid}/works/{key}; firestore.rules), so
// that they are on every device the visitor signs in on with Google. A guest (an anonymous session) keeps them in this
// browser only, as before: nothing is sent. Everything is optional: a missing network or a refusal leaves the works in
// this browser untouched (the page goes on as if signed out). The SDK and the client are passed in (tests use the
// emulator).
import { MOST_WORKS, fromCloud, toCloud } from './vending-works.js';

export function createWorksCloud(sdk, getVisitor) {
  // The signed-in Google visitor's client and ID, or null for a guest.
  async function account() {
    const client = await getVisitor(), user = client.auth.currentUser;
    return user && !user.isAnonymous ? { client, uid: user.uid } : null;
  }
  const works = ({ client, uid }) => sdk.collection(client.db, 'users', uid, 'works');
  // The account's works (null for a guest), each checked as a saved one is (`pages`: { thing: parts }).
  async function pull(pages) {
    const signed = await account(); if (!signed) return null;
    const result = await sdk.getDocsFromServer(sdk.query(works(signed), sdk.limit(MOST_WORKS)));
    return result.docs.map(each => fromCloud(each.id, each.data(), pages)).filter(Boolean);
  }
  async function push(work) { const signed = await account(); if (!signed) return false; await sdk.setDoc(sdk.doc(works(signed), work.key), toCloud(work)); return true; }
  async function remove(key) { const signed = await account(); if (!signed) return false; await sdk.deleteDoc(sdk.doc(works(signed), key)); return true; }
  return { pull, push, remove };
}
