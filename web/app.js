import * as C from './core.js';

const KEY = 'nyelvedzo';
const $app = document.getElementById('app');
let lib = null, planner = null, p = C.freshProgress(), saveOk = true, session = null, reloadWaiting = false;

// --- Mentés ---
try { p = C.readProgress(JSON.parse(localStorage.getItem(KEY) || 'null')) || p; } catch { saveOk = false; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); saveOk = true; } catch { saveOk = false; } };

// --- Felolvasás a telefon saját hangjával ---
const tts = 'speechSynthesis' in window ? window.speechSynthesis : null;
let voice = null;
const pickVoice = () => {
  const en = (tts?.getVoices() || []).filter((v) => /^en[-_]US/i.test(v.lang));
  voice = en.find((v) => /premium|enhanced/i.test(v.name)) || en.find((v) => v.default) || en.find((v) => /samantha|ava|allison/i.test(v.name)) || en[0] || null;
};
if (tts) { pickVoice(); tts.addEventListener?.('voiceschanged', pickVoice); }
function say(text, slow) {
  if (!tts) return;
  tts.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; if (voice) u.voice = voice;
  u.rate = slow ? 0.55 : 0.9;
  tts.speak(u);
}

// --- Felületépítés ---
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const btn = (label, cls, onclick, more) => h('button', { type: 'button', class: cls, onclick, ...more }, label);
const chip = (label, on, onclick) => btn(label, 'chip', onclick, { 'aria-pressed': String(on) });
const en = (tag, cls, text) => h(tag, { class: cls, lang: 'en' }, text);
function show(keepScroll, ...kids) { $app.replaceChildren(...kids.flat().filter(Boolean)); if (!keepScroll) scrollTo(0, 0); }
const header = (title, back) => [btn('Vissza', 'link', back), h('h1', {}, title)];

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);

function home() {
  session = null;
  if (reloadWaiting) return location.reload();
  const today = C.dayOf(), due = planner.due(p, today).length, total = C.countWords(lib.words, p);
  const soon = (cls, title, info, note) => h('div', { class: `branch ${cls}` }, h('span', {}, note), h('span', {}, h('b', {}, title), info));
  show(false, h('div', { class: 'stack' },
    h('h1', {}, 'Mit gyakorolsz ma?'),
    !standalone() && isApple && h('div', { class: 'panel' }, h('h2', {}, 'Tedd ki a kezdőképernyőre'),
      h('p', { class: 'small' }, 'Safariban: Megosztás gomb, majd „Főképernyőhöz adás”. Ezt még a tanulás előtt tedd meg, mert az ikonról nyitott app külön menti a haladást.')),
    !saveOk && h('div', { class: 'panel' }, h('h2', {}, 'A haladás nem mentődik'), h('p', { class: 'small' }, 'A böngésző nem engedi a tárolást. Privát ablakban ez mindig így van.')),
    btn([h('span', {}, due ? `${due} szó vár ismétlésre` : `${C.LEVELS[p.level]} szint`), h('span', {}, h('b', {}, 'Lexika'), 'Szóhasználat és helyesírás', h('span', { class: 'onblue' }, wordBar(total, 'dark'), h('span', { class: 'row small' }, h('span', {}, `${hu(total.sure)} / ${hu(total.all)} szó elsajátítva`), h('span', {}, `${hu(total.good + total.fresh)} tanulás alatt`))))], 'branch lexika', lexika),
    lib.exam && btn([h('span', {}, 'Alapfok, B1'), h('span', {}, h('b', {}, 'Vizsga'), 'Olvasás, hallás, lyukas szöveg, írás')], 'branch vizsga', exam),
    soon('nyelvtan', 'Nyelvtan', 'Szabályok és mondatépítés', 'Készül, ez a következő rész'),
    soon('kommunikacio', 'Kommunikáció', 'Párbeszéd, hallás, kiejtés', 'Készül, a nyelvtan után jön'),
    h('div', { class: 'two' }, btn('Haladásom', 'big light', stats), btn('Beállítások', 'big light', () => settings()))));
}

