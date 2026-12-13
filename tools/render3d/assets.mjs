// serve the CC0 model files to the headless page from assets-src
import { readFileSync, existsSync } from 'node:fs';
// unzip Universal Base Characters[Standard].zip (dl-itch.mjs fetches it) and point UBC at the folder
const R = process.env.UBC;
const DIRS = [`${R}/Base Characters/Godot - UE`, `${R}/Base Characters/Textures`, `${R}/Hairstyles/Origin at 0/glTF (Godot)`];
const ALIAS = { 'T_Superhero_Male_Dark.png': process.env.SKIN || 'T_Superhero_Male_Dark.png', 'T_Hair_1_Normal_png.png': 'T_Hair_1_Normal.png', 'T_Eye_Normal_png.png': 'T_Eye_Normal.png' };
export async function serveAssets(page) {
  await page.route('http://assets.local/**', (route) => {
    let name = decodeURIComponent(route.request().url().split('/').pop());
    if (name === 'index.html') return route.fulfill({ status: 200, body: '<html><body style="margin:0"></body></html>', contentType: 'text/html' });
    name = ALIAS[name] || name;
    const dir = DIRS.find((d) => existsSync(`${d}/${name}`));
    if (!dir) return route.fulfill({ status: 404, body: '' });
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.gltf') ? 'model/gltf+json' : 'application/octet-stream';
    route.fulfill({ status: 200, body: readFileSync(`${dir}/${name}`), contentType: type, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
}
