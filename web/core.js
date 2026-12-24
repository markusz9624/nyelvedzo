// A tanulási motor. Felület nélkül, Node.js alatt is tesztelhető.
export const LEVELS = { A: 'Alap', K: 'Közép', F: 'Felső' };
export const LEVEL_INFO = { A: 'Az alapoktól az alapfokú (B1) nyelvvizsga szintjéig, a leggyakoribb szavakkal kezdve', K: 'Az alapfokú vizsga utáni szavak', F: 'Árnyalatok, választékos szavak' };
export const TOPICS = { g: 'Játékok', m: 'Zene', d: 'Mindennapok', p: 'Emberek', w: 'Munka', t: 'Utazás' };
export const MISTAKES = { spelling: 'Elírás', otherWord: 'Rossz szó', unknown: 'Nem jutott eszembe' };
export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
export const BACKLOG = 40, REVIEWS = 30, MAX_STAGE = 5;

/** Helyi naptári nap sorszáma, így az éjfél és az óraátállítás sem zavar be. */
export const dayOf = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const huText = (w) => w.hu.join(', ');
const overlap = (a, b) => a.hu.some((x) => b.hu.includes(x));
export const gapped = (w) => w.ex.replace(new RegExp(`(?<![\\w])${w.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i'), '_____');

// --- FSRS-5 ismétlésütemező (open-spaced-repetition, MIT) ---
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const clamp = (x) => Math.min(Math.max(x, 1), 10);
const startD = (g) => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1);
export function fsrs(s, d, days, g) {
  if (s == null || d == null) return [W[g - 1], startD(g)];
  let ns;
  if (days < 1) ns = s * Math.exp(W[17] * (g - 3 + W[18]));
  else {
    const r = Math.pow(1 + (19 / 81) * days / s, -0.5);
    if (g === AGAIN) ns = Math.min(W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)), s / Math.exp(W[17] * W[18]));
    else ns = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === HARD ? W[15] : 1) * (g === EASY ? W[16] : 1));
  }
  const moved = d - W[6] * (g - 3) * (10 - d) / 9;
  return [Math.max(ns, 0.01), clamp(W[7] * startD(EASY) + (1 - W[7]) * moved)];
}

// Amíg a szó friss, ennyi napnál tovább nem marad ki.
const CAP = { 1: 1, 2: 1, 3: 3, 4: 7 };
export function answerCard(old, g, today) {
  const c = old ? { ...old } : { stage: 1, s: null, d: null, last: null, due: today, right: 0, wrong: 0 };
  const isNew = c.last == null;
  [c.s, c.d] = fsrs(c.s, c.d, isNew ? 0 : Math.max(0, today - c.last), g);
  if (g === AGAIN) { c.wrong++; c.stage = Math.max(1, c.stage - 1); }
  else { c.right++; c.stage = g === EASY && isNew ? 4 : Math.min(MAX_STAGE, c.stage + 1); }
  let gap = Math.min(Math.max(Math.round(c.s), 1), 365);
  if (CAP[c.stage]) gap = Math.min(gap, CAP[c.stage]);
  if (g === AGAIN) gap = 1;
  c.last = today; c.due = today + gap;
  return c;
}

// --- Válaszellenőrzés ---
export const clean = (s) => s.toLowerCase().replace(/[’‘`´]/g, "'").trim().replace(/\s+/g, ' ').replace(/^[.,!?]+|[.,!?]+$/g, '').trim();
export const cleanEn = (s) => clean(s).replace(/^(to|a|an|the) (?=.)/, '');
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Brit és amerikai írásmód: mindkettő helyes, a brit alakra hozzuk. */
const US = { color: 'colour', favorite: 'favourite', favor: 'favour', neighbor: 'neighbour', neighborhood: 'neighbourhood', theater: 'theatre', center: 'centre', gray: 'grey', math: 'maths', license: 'licence', armor: 'armour', behavior: 'behaviour', traveler: 'traveller', program: 'programme' };
const british = (s) => s.split(' ').map((w) => US[w] || w.replace(/is(e|ed|ing)$/, 'iz$1')).join(' ');
export function distance(x, y) {
  const a = [...x], b = [...y], d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function spellingNote(t, right) {
  if (t.length === right.length) {
    const diff = [...t].map((_, i) => i).filter((i) => t[i] !== right[i]);
    if (diff.length === 2 && diff[1] === diff[0] + 1 && t[diff[0]] === right[diff[1]] && t[diff[1]] === right[diff[0]]) return `Két betű felcserélődött: ${right}.`;
    if (diff.length === 1) return `Egy betű más: ${right[diff[0]]} kell, nem ${t[diff[0]]}.`;
  }
  if (t.length + 1 === right.length) return `Kimaradt egy betű: ${right}.`;
  if (t.length === right.length + 1) return `Egy betűvel több van benne: ${right}.`;
  return `Majdnem jó, így írjuk: ${right}.`;
}
export function checkEn(typed, w, all) {
  const t = cleanEn(typed), right = w.en.toLowerCase();
  if (t === right || british(t) === british(right)) return { ok: true, note: t === right ? undefined : `Ez is helyes írásmód. Itt így szerepel: ${w.en}.` };
  if (!t) return { ok: false, kind: 'unknown', note: `A keresett szó: ${w.en} = ${huText(w)}.` };
  const other = all.find((x) => x.en.toLowerCase() === t);
  if (other) {
    if (overlap(other, w)) return { synonym: true, note: `A(z) ${other.en} is jó szó erre, de most egy másikat keresünk. Kezdőbetű: ${w.en[0]}.` };
    return { ok: false, kind: 'otherWord', note: `${other.en} = ${huText(other)}. Itt ez kell: ${w.en} = ${huText(w)}.` };
  }
  if (distance(t, right) <= (right.length >= 6 ? 2 : 1)) return { ok: false, kind: 'spelling', note: spellingNote(t, right) };
  return { ok: false, kind: 'unknown', note: `A keresett szó: ${w.en} = ${huText(w)}.` };
}
export function checkHu(typed, w) {
  const t = clean(typed), note = `${w.en} = ${huText(w)}`, answers = w.hu.map(clean), f = fold(t);
  if (!t) return { ok: false, kind: 'unknown', note };
  // A magyar ékezet és egy betű elütés itt nem hiba, mert az angol szót kérdezzük.
  if (answers.some((a) => fold(a) === f || (a.length >= 5 && distance(fold(a), f) === 1))) return { ok: true, note };
  return { ok: false, kind: 'unknown', note };
}
/** Betűnként megmutatja, mi volt jó (a leghosszabb közös betűsor alapján). */
export function marks(typed, right) {
  const a = [...cleanEn(typed)], b = [...right.toLowerCase()], out = [];
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  let i = 0, j = 0;
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { out.push([a[i], true]); i++; j++; }
    else if (j < b.length && t[i][j + 1] >= t[i + 1][j] && t[i][j + 1] > 0) j++;
    else { out.push([a[i], false]); i++; }
  }
  return out;
}