function lexika(keep) {
  const today = C.dayOf(), all = planner.due(p, today).length, due = Math.min(all, C.REVIEWS);
  const fresh = planner.newWords(p, all > C.BACKLOG ? 0 : C.newLeft(p, today)).length, finished = !planner.newWords(p, 1).length;
  const text = finished ? `${due ? `${due} ismétlés. ` : ''}Elfogytak az új szavak ezen a szinten a választott témákban. A Beállításokban válthatsz szintet.`
    : due && fresh ? `${due} ismétlés és ${fresh} új szó` : due ? `${due} ismétlés` : fresh ? `${fresh} új szó` : 'Mára kész vagy. Ha van kedved, gyakorolj szabadon.';
  const tile = (mode, title, info) => btn([h('b', {}, title), h('span', {}, info)], 'tile', () => start(mode));
  const dir = (id, label) => chip(label, p.direction === id, () => { p.direction = id; save(); lexika(true); });
  show(keep === true, h('div', { class: 'stack' }, ...header('Lexika', home),
    h('div', { class: 'today' }, h('h1', {}, 'Mai edzés'), h('p', { class: 'small' }, text), btn('Indítás', 'big light', () => start('daily'), { disabled: !due && !fresh })),
    h('h2', { class: 'gapup' }, 'Szabad gyakorlás'),
    h('div', { class: 'two' }, tile('usage', 'Szóhasználat', 'Melyik szó illik a mondatba?'), tile('spelling', 'Helyesírás', 'Írd be betűre pontosan'),
      tile('pairs', 'Kevert párok', 'say vagy tell? do vagy make?'), tile('dictation', 'Diktálás', 'Hallgasd meg, és írd le')),
    h('h2', { class: 'gapup' }, 'Fordítás'),
    h('div', { class: 'three' }, dir('huEn', 'Magyar → angol'), dir('enHu', 'Angol → magyar'), dir('mixed', 'Vegyes')),
    btn('Fordítás indítása', 'big', () => start('translate')),
    h('h2', { class: 'gapup' }, 'Témák'),
    h('div', { class: 'three' }, Object.entries(C.TOPICS).map(([id, label]) => chip(label, p.topics.includes(id), () => {
      const next = p.topics.includes(id) ? p.topics.filter((t) => t !== id) : [...p.topics, id];
      if (next.length) { p.topics = next; save(); }
      lexika(true);
    })))));
}

