import { chromium } from 'playwright-core';
const out = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.CHROME });
const ctx = await b.newContext({ acceptDownloads: true });
const p = await ctx.newPage();
await p.goto('https://quaternius.itch.io/universal-base-characters');
const url = await p.evaluate(async () => {
  const t = document.querySelector('input[name=csrf_token]')?.value || document.querySelector('meta[name=csrf_token]')?.content;
  const r = await fetch(location.pathname + '/download_url', { method: 'POST', body: new URLSearchParams({ csrf_token: t }) });
  return (await r.json()).url;
});
console.log('page', url.slice(0, 60));
await p.goto(url);
await p.waitForSelector('a.download_btn', { timeout: 30000 });
const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('a.download_btn >> nth=0')]);
console.log('file', d.suggestedFilename());
await d.saveAs(out);
await b.close();
