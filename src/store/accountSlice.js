// Who the visitor is (js/services/account-core.js): not known yet, an anonymous visitor, or signed in with Google (its
// name only, for the greeting; never the email); and whether the account card is open.
import { createSlice } from '@reduxjs/toolkit';

const accountSlice = createSlice({
  name: 'account',
  initialState: { kind: 'unknown', name: '', cardOpen: false },
  reducers: {
    setAccount(state, action) { const { kind = 'unknown', name = '' } = action.payload ?? {}; state.kind = kind; state.name = name; },
    toggleCard(state) { state.cardOpen = !state.cardOpen; },
    closeCard(state) { state.cardOpen = false; },
  },
});
export const { setAccount, toggleCard, closeCard } = accountSlice.actions;
export default accountSlice.reducer;
