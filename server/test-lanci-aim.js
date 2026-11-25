// Collaudo mira dei lanciabili: pulsante mio, menu, mirino verde sopra il giocatore, lancio e screenshot.
const { chromium } = require('playwright');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.OUT || '/tmp';
(async () => {
  const br = await chromium.launch();
  const mk = async name => { const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', name, e.message)); await p.goto(URL); return p; };
  const a = await mk('A'), b = await mk('B');
  await a.fill('#name', 'Anna'); await a.click('#createBox summary'); await a.click('#createBtn');
  await a.waitForSelector('#bigCode', { state: 'visible' });
  const code = (await a.textContent('#bigCode')).trim();
  await b.fill('#name', 'Bruno'); await b.fill('#code', code); await b.click('#joinForm button[type=submit]');
  await b.waitForSelector('.seat', { timeout: 8000 }); await sleep(800);
  await a.click('.seat-throw.mine'); await sleep(300);
  const n = await a.locator('.tm-grid button').count(); console.log('oggetti nel menu', n); assert(n >= 36);
  await a.screenshot({ path: OUT + '/aim-menu.png' });
  const items = (process.env.ITEMS || 'secchio').split(',');
  for (const it of items) {
    if (!(await a.locator('#throwMenu').isVisible())) await a.click('.seat-throw.mine');
    await a.click(`.tm-grid button[aria-label="${it}"]`); await sleep(200);
    const box = await a.locator('.seat:not(:has(.seat-throw.mine)) .ava').first().boundingBox();
    await a.mouse.move(box.x + box.width / 2 - 100, box.y + 120); await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
    const ok = await a.evaluate(() => document.querySelector('.fx-reticle')?.classList.contains('ok')); console.log(it, 'mirino verde:', ok); assert(ok);
    if (it === items[0]) await a.screenshot({ path: OUT + '/aim-green.png' });
    await a.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    for (const t of [500, 700, 700]) { await sleep(t); await b.screenshot({ path: `${OUT}/t-${it}-${t}-${Math.random().toString(36).slice(2,5)}.png` }); }
    await sleep(2200);
    assert(!(await a.evaluate(() => document.body.classList.contains('aiming'))), 'mira chiusa');
  }
  console.log('MIRA OK'); await br.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
