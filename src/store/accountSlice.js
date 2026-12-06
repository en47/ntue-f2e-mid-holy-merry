// Who the visitor is (js/services/account-core.js): not known yet, an anonymous visitor, or signed in with Google (its
// name only, for the greeting; never the email).
import { createSlice } from '@reduxjs/toolkit';

const accountSlice = createSlice({
  name: 'account',
  initialState: { kind: 'unknown', name: '' },
  reducers: { setAccount(state, action) { const { kind = 'unknown', name = '' } = action.payload ?? {}; state.kind = kind; state.name = name; } },
});
export const { setAccount } = accountSlice.actions;
export default accountSlice.reducer;