// --- Gyakorlás ---
let typed = '', picked = null, backTo = () => lexika();
function start(mode, back = () => lexika()) {
  backTo = back;
  session = new C.Session(mode, planner, p);
  enter();
}
function enter() {
  typed = ''; picked = null;
  task();
  const ex = session.current;
  if (!ex) return;
  if (['intro', 'recognize', 'dictation'].includes(ex.type)) say(ex.w.en);
  document.querySelector('.field')?.focus({ preventScroll: true });
}
function answer(a) {
  if (session.locked) return;
  session.submit(a); save(); task(true);
  if (session.locked && session.current.w) say(session.current.w.en);
  if (!session.locked) document.querySelector('.field')?.focus({ preventScroll: true });
  else document.querySelector('.feedback')?.scrollIntoView({ block: 'nearest' });
}
function task(keep) {
  const s = session, ex = s.current;
  if (!ex) return summary();
  const { w, i } = ex, v = s.verdict;
  const sound = () => tts && h('div', { class: 'two' }, btn('Meghallgatom', 'big pale', () => say(w.en)), btn('Lassan', 'big pale', () => say(w.en, true)));
  const kind = (t) => h('p', { class: 'kind' }, t);
  const field = (label, lang) => {
    const el = h('input', { class: 'field', type: 'text', lang, 'aria-label': label, placeholder: label, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', disabled: s.locked,
      oninput: (e) => { typed = e.target.value; const b = document.getElementById('check'); if (b) b.textContent = typed.trim() ? 'Ellenőrzés' : 'Nem tudom'; },
      onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing && typed.trim()) { e.preventDefault(); answer(typed); } } });
    el.value = typed;
    return el;
  };
  const choices = (right, lang) => h('div', { class: 'opts' }, ex.options.map((o) => {
    const good = s.locked && o === right, bad = s.locked && o === picked && o !== right;
    return btn([h('span', { lang }, o), good && h('span', {}, '✓ helyes'), bad && h('span', {}, '✗ hibás')], `opt${good ? ' right' : ''}${bad ? ' bad' : ''}`, () => { if (!s.locked) { picked = o; answer(o); } }, { disabled: s.locked });
  }));
  const q = {
    intro: () => [kind('Új szó'), en('h1', 'word', w.en), h('p', { class: 'prompt' }, C.huText(w)), sound(),
      h('div', { class: 'panel' }, en('p', 'sentence', w.ex), h('p', {}, w.exHu), tts && btn('Mondat meghallgatása', 'link', () => say(w.ex)))],
    recognize: () => [kind('Mit jelent?'), en('h1', 'word', w.en), sound(), choices(C.huText(w), 'hu')],
    gap: () => [kind('Melyik szó illik a mondatba?'), en('h1', 'prompt', C.gapped(w)), h('p', {}, w.exHu), choices(w.en, 'en')],
    pair: () => [kind('Melyik a helyes?'), en('h1', 'prompt', i.text.replace('___', '_____')), h('p', {}, i.hu), choices(i.answer, 'en')],
    type: () => [kind('Írd be angolul'), h('h1', { class: 'prompt' }, C.huText(w)), en('p', 'sentence', C.gapped(w)), h('p', {}, w.exHu),
      ex.hint && h('p', { class: 'small' }, `Kezdőbetű: ${w.en[0]}, ${w.en.length} karakter`), field('angolul', 'en')],
    dictation: () => [kind('Írd le, amit hallasz'), sound() || h('p', {}, 'Ez a böngésző nem tud felolvasni. Lépj tovább a „Nem tudom” gombbal.'), s.locked && h('p', { class: 'prompt' }, C.huText(w)), field('angolul', 'en')],
    toHu: () => [kind('Írd be magyarul'), en('h1', 'word', w.en), sound(), en('p', '', w.ex), field('magyarul', 'hu')],
  }[ex.type]();
  let fb = null;
  if (v) {
    const title = v.synonym ? 'Majdnem!' : v.ok ? 'Helyes!' : C.MISTAKES[v.kind];
    fb = h('div', { class: 'panel feedback', role: 'status' }, h('h2', {}, title),
      v.kind === 'spelling' && !v.ok && h('div', { class: 'letters', 'aria-hidden': 'true' }, C.marks(s.typed, w.en).map(([c, ok]) => h('span', { class: ok ? '' : 'no' }, c === ' ' ? '\u00a0' : c))),
      v.note && h('p', {}, v.note),
      ex.type === 'toHu' && !v.ok && !v.synonym && s.typed.trim() && btn('Jól tudtam, csak más szóval', 'link', () => { s.acceptAnyway(); save(); task(true); }));
  }
  let foot;
  if (ex.type === 'intro') foot = [btn('Megjegyeztem, tovább', 'big', () => { s.introSeen(); enter(); }), btn('Ezt már tudom', 'link center', () => { s.claimKnown(); enter(); })];
  else if (s.locked) foot = [btn('Tovább', 'big', () => { s.next(); enter(); })];
  else if (!ex.options) foot = [btn(typed.trim() ? 'Ellenőrzés' : 'Nem tudom', 'big', () => answer(typed), { id: 'check' })];
  show(keep, h('div', { class: 'top' }, btn('Kilépés', 'link', () => { tts?.cancel(); session = null; backTo(); }),
    h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Haladás', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(s.fraction * 100) }, h('i', { style: `width:${s.fraction * 100}%` }))),
  h('div', { class: 'task' }, q, fb), foot && h('div', { class: 'foot' }, foot));
}
function summary() {
  const s = session, close = btn('Bezárás', 'big', () => { session = null; backTo(); });
  if (!s.asked) return show(false, h('div', { class: 'stack' }, h('h1', {}, 'Most nincs feladat'), h('p', {}, 'Mára minden megvan. Holnap jönnek az új ismétlések.'), close));
  if (s.mode === 'placement') return show(false, h('div', { class: 'stack' }, h('h1', {}, `Javasolt szint: ${C.LEVELS[s.suggested]}`),
    Object.entries(C.LEVELS).map(([l, t]) => h('p', {}, `${t}: ${s.placement[l] || 0} / 8 jó`)),
    btn('Ezt a szintet választom', 'big blue', () => { p.level = s.suggested; save(); session = null; backTo(); }), close));
  show(false, h('div', { class: 'stack' }, h('h1', {}, 'Kész vagy!'), h('p', { class: 'sentence' }, `Elsőre jó: ${s.firstTry} / ${s.asked}`),
    s.learned > 0 && h('p', {}, `Új szó ebben a körben: ${s.learned}`),
    h('div', { class: 'panel' }, h('p', {}, h('b', {}, hu(C.countWords(lib.words, p).sure)), ` / ${hu(lib.words.length)} szó elsajátítva`), wordBar(C.countWords(lib.words, p)), legend(C.countWords(lib.words, p))),
    s.weak.length > 0 && h('div', { class: 'panel' }, h('h2', {}, 'Ezeket holnap újra hozom'), s.weak.map((w) => h('p', {}, en('b', '', w.en), h('br'), C.huText(w)))), close));
}