// --- Haladás ---
export const freshProgress = () => ({ v: 1, cards: {}, pairs: {}, level: 'A', topics: Object.keys(TOPICS), direction: 'mixed', newPerDay: 10, newDay: 0, newCount: 0, days: {}, mistakes: {}, exam: {}, histSeen: {}, histSure: {} });
/** Mentésből vagy fájlból jövő adat: ami hiányzik vagy hibás, alapértéket kap. */
export function readProgress(raw) {
  const p = freshProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!obj(raw.cards)) return null;
  for (const [k, c] of Object.entries(raw.cards)) if (obj(c) && ['stage', 's', 'd', 'last', 'due'].every((f) => Number.isFinite(c[f])) && c.stage >= 1 && c.stage <= MAX_STAGE) p.cards[k] = { stage: c.stage, s: c.s, d: c.d, last: c.last, due: c.due, right: +c.right || 0, wrong: +c.wrong || 0 };
  if (obj(raw.pairs)) for (const [k, c] of Object.entries(raw.pairs)) if (obj(c) && Number.isFinite(c.due)) p.pairs[k] = { streak: +c.streak || 0, due: c.due };
  if (LEVELS[raw.level]) p.level = raw.level;
  if (Array.isArray(raw.topics)) { const t = raw.topics.filter((x) => TOPICS[x]); if (t.length) p.topics = t; }
  if (['huEn', 'enHu', 'mixed'].includes(raw.direction)) p.direction = raw.direction;
  if ([5, 10, 15, 20].includes(raw.newPerDay)) p.newPerDay = raw.newPerDay;
  if (Number.isFinite(raw.newDay)) p.newDay = raw.newDay;
  if (Number.isFinite(raw.newCount)) p.newCount = raw.newCount;
  for (const f of ['days', 'mistakes', 'exam', 'histSeen', 'histSure']) if (obj(raw[f])) for (const [k, n] of Object.entries(raw[f])) if (Number.isFinite(n)) p[f][k] = n;
  return p;
}
export const newLeft = (p, today) => (p.newDay === today ? Math.max(0, p.newPerDay - p.newCount) : p.newPerDay);

