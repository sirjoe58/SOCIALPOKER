// Salvataggio permanente della classifica e dei giocatori.
// Con la variabile GITHUB_TOKEN (permesso "Gists") i dati stanno in un Gist privato
// "SOCIALPOKER classifica" sull'account GitHub: non si perdono quando il server si addormenta.
// Senza token si usa un file locale (che sul piano gratuito di Render si azzera).
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GITHUB_TOKEN || '';
let gistId = process.env.GIST_ID || '';
const DESC = 'SOCIALPOKER classifica';
const FILE = 'classifica.json';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const LOCAL = path.join(DATA_DIR, FILE);

const gh = (url, opts = {}) => fetch('https://api.github.com' + url, {
  ...opts,
  headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json',
    'User-Agent': 'socialpoker-server', 'Content-Type': 'application/json' },
});

async function load() {
  if (TOKEN) {
    try {
      if (!gistId) {
        for (let page = 1; page <= 5 && !gistId; page++) {
          const r = await gh(`/gists?per_page=100&page=${page}`);
          if (!r.ok) throw new Error('GitHub ' + r.status);
          const list = await r.json();
          const g = list.find(x => x.description === DESC && x.files && x.files[FILE]);
          if (g) gistId = g.id;
          if (list.length < 100) break;
        }
      }
      if (gistId) {
        const r = await gh(`/gists/${gistId}`);
        if (!r.ok) throw new Error('GitHub ' + r.status);
        const g = await r.json();
        const f = g.files[FILE];
        let txt = f.content;
        if (f.truncated && f.raw_url) txt = await (await fetch(f.raw_url)).text();
        console.log('Classifica caricata dal Gist', gistId);
        return JSON.parse(txt || '{}');
      }
      const r = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: '{}' } } }) });
      if (!r.ok) throw new Error('GitHub ' + r.status);
      gistId = (await r.json()).id;
      console.log('Creato il Gist della classifica', gistId);
      return {};
    } catch (e) {
      console.error('Gist non disponibile, uso il file locale:', e.message);
    }
  }
  try { return JSON.parse(fs.readFileSync(LOCAL, 'utf8')); } catch { return {}; }
}

let saving = false;
async function save(data) {
  const txt = JSON.stringify(data, null, 1);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(LOCAL, txt); } catch {}
  if (!TOKEN || !gistId || saving) return;
  saving = true;
  try {
    const r = await gh(`/gists/${gistId}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: txt } } }) });
    if (!r.ok) console.error('Salvataggio Gist fallito:', r.status);
  } catch (e) { console.error('Salvataggio Gist fallito:', e.message); }
  saving = false;
}

const mode = () => (TOKEN && gistId ? 'gist' : 'file');
module.exports = { load, save, mode };
