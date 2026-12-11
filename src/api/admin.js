// What the admin page needs from Firebase, through react-query (docs/ADMIN-REACT.md): the admin's own session
// (email/password or Google, and the server's admin claim, js/services/firebase-client.js), the letters by review state, a page of
// 50 at a time, and the three things done to a letter: approve, withdraw/reject, write Santa's reply. Each is counted
// done only once the server has confirmed it, then the lists are read again.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as sdk from '../../js/services/firebase-sdk.js';
import { getClient } from '../../js/services/firebase-client.js';
import { adminRepository } from '../../js/services/wish-repository.js';
import { markAdminDevice, forgetAdminDevice } from './adminDevice.js';

// How an admin may sign in (firestore.rules admin() accepts the same two).
const ADMIN_PROVIDERS = ['password', 'google.com'];
async function session() {
  const client = await getClient('admin'), user = client.auth.currentUser;
  if (!user) { forgetAdminDevice(); return { state: 'out' }; }
  const token = await sdk.getIdTokenResult(user, true);
  // (signed in as an admin: while that lasts, this tab's account card shows the way back here)
  if (token.claims.admin === true && ADMIN_PROVIDERS.includes(token.signInProvider)) { markAdminDevice(); return { state: 'admin', emulator: client.app.options.projectId.startsWith('demo-') }; }
  await sdk.signOut(client.auth); forgetAdminDevice();
  return { state: 'refused', uid: user.uid };
}
export const useAdminSession = () => useQuery({ queryKey: ['admin', 'session'], queryFn: session, retry: false });
export function useAdminSignIn() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, password }) => { const client = await getClient('admin'); await sdk.signInWithEmailAndPassword(client.auth, email.trim(), password); return session(); },
    onSuccess: result => queries.setQueryData(['admin', 'session'], result),
  });
}
// With Google, in the admin page's own session (a window of Google's; the visitor's session is left as it is).
export function useAdminGoogleSignIn() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const client = await getClient('admin');
      try { await sdk.signInWithPopup(client.auth, new sdk.GoogleAuthProvider()); } catch (error) { if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') return { state: 'out' }; throw error; }
      return session();
    },
    onSuccess: result => queries.setQueryData(['admin', 'session'], result),
  });
}
export function useAdminSignOut() {
  const queries = useQueryClient();
  return useMutation({ mutationFn: async () => sdk.signOut((await getClient('admin')).auth), onSuccess: () => { forgetAdminDevice(); queries.removeQueries({ queryKey: ['admin', 'letters'] }); queries.setQueryData(['admin', 'session'], { state: 'out' }); } });
}
export function useLetters(status, enabled) {
  return useInfiniteQuery({
    queryKey: ['admin', 'letters', status], enabled,
    queryFn: async ({ pageParam }) => (await adminRepository()).wishesByStatus(status, pageParam),
    initialPageParam: null, getNextPageParam: page => page.cursor ?? undefined,
  });
}
export function useLetterActions() {
  const queries = useQueryClient(), again = () => queries.invalidateQueries({ queryKey: ['admin', 'letters'] });
  return {
    review: useMutation({ mutationFn: async ({ wish, decision }) => (await adminRepository()).reviewWish(wish.ownerUid, wish.id, decision), onSuccess: again }),
    reply: useMutation({ mutationFn: async ({ wish, text }) => (await adminRepository()).replyToWish(wish.ownerUid, wish.id, text), onSuccess: again }),
  };
}
// What went wrong, in words for the admin (the emulator's accounts are separate from the real project's).
export function explain(error, emulator = false) {
  const code = error?.code ?? '';
  if (emulator && code.includes('network-request')) return '本機預覽要連模擬器，但它沒有開。請先執行 npx firebase emulators:start --only auth,firestore --project demo-holy-merry，再執行 npm run admin:local。';
  if (code.includes('permission-denied')) return '資料庫拒絕存取。請確認正式 Rules 已部署、管理員權限已設定，且審核索引已建立。';
  if (code.includes('failed-precondition')) return '審核查詢尚缺索引，請依 FIREBASE-SETUP.md 部署 indexes。';
  if (code.startsWith('auth/')) return '登入失敗，請確認帳號、密碼或稍後重試。';
  if (/Invalid reply/.test(error?.message ?? '')) return '回信要有內容，最多 600 字。';
  return '操作未完成，請確認網路後重試。';
}
