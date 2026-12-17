// What the account and the mailbox need from Firebase, through react-query (docs/MAILBOX.md): who the visitor is
// (anonymous or signed in with Google, js/services/account.js), their avatar, their letters with Santa's replies, and
// signing in or out. Firebase is only woken when it is needed: on the mailbox, when the account card is opened, or for
// a visitor who has been here before (so a first look at the site does not load it).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
// (the account and the letters bring the Firebase SDK with them: they are fetched only the first time they are needed,
// never at the site's opening, so a page that needs no Firebase loads none)
const accountApi = async () => (await import('../../js/services/account.js')).account;
const visitorRepository = async () => (await import('../../js/services/wish-repository.js')).visitorRepository();
import { setAccount } from '../store/accountSlice.js';

const KNOWN = 'holy-merry:account', AVATAR = 'holy-merry:avatar';
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* this browser keeps nothing */ } };
const recall = key => { try { return localStorage.getItem(key); } catch { return null; } };
export const knownVisitor = () => recall(KNOWN) === '1';

export function useAccount(enabled = true) {
  const dispatch = useDispatch(), query = useQuery({ queryKey: ['account'], enabled, queryFn: async () => (await accountApi()).current() });
  useEffect(() => { if (query.data) { dispatch(setAccount(query.data)); remember(KNOWN, '1'); } }, [query.data, dispatch]);
  return query;
}
export function useMyWishes(uid) {
  // (read again every time the mailbox opens: a letter written on the Wish page a moment ago must be in its drawer; with the
  // site's 30-second cache the mailbox showed the list from before it, the user found it missing)
  return useQuery({ queryKey: ['wishes', uid], enabled: Boolean(uid), staleTime: 0, refetchOnMount: 'always', queryFn: async () => (await visitorRepository()).myWishes() });
}
// The avatar: a signed-in visitor's from their account (or this browser's choice until they pick one there); a guest
// is the pale snowman.
export function useAvatar(who) {
  const google = who?.kind === 'google';
  const query = useQuery({ queryKey: ['avatar', who?.uid], enabled: google, queryFn: async () => (await accountApi()).avatar() });
  return google ? query.data ?? recall(AVATAR) ?? 'snowman' : 'snowman';
}
export function useSaveAvatar(uid) {
  const queries = useQueryClient();
  return useMutation({ mutationFn: async id => (await accountApi()).saveAvatar(id), onMutate: id => { remember(AVATAR, id); queries.setQueryData(['avatar', uid], id); }, onSettled: () => queries.invalidateQueries({ queryKey: ['avatar', uid] }) });
}
export function useReadReply(uid) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async id => (await visitorRepository()).markReplyRead(id),
    // (shown as read at once; put back if the write fails)
    onMutate: async id => { await queries.cancelQueries({ queryKey: ['wishes', uid] }); const before = queries.getQueryData(['wishes', uid]); queries.setQueryData(['wishes', uid], list => list?.map(wish => wish.id === id ? { ...wish, replyRead: true } : wish)); return { before }; },
    onError: (_error, _id, context) => queries.setQueryData(['wishes', uid], context?.before),
    onSettled: () => queries.invalidateQueries({ queryKey: ['wishes', uid] }),
  });
}
// Signing in or out, with what has to be said on the way (shared by the account card and the mailbox's pass):
// LINE's browser cannot sign in with Google; an account that already has letters cannot take this device's; signing out
// is asked once.
export const NOTICES = {
  blocked: 'LINE、Instagram、Facebook 裡面沒辦法用 Google 登入。請點右上角的「⋯」，選「用瀏覽器開啟」（Safari 或 Chrome），再登入一次。',
  // (said even of an account with no letters yet: it has been signed in to elsewhere; the device's own unsaved letters only when there are some, 12/18)
  conflict: unsaved => `這個 Google 帳號已經在別的裝置登入過，信、畫室作品和聖誕村的進度都存在帳號裡。${unsaved > 0 ? `這支裝置上還有 ${unsaved} 封信沒有保存，切換之後就看不到了；已經公開的信，還是會掛在聖誕樹上。` : ''}`,
  signOut: '登出後，這支裝置會變成新的訪客。你的信都還在帳號裡，再登入就會回來。',
  failed: '登入沒有成功，請稍後再試一次。',
  popupBlocked: '登入視窗被瀏覽器擋住了，請再按一次「用 Google 登入」。',
};
export function useSignIn() {
  // (signed in, the legacy pages are told too: Santa's page brings in the story kept with the account, js/santa.js)
  const queries = useQueryClient(), [notice, setNotice] = useState(null), refresh = () => queries.invalidateQueries();
  const told = () => { refresh(); globalThis.dispatchEvent?.(new Event('holy-merry:signed-in')); };
  const signIn = useMutation({ mutationFn: async () => (await accountApi()).signIn(), onSuccess: result => { if (result.ok) told(); } });
  const switchTo = useMutation({ mutationFn: async credential => (await accountApi()).switchTo(credential), onSuccess: told });
  const signOut = useMutation({ mutationFn: async () => (await accountApi()).signOut(), onSuccess: refresh });
  return {
    notice, busy: signIn.isPending || switchTo.isPending || signOut.isPending, dismiss: () => setNotice(null),
    // (a failure carries Firebase's code, e.g. auth/network-request-failed, so a screenshot says what went wrong)
    text: notice && (notice.kind === 'conflict' ? NOTICES.conflict(notice.unsaved) : notice.code ? `${NOTICES[notice.kind]}（${notice.code}）` : NOTICES[notice.kind]),
    confirmLabel: notice && { conflict: '切換到這個帳號', signOut: '登出' }[notice.kind],
    async start() {
      setNotice(null);
      try {
        const result = await signIn.mutateAsync();
        if (result.blocked) setNotice({ kind: 'blocked' });
        else if (result.popupBlocked) setNotice({ kind: 'popupBlocked' });
        else if (result.conflict) setNotice({ kind: 'conflict', unsaved: result.unsaved, credential: result.credential });
      } catch (error) { setNotice({ kind: 'failed', code: error?.code ?? error?.name ?? '' }); }
    },
    askSignOut: () => setNotice({ kind: 'signOut' }),
    async confirm() {
      if (notice?.kind === 'conflict') await switchTo.mutateAsync(notice.credential);
      if (notice?.kind === 'signOut') await signOut.mutateAsync();
      setNotice(null);
    },
  };
}
