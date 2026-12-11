// The visitor's account (docs/LOGIN-REPLY.md): writing needs no sign-in (an anonymous session); signing in with Google
// keeps one's letters and Santa's replies, on any device. The anonymous session is upgraded in place (`linkWithPopup`),
// so its ID, letters and replies stay. If that Google account already has letters of its own, this device's anonymous
// letters cannot be merged into it: `signIn` says so (`conflict`, with how many there are) and `switchTo` goes over only
// when the visitor agrees. Signing out leaves a fresh anonymous session. No email is kept in Firestore or shown: only
// whether one is signed in, and the Google name for the greeting. An app's own browser (LINE, Instagram, Facebook) is
// refused by Google: `blocked` says to open the page in Safari or Chrome instead.
import { isVisitor } from './firebase-client-core.js';
import { inAppBrowser } from './save-picture.js';

export function createAccount(sdk, getVisitor, { agent = globalThis.navigator?.userAgent ?? '' } = {}) {
  const provider = () => new sdk.GoogleAuthProvider();
  // (an upgraded session keeps its Google name with the provider, not on the account itself)
  const nameOf = user => user.displayName || user.providerData?.find(each => each.providerId === 'google.com')?.displayName || '';
  const state = user => !user ? { kind: 'none' } : user.isAnonymous ? { kind: 'anonymous', uid: user.uid } : { kind: 'google', uid: user.uid, name: nameOf(user) };
  async function current() { const { auth } = await getVisitor(); return state(auth.currentUser); }
  async function letters(client) {
    const result = await sdk.getDocsFromServer(sdk.query(sdk.collection(client.db, 'users', client.auth.currentUser.uid, 'wishes'), sdk.limit(60)));
    return result.size;
  }
  // `credential`: a Google credential already in hand (the emulator's tests); otherwise Google's own sign-in window. A phone
  // blocks that window when it opens a moment after the tap (Firebase still waking up): then the visitor is asked to tap
  // again, the window now opening at once. (Going over to Google and back in the whole page is no way round it here: this
  // site is not on the sign-in domain, and Safari keeps the result from it.)
  async function signIn({ credential = null } = {}) {
    if (!credential && inAppBrowser(agent)) return { blocked: true };
    const client = await getVisitor(), user = client.auth.currentUser;
    if (!user.isAnonymous) return { ok: true, ...state(user) };
    try {
      if (credential) await sdk.linkWithCredential(user, credential); else await sdk.linkWithPopup(user, provider());
      await user.getIdToken(true);
      return { ok: true, ...state(client.auth.currentUser) };
    } catch (error) {
      if (error?.code === 'auth/credential-already-in-use' || error?.code === 'auth/email-already-in-use') {
        return { conflict: true, unsaved: await letters(client), credential: credential ?? sdk.GoogleAuthProvider.credentialFromError(error) };
      }
      if (error?.code === 'auth/popup-blocked') return { popupBlocked: true };
      if (error?.code === 'auth/operation-not-supported-in-this-environment') return { blocked: true };
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') return { cancelled: true };
      throw error;
    }
  }
  // Over to the Google account that already has letters (this device's anonymous ones stay behind, unseen).
  async function switchTo(credential) {
    const client = await getVisitor(); await sdk.signInWithCredential(client.auth, credential);
    if (!isVisitor(client.auth.currentUser)) throw new Error('Not a visitor account');
    return { ok: true, ...state(client.auth.currentUser) };
  }
  // The avatar (one of six), kept with the account so a signed-in visitor finds it on any device; a guest keeps it on
  // this browser only (the page does that).
  const AVATARS = ['snowman', 'reindeer', 'gingerbread', 'elf', 'penguin', 'santa'];
  async function avatar() {
    const client = await getVisitor(), user = client.auth.currentUser;
    if (!user || user.isAnonymous) return null;
    const snapshot = await sdk.getDocFromServer(sdk.doc(client.db, 'users', user.uid));
    return snapshot.exists() && AVATARS.includes(snapshot.data().avatar) ? snapshot.data().avatar : null;
  }
  async function saveAvatar(id) {
    if (!AVATARS.includes(id)) throw new Error('Unknown avatar');
    const client = await getVisitor(), user = client.auth.currentUser;
    if (!user || user.isAnonymous) return false;
    await sdk.setDoc(sdk.doc(client.db, 'users', user.uid), { avatar: id }); return true;
  }
  async function signOut() { const client = await getVisitor(); await sdk.signOut(client.auth); await getVisitor(); return current(); }
  return { current, signIn, switchTo, signOut, avatar, saveAvatar, letters: async () => letters(await getVisitor()) };
}
