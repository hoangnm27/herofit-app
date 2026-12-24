// node probe.mjs "<js expression using hf>" [id]
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { serveAssets } from './assets.mjs';
const [expr, id = 'arm_circles'] = process.argv.slice(2);
const r = await build({ entryPoints: ['scene.ts'], bundle: true, format: 'iife', write: false, logLevel: 'error' });
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await serveAssets(p);
await p.goto('http://assets.local/index.html');
await p.addScriptTag({ content: r.outputFiles[0].text });
await p.evaluate((id) => window.hf.setup({ id, w: 320, h: 240, yaw: 35, pitch: 10 }), id);
console.log(JSON.stringify(await p.evaluate(expr), null, 0));
await b.close();
