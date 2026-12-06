// Saving a picture on whatever the visitor holds (docs/SAVE-PICTURE.md):
// - a phone that can share files: the system share sheet (「儲存影像」 puts it in Photos);
// - an app's own browser (LINE, Instagram, Facebook, WeChat) or an iPhone that cannot share: 'hold', the page shows the
//   picture large to be pressed and held (an app's browser drops downloads, an iPhone's go to Files, not Photos);
// - a computer: an ordinary download.
// The share has to start while the tap still counts as the visitor's, so the file is made beforehand and passed in.
const IN_APP = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i, IOS = /iPhone|iPad|iPod/i;
export const inAppBrowser = (agent = navigator.userAgent) => IN_APP.test(agent);

export async function savePicture(file, { touch = matchMedia('(pointer: coarse)').matches, agent = navigator.userAgent, share = navigator, page = document } = {}) {
  if (inAppBrowser(agent)) return 'hold';
  if (touch && share.canShare?.({ files: [file] })) {
    try { await share.share({ files: [file] }); return 'shared'; }
    catch (error) { if (error?.name === 'AbortError') return 'cancelled'; if (IOS.test(agent)) return 'hold'; }
  }
  if (touch && IOS.test(agent)) return 'hold';
  const url = URL.createObjectURL(file), link = page.createElement('a');
  link.href = url; link.download = file.name; link.hidden = true; page.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000)?.unref?.();
  return 'downloaded';
}
