// 手機版模型：和網頁版同一條做法（同樣的原檔、骨架、動畫、簡化），只把貼圖縮小；手機畫面上看不出差別，下載少三到四成。
// 執行：node scripts/build-phone-models.mjs（需要原檔）。網頁在手機上改讀 *-phone.glb（js/components/phone-models.js）。
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const record = async (source, output) => {
  const bytes = await fs.readFile(output);
  await fs.writeFile(output.replace('.glb', '.json'), `${JSON.stringify({ source, model: output.split('/').pop(), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }, null, 2)}\n`);
  console.log(output, (bytes.length / 1e6).toFixed(2), 'MB');
};
// 首頁兩個角色照 build-home-models.mjs、Wish 的樹與精靈照 build-wish-models.mjs，只有貼圖尺寸不同。
const JOBS = [
  { source: 'reindeer', output: 'reindeer-phone', size: 768, quality: 84, extras: true },
  { source: 'santa-dance', output: 'santa-dance-phone', size: 768, quality: 84, extras: true },
  { source: 'wish-tree', output: 'wish-tree-phone', size: 1024, quality: 82, ratio: .22, error: .0012 },
  { source: 'wish-elf-original', output: 'wish-elf-phone', size: 512, quality: 82 },
];
for (const { source, output, size, quality, extras, ratio, error } of JOBS) {
  const from = `assets/models/${source}.glb`, to = `assets/models/${output}.glb`, document = await io.read(from);
  await document.transform(dedup(), ...(ratio ? [weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error })] : []), prune({ keepAttributes: true, ...(extras ? { keepExtras: true } : {}) }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality, resize: [size, size] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(to, document); await record(from, to);
}
// Game 頁的聖誕老人沒有留原檔：把它自己的 WebP 貼圖各縮成一半。
{
  const from = 'assets/models/santa-new.glb', to = 'assets/models/santa-new-phone.glb', document = await io.read(from);
  for (const texture of document.getRoot().listTextures()) {
    const image = texture.getImage(), meta = await sharp(image).metadata();
    texture.setImage(await sharp(image).resize(Math.round(meta.width / 2)).webp({ quality: 84 }).toBuffer());
  }
  await document.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(to, document); await record(from, to);
}
