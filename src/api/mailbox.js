// What the visitor's mailbox needs from Firebase, through react-query (docs/MAILBOX.md): who they are (anonymous or
// signed in with Google, js/services/account.js) and their letters with Santa's replies (js/services/wish-repository.js).
// Signing in or out, and reading a reply, refresh what depends on them.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { account } from '../../js/services/account.js';
import { visitorRepository } from '../../js/services/wish-repository.js';
import { setAccount } from '../store/accountSlice.js';

export function useAccount() {
  const dispatch = useDispatch(), query = useQuery({ queryKey: ['account'], queryFn: () => account.current() });
  useEffect(() => { if (query.data) dispatch(setAccount(query.data)); }, [query.data, dispatch]);
  return query;
}
export function useMyWishes(uid) {
  return useQuery({ queryKey: ['wishes', uid], enabled: Boolean(uid), queryFn: async () => (await visitorRepository()).myWishes() });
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
// Sign in with Google (the anonymous visitor upgraded in place), go over to an account that already has letters, sign out.
export function useAccountActions() {
  const queries = useQueryClient(), refresh = () => queries.invalidateQueries();
  return {
    signIn: useMutation({ mutationFn: () => account.signIn(), onSuccess: result => { if (result.ok) refresh(); } }),
    switchTo: useMutation({ mutationFn: credential => account.switchTo(credential), onSuccess: refresh }),
    signOut: useMutation({ mutationFn: () => account.signOut(), onSuccess: refresh }),
  };
}