// --- Mit gyakorolj ---
export class Planner {
  constructor(lib) { this.words = lib.words; this.pairs = lib.pairs; }
  due(p, today) { return this.words.filter((w) => p.cards[w.en] && p.cards[w.en].due <= today).sort((a, b) => p.cards[a.en].due - p.cards[b.en].due); }
  /** Hasonló jelentésű vagy alakú új szavak ne egy napon jöjjenek, mert összekeverednek. */
  clash(a, b) { return overlap(a, b) || a.en.slice(0, 4) === b.en.slice(0, 4) || (a.en.length > 3 && b.en.length > 3 && distance(a.en, b.en) <= 1); }
  newWords(p, count) {
    const out = [];
    for (const w of this.words) {
      if (out.length >= count) break;
      if (p.cards[w.en] || w.level !== p.level || !p.topics.includes(w.topic) || out.some((o) => this.clash(o, w))) continue;
      out.push(w);
    }
    return out;
  }
  static distinct(pool, count) {
    const out = [];
    for (const w of shuffle(pool)) { if (out.length >= count) break; if (!out.some((o) => overlap(o, w))) out.push(w); }
    return out;
  }
  others(w) {
    const pool = this.words.filter((x) => x.en !== w.en && x.pos === w.pos && !overlap(x, w)), near = pool.filter((x) => x.level === w.level);
    return Planner.distinct(near.length >= 9 ? near : pool, 3);
  }
  recognize(w) { return { type: 'recognize', w, options: shuffle([huText(w), ...this.others(w).map(huText)]) }; }
  gap(w) {
    const pool = this.words.filter((x) => x.level === w.level && x.pos === w.pos && x.topic !== w.topic && !overlap(x, w));
    return { type: 'gap', w, options: shuffle([w.en, ...(pool.length >= 9 ? Planner.distinct(pool, 3) : this.others(w)).map((x) => x.en)]) };
  }
  pair(i) { return { type: 'pair', i, options: shuffle([i.answer, ...i.wrong]) }; }
  review(w, stage) {
    if (stage <= 1) return this.recognize(w);
    if (stage === 2) return { type: 'type', w, hint: true };
    if (stage === 3) return { type: 'type', w };
    if (stage === 4) return { type: 'dictation', w };
    return { type: ['type', 'dictation', 'toHu'][Math.floor(Math.random() * 3)], w };
  }
  pickPairs(p, today, count) {
    const own = this.pairs.filter((i) => i.level === p.level), ready = own.filter((i) => (p.pairs[i.text]?.due ?? 0) <= today);
    return [...shuffle(ready), ...shuffle(own.filter((i) => !ready.includes(i)))].slice(0, count);
  }
  practice(p, count) {
    const mine = this.words.filter((w) => p.topics.includes(w.topic));
    const seen = shuffle(mine.filter((w) => p.cards[w.en])).sort((a, b) => p.cards[a.en].s - p.cards[b.en].s);
    const fresh = shuffle(mine.filter((w) => !p.cards[w.en] && w.level === p.level));
    return shuffle([...seen, ...fresh].slice(0, count));
  }
  build(mode, p, today) {
    if (mode === 'daily') {
      const all = this.due(p, today), reviews = shuffle(all.slice(0, REVIEWS)).map((w) => this.review(w, p.cards[w.en].stage));
      const fresh = this.newWords(p, all.length > BACKLOG ? 0 : newLeft(p, today));
      const rest = [...reviews, ...this.pickPairs(p, today, 2).filter((i) => (p.pairs[i.text]?.due ?? 0) <= today).map((i) => this.pair(i))], out = [];
      for (let k = 0; k < fresh.length; k += 3) out.push(...rest.splice(0, 4), ...fresh.slice(k, k + 3).map((w) => ({ type: 'intro', w })));
      return [...out, ...rest];
    }
    if (mode === 'pairs') return this.pickPairs(p, today, 10).map((i) => this.pair(i));
    if (mode === 'placement') return Object.keys(LEVELS).flatMap((l) => shuffle(this.words.filter((w) => w.level === l)).slice(0, 8).map((w) => this.recognize(w)));
    return this.practice(p, 12).map((w, k) => {
      if (mode === 'usage') return this.gap(w);
      if (mode === 'spelling') return { type: 'type', w, hint: !p.cards[w.en] };
      if (mode === 'dictation') return { type: 'dictation', w };
      return p.direction === 'enHu' || (p.direction === 'mixed' && k % 2 === 0) ? { type: 'toHu', w } : { type: 'type', w };
    });
  }
}

