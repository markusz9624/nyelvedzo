// Nyelvedző tartalomszerver. Nem kell hozzá npm install, elég a Node.js (18 vagy újabb).
// Indítás: node server.js     Csak ellenőrzés: node server.js --check
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DIR = path.join(__dirname, 'tartalom');
const PORT = Number(process.env.PORT) || 3000;
const LEVELS = { 'alap.txt': 'A', 'kozep.txt': 'K', 'felso.txt': 'F' };
const POS = new Set(['n', 'v', 'a', 'o']);
const TOPICS = new Set(['g', 'm', 'd', 'p', 'w', 't']);

const lines = (file) => fs.readFileSync(path.join(DIR, file), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
  .map((text, i) => ({ text: text.trim(), at: `${file} ${i + 1}. sor` }))
  .filter((l) => l.text && !l.text.startsWith('#'));

const list = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Beolvassa és ellenőrzi a szövegfájlokat. Hibás tartalmat nem enged ki. */
function build() {
  const errors = [], words = [], pairs = [], seen = new Map();
  for (const [file, level] of Object.entries(LEVELS)) {
    for (const { text, at } of lines(file)) {
      const f = text.split('|').map((x) => x.trim());
      if (f.length !== 6 || f.some((x) => !x)) { errors.push(`${at}: 6 mező kell, | jellel elválasztva`); continue; }
      const [en, hu, pos, topic, ex, exHu] = f;
      if (seen.has(en)) errors.push(`${at}: a(z) "${en}" már szerepel itt: ${seen.get(en)}`);
      seen.set(en, at);
      if (!POS.has(pos)) errors.push(`${at}: ismeretlen szófaj: ${pos}`);
      if (!TOPICS.has(topic)) errors.push(`${at}: ismeretlen téma: ${topic}`);
      if (!list(hu).length) errors.push(`${at}: hiányzik a magyar jelentés`);
      if (!new RegExp(`(?<!\\w)${escapeRe(en)}(?!\\w)`, 'i').test(ex)) errors.push(`${at}: a példamondatban nincs benne: "${en}"`);
      words.push({ en, hu: list(hu), pos, topic, level, ex, exHu });
    }
  }
  const texts = new Set();
  for (const { text, at } of lines('parok.txt')) {
    const f = text.split('|').map((x) => x.trim());
    if (f.length !== 5 || f.some((x) => !x)) { errors.push(`${at}: 5 mező kell, | jellel elválasztva`); continue; }
    const [level, sentence, options, hu, why] = f;
    const [answer, ...wrong] = list(options);
    if (!'AKF'.includes(level) || level.length !== 1) errors.push(`${at}: a szint A, K vagy F lehet`);
    if (sentence.split('___').length !== 2) errors.push(`${at}: pontosan egy ___ kell a mondatba`);
    if (!wrong.length || new Set([answer, ...wrong]).size !== wrong.length + 1) errors.push(`${at}: legalább két különböző válasz kell`);
    if (texts.has(sentence)) errors.push(`${at}: ez a mondat már szerepel`);
    texts.add(sentence);
    pairs.push({ level, text: sentence, answer, wrong, hu, why });
  }
  const exam = JSON.parse(fs.readFileSync(path.join(DIR, 'vizsga.json'), 'utf8'));
  const choice = (x, at) => { if (!Array.isArray(x.options) || new Set(x.options).size !== x.options.length || x.options.length < 2 || !x.options[x.a] || !x.why) errors.push(`vizsga.json, ${at}: hibás válaszlista`); };
  for (const t of exam.reading) { if (!t.title || !t.text) errors.push('vizsga.json: hiányos olvasott szöveg'); t.qs.forEach((q, i) => choice(q, `${t.title} ${i + 1}.`)); }
  for (const t of exam.listening) { if (!t.lines?.length) errors.push('vizsga.json: hiányos hanganyag'); t.qs.forEach((q, i) => choice(q, `${t.title} ${i + 1}.`)); }
  for (const t of exam.cloze) t.gaps.forEach((g, i) => { choice(g, `${t.title} ${i + 1}.`); if (t.text.split(`{${i + 1}}`).length !== 2) errors.push(`vizsga.json, ${t.title}: {${i + 1}} hiányzik a szövegből`); });
  for (const t of exam.writing) if (!t.task || t.points?.length !== 4 || !t.sample) errors.push(`vizsga.json, ${t.title}: hiányos írásfeladat`);
  if (errors.length) throw new Error(errors.join('\n'));
  const files = [...Object.keys(LEVELS), 'parok.txt', 'vizsga.json'];
  const version = Math.floor(Math.max(...files.map((f) => fs.statSync(path.join(DIR, f)).mtimeMs)) / 1000);
  return { version, words, pairs, exam };
}

let good = null, lastError = '';
/** Minden kérésnél újraolvas. Hibás szerkesztésnél az utolsó jó változat marad kint. */
function current() {
  try { good = build(); lastError = ''; } catch (e) {
    if (e.message !== lastError) console.error(`\nHIBA a tartalomban, a régi változat marad:\n${e.message}`);
    lastError = e.message;
  }
  return good;
}

if (require.main === module) {
  try { good = build(); } catch (e) { console.error(`HIBA:\n${e.message}`); process.exit(1); }
  console.log(`Rendben: ${good.words.length} szó, ${good.pairs.length} kevert pár, változat: ${good.version}`);
  const out = process.argv.indexOf('--export');
  if (out > 0) { fs.writeFileSync(process.argv[out + 1], JSON.stringify(good)); process.exit(0); }
  if (process.argv.includes('--check')) process.exit(0);
  // Statikus változat GitHub Pageshez: ugyanazok a címek, futó szerver nélkül.
  const site = process.argv.indexOf('--site');
  if (site > 0) {
    const api = path.join(process.argv[site + 1], 'api');
    fs.mkdirSync(api, { recursive: true });
    fs.writeFileSync(path.join(api, 'version'), JSON.stringify({ version: good.version, words: good.words.length, pairs: good.pairs.length }));
    fs.writeFileSync(path.join(api, 'content'), JSON.stringify(good));
    process.exit(0);
  }

  http.createServer((req, res) => {
    const send = (code, body) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: 'Csak olvasni lehet' });
    const route = req.url.split('?')[0];
    if (route === '/api/version') {
      const c = current();
      return send(200, { version: c.version, words: c.words.length, pairs: c.pairs.length });
    }
    if (route === '/api/content') return send(200, current());
    return send(404, { error: 'Nincs ilyen cím' });
  }).listen(PORT, () => {
    const host = os.hostname().replace(/\.local$/, '');
    console.log(`Fut. Ezt írd be az app Beállításaiba (azonos Wi-Fi kell):  http://${host}.local:${PORT}`);
    console.log('Leállítás: Ctrl + C');
  });
}
