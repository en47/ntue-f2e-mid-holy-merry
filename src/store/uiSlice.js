// The site's own interface state, shared by components far apart: whether the phone's menu is open, which footer note
// (accessibility, FAQ, contact) is showing.
import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: { menuOpen: false, info: null },
  reducers: {
    toggleMenu(state) { state.menuOpen = !state.menuOpen; },
    closeMenu(state) { state.menuOpen = false; },
    showInfo(state, action) { state.info = action.payload; state.menuOpen = false; },
    closeInfo(state) { state.info = null; },
  },
});
export const { toggleMenu, closeMenu, showInfo, closeInfo } = uiSlice.actions;
export default uiSlice.reducer;
