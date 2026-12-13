// node render.mjs <id> [yaw] [pitch] [w] [h]  -> out/<id>.mp4
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { serveAssets } from './assets.mjs';

const [id, yaw = '35', pitch = '12', w = '960', h = '720'] = process.argv.slice(2);
const r = await build({ entryPoints: ['scene.ts'], bundle: true, format: 'iife', write: false, logLevel: 'error' });
const js = r.outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
page.on('console', (m) => { if (!/PCF|Roughness|404/.test(m.text())) console.log('page:', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await serveAssets(page);
await page.goto('http://assets.local/index.html');
await page.addScriptTag({ content: js });
const info = await page.evaluate((o) => window.hf.setup(o), { id, w: +w, h: +h, yaw: +yaw, pitch: +pitch });
const name = id + (process.env.SUFFIX || '');
const dir = `out/${name}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : process.env.FRAC ? process.env.FRAC.split(',').map((f) => Math.min(info.frames - 1, Math.round(+f * info.frames))) : null;
const list = only ?? [...Array(info.frames).keys()];
const t0 = Date.now();
for (const i of list) {
  const url = await page.evaluate((i) => window.hf.frame(i), i);
  writeFileSync(`${dir}/f${String(i).padStart(4, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(JSON.stringify(info));
console.log(`${name}: ${list.length} frames, ${info.seconds}s loop, ${((Date.now() - t0) / 1000).toFixed(1)}s render`);
await browser.close();
if (!only) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/f%04d.png`, '-vf', 'scale=720:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-colorspace', 'smpte170m', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', `${process.env.OUT || 'out'}/${name}.mp4`]);
}
