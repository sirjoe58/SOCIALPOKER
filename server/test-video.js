// Collaudo videochat: due browser con videocamera finta; il video di uno compare al posto dell'avatar nell'altro.
// Avviare il server (node server.js) e poi: node test-video.js
const { chromium } = require('playwright');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:3000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const mk = async name => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera', 'microphone'] });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', name, e.message));
    await p.goto(URL); return p;
  };
  const a = await mk('A'), b = await mk('B');
  const log = (...x) => console.log(...x);
  await a.fill('#name', 'Anna'); await a.click('#createBox summary'); await a.click('#createBtn');
  await a.waitForSelector('#bigCode', { state: 'visible' });
  const code = (await a.textContent('#bigCode')).trim(); log('codice', code);
  await b.fill('#name', 'Bruno'); await b.fill('#code', code); await b.click('#joinForm button[type=submit]');
  await b.waitForSelector('.seat', { timeout: 8000 });
  await sleep(600);
  await a.click('.seat-vid');
  await sleep(4000);
  const okA = await a.evaluate(() => !!document.querySelector('.seat .ava.has-video video'));
  const okB = await b.evaluate(() => { const v = document.querySelector('.seat .ava.has-video video'); return v ? { w: v.videoWidth, playing: !v.paused, audio: v.srcObject.getAudioTracks().length } : null; });
  log('A vede se stesso:', okA, ' B vede A:', JSON.stringify(okB));
  await b.screenshot({ path: process.env.SHOT || '/tmp/vc-b.png' });
  assert(okA && okB && okB.w > 0 && okB.audio === 1, 'video e audio arrivati');
  await b.click('.seat-vid'); await sleep(3500);
  const n = await a.evaluate(() => document.querySelectorAll('.seat .ava.has-video video').length);
  log('A vede video:', n); assert.strictEqual(n, 2);
  await a.click('.seat-vid'); await sleep(1500);
  const n2 = await b.evaluate(() => document.querySelectorAll('.seat .ava.has-video video').length);
  log('B vede video dopo spegnimento di A:', n2); assert.strictEqual(n2, 1);
  // solo voce: il video non compare, ma l'audio arriva
  await b.click('.seat-vid'); await sleep(500); await a.click('.seat:has(.seat-cam) .seat-cam:not(.seat-vid)'); await sleep(4000);
  const v1 = await b.evaluate(() => ({ vid: document.querySelectorAll('.seat .ava.has-video video').length, aud: [...document.querySelectorAll('video')].filter(v => v.srcObject && v.srcObject.getAudioTracks().length && !v.paused).length }));
  log('solo voce -> B: video a schermo', v1.vid, ' flussi audio che suonano', v1.aud); assert(v1.vid === 0 && v1.aud >= 1, 'solo voce ok');
  console.log('VIDEOCHAT OK');
  await br.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
