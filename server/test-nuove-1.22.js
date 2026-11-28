const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch();
  const mk = async () => { const c = await br.newContext({ viewport: { width: 1280, height: 720 } }); const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('http://localhost:3000'); return p; };
  const a = await mk(), b = await mk(), c = await mk(); c.on('dialog', d => d.accept());
  await a.fill('#name', 'Anna'); await a.click('#createBox summary'); await a.click('#createBtn'); await a.waitForSelector('#bigCode', { state: 'visible' });
  const code = (await a.textContent('#bigCode')).trim();
  for (const [p, n] of [[b, 'Bruno'], [c, 'Carla']]) { await p.fill('#name', n); await p.fill('#code', code); await p.click('#joinForm button[type=submit]'); await p.waitForSelector('.seat'); }
  await sleep(800);
  // 1) foto: l'organizzatore impone l'aspetto, poi cambia sfondo/foto → deve valere per tutti
  await a.click('#lookBtn'); await a.waitForSelector('#lookSheet:not([hidden])');
  await a.click('#lookRoomSet'); await sleep(600);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8Dwn4GBgYEBRDEAAB0sAwf7g1u8AAAAAElFTkSuQmCC', 'base64'); fs.writeFileSync('/tmp/rosso.png', png);
  await a.setInputFiles('#feltSwatches .swatch.photo input', '/tmp/rosso.png'); await sleep(1500);
  const feltA = await a.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--felt-bg'));
  const feltB = await b.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--felt-bg'));
  console.log('foto su A:', /url\(/.test(feltA), ' su B:', /url\(/.test(feltB)); assert(/url\(/.test(feltA) && /url\(/.test(feltB));
  // 2) spettatori: Carla si alza
  await c.click('#menuBtn'); await sleep(300);
  await c.click('#standBtn'); await sleep(1200);
  const specVisible = await a.evaluate(() => !document.getElementById('specBtn').hidden);
  await a.click('[data-close="lookSheet"]'); await a.click('#specBtn'); await sleep(300);
  const names = await a.locator('#specList li').allTextContents(); console.log('spettatori visti da Anna:', specVisible, names);
  assert(specVisible && names.join('').includes('Carla'));
  const bSees = await b.evaluate(() => document.getElementById('specBtn').hidden); assert(bSees, 'Bruno non vede il pulsante');
  await a.screenshot({ path: '/tmp/shots/spec.png' });
  // 3) video
  const r = await a.evaluate(async () => { const { blob, ext } = await window.__ptaTest.victoryVideo('Anna Rossi', 3); const b64 = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(blob); }); return { size: blob.size, ext, type: blob.type, b64 }; });
  console.log('video', r.ext, r.type, r.size); fs.writeFileSync('/tmp/shots/vittoria.' + r.ext, Buffer.from(r.b64, 'base64'));
  assert(r.size > 20000);
  console.log('TUTTO OK'); await br.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
