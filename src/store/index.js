// The Redux store (docs/REACT-SHELL.md): the interface state (ui) and who the visitor is (account, from Firebase).
import { configureStore } from '@reduxjs/toolkit';
import ui from './uiSlice.js';
import account from './accountSlice.js';

export const store = configureStore({ reducer: { ui, account } });