/** Egy gyakorlás lefutása. A p haladást helyben módosítja. */
export class Session {
  constructor(mode, planner, p, today = dayOf()) {
    Object.assign(this, { mode, planner, p, today, queue: planner.build(mode, p, today), pos: 0, verdict: null, typed: '', firstTry: 0, asked: 0, learned: 0, weak: [], placement: {} });
    this.graded = new Set(); this.claimed = new Set(); this.helped = false; this.undo = null;
  }
  get current() { return this.queue[this.pos]; }
  get fraction() { return this.queue.length ? this.pos / this.queue.length : 1; }
  get locked() { return !!this.verdict && !this.verdict.synonym; }
  introSeen() {
    const w = this.current.w;
    this.queue.splice(Math.min(this.pos + 4, this.queue.length), 0, this.planner.recognize(w));
    this.pos++;
  }
  claimKnown() { const w = this.current.w; this.claimed.add(w.en); this.queue[this.pos] = { type: 'type', w }; }
  submit(answer) {
    const ex = this.current, { w, i } = ex, all = this.planner.words;
    if (this.locked || ex.type === 'intro') return;
    this.typed = answer;
    let v;
    if (ex.type === 'recognize') v = answer === huText(w) ? { ok: true } : { ok: false, kind: 'otherWord', note: `${w.en} = ${huText(w)}` };
    else if (ex.type === 'gap') {
      const o = all.find((x) => x.en === answer);
      v = answer === w.en ? { ok: true, note: w.ex } : { ok: false, kind: 'otherWord', note: `${answer} = ${o ? huText(o) : 'más szó'}. Ide ez illik: ${w.en} = ${huText(w)}.` };
    } else if (ex.type === 'pair') v = { ok: answer === i.answer, kind: 'otherWord', note: i.why };
    else if (ex.type === 'toHu') v = checkHu(answer, w);
    else {
      v = checkEn(answer, w, all);
      // Diktálásnál azt kell leírni, ami elhangzott, a szinonima nem jó.
      if (ex.type === 'dictation' && v.synonym) v = { ok: false, kind: 'otherWord', note: `Ez hangzott el: ${w.en} = ${huText(w)}.` };
    }
    this.verdict = v;
    if (v.synonym) { this.helped = true; return; }
    this.undo = JSON.stringify(this.p);
    this.record(ex, v);
  }
  record(ex, v) {
    const { p, today } = this, key = ex.type === 'pair' ? ex.i.text : ex.w.en, first = !this.graded.has(key);
    this.graded.add(key);
    if (this.mode === 'placement') { this.asked++; if (v.ok) { this.firstTry++; this.placement[ex.w.level] = (this.placement[ex.w.level] || 0) + 1; } return; }
    p.days[today] = (p.days[today] || 0) + 1;
    if (first) { this.asked++; if (v.ok) this.firstTry++; }
    if (!v.ok) p.mistakes[v.kind] = (p.mistakes[v.kind] || 0) + 1;
    if (first && ex.type === 'pair') {
      const streak = v.ok ? (p.pairs[key]?.streak || 0) + 1 : 0;
      p.pairs[key] = { streak, due: today + (v.ok ? [2, 5, 12, 30, 60][Math.min(streak - 1, 4)] : 1) };
    } else if (first) {
      const old = p.cards[key];
      // Szabad gyakorlásnál a jó válasz nem tolja ki az ütemezést, ha a szó még nem esedékes.
      if (!(old && v.ok && old.due > today)) {
        p.cards[key] = answerCard(old, !v.ok ? AGAIN : this.claimed.has(key) ? EASY : this.helped ? HARD : GOOD, today);
        if (!old) { this.learned++; if (p.newDay === today) p.newCount++; else { p.newDay = today; p.newCount = 1; } }
      }
    }
    const c = countWords(this.planner.words, p);
    p.histSeen[today] = c.sure + c.good + c.fresh; p.histSure[today] = c.sure;
    if (!v.ok) { if (ex.w && !this.weak.includes(ex.w)) this.weak.push(ex.w); this.queue.push({ ...ex }); }
  }
  /** Magyar válasznál a gép nem ismerhet minden szinonimát, ezért felülbírálható. */
  acceptAnyway() {
    const ex = this.current;
    if (ex.type !== 'toHu' || !this.verdict || this.verdict.ok || !this.undo) return;
    const before = JSON.parse(this.undo);
    // Csak akkor vonjuk vissza a pontozást, ha ez volt a szó első kérdése ebben a körben.
    const wasFirst = JSON.stringify(before.cards[ex.w.en]) !== JSON.stringify(this.p.cards[ex.w.en]);
    if (!before.cards[ex.w.en] && this.p.cards[ex.w.en]) this.learned--;
    for (const k of Object.keys(this.p)) this.p[k] = before[k];
    this.queue.pop();
    this.verdict = { ok: true, note: `${ex.w.en} = ${huText(ex.w)}` };
    if (wasFirst) { this.graded.delete(ex.w.en); this.asked--; this.weak = this.weak.filter((w) => w !== ex.w); }
    this.record(ex, this.verdict);
  }
  next() { if (!this.locked) return; this.verdict = null; this.typed = ''; this.helped = false; this.undo = null; this.pos++; }
  get suggested() { return (this.placement.A || 0) < 7 ? 'A' : (this.placement.K || 0) < 7 ? 'K' : 'F'; }
}

