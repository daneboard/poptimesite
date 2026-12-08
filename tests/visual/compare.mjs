/**
 * Regressão visual: protótipo (renderizado pelo dc-shim) × app.
 * Uso: APP_URL=http://localhost:3100 node tests/visual/compare.mjs [filtro]
 * Saída: tests/visual/out/<estado>-{ref,app,diff}.png e o % de pixels diferentes.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { start } from '../../tools/dc-shim/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'out');
fs.mkdirSync(out, { recursive: true });

const APP = process.env.APP_URL || 'http://localhost:3100';
const REF_PORT = 4599;
const MAX_DIFF = Number(process.env.MAX_DIFF || 0.5); // %
const filter = process.argv[2] || '';

const feedSel = 'main[aria-label="Feed"], [data-dc-ref="fRef"]';

/** Rola o feed até o card i (sem animação) e espera assentar. */
async function toCard(page, i) {
  await page.evaluate(([sel, i]) => {
    const el = document.querySelector(sel);
    el.style.scrollBehavior = 'auto';
    el.scrollTop = i * (el.clientHeight - 56);
    el.dispatchEvent(new Event('scroll'));
  }, [feedSel, i]);
  await page.waitForTimeout(900);
}
async function click(page, text, nth = 0) {
  await page.getByText(text, { exact: false }).filter({ visible: true }).nth(nth).click();
  await page.waitForTimeout(900);
}
async function consent(page) { await click(page, 'Só essenciais'); }

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

const states = [
  { name: 'm-consent', vp: MOBILE, run: async () => {} },
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ name: 'm-card' + i, vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, i); } })),
  { name: 'm-enquete-voto', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 1); await click(p, 'Anos 2010'); } },
  { name: 'm-versus-voto', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 5); await click(p, 'O novo nunca ganha espaço.'); } },
  { name: 'm-quiz-resposta', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 6); await click(p, '2002'); } },
  { name: 'm-album-nota', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 8); await p.getByRole('radio', { name: '4 estrelas' }).filter({ visible: true }).first().click(); await p.waitForTimeout(900); } },
  { name: 'm-paredao-voto', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 9); await click(p, 'Participante C'); } },
  { name: 'm-busca-vazia', vp: MOBILE, run: async (p) => { await consent(p); await p.locator('input[type=search]').filter({ visible: true }).first().fill('zzzz'); await p.waitForTimeout(900); } },
  { name: 'm-busca-bbb', vp: MOBILE, run: async (p) => { await consent(p); await p.locator('input[type=search]').filter({ visible: true }).first().fill('bbb'); await p.waitForTimeout(900); } },
  { name: 'm-materia', vp: MOBILE, run: async (p) => { await consent(p); await toCard(p, 2); await click(p, 'Ler matéria completa'); await p.waitForTimeout(600); } },
  { name: 'd-home', vp: DESKTOP, run: async (p) => { await consent(p); } },
  { name: 'd-card2', vp: DESKTOP, run: async (p) => { await consent(p); await toCard(p, 2); } },
];

function diff(a, b, file) {
  const A = PNG.sync.read(a), B = PNG.sync.read(b);
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  const crop = (img) => {
    if (img.width === w && img.height === h) return img;
    const c = new PNG({ width: w, height: h });
    PNG.bitblt(img, c, 0, 0, w, h, 0, 0);
    return c;
  };
  const a2 = crop(A), b2 = crop(B), d = new PNG({ width: w, height: h });
  const n = pixelmatch(a2.data, b2.data, d.data, w, h, { threshold: 0.12 });
  fs.writeFileSync(file, PNG.sync.write(d));
  return (n * 100) / (w * h);
}

const srv = await start(REF_PORT);
const browser = await chromium.launch();
let failed = 0;
for (const st of states.filter((s) => s.name.includes(filter))) {
  const shots = {};
  for (const [kind, url] of [
    ['ref', `http://localhost:${REF_PORT}/design/${st.vp === DESKTOP ? 'desktop' : 'app-mobile'}.dc.html`],
    ['app', APP + '/'],
  ]) {
    const ctx = await browser.newContext({ viewport: st.vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    await st.run(page);
    shots[kind] = await page.screenshot();
    fs.writeFileSync(path.join(out, `${st.name}-${kind}.png`), shots[kind]);
    await ctx.close();
  }
  const pct = diff(shots.ref, shots.app, path.join(out, `${st.name}-diff.png`));
  const ok = pct <= MAX_DIFF;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'DIFF'} ${st.name.padEnd(18)} ${pct.toFixed(2)}%`);
}
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