// --- Vizsgafelkészülés ---
const KINDS = { reading: 'Olvasott szöveg', listening: 'Hallott szöveg', cloze: 'Lyukas szöveg', writing: 'Írás' };
const itemsOf = (kind, t) => (kind === 'cloze' ? t.gaps : t.qs);
let player = 0;
function stopAudio() { player++; tts?.cancel(); }
function playLines(lines, slow, done) {
  if (!tts) return;
  stopAudio();
  const mine = player, ens = tts.getVoices().filter((v) => /^en[-_](US|GB)/i.test(v.lang));
  const second = ens.find((v) => /^en[-_]GB/i.test(v.lang) && v !== voice) || ens.find((v) => v !== voice) || voice;
  let k = 0;
  const step = () => {
    if (mine !== player) return;
    if (k >= lines.length) return done?.();
    const [who, text] = lines[k++], u = new SpeechSynthesisUtterance(text), v = who === 'A' ? voice : second;
    u.lang = v?.lang || 'en-US'; if (v) u.voice = v;
    u.rate = slow ? 0.7 : 0.9; if (who !== 'A' && second === voice) u.pitch = 0.7;
    u.onend = () => setTimeout(step, 350); u.onerror = () => { if (mine === player) done?.(); };
    playLines.keep = u; tts.speak(u);
  };
  step();
}
function exam() {
  stopAudio(); session = null;
  const list = (kind) => [h('h2', { class: 'gapup' }, KINDS[kind]), ...lib.exam[kind].map((t) => {
    const best = p.exam[`${kind}:${t.title}`];
    return btn([h('span', {}, t.title), h('span', { class: 'small' }, best == null ? 'Új' : kind === 'writing' ? 'Megírva' : `Legjobb: ${best}%`)], 'opt', () => (kind === 'writing' ? writing(t) : practiceTask(kind, t)));
  })];
  const last = p.exam.proba;
  show(false, h('div', { class: 'stack' }, ...header('Vizsga', home),
    h('div', { class: 'today dark' }, h('h1', {}, 'Próbavizsga'),
      h('p', { class: 'small' }, 'Egy olvasás, egy hallás és egy lyukas szöveg, kb. 25 perc. A cél összesen 60%, és minden részből legalább 40%.'),
      last != null && h('p', { class: 'small' }, `Legutóbbi eredmény: ${last}%`), btn('Indítás', 'big light', mock)),
    ...Object.keys(KINDS).flatMap(list),
    h('p', { class: 'small gapup' }, 'Saját készítésű, vizsga jellegű feladatok. A pontos feladattípusok vizsgaközpontonként eltérnek, ezért jelentkezés előtt nézd meg a kiválasztott vizsga mintafeladatait is.')));
}
/** Egy feladatlap. ans: a választott válaszok, done: már kiértékeltük. */
function sheet(kind, t, ans, done, state, redraw) {
  const items = itemsOf(kind, t);
  const opts = (it, k) => h('div', { class: 'opts' }, it.options.map((o, j) => {
    const good = done && j === it.a, bad = done && ans[k] === j && j !== it.a;
    return btn([h('span', { lang: 'en' }, o), good && h('span', {}, '✓ helyes'), bad && h('span', {}, '✗ hibás')], `opt${good ? ' right' : ''}${bad ? ' bad' : ''}${!done && ans[k] === j ? ' sel' : ''}`, () => { if (!done) { ans[k] = j; redraw(); } }, { disabled: done, 'aria-pressed': String(ans[k] === j) });
  }));
  const why = (it, k) => done && h('p', { class: 'small' }, ans[k] == null ? 'Nem válaszoltál. ' : '', it.why);
  if (kind === 'cloze') {
    const parts = t.text.split(/\{(\d+)\}/).map((x, i) => {
      if (i % 2 === 0) return x;
      const k = x - 1, g = t.gaps[k];
      return h('b', { class: `gap${done ? (ans[k] === g.a ? ' yes' : ' nope') : ''}` }, `${x}. ${done ? g.options[g.a] : ans[k] == null ? '_____' : g.options[ans[k]]}`);
    });
    return [h('div', { class: 'panel' }, h('p', { class: 'read', lang: 'en' }, parts)),
      ...items.map((g, k) => h('div', { class: 'panel' }, h('h2', {}, `${k + 1}. hely`), h('div', { class: done ? '' : 'inline' }, opts(g, k)), why(g, k)))];
  }
  const audio = kind === 'listening' && h('div', { class: 'panel' },
    h('p', { class: 'small' }, state.max ? `Olvasd el előbb a kérdéseket. Még ${Math.max(0, state.max - state.plays)} meghallgatás.` : 'Olvasd el előbb a kérdéseket. A vizsgán általában kétszer hallod a szöveget.'),
    tts ? h('div', { class: 'two' }, btn(state.on ? 'Leállítás' : 'Lejátszás', 'big pale', () => {
      if (state.on) { stopAudio(); state.on = false; return redraw(); }
      state.plays++; state.on = true; playLines(t.lines, false, () => { state.on = false; if (state.live) redraw(); }); redraw();
    }, { disabled: !state.on && !done && state.max > 0 && state.plays >= state.max }),
    (!state.max || done) && btn('Lassan', 'big pale', () => { state.on = true; playLines(t.lines, true, () => { state.on = false; if (state.live) redraw(); }); redraw(); })) : h('p', {}, 'Ez a böngésző nem tud felolvasni.'),
    done && h('details', {}, h('summary', {}, 'A szöveg leírva'), t.lines.map(([who, x]) => h('p', { lang: 'en' }, `${who}: ${x}`))));
  return [kind === 'reading' && h('div', { class: 'panel read', lang: 'en' }, t.text.split('\n\n').map((x) => h('p', { class: 'pre' }, x))), audio,
    ...items.map((q, k) => h('div', { class: 'panel' }, h('h2', { lang: 'en' }, `${k + 1}. ${q.q}`), opts(q, k), why(q, k)))].filter(Boolean);
}
const goodOf = (kind, t, ans) => itemsOf(kind, t).filter((x, k) => ans[k] === x.a).length;
function practiceTask(kind, t) {
  const ans = [], state = { plays: 0, max: 0, on: false, live: true };
  let done = false;
  const leave = () => { state.live = false; exam(); };
  const draw = (top) => {
    const n = itemsOf(kind, t).length, missing = n - ans.filter((x) => x != null).length, good = goodOf(kind, t, ans);
    show(!top, h('div', { class: 'stack' }, btn('Vissza', 'link', leave), h('p', { class: 'kind' }, KINDS[kind]), h('h1', {}, t.title),
      done && h('div', { class: 'panel', role: 'status' }, h('h2', {}, `${good} / ${n} jó, ${Math.round(100 * good / n)}%`), h('p', { class: 'small' }, 'Minden válasz alatt ott a magyarázat.')),
      ...sheet(kind, t, ans, done, state, () => draw()),
      done ? btn('Kész', 'big', leave) : btn(missing ? `Ellenőrzés (${missing} hiányzik)` : 'Ellenőrzés', 'big', () => {
        stopAudio(); state.on = false; done = true;
        const key = `${kind}:${t.title}`; p.exam[key] = Math.max(p.exam[key] || 0, Math.round(100 * good / n)); save(); draw(true);
      })));
  };
  draw(true);
}
function mock() {
  const pick = (kind) => { const l = C.shuffle(lib.exam[kind]); return l.find((t) => p.exam[`${kind}:${t.title}`] == null) || l[0]; };
  const parts = ['reading', 'listening', 'cloze'].map((kind) => ({ kind, t: pick(kind), ans: [], state: { plays: 0, max: 2, on: false, live: false } }));
  const end = Date.now() + 25 * 60000;
  let k = 0, done = false, timer = null;
  const left = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const close = () => { clearInterval(timer); stopAudio(); parts.forEach((x) => { x.state.live = false; }); session = null; };
  const finish = () => {
    close(); done = true;
    p.exam.proba = C.examResult(parts.map((x) => ({ good: goodOf(x.kind, x.t, x.ans), all: itemsOf(x.kind, x.t).length }))).total; save(); result();
  };
  const result = () => {
    const r = C.examResult(parts.map((x) => ({ good: goodOf(x.kind, x.t, x.ans), all: itemsOf(x.kind, x.t).length })));
    show(false, h('div', { class: 'stack' }, h('h1', {}, `Eredmény: ${r.total}%`),
      h('p', {}, r.pass ? 'Ez a három rész most meglett volna.' : 'Ez most még nem érné el a 60%-ot, vagy valamelyik rész 40% alatt maradt.'),
      h('div', { class: 'panel' }, parts.map((x, i) => h('div', { class: 'row' }, h('span', {}, KINDS[x.kind]), h('b', {}, `${r.pct[i]}%`)))),
      ...parts.map((x) => btn(`${KINDS[x.kind]}: javítás megnézése`, 'big light', () => review(x))),
      h('p', { class: 'small' }, 'Az igazi vizsgán írás és beszéd is van, azt ez a pontszám nem méri.'), btn('Bezárás', 'big', exam)));
  };
  const review = (x) => { x.state.live = true; const back = () => { stopAudio(); x.state.live = false; x.state.on = false; result(); };
    const d = (top) => show(!top, h('div', { class: 'stack' }, btn('Vissza', 'link', back), h('h1', {}, x.t.title), ...sheet(x.kind, x.t, x.ans, true, x.state, () => d()), btn('Vissza az eredményhez', 'big', back))); d(true); };
  const draw = (top) => {
    const x = parts[k]; x.state.live = true;
    show(!top, h('div', { class: 'top stick' }, btn('Kilépés', 'link', () => { if (confirm('Kilépsz a próbavizsgából? Az eredmény elvész.')) { close(); exam(); } }), h('span', { style: 'flex:1' }, `${k + 1} / 3`), h('b', { id: 'clock' }, left())),
      h('div', { class: 'stack', style: 'padding-top:10px' }, h('p', { class: 'kind' }, KINDS[x.kind]), h('h1', {}, x.t.title), ...sheet(x.kind, x.t, x.ans, false, x.state, () => draw()),
        btn(k < 2 ? 'Következő rész' : 'Vizsga befejezése', 'big', () => {
          const missing = itemsOf(x.kind, x.t).length - x.ans.filter((a) => a != null).length;
          if (missing && !confirm(`${missing} kérdés még üres. Ide már nem tudsz visszalépni. Továbbmész?`)) return;
          stopAudio(); x.state.on = false; x.state.live = false;
          if (k < 2) { k++; draw(true); } else finish();
        })));
  };
  session = { mock: true };
  timer = setInterval(() => { const c = document.getElementById('clock'); if (c) c.textContent = left(); if (Date.now() >= end && !done) finish(); }, 1000);
  draw(true);
}
function writing(t) {
  const key = `${KEY}-iras-${t.title}`;
  let text = '', shown = false;
  const ticks = [false, false, false, false];
  try { text = localStorage.getItem(key) || ''; } catch { /* tárolás nélkül is használható */ }
  const count = h('b', {}, `${C.wordCount(text)} szó`);
  const area = h('textarea', { class: 'area', lang: 'en', 'aria-label': 'A te szöveged', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', rows: 12, oninput: () => { text = area.value; count.textContent = `${C.wordCount(text)} szó`; try { localStorage.setItem(key, text); } catch { /* nem mentődik */ } } });
  area.value = text;
  const draw = (top) => show(!top, h('div', { class: 'stack' }, btn('Vissza', 'link', exam), h('p', { class: 'kind' }, KINDS.writing), h('h1', {}, t.title), h('p', {}, t.task),
    h('div', { class: 'panel' }, h('h2', {}, 'Erre térj ki'), t.points.map((x, i) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: ticks[i], onchange: (e) => { ticks[i] = e.target.checked; } }), h('span', {}, x)))),
    h('div', { class: 'panel' }, h('h2', {}, 'Hasznos kezdések'), t.useful.map((x) => en('p', '', x))),
    area, h('div', { class: 'row' }, h('span', { class: 'small' }, 'Cél: 80–110 szó. Magától mentődik.'), count),
    btn(shown ? 'Mintamegoldás elrejtése' : 'Kész, mutasd a mintamegoldást', 'big', () => { shown = !shown; if (shown && C.wordCount(text) >= 40) { p.exam[`writing:${t.title}`] = 100; save(); } draw(); }),
    shown && h('div', { class: 'panel' }, h('h2', {}, 'Mintamegoldás'), h('p', { class: 'pre', lang: 'en' }, t.sample)),
    shown && h('p', { class: 'small' }, 'Az app az írást nem pontozza. Hasonlítsd össze a mintával, és pipáld ki, mire tértél ki.')));
  draw(true);
}

