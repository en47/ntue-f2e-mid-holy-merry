import test from 'node:test';
import assert from 'node:assert/strict';
import { inAppBrowser, savePicture } from '../js/services/save-picture.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const LINE = `${IPHONE.replace(' Version/18.1 Mobile/15E148 Safari/604.1', ' Mobile/15E148')} Safari Line/14.20.0`;
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const file = { name: 'holy-merry-snowman.png' };
const sharer = (result) => { const calls = []; return { calls, canShare: () => true, share: async data => { calls.push(data); if (result) throw Object.assign(new Error(result), { name: result }); } }; };
const page = () => { const made = []; return { made, body: { append() {} }, createElement: () => { const link = { click() { made.push(link); }, remove() {} }; return link; } }; };

test('in-app browsers are recognised (LINE, Instagram, Facebook), Safari is not', () => {
  assert.ok(inAppBrowser(LINE)); assert.ok(inAppBrowser(`${IPHONE} Instagram 300.0`)); assert.ok(inAppBrowser(`${IPHONE} [FBAN/FBIOS]`));
  assert.ok(!inAppBrowser(IPHONE)); assert.ok(!inAppBrowser(MAC));
});

test('LINE gets the picture to press and hold, never a share or a download', async () => {
  const share = sharer(), doc = page();
  assert.equal(await savePicture(file, { touch: true, agent: LINE, share, page: doc }), 'hold');
  assert.equal(share.calls.length, 0); assert.equal(doc.made.length, 0);
});

test('a phone that can share opens the share sheet with the file; closing it is not an error', async () => {
  const share = sharer();
  assert.equal(await savePicture(file, { touch: true, agent: IPHONE, share, page: page() }), 'shared');
  assert.deepEqual(share.calls, [{ files: [file] }]);
  assert.equal(await savePicture(file, { touch: true, agent: IPHONE, share: sharer('AbortError'), page: page() }), 'cancelled');
  assert.equal(await savePicture(file, { touch: true, agent: IPHONE, share: sharer('NotAllowedError'), page: page() }), 'hold');
});

test('an iPhone that cannot share is shown the picture; a computer downloads it', async () => {
  assert.equal(await savePicture(file, { touch: true, agent: IPHONE, share: {}, page: page() }), 'hold');
  const doc = page(), url = globalThis.URL.createObjectURL;
  globalThis.URL.createObjectURL = () => 'blob:picture';
  try { assert.equal(await savePicture(file, { touch: false, agent: MAC, share: sharer(), page: doc }), 'downloaded'); }
  finally { globalThis.URL.createObjectURL = url; }
  assert.equal(doc.made.length, 1); assert.equal(doc.made[0].download, 'holy-merry-snowman.png'); assert.equal(doc.made[0].href, 'blob:picture');
});
