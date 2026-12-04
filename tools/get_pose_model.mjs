// Downloads the MoveNet pose model into model/movenet/ so poses also work with no internet.
// Run once while online:   node tools/get_pose_model.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'model', 'movenet');
const src = 'https://tfhub.dev/google/tfjs-model/movenet/multipose/lightning/1';
fs.mkdirSync(out, { recursive: true });
const get = async (u) => { const r = await fetch(u, { redirect: 'follow' }); if (!r.ok) throw new Error(`${r.status} for ${u}`); return r; };
const r = await get(`${src}/model.json?tfjs-format=file`);
const model = await r.json();
fs.writeFileSync(path.join(out, 'model.json'), JSON.stringify(model));
for (const g of model.weightsManifest) for (const p of g.paths) {
  const w = await get(`${src}/${p}?tfjs-format=file`);   // via tfhub (the redirected storage URL refuses direct shard requests)
  fs.writeFileSync(path.join(out, p), Buffer.from(await w.arrayBuffer()));
  console.log('saved', p);
}
console.log('Done. The pose model is in model/movenet/ — the game will use it automatically.');