// --- Haladás, grafikusan ---
const hu = (n) => n.toLocaleString('hu-HU');
const shortDay = (d) => C.dateOf(d).toLocaleDateString('hu-HU', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
const longDay = (d) => C.dateOf(d).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' });
const STATES = [['sure', 'Elsajátítva'], ['good', 'Alakul'], ['fresh', 'Friss'], ['none', 'Még új']];
/** Egy sáv az összes szóról, részekre osztva. */
function wordBar(c, cls = '') {
  return h('div', { class: `mix ${cls}`, role: 'img', 'aria-label': STATES.map(([k, t]) => `${t}: ${c[k]}`).join(', ') },
    STATES.map(([k]) => c[k] > 0 && h('i', { class: k, style: `flex-grow:${c[k]}` })));
}
const legend = (c) => h('div', { class: 'legend' }, STATES.map(([k, t]) => h('span', {}, h('i', { class: k }), t, h('b', {}, hu(c[k])))));
/** Oszlopdiagram: koppintásra a kiválasztott nap értéke jelenik meg fölötte. */
function columns(items, unit, label) {
  const max = Math.max(1, ...items.map((x) => x.n)), out = h('p', { class: 'read-out', role: 'status' });
  let start = items.findIndex((x) => x.on);
  if (start < 0) start = items.length - 1;
  const bars = items.map((x, i) => h('button', { type: 'button', class: 'col', 'aria-label': `${longDay(x.day)}: ${x.n} ${unit}`, onclick: () => pick(i) }, h('span', { class: 'track' }, h('i', { style: `height:${x.n ? Math.max(4, 100 * x.n / max) : 0}%` })), h('em', {}, i % Math.ceil(items.length / 7) === (items.length - 1) % Math.ceil(items.length / 7) || items.length <= 7 ? shortDay(x.day) : '')));
  const pick = (i) => { bars.forEach((b, j) => b.classList.toggle('on', i === j)); out.replaceChildren(h('b', {}, `${hu(items[i].n)} ${unit}`), ` ${longDay(items[i].day)}`); };
  pick(start);
  return [out, h('div', { class: 'cols', role: 'group', 'aria-label': label }, bars)];
}
/** Két vonal egy tengelyen: megkezdett és elsajátított szavak. */
function lines(seen, sure) {
  const NS = 'http://www.w3.org/2000/svg', w = 320, ht = 150, L = 4, R = 44, T = 12, B = 22, top = Math.max(5, ...seen.map((x) => x.n));
  const el = (t, a, ...kids) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
  const x = (i) => L + (w - L - R) * (seen.length < 2 ? 1 : i / (seen.length - 1)), y = (n) => T + (ht - T - B) * (1 - n / top), path = (d) => d.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.n).toFixed(1)}`).join('');
  const last = seen.length - 1, ys = [y(seen[last].n), y(sure[last].n)];
  if (ys[1] - ys[0] < 16) { const m = (ys[0] + ys[1]) / 2; ys[0] = Math.max(T, m - 8); ys[1] = ys[0] + 16; }
  const svg = el('svg', { viewBox: `0 0 ${w} ${ht}`, class: 'lines', role: 'img', 'aria-label': `Megkezdett szavak: ${seen[0].n}-ról ${seen[last].n}-ra. Elsajátított szavak: ${sure[0].n}-ról ${sure[last].n}-ra.` },
    el('line', { x1: L, x2: w - R, y1: y(0), y2: y(0), class: 'axis' }),
    el('path', { d: `${path(sure)}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`, class: 'wash' }), el('path', { d: path(seen), class: 'l-seen' }), el('path', { d: path(sure), class: 'l-sure' }),
    el('circle', { cx: x(last), cy: y(seen[last].n), r: 5, class: 'd-seen' }), el('circle', { cx: x(last), cy: y(sure[last].n), r: 5, class: 'd-sure' }),
    el('text', { x: x(last) + 10, y: ys[0] + 5 }, hu(seen[last].n)), el('text', { x: x(last) + 10, y: ys[1] + 5 }, hu(sure[last].n)),
    el('text', { x: L, y: ht - 4, class: 'tick-t' }, shortDay(seen[0].day)), el('text', { x: x(last), y: ht - 4, class: 'tick-t', 'text-anchor': 'middle' }, 'ma'));
  const cross = el('line', { y1: T, y2: y(0), class: 'cross', visibility: 'hidden' }), out = h('p', { class: 'read-out' });
  svg.append(cross);
  const pick = (i, mark) => { out.replaceChildren(h('b', {}, `${hu(sure[i].n)} elsajátítva, ${hu(seen[i].n)} megkezdve`), ` ${longDay(seen[i].day)}`); if (mark) { cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible'); } };
  const move = (e) => { const b = svg.getBoundingClientRect(), v = (e.clientX - b.left) * w / b.width; pick(Math.min(last, Math.max(0, Math.round((v - L) / (w - L - R) * last))), true); };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) move(e); });
  pick(last);
  return [out, h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'sure' }), 'Elsajátítva'), h('span', {}, h('i', { class: 'good' }), 'Megkezdve')), svg,
    h('details', {}, h('summary', {}, 'Táblázatban'), h('table', {}, h('tr', {}, h('th', {}, 'Nap'), h('th', {}, 'Megkezdve'), h('th', {}, 'Elsajátítva')), seen.map((q, i) => h('tr', {}, h('td', {}, shortDay(q.day)), h('td', {}, hu(q.n)), h('td', {}, hu(sure[i].n))))))];
}
function stats() {
  const today = C.dayOf(), all = C.countWords(lib.words, p), mine = lib.words.filter((w) => w.level === p.level), level = C.countWords(mine, p);
  const started = all.sure + all.good + all.fresh, goal = C.nextGoal(all.sure, all.all), days = Math.ceil(level.none / p.newPerDay);
  const answers = Array.from({ length: 14 }, (_, k) => ({ day: today - 13 + k, n: p.days[today - 13 + k] || 0 })), active = answers.slice(7).filter((x) => x.n).length;
  const ahead = Array.from({ length: 7 }, (_, k) => ({ day: today + k, n: 0, on: k === 0 }));
  for (const w of lib.words) { const c = p.cards[w.en]; if (c && c.due < today + 7) ahead[Math.max(0, c.due - today)].n++; }
  const miss = Object.entries(C.MISTAKES).map(([k, t]) => [t, p.mistakes[k] || 0]), worst = Math.max(1, ...miss.map((x) => x[1]));
  const seen = C.history(p.histSeen, today, 60), sure = C.history(p.histSure, today, 60);
  show(false, h('div', { class: 'stack' }, ...header('Haladásom', home),
    h('div', { class: 'panel' }, h('p', { class: 'hero' }, h('b', {}, hu(all.sure)), ` / ${hu(all.all)} szó elsajátítva`), wordBar(all), legend(all),
      h('p', { class: 'small' }, 'Akkor elsajátított egy szó, ha napokon át, segítség nélkül is jól ment. Új szónál ez legalább kb. 11 nap.')),
    goal.left > 0 && h('div', { class: 'panel' }, h('div', { class: 'row' }, h('h2', {}, `Következő cél: ${hu(goal.to)} szó`), h('b', {}, `még ${hu(goal.left)}`)),
      h('div', { class: 'bar tall', role: 'progressbar', 'aria-label': 'Következő cél', 'aria-valuemin': goal.from, 'aria-valuemax': goal.to, 'aria-valuenow': all.sure }, h('i', { style: `width:${100 * (all.sure - goal.from) / (goal.to - goal.from)}%` }))),
    h('div', { class: 'panel' }, h('h2', {}, 'Hogyan nő a szókincsed?'), seen.length > 1 ? lines(seen, sure) : h('p', { class: 'small' }, 'A görbe a második gyakorlónapodtól rajzolódik ki.')),
    h('div', { class: 'panel' }, h('h2', {}, 'Szintenként'), Object.entries(C.LEVELS).map(([l, t]) => { const c = C.countWords(lib.words.filter((w) => w.level === l), p); return h('div', { class: 'lev' }, h('div', { class: 'row' }, h('span', {}, t), h('b', {}, `${hu(c.sure)} / ${hu(c.all)}`)), wordBar(c)); }),
      level.none > 0 && h('p', { class: 'small' }, `Napi ${p.newPerDay} új szóval kb. ${hu(days)} nap, amíg ${p.level === 'A' ? 'az' : 'a'} ${C.LEVELS[p.level]} szint minden szavával találkozol.`)),
    answers.some((x) => x.n) && h('div', { class: 'panel' }, h('h2', {}, 'Válaszok az elmúlt 14 napban'), columns(answers, 'válasz', 'Válaszok naponta'), h('p', { class: 'small' }, `Az elmúlt 7 napból ${active} napon gyakoroltál.`)),
    started > 0 && h('div', { class: 'panel' }, h('h2', {}, 'Ismétlések a következő 7 napban'), columns(ahead, 'szó', 'Esedékes ismétlések naponta')),
    miss.some((x) => x[1]) && h('div', { class: 'panel' }, h('h2', {}, 'Miért hibázol?'), miss.map(([t, n]) => h('div', { class: 'lev' }, h('div', { class: 'row' }, h('span', { class: 'small' }, t), h('b', {}, hu(n))), h('div', { class: 'bar tall' }, h('i', { style: `width:${100 * n / worst}%` })))))));
}

function settings(note, keep) {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    let next = null;
    try { next = C.readProgress(JSON.parse(await f.text())); } catch { /* lent kezeljük */ }
    if (!next) return settings('Ez nem Nyelvedző mentés, nem változott semmi.', true);
    if (!confirm(`A mentésben ${Object.keys(next.cards).length} szó van. Felülírja a mostani haladásodat (${Object.keys(p.cards).length} szó). Mehet?`)) return settings('Nem változott semmi.', true);
    p = next; save(); settings('Visszatöltve.', true);
  } });
  const backup = async () => {
    const f = new File([JSON.stringify(p)], `nyelvedzo-mentes-${new Date().toLocaleDateString('sv')}.json`, { type: 'application/json' });
    if (isApple && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* megszakítva */ } return; }
    const a = h('a', { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  show(keep, h('div', { class: 'stack' }, ...header('Beállítások', home),
    h('h2', {}, 'Szint a Lexikában'),
    h('div', { class: 'three' }, Object.entries(C.LEVELS).map(([l, t]) => chip(t, p.level === l, () => { p.level = l; save(); settings('', true); }))),
    h('p', { class: 'small' }, `${C.LEVEL_INFO[p.level]}. ${lib.words.filter((w) => w.level === p.level).length} szó. Váltáskor a már tanult szavak ismétlése megmarad.`),
    btn('Nem tudom, mérd fel', 'big', () => start('placement', () => settings())),
    h('h2', { class: 'gapup' }, 'Új szavak naponta'),
    h('div', { class: 'four' }, [5, 10, 15, 20].map((n) => chip(String(n), p.newPerDay === n, () => { p.newPerDay = n; save(); settings('', true); }))),
    h('p', { class: 'small' }, 'Minden új szó a következő napokban ismétlést is jelent. Kezdésnek a 10 kényelmes.'),
    h('h2', { class: 'gapup' }, 'Hang'),
    btn('Hang kipróbálása', 'big light', () => say('Hello! Can you hear me?')),
    h('p', { class: 'small' }, 'Ha nem hallod, kapcsold ki az iPhone néma módját, és nézd meg a hangerőt.'),
    h('h2', { class: 'gapup' }, 'Biztonsági mentés'),
    h('p', { class: 'small' }, 'A haladásod csak ezen a készüléken van. Néha mentsd el egy fájlba.'),
    h('div', { class: 'two' }, btn('Mentés fájlba', 'big light', backup), btn('Visszatöltés', 'big light', () => file.click())), file,
    note && h('p', { class: 'small', role: 'status' }, note),
    h('p', { class: 'small gapup' }, `Szócsomag: ${lib.words.length} szó, ${lib.pairs.length} kevert pár. Magától frissül.`)));
}

// --- Indulás és frissítés ---
const valid = (x) => x && Array.isArray(x.words) && Array.isArray(x.pairs) && x.words.length >= 50 && x.words.every((w) => w.en && Array.isArray(w.hu) && w.hu.length && w.ex) && x.pairs.every((i) => i.text && i.answer && i.wrong?.length);
async function load() {
  const r = await fetch('api/content', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const x = await r.json();
  if (!valid(x)) throw new Error('hibás csomag');
  return x;
}
async function boot() {
  try { lib = await load(); } catch {
    return show(false, h('div', { class: 'stack' }, h('h1', {}, 'Nem sikerült betölteni'), h('p', {}, 'Az első indításhoz internet kell. Utána net nélkül is működik.'), btn('Újra', 'big', () => location.reload())));
  }
  planner = new C.Planner(lib);
  home();
}
boot();
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  // Új változat: gyakorlás közben nem tölt újra, csak a kezdőlapra lépéskor.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (session) reloadWaiting = true; else location.reload(); });
}