// --- Haladás számai ---
/** sure: elsajátítva (minden lépcső megvan), good: alakul, fresh: friss, none: még nem láttad. */
export function countWords(words, p) {
  const c = { sure: 0, good: 0, fresh: 0, none: 0, all: words.length };
  for (const w of words) { const s = p.cards[w.en]?.stage; c[!s ? 'none' : s >= MAX_STAGE ? 'sure' : s >= 3 ? 'good' : 'fresh']++; }
  return c;
}
/** A következő kerek cél az elsajátított szavakhoz. */
export function nextGoal(sure, all) {
  const steps = [0, 10, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000].filter((x) => x < all).concat(all), i = steps.findIndex((x) => x > sure);
  return i < 0 ? { from: 0, to: all, left: 0 } : { from: steps[i - 1], to: steps[i], left: steps[i] - sure };
}
/** Napi értékek a legutóbbi napokra, a kihagyott napokon az előző érték marad. */
export function history(map, today, days) {
  const keys = Object.keys(map).map(Number).filter((d) => d <= today).sort((a, b) => a - b), out = [];
  for (let d = Math.max(today - days + 1, keys[0] ?? today); d <= today; d++) { const k = keys.filter((x) => x <= d).pop(); out.push({ day: d, n: k == null ? 0 : map[k] }); }
  return out;
}
export const dateOf = (day) => new Date(day * 864e5);

// --- Vizsgafeladatok ---
export const wordCount = (s) => (s.trim().match(/\S+/g) || []).length;
/** Próbavizsga: részenként a jó válaszok aránya, 60% összesen és 40% részenként a cél. */
export function examResult(parts) {
  const pct = parts.map((x) => Math.round(100 * x.good / x.all)), total = Math.round(pct.reduce((a, b) => a + b, 0) / pct.length);
  return { pct, total, pass: total >= 60 && pct.every((x) => x >= 40) };
}
