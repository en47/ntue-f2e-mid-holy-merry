// 首頁兩個角色的舞蹈外框：原本每次開頁都把 41 個姿勢的每個頂點重算一次（手機上要好幾秒），
// 這些數字只跟模型與動畫有關，所以改在這裡算好寫進 js/data/home-bounds.js，網頁直接讀。
// 換了 santa-dance-web.glb / reindeer-web.glb 或舞步之後重跑：node scripts/build-home-bounds.mjs（加 --check 只比對、不寫檔；npm test 會跑）
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';

// 網頁靠 importmap 把 three 指到 vendor；這裡用同樣的對應，直接載入網頁用的那幾支程式。
const three = new URL('../vendor/three/build/three.module.js', import.meta.url).href;
registerHooks({ resolve: (specifier, context, next) => specifier === 'three' ? { url: three, shortCircuit: true } : next(specifier, context) });
const THREE = await import(three);
const { GLTFLoader } = await import('../vendor/three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('../vendor/three/examples/jsm/libs/meshopt_decoder.module.js');
const { sliceSantaDance, createReindeerDance } = await import('../js/components/character-animation.js');
const { animationBounds } = await import('../js/components/characters-scene.js');

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: 'NO_TEXTURES', loadTexture: () => Promise.resolve(new THREE.Texture()) }));
const round = values => values.map(value => Math.round(value * 1e5) / 1e5);
const out = {};
for (const [id, file] of [['santa', 'santa-dance-web.glb'], ['reindeer', 'reindeer-web.glb']]) {
  const buffer = await fs.readFile(new URL(`../assets/models/${file}`, import.meta.url));
  const gltf = await loader.parseAsync(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), '');
  const clip = id === 'santa' ? sliceSantaDance(gltf.animations) : createReindeerDance(gltf.scene).clip;
  const mixer = new THREE.AnimationMixer(gltf.scene);
  if (clip) mixer.clipAction(clip).play();
  const box = await animationBounds(gltf.scene, mixer, clip);
  out[id] = { min: round(box.min.toArray()), max: round(box.max.toArray()) };
  console.log(id.padEnd(9), JSON.stringify(out[id]));
}
const target = new URL('../js/data/home-bounds.js', import.meta.url);
const text = `// 由 scripts/build-home-bounds.mjs 產生，不要手改。首頁角色整段舞蹈的外框（模型原始座標）。\nexport const HOME_BOUNDS = ${JSON.stringify(out)};\n`;
if (process.argv.includes('--check')) { if (await fs.readFile(target, 'utf8') !== text) { console.error('js/data/home-bounds.js 過期：請重跑 node scripts/build-home-bounds.mjs'); process.exit(1); } }
else await fs.writeFile(target, text);
