// 手機（直拿 700px 以下，或橫拿高度 500px 以下的觸控螢幕）改讀貼圖縮小的 *-phone.glb（scripts/build-phone-models.mjs）：
// 手機畫面上看不出差別，下載少三到四成。平板與電腦照舊讀網頁版。
export const phoneModels = () => globalThis.matchMedia?.('(max-width: 700px), (max-height: 500px) and (pointer: coarse)').matches ?? false;
