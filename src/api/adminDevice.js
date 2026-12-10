// Whether an admin has signed in on this browser before (docs/ADMIN-REACT.md): then the account card shows a way to the
// admin page; nobody else ever sees it. Only a shortcut: the admin page still asks for its own email and password, and
// the rules still want the server's admin claim. Kept apart from api/admin.js so the card never loads Firebase for it.
export const ADMIN_DEVICE = 'holy-merry:admin-device';
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const isAdminDevice = () => { try { return store()?.getItem(ADMIN_DEVICE) === '1'; } catch { return false; } };
export const markAdminDevice = () => { try { store()?.setItem(ADMIN_DEVICE, '1'); } catch { /* a browser that keeps nothing shows no shortcut */ } };
