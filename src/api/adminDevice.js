// While an admin is signed in, in this tab, the account card shows the way to the admin page (docs/ADMIN-REACT.md);
// signed out, or anyone else, sees nothing of it. The admin's sign-in lasts for the tab only (api/admin.js), and so does
// this mark: set when the admin page finds an admin signed in, cleared when it finds none or the admin signs out. Only a
// shortcut: the rules still want the server's admin claim. Kept apart from api/admin.js so the card never loads Firebase
// for it.
export const ADMIN_DEVICE = 'holy-merry:admin-device';
const tab = () => { try { return globalThis.sessionStorage ?? null; } catch { return null; } };
// (it used to be kept for good, so a browser an admin had once used showed the way to everyone after: that old mark goes)
try { globalThis.localStorage?.removeItem(ADMIN_DEVICE); } catch { /* nothing kept */ }
export const isAdminDevice = () => { try { return tab()?.getItem(ADMIN_DEVICE) === '1'; } catch { return false; } };
export const markAdminDevice = () => { try { tab()?.setItem(ADMIN_DEVICE, '1'); } catch { /* a browser that keeps nothing shows no shortcut */ } };
export const forgetAdminDevice = () => { try { tab()?.removeItem(ADMIN_DEVICE); } catch { /* nothing kept */ } };
