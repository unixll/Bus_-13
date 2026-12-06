'use strict';
const FARE = 40, STOPS = 8, SEATS = 12, GAP = 1800, SHIFT = 180;
const LANES = [300, 380, 460];                 // условные координаты полос; 2 — правая
const CRUISE = 220, MAX_SPEED = 400, CRASH_GAP = 130;
const NAMES = ['Вокзал', 'Пл. Ленина', 'Любинский', 'Торговый центр', 'Нефтезавод', 'Левый берег', 'Старый рынок', 'Конечная «Метро?»'];
const TYPES = {
  plain:   { icon: '🧑', board: 0.7, coat: [0.16, 0.45, 0.75], hat: [0.08, 0.1, 0.2] },
  granny:  { icon: '👵', board: 3.0, coat: [0.45, 0.18, 0.42], hat: [0.8, 0.25, 0.2] },
  student: { icon: '🎓', board: 0.5, coat: [0.12, 0.55, 0.32], hat: [0.9, 0.75, 0.1] },
  quiet:   { icon: '🤫', board: 0.8, coat: [0.33, 0.37, 0.45], hat: [0.25, 0.28, 0.35] },
  boss:    { icon: '💼', board: 0.9, coat: [0.08, 0.08, 0.1], hat: [0.3, 0.18, 0.1] }
};
const $ = id => document.getElementById(id);
const BEST_KEY = 'marshrutka13_best';
const getBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; } };
const setBest = v => { try { localStorage.setItem(BEST_KEY, v); } catch (e) {} };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', touch);
const input = { gas: false, brake: false };
let mode = 'menu', g = null, tow = null, scroll = 0, clock = 0;
let camMode = 'third', fpk = 0, hideDriver = false, busTurn = 0;
const sp = { pitch: 0, pv: 0, roll: 0, rv: 0, h: 0, hv: 0, ls: 0, ly: 0 };   // пружины кузова
const GARLAND = [[1, .2, .2], [1, .85, .2], [.3, 1, .4], [.3, .6, 1]];

/* ================= ЗВУК И МУЗЫКА (синтез, без файлов) ================= */
const sound = { ac: null, out: null, engine: null, engineGain: null, noise: null, muted: false, step: 0, next: 0 };
function initSound() {
  try {
    if (!sound.ac) {
      const ac = sound.ac = new (window.AudioContext || window.webkitAudioContext)();
      sound.out = ac.createGain();
      sound.out.gain.value = sound.muted ? 0 : 0.8;
      sound.out.connect(ac.destination);
      sound.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = sound.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      sound.echo = ac.createDelay(1);
      sound.echo.delayTime.value = 0.29;
      const feedback = ac.createGain();
      feedback.gain.value = 0.3;
      sound.echo.connect(feedback).connect(sound.echo);
      feedback.connect(sound.out);
      sound.engine = ac.createOscillator();
      sound.engine.type = 'sawtooth';
      const low = ac.createBiquadFilter();
      low.frequency.value = 260;
      sound.engineGain = ac.createGain();
      sound.engineGain.gain.value = 0;
      sound.engine.connect(low).connect(sound.engineGain).connect(sound.out);
      sound.engine.start();
    }
    if (sound.ac.state === 'suspended') sound.ac.resume();
  } catch (e) { sound.ac = null; }
}
function tone(freq, dur, type = 'square', vol = 0.08, at = 0, slide = 0) {
  const ac = sound.ac;
  if (!ac) return;
  const t = at || ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  v.gain.setValueAtTime(vol, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v).connect(sound.out);
  o.start(t); o.stop(t + dur);
}
function hiss(dur, vol, freq, at = 0) {
  const ac = sound.ac;
  if (!ac) return;
  const t = at || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = sound.noise;
  f.type = 'bandpass'; f.frequency.value = freq;
  v.gain.setValueAtTime(vol, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(v).connect(sound.out);
  s.start(t); s.stop(t + dur);
}
// собственная композиция: аккорды, бас, арпеджио, мелодия и ударные с эхом
const CHORDS = [[57,60,64], [53,57,60], [48,52,55], [55,59,62], [57,60,64], [53,57,60], [50,53,57], [52,56,59]];
const THEME = [
  '76 . . 72 . . 74 . 76 . 81 . 79 . 76 .', '77 . . 72 . . 69 . 72 . . . 74 . 76 .',
  '79 . . 76 . . 72 . 76 . 79 . 84 . 83 .', '83 . . 79 . . 74 . 79 . . . . . . .',
  '81 . 79 . 76 . 72 . 76 . . . 74 . 72 .', '77 . 76 . 72 . 69 . 72 . . . 77 . 76 .',
  '74 . . 77 . . 81 . 79 . 77 . 74 . 72 .', '76 . . . 71 . . . 68 . 71 . 76 . . .'
].map(bar => bar.split(' ').map(Number));
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function voice(note, t, dur, type, vol, attack = 0.01, echo = false) {
  const ac = sound.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain();
  o.type = type; o.frequency.value = hz(note);
  f.frequency.value = Math.min(5000, hz(note) * 6);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.linearRampToValueAtTime(vol, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(f).connect(v).connect(sound.out);
  if (echo) v.connect(sound.echo);
  o.start(t); o.stop(t + dur + 0.02);
}
function music() {
  const ac = sound.ac;
  if (!ac || ac.state !== 'running') return;
  if (sound.next < ac.currentTime) sound.next = ac.currentTime + 0.05;
  while (sound.next < ac.currentTime + 0.25) {
    const i = sound.step % 16, bar = Math.floor(sound.step / 16), t = sound.next;
    const chord = CHORDS[bar % 8], part = Math.floor(bar / 8) % 3;     // с темой, с темой, проигрыш
    if (i === 0) chord.forEach(n => voice(n, t, 2.3, 'sawtooth', 0.012, 0.35));
    if ([0, 3, 6, 8, 11, 14].includes(i)) voice(chord[0] - 12 + (i === 6 || i === 14 ? 12 : 0), t, 0.24, 'triangle', 0.14);
    if (part === 2 || i % 4 === 2) voice(chord[i % 3] + 12, t, 0.16, 'square', 0.014, 0.005, true);
    const note = THEME[bar % 8][i];
    if (note && part < 2) {
      voice(note, t, 0.45, 'triangle', 0.085, 0.015, true);
      if (part === 1) voice(note - 12, t, 0.3, 'square', 0.018);
    }
    if (i % 8 === 0 || i === 10) tone(130, 0.16, 'sine', 0.22, t, 42);
    if (i % 8 === 4) { hiss(0.13, 0.16, 1800, t); tone(190, 0.08, 'triangle', 0.07, t, 110); }
    if (i % 2 === 0) hiss(0.035, i % 4 ? 0.06 : 0.03, 8500, t);
    sound.next += 0.145;
    sound.step++;
  }
}
function engineSound() {
  if (!sound.ac) return;
  const on = mode === 'play';
  sound.engine.frequency.setTargetAtTime(42 + (on && g ? g.speed * 0.2 : 0), sound.ac.currentTime, 0.1);
  sound.engineGain.gain.setTargetAtTime(on ? 0.07 : 0, sound.ac.currentTime, 0.1);
}
function toggleSound() {
  sound.muted = !sound.muted;
  initSound();
  if (sound.out) sound.out.gain.value = sound.muted ? 0 : 0.8;
  $('soundBtn').textContent = sound.muted ? '🔇' : '🔊';
}
const sfx = {
  coin: () => { tone(1320, 0.1, 'sine', 0.12); tone(1760, 0.18, 'sine', 0.1, sound.ac && sound.ac.currentTime + 0.07); },
  bad: () => tone(220, 0.35, 'sawtooth', 0.12, 0, 90),
  bump: () => { tone(110, 0.2, 'sine', 0.25, 0, 50); hiss(0.2, 0.15, 400); },
  horn: () => { tone(392, 0.45, 'square', 0.07); tone(494, 0.45, 'square', 0.07); },
  crash: () => { hiss(0.9, 0.6, 700); hiss(0.5, 0.3, 3000); tone(90, 0.8, 'sawtooth', 0.25, 0, 30); },
  beep: () => tone(950, 0.18, 'square', 0.05),
  door: () => { hiss(0.55, 0.12, 2600); tone(160, 0.12, 'square', 0.05, 0, 90); }
};

/* ================= СОЗДАНИЕ СМЕНЫ ================= */
function newPassenger(from) {
  const type = pick(['plain', 'plain', 'plain', 'granny', 'student', 'quiet', 'boss']);
  const count = type === 'plain' && Math.random() < 0.3 ? pick([2, 2, 3]) : 1;
  return { type, count, to: Math.min(STOPS - 1, from + 1 + Math.floor(rand(0, 3))), asked: false, bumped: false };
}

function newGame() {
  const stops = NAMES.map((name, i) => {
    const n = i === STOPS - 1 ? 0 : i === 0 ? 3 : Math.floor(rand(0, 4));
    const waiting = Array.from({ length: n }, (_, k) => ({ ...newPassenger(i), spot: { x: 6.7 + (k % 2) * 0.7, z: 2 - k * 1.7 } }));
    return { name, x: 900 + i * GAP, waiting };
  });
  const end = stops[STOPS - 1].x;
  const hazards = [], cars = [];
  // по одному препятствию на отрезок: всю дорогу сразу они не перекрывают
  let bag = [];
  for (let x = 1350; x < end - 200; x += rand(330, 470)) {
    if (stops.some(s => Math.abs(s.x - x) < 340)) continue;
    if (!bag.length) bag = shuffle(['pit', 'pit', 'pit', 'snow', 'ice', 'bump', 'walker']);
    const kind = bag.pop();
    hazards.push({ kind, x, lane: Math.floor(rand(0, 3)), done: false, t: 0, side: Math.random() < 0.5 ? -1 : 1 });
  }
  for (let x = 1700; x < end + 1500; x += rand(620, 980)) {
    const free = [0, 1, 2].filter(l => !hazards.some(h => h.lane === l && Math.abs(h.x - x) < 320));
    const lane = free.length ? pick(free) : 0;
    cars.push({ x, lane, y: LANES[lane], speed: rand(70, 130), kind: pick(['sedan', 'sedan', 'jeep', 'truck']),
      color: pick([[0.7, 0.08, 0.1], [0.85, 0.87, 0.9], [0.05, 0.25, 0.55], [0.12, 0.13, 0.15], [0.1, 0.4, 0.2]]) });
  }
  g = { stops, hazards, cars, x: 0, speed: CRUISE, lane: 2, y: LANES[2], vy: 0, lives: 3, combo: 0, next: 0, riders: [], queue: [], boarders: [],
        money: 0, mood: 80, time: SHIFT, boarding: null, msg: null, shake: 0, delivered: 0, ice: false, parts: [], walkers: [], view: 0, door: 0, runner: null, lateStop: Math.floor(rand(0, 3)) };
  tow = null;
  Object.assign(g, { shown: 0, pops: [], fx: [], smooth: 100, emit: 0, fw: 0, won: false, endT: 0 });
  Object.assign(sp, { pitch: 0, pv: 0, roll: 0, rv: 0, h: 0, hv: 0, ls: g.speed, ly: g.y });
  say('Смена началась! Тормозите: остановка (S)', 3);
  renderPay();
}

function say(text, time = 2.5, small = false) { g.msg = { text, time, small, max: time }; }
function pop(t, color, dx = rand(-.8, .8)) { g.pops.push({ t, color, dx, life: 1.6, max: 1.6 }); }
function mood(d) {
  g.mood = clamp(g.mood + d, 0, 100);
  if (Math.abs(d) >= 2) pop(`${d > 0 ? '+' : '−'}${Math.round(Math.abs(d))} ${d > 0 ? '🙂' : '😠'}`, d > 0 ? '#7dffa0' : '#ff8a65');
}
const seatsUsed = () => g.riders.reduce((s, r) => s + r.count, 0);
const inLane = (c, lane) => c.lane === lane || Math.abs(c.y - LANES[lane]) < 45;
const carAt = (lane, x) => g.cars.some(c => inLane(c, lane) && Math.abs(c.x - x) < CRASH_GAP);

function changeLane(d) {
  if (mode !== 'play' || g.boarding) return;
  const lane = clamp(g.lane + d, 0, 2);
  if (lane === g.lane) return;
  if (carAt(lane, g.x)) { say('Там машина! Смотрите в зеркало', 1.2); sfx.horn(); return; }
  g.lane = lane;
}

/* ================= ОПЛАТА И СДАЧА ================= */
function makeChange(p) {
  const total = FARE * p.count;
  const bills = p.type === 'student' ? [500, 1000, 2000] : p.type === 'boss' ? [1000, 2000, 5000]
    : p.type === 'granny' ? [total, total + 1, total + 5, total + 10, 100]
    : [total, 45, 50, 60, 70, 90, 100, 105, 110, 130, 140, 150, 200, 500];
  const bill = pick(bills.filter(b => b >= total));
  const right = bill - total;
  const options = new Set([right]);
  const wrong = shuffle([-100, -50, -15, -10, -5, -1, 1, 5, 10, 15, 50, 100, FARE, -FARE]);
  for (const d of wrong) if (options.size < 4 && right + d >= 0) options.add(right + d);
  return { p, total, bill, right, options: shuffle([...options]), wait: 15 };
}

function pay(p) {
  const q = makeChange(p);
  g.money += q.total;
  pop('+' + q.total + ' ₽', '#ffe08a');
  sfx.coin();
  if (q.right === 0 && Math.random() < 0.5) { say('«Без сдачи!» Редкая удача', 1.5); return; }
  g.queue.push(q);
  if (g.queue.length === 1) renderPay();
}

function renderPay() {
  const box = $('pay'), q = g && g.queue[0];
  box.innerHTML = '';
  if (!q) { box.textContent = 'Оплат нет. Следите за дорогой!'; return; }
  const info = document.createElement('div');
  const who = q.p.count > 1 ? ` за ${q.p.count === 2 ? 'двоих' : 'троих'}` : '';
  info.innerHTML = `${TYPES[q.p.type].icon} дал <b>${q.bill} ₽</b>${who}, проезд ${q.total} ₽<small id="queueInfo"></small>`;
  box.append(info);
  q.options.forEach((sum, i) => {
    const b = document.createElement('button');
    b.textContent = `${i + 1}) ${sum} ₽`;
    b.onpointerdown = e => { e.preventDefault(); giveChange(i); };
    box.append(b);
  });
}

function giveChange(i) {
  if (mode !== 'play' || !g.queue.length || i >= g.queue[0].options.length) return;
  const q = g.queue.shift(), sum = q.options[i];
  g.money -= Math.max(0, sum - q.right);
  if (sum === q.right) {
    mood(3); say('Сдача верная 👍', 1.2); sfx.coin();
    g.combo++;
    if (g.combo >= 3) { const bonus = Math.min(g.combo - 2, 5) * 5; g.money += bonus; pop(`КОМБО ×${g.combo} +${bonus} ₽`, '#ffb3ff'); }
  }
  else { g.combo = 0; mood(-12); say(sum < q.right ? '«Водитель, а остальное?!»' : 'Переплатили сдачу из своего кармана', 2); sfx.bad(); }
  renderPay();
}

/* ================= ОСТАНОВКИ ================= */
function openDoors(stop) {
  if (mode !== 'play' || g.boarding) return;
  const leaving = g.riders.filter(r => r.to <= g.next);
  g.riders = g.riders.filter(r => r.to > g.next);
  leaving.forEach(r => {
    g.delivered += r.count;
    if (g.smooth > 60) { g.money += 5 * r.count; pop('+' + 5 * r.count + ' ₽ за плавность', '#9dffb0'); }
    if (r.type === 'granny' && !r.bumped) { g.money += 50; mood(5); pop('+50 ₽', '#ffe08a'); say('👵 «Довёз, как хрусталь!» +50 ₽'); }
  });
  // по фигурке на каждого человека
  const exits = leaving.flatMap(r => Array(r.count).fill(r.type));
  g.runner = null;
  g.boarding = { stop, exits, timer: 0.1, current: null, busy: exits.length > 0 || stop.waiting.length > 0 };
  sfx.door();
  if (stop.waiting.some(p => p.type === 'granny')) say('👵 Бабушка грузит рассаду…', 3);
}

function board(dt) {
  const b = g.boarding;
  if (b.closing) {                            // ждём, пока двери закроются
    if (g.door > 0) return;
    g.boarding = null;
    if (!b.late) nextStop();
    return;
  }
  if (g.door < 1) return;                     // и пока откроются
  b.timer -= dt;
  if (b.timer > 0) return;
  if (b.exits.length) {                       // сначала выходят
    const type = b.exits.shift();
    g.walkers.push({ type, x: g.x + 36, t: 0, dur: type === 'granny' ? 1.8 : 0.9 });
    b.timer = b.exits.length ? (type === 'granny' ? 1.1 : 0.45) : (type === 'granny' ? 1.8 : 1);
    return;
  }
  if (b.current) { g.riders.push(b.current); pay(b.current); b.current = null; }
  const i = b.stop.waiting.findIndex(p => seatsUsed() + p.count <= SEATS);
  if (i >= 0) {
    b.current = b.stop.waiting.splice(i, 1)[0];
    b.timer = b.total = TYPES[b.current.type].board + 0.4 + 0.35 * (b.current.count - 1);
    return;
  }
  if (b.stop.waiting.length) say('Салон полон!');
  b.closing = true;
  sfx.door();
}

function nextStop() {
  const passed = g.next;
  g.next++;
  if (g.next >= STOPS) { g.next = STOPS; finish(true); return; }
  if (passed === g.lateStop) {                 // кто-то выскочил к остановке слишком поздно
    g.runner = { x: g.x - 150, t: 0 };
    say('🏃 «Стойте! Подождите!» Тормозите в правой полосе', 4);
  }
}

function updateRunner(dt) {
  const r = g.runner;
  if (!r || g.boarding) return;
  r.t += dt;
  const door = g.x + 36;
  r.x = Math.min(door, r.x + 170 * dt);
  const near = door - r.x < 25;
  if (near && g.speed < 5 && g.lane === 2 && Math.abs(g.y - LANES[2]) < 5 && seatsUsed() >= SEATS) {
    g.runner = null;
    mood(-3); say('Салон полон — опоздавший остался на остановке', 2.5);
  } else if (near && g.speed < 5 && g.lane === 2 && Math.abs(g.y - LANES[2]) < 5) {
    const p = { type: 'student', count: 1, to: Math.min(STOPS - 1, g.next + 1), asked: false, bumped: false, spot: { x: 6.2, z: depth(r.x) } };
    g.runner = null;
    g.boarding = { stop: { x: g.x, waiting: [p] }, exits: [], timer: 0.1, current: null, busy: true, late: true };
    mood(10); g.money += 30; pop('+30 ₽', '#ffe08a');
    say('«Спасибо, что подождали!» +30 ₽ чаевых', 3);
    sfx.door();
  } else if (r.t > 14 || door - r.x > 650) {
    g.runner = null;
    mood(-4);
    say('Опоздавший махнул рукой и пошёл пешком', 2.5);
  }
}

/* ================= АВАРИЯ И ЭВАКУАТОР ================= */
// маршрут эвакуатора по метрам впереди: меняем полосу заранее, если впереди помеха
function towPath() {
  const blocked = (x, z) => g.hazards.some(h => AVOID.includes(h.kind) && Math.abs(laneX(LANES[h.lane]) - x) < 1
    && depth(h.x) > 4 && Math.abs(depth(h.x) - z) < 6.5);
  const clear = (x, z) => { for (let d = 0; d <= 8; d++) if (blocked(x, z + d)) return false; return true; };
  const start = laneX(g.y), raw = [];
  let x = start;
  for (let z = 0; z <= 100; z++) {
    if (z > 5 && !clear(x, z)) {
      const options = [-3.5, 0, 3.5].filter(o => clear(o, z)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
      if (options.length) x = options[0];
    }
    raw.push(x);
  }
  return raw.map((_, i) => {
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += raw[clamp(i + k, 0, 100)];
    return sum / 7;
  });
}
function pathAt(z) {
  const i = clamp(Math.floor(z), 0, 99), f = clamp(z - i, 0, 1);
  return tow.path[i] + (tow.path[i + 1] - tow.path[i]) * f;
}
const pathAngle = z => Math.atan2(pathAt(z + 2) - pathAt(z - 2), 4);

function wreck(kind, other) {
  tow = { t: 0, kind, other, beep: 0, path: towPath() };
  g.speed = 0; g.queue = []; g.boarding = null; g.runner = null; g.msg = null; g.shake = 0.7;
  input.gas = input.brake = false;
  renderPay();
  sfx.crash();
  for (let i = 0; i < 50; i++) {
    g.parts.push({ x: laneX(g.y) + rand(-1, 1), y: rand(0.5, 2), z: rand(1, 4.5), vx: rand(-4, 4), vy: rand(1, 7), vz: rand(-3, 5),
      life: rand(0.5, 1.6), color: kind === 'pit' ? [0.25, 0.18, 0.12] : pick([[1, 0.6, 0.1], [0.8, 0.9, 1], [0.3, 0.3, 0.3]]) });
  }
  mode = 'tow';
}

function updateTow(dt) {
  tow.t += dt;
  if (tow.t > 1.2 && tow.t < 6 && (tow.beep -= dt) <= 0) { tow.beep = 0.55; sfx.beep(); }
  if (tow.t >= 7) restoreAfterTow();
}
// страховка: эвакуатор возвращает маршрутку на предыдущую остановку, но три аварии — и смена окончена
function restoreAfterTow() {
  const kind = tow.kind, other = tow.other;
  g.lives--;
  if (g.lives <= 0) { tow = null; mode = 'play'; finish(false, 'Эвакуаторы закончились — маршрутку списали.'); return; }
  if (kind === 'pit') g.hazards = g.hazards.filter(h => h !== other);
  g.x = g.next > 0 ? g.stops[g.next - 1].x : 0;
  tow = null;
  Object.assign(g, { speed: 0, lane: 2, y: LANES[2], vy: 0, combo: 0, parts: [], fx: [], walkers: [], runner: null, shake: 0 });
  g.cars = g.cars.filter(c => Math.abs(c.x - g.x) > 600);
  g.money = Math.max(0, g.money - 150);
  g.time = Math.max(20, g.time - 15);
  Object.assign(sp, { pitch: 0, pv: 0, roll: 0, rv: 0, h: 0, hv: 0, ls: 0, ly: g.y });
  mood(-15);
  say(`Эвакуатор вернул вас на остановку. Штраф 150 ₽ и 15 с. Попыток: ${g.lives}`, 4);
  updateHud();
  setMode('play');
}

/* ================= ОБНОВЛЕНИЕ ================= */
function jolt(moodLoss, text, fine = 0) {
  mood(-moodLoss);
  g.money -= fine;
  g.riders.forEach(r => { r.bumped = true; });
  g.shake = 0.35; sp.hv = 1.2; sp.pv += 0.4;
  say(text, 1.8);
  sfx.bump();
}

const AVOID = ['pit', 'snow', 'ice'];
function laneIsFree(c, lane) {
  if (g.hazards.some(h => AVOID.includes(h.kind) && h.lane === lane && h.x - c.x > -100 && h.x - c.x < 340)) return false;
  if (g.cars.some(o => o !== c && inLane(o, lane) && Math.abs(o.x - c.x) < 220)) return false;
  // не перестраиваемся под колёса маршрутке
  const busThere = g.lane === lane || Math.abs(g.y - LANES[lane]) < 60;
  return !(busThere && c.x - g.x > -320 && c.x - g.x < 480);
}

function updateCars(dt) {
  const row = [...g.cars].sort((a, b) => b.x - a.x);
  const done = [];
  for (const c of row) {
    const old = c.x;
    let limit = Infinity, speed = c.speed;
    const obstacle = g.hazards.find(h => AVOID.includes(h.kind) && h.lane === c.lane && h.x - c.x > 60 && h.x - c.x < 320);
    if (obstacle && Math.abs(c.y - LANES[c.lane]) < 2) {
      const side = shuffle([c.lane - 1, c.lane + 1]).find(l => l >= 0 && l < 3 && laneIsFree(c, l));
      if (side !== undefined) c.lane = side;
      else limit = obstacle.x - 130;                          // объехать нельзя — ждём
    } else if (obstacle) limit = obstacle.x - 110;
    for (const h of g.hazards) {
      const d = h.x - c.x;
      if (h.kind === 'walker' && d > 90 && d < 260 && h.t > 0 && Math.abs(walkerX(h)) < 6) limit = Math.min(limit, h.x - 100);
      if (h.kind === 'bump' && Math.abs(d) < 120) speed = Math.min(speed, 55);
    }
    for (const o of done) {                                   // дистанция до машины впереди
      if (o.lane === c.lane || Math.abs(o.y - c.y) < 60) limit = Math.min(limit, o.x - 150);
    }
    // и не въезжаем в маршрутку сзади
    if ((inLane(c, g.lane) || Math.abs(c.y - g.y) < 60) && old < g.x - CRASH_GAP + 1) limit = Math.min(limit, g.x - CRASH_GAP - 5);
    c.x = Math.max(old, Math.min(old + speed * dt, limit));
    c.brk = Math.max(0, (c.brk || 0) - dt);
    if (old + speed * dt > c.x + 0.01 || speed < c.speed) c.brk = 0.25;
    c.y += clamp(LANES[c.lane] - c.y, -130 * dt, 130 * dt);
    done.push(c);
  }
}

function updateHazards(dt) {
  g.ice = false;
  let cap = MAX_SPEED;
  for (const h of g.hazards) {
    const d = h.x - g.x, here = Math.abs(LANES[h.lane] - g.y) < 38;
    if (h.kind === 'pit') {
      if (Math.abs(d) < 70 && here) { wreck('pit', h); return cap; }
    } else if (h.kind === 'snow' && Math.abs(d) < 90 && here) {
      cap = 120;
      if (!h.done) { h.done = true; jolt(3, 'Сугроб! Буксуем…'); }
    } else if (h.kind === 'ice' && Math.abs(d) < 130 && here) {
      g.ice = true;
      if (!h.done) { h.done = true; mood(-2); say('Гололёд! Тормоза не слушаются', 1.8); }
    } else if (h.kind === 'bump' && Math.abs(d) < 60 && !h.done) {
      h.done = true;
      if (g.speed > 180) jolt(10, '«Лежачий» на скорости! Салон взлетел');
      else say('Плавно переехали «лежачего»', 1.2);
    } else if (h.kind === 'walker') {
      if (d < 700 && d > -200) h.t += dt;
      const wx = walkerX(h);
      if (!h.done && d > 0 && d < 140 && Math.abs(wx) < 5 && Math.abs(wx - laneX(g.y)) < 2.2 && g.speed > 40) {
        h.done = true; g.speed = 0; sfx.horn();
        jolt(10, 'Экстренное торможение! Штраф 50 ₽', 50);
      }
    }
  }
  return cap;
}
const walkerX = h => h.side * (7 - h.t * 3.8);

function update(dt) {
  g.time -= dt;
  const cap = updateHazards(dt);
  if (mode !== 'play') return;
  if (g.boarding) {
    g.speed = 0;
    board(dt);
  } else {
    if (input.gas) g.speed = Math.min(MAX_SPEED, g.speed + 200 * dt);
    else if (input.brake) g.speed = Math.max(0, g.speed - (g.ice ? 50 : 420) * dt);
    else if (g.speed < CRUISE) g.speed = Math.min(CRUISE, g.speed + 120 * dt);
    else g.speed = Math.max(CRUISE, g.speed - 80 * dt);
    g.speed = Math.min(g.speed, cap);
    g.x += g.speed * dt;
  }
  if (mode !== 'play') return;
  const w = g.ice ? 4.5 : 9, diff = LANES[g.lane] - g.y;
  g.vy += (diff * w * w - 2 * w * g.vy) * dt;
  g.y += g.vy * dt;
  if (Math.abs(diff) < 0.4 && Math.abs(g.vy) < 4) { g.y = LANES[g.lane]; g.vy = 0; }
  updateCars(dt);
  updateRunner(dt);
  if (mode !== 'play') return;
  const hit = g.cars.find(c => Math.abs(c.x - g.x) < CRASH_GAP && Math.abs(c.y - g.y) < 45);
  if (hit) { wreck('car', hit); return; }

  if (!g.boarding) {
    const stop = g.stops[g.next], d = stop.x - g.x;
    for (const r of g.riders) {
      if (r.asked || r.to !== g.next || g.next === STOPS - 1 || d > 750) continue;
      r.asked = true;
      if (r.type === 'quiet') say('…на остановке…', 2, true);
      else say(`${TYPES[r.type].icon} «НА ОСТАНОВКЕ!»`, 2.5);
    }
    if (Math.abs(d) < 130 && g.lane === 2 && Math.abs(g.y - LANES[2]) < 5 && g.speed < 5) {
      g.speed = 0;
      openDoors(stop);
    } else if (d < -140) {
      if (g.next === STOPS - 1) { say('Конечную проехали! Сдаём назад…'); g.x = stop.x - 450; g.speed = 80; sp.ls = 80; g.vy = 0; g.y = LANES[g.lane]; sp.ly = g.y; g.cars = g.cars.filter(c => Math.abs(c.x - g.x) > 400);
        g.hazards = g.hazards.filter(h => h.x < stop.x - 480 || h.x > stop.x + 200); }
      else {
        const missed = g.riders.filter(r => r.to === g.next);
        if (missed.length) {
          mood(-12 * missed.length); say('«Водитель! Мою остановку проехали!»'); sfx.bad();
          missed.forEach(r => { r.to = Math.min(STOPS - 1, r.to + 1); r.asked = false; });
        } else if (stop.waiting.length) { mood(-6); say('Люди на остановке машут вслед'); }
        nextStop();
      }
    }
  }
  if (mode !== 'play') return;

  const q = g.queue[0];
  if (q) {
    q.wait -= dt;
    if (q.wait <= 0) { g.queue.shift(); g.combo = 0; mood(-10); say('«Сам возьму сдачу!» — обиделся пассажир'); sfx.bad(); renderPay(); }
    else $('queueInfo').textContent = `ждёт ${Math.ceil(q.wait)} с · в очереди ещё ${g.queue.length - 1}`;
  }
  if (g.msg && (g.msg.time -= dt) <= 0) g.msg = null;
  if (g.smooth < 25 && g.riders.length) mood(-3 * dt);
  if (g.mood <= 0) finish(false, 'Пассажиры устроили бунт и вышли все разом.');
  else if (g.time <= 0) finish(false, 'Смена кончилась, а до конечной не доехали.');
}

function finish(won, reason) {
  if (mode !== 'play') return;
  g.queue = [];
  g.won = won; g.endT = 0;
  if (won) {                                   // конфетти над маршруткой
    g.cars = [];
    for (let i = 0; i < 90; i++) g.parts.push({ x: laneX(g.y) + rand(-6, 6), y: rand(6, 12), z: rand(-2, 16), vx: rand(-2, 2), vy: rand(0, 3), vz: rand(-1, 2), g: 2, s: .2, life: rand(3, 6), color: pick(GARLAND) });
  }
  const score = g.money + (won ? Math.ceil(g.time) * 5 + Math.round(g.mood) * 5 : 0);
  const best = getBest(), record = score > best;
  if (record) setBest(score);
  $('endTitle').textContent = won ? '🎆 Смена закрыта! С Новым годом!' : '😤 Смена провалена';
  $('endText').textContent = `${won ? 'Вы доехали до конечной.' : reason} Выручка: ${g.money} ₽. Довезено: ${g.delivered}. Настроение: ${Math.round(g.mood)}%. Очки: ${score}. ${record ? '🏆 Новый рекорд!' : 'Рекорд: ' + best + '.'}`;
  renderPay();
  updateHud();
  setMode('end');
}

/* ================= ФИЗИКА КУЗОВА, ЧАСТИЦЫ, САЛЮТ ================= */
function puff(x, y, z, vx, vy, vz, size, life, color) { g.fx.push({ x, y, z, vx, vy, vz, size, life, max: life, color }); }
function updateFx(dt) {
  const acc = (g.speed - sp.ls) / Math.max(dt, 0.001), vy = (g.y - sp.ly) / Math.max(dt, 0.001);
  sp.ls = g.speed; sp.ly = g.y;
  const tp = clamp(-acc * 0.00018, -0.04, 0.06), tr = clamp(vy * 0.0009, -0.07, 0.07);
  sp.pv += ((tp - sp.pitch) * 60 - sp.pv * 7) * dt; sp.pitch += sp.pv * dt;      // клёвок / приседание
  sp.rv += ((tr - sp.roll) * 50 - sp.rv * 6) * dt; sp.roll += sp.rv * dt;        // крен в повороте
  sp.hv += (-sp.h * 120 - sp.hv * 9) * dt; sp.h += sp.hv * dt;                   // подпрыгивание
  if (mode === 'play' && g.riders.length && ((acc < -300 && g.speed > 100) || Math.abs(vy) > 200)) g.smooth = clamp(g.smooth - 45 * dt, 0, 100);
  else g.smooth = clamp(g.smooth + 5 * dt, 0, 100);
  const bx = laneX(g.y);
  g.emit += dt;
  while (g.emit > 0.05) {
    g.emit -= 0.05;
    if (mode !== 'play' && !(mode === 'end' && g.won)) { g.emit = 0; break; }
    if (Math.random() < (input.gas ? 1 : 0.4)) puff(bx - 0.8, 0.5, -4.2, rand(-.3, .3), rand(.6, 1.2), -0.5, 0.5, 0.9, [.75, .75, .8]);
    if (g.speed > 120) for (const s of [-1, 1]) puff(bx + s * 1.1, 0.2, -2.6, rand(-.5, .5), rand(.5, 1.5), 0, 0.45, 0.6, [.95, .97, 1]);
    if (g.door > 0.5) puff(bx + 1.3, 1.2, 1.8, rand(0, .5), rand(.8, 1.4), 0, 0.5, 1, [.85, .92, 1]);
  }
  for (const q of g.fx) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += (q.vz - g.speed / 20) * dt; q.life -= dt; }
  g.fx = g.fx.filter(q => q.life > 0 && q.z > -25);
  for (const p of g.pops) p.life -= dt;
  g.pops = g.pops.filter(p => p.life > 0);
  if (mode === 'end' && g.won) {                // победа: салют и отъезд
    g.endT += dt;
    if (g.endT > 1.2) { g.speed = Math.min(300, g.speed + 140 * dt); g.x += g.speed * dt; }
    if ((g.fw -= dt) <= 0) {
      g.fw = 0.5;
      const c = [bx + rand(-9, 9), rand(10, 16), rand(26, 46)], col = pick(GARLAND);
      for (let i = 0; i < 36; i++) {
        const a = rand(0, 6.28), b = rand(-1.4, 1.4), v = rand(3, 7);
        g.parts.push({ x: c[0], y: c[1], z: c[2], vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v, vz: Math.cos(b) * Math.sin(a) * v, g: 3, s: .4, life: rand(1, 1.8), color: col });
      }
    }
  }
}

/* ================= WEBGL: ШЕЙДЕРЫ ================= */
const gl = $('gl').getContext('webgl', { antialias: true });
const ctx = $('ui').getContext('2d');
const GRADE = `
vec3 grade(vec3 c) {
  c *= 1.15;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c *= mix(vec3(0.9, 0.97, 1.12), vec3(1.1, 1.02, 0.88), smoothstep(0.15, 0.75, l));
  c = mix(vec3(l), c, 1.15);
  return clamp(c, 0.0, 1.0);
}`;
const VS = `
attribute vec3 aPos, aNormal;
uniform vec3 uOffset, uScale, uCam; uniform mat3 uRot; uniform vec4 uProj; uniform vec2 uDepth;
varying vec3 vWorld, vNormal, vLocal;
void main() {
  vec3 w = uRot * (aPos * uScale) + uOffset;
  vWorld = w; vLocal = aPos; vNormal = uRot * (aNormal / uScale);
  vec3 p = w - uCam;
  float cy = cos(uProj.w), sy = sin(uProj.w);
  p.xz = vec2(p.x * cy - p.z * sy, p.x * sy + p.z * cy);
  float c = cos(uProj.z), s = sin(uProj.z);
  p.yz = vec2(p.y * c + p.z * s, p.z * c - p.y * s);
  gl_Position = vec4(p.x * uProj.x, p.y * uProj.y, p.z * uDepth.x + uDepth.y, p.z);
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vWorld, vNormal, vLocal;
uniform vec3 uColor, uEye, uBus; uniform float uMat, uAlpha, uScroll, uTime, uSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
${GRADE}
vec3 skyColor(float h) {
  vec3 c = mix(vec3(0.98, 0.55, 0.38), vec3(0.36, 0.34, 0.60), smoothstep(0.0, 0.18, h));
  return mix(c, vec3(0.05, 0.09, 0.24), smoothstep(0.16, 0.6, h));
}
void main() {
  vec3 n = normalize(vNormal), view = normalize(uEye - vWorld);
  vec3 sun = normalize(vec3(-0.5, 0.65, -0.35));
  vec3 base = uColor, glow = vec3(0.0);
  float spec = 0.12, power = 18.0, alpha = uAlpha;
  float wz = vWorld.z + uScroll;
  if (uMat > 0.5 && uMat < 1.5) {                       // снег с искрами
    base *= 0.9 + 0.12 * noise(vec2(vWorld.x, wz) * 0.9);
    glow += step(0.992, hash(floor(vec2(vWorld.x, wz) * 7.0))) * (0.5 + 0.5 * sin(uTime * 3.0 + wz * 9.0)) * 0.5;
  } else if (uMat > 1.5 && uMat < 2.5) {                // асфальт, разметка, наледь
    base *= 0.82 + 0.3 * noise(vec2(vWorld.x, wz) * 6.0);
    float rut = noise(vec2(vWorld.x * 1.3, wz * 0.12));
    base = mix(base, vec3(0.55, 0.62, 0.72), smoothstep(0.58, 0.85, rut) * 0.5);
    float dash = step(abs(abs(vWorld.x) - 1.75), 0.09) * step(fract(wz / 6.0), 0.5);
    float edge = step(abs(abs(vWorld.x) - 5.05), 0.08);
    base = mix(base, vec3(0.9), max(dash, edge));
    spec = 0.5 * rut; power = 40.0;
    float fres = pow(1.0 - max(dot(n, view), 0.0), 3.0);
    base = mix(base, skyColor(0.12) * 1.1, fres * 0.5 * (0.4 + 0.8 * rut));
    float lzr = mod(wz, 24.0) - 12.0;
    glow += vec3(1.0, 0.72, 0.35) * exp(-pow((abs(vWorld.x) - 4.2) * 0.6, 2.0)) * exp(-lzr * lzr * 0.02) * fres * (0.4 + rut) * 0.9;
  } else if (uMat > 2.5 && uMat < 3.5) {                // фасад с окнами
    float u = abs(n.x) > 0.5 ? wz : vWorld.x;
    vec2 cell = vec2(u / 2.1, vWorld.y / 2.2), f = fract(cell);
    base *= 0.9 + 0.2 * noise(vec2(u, vWorld.y) * 3.0);
    if (abs(n.y) < 0.5 && vWorld.y > 0.7 && f.x > 0.2 && f.x < 0.8 && f.y > 0.28 && f.y < 0.85) {
      float lit = step(0.5, hash(floor(cell) + uSeed));
      float frame = step(abs(f.x - 0.5), 0.025) + step(abs(f.y - 0.62), 0.025);
      base = mix(vec3(0.08, 0.12, 0.2), vec3(0.3, 0.2, 0.1), lit);
      glow += lit * vec3(1.0, 0.72, 0.32) * 0.75 * (1.0 - min(frame, 1.0) * 0.7);
      spec = 0.7; power = 60.0;
    }
  } else if (uMat > 3.5 && uMat < 4.5) {                // стекло
    float fres = pow(1.0 - abs(dot(n, view)), 2.0);
    vec3 r = reflect(-view, n);
    base = mix(base, skyColor(abs(r.y)), 0.35 + 0.5 * fres);
    glow += smoothstep(0.9, 1.0, sin((vWorld.x + vWorld.y) * 2.5)) * 0.12;
    spec = 1.0; power = 80.0;
  } else if (uMat > 4.5 && uMat < 5.5) {                // светящееся
    gl_FragColor = vec4(uColor, uAlpha); return;
  } else if (uMat > 5.5 && uMat < 6.5) {                // мягкая тень или ореол
    alpha *= 1.0 - smoothstep(0.2, 1.0, length(vLocal.xz) * 2.0);
    gl_FragColor = vec4(uColor, alpha); return;
  } else if (uMat > 6.5) {                              // лакированный кузов
    spec = 0.8; power = 50.0;
    glow += vec3(0.4, 0.55, 0.8) * pow(1.0 - max(dot(n, view), 0.0), 3.0) * 0.25;
    base = mix(base, skyColor(abs(reflect(-view, n).y)), 0.12);
  }
  float diff = max(dot(n, sun), 0.0);
  vec3 ambient = mix(vec3(0.34, 0.30, 0.36), vec3(0.46, 0.55, 0.80), n.y * 0.5 + 0.5);
  vec3 color = base * (ambient + vec3(1.0, 0.74, 0.55) * diff * 0.75);
  color += vec3(1.0, 0.8, 0.6) * pow(max(dot(n, normalize(sun + view)), 0.0), power) * spec;
  // свет фонарей (каждые 24 м с обеих сторон) и фар
  float lz = mod(wz, 24.0) - 12.0;
  float lamp = exp(-((abs(vWorld.x) - 5.6) * (abs(vWorld.x) - 5.6) + lz * lz) * 0.07) * step(vWorld.y, 4.5);
  color += base * vec3(1.0, 0.68, 0.3) * lamp * 0.9;
  float ahead = vWorld.z - uBus.z;
  float beam = smoothstep(4.0, 6.0, ahead) * (1.0 - smoothstep(6.0, 26.0, ahead)) * (1.0 - smoothstep(0.2, 1.0 + max(ahead, 0.0) * 0.16, abs(vWorld.x - uBus.x)));
  color += base * vec3(1.0, 0.93, 0.7) * beam * 0.8 * step(vWorld.y, 2.5);
  color += glow;
  float fog = smoothstep(45.0, 150.0, vWorld.z - uEye.z);
  gl_FragColor = vec4(grade(mix(color, skyColor(0.03), fog)), alpha);
}`;
const SKY_VS = 'attribute vec2 aPos; varying vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }';
const SKY_FS = `precision mediump float; varying vec2 vP; uniform float uTime, uHorizon;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
${GRADE}
void main() {
  float h = (vP.y - uHorizon) * 0.55;
  vec3 c = mix(vec3(0.98, 0.55, 0.38), vec3(0.36, 0.34, 0.60), smoothstep(0.0, 0.18, h));
  c = mix(c, vec3(0.05, 0.09, 0.24), smoothstep(0.16, 0.6, h));
  vec2 cell = floor(vP * vec2(160.0, 90.0));
  c += step(0.994, hash(cell)) * smoothstep(0.15, 0.4, h) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(cell + 1.0) * 40.0));
  float moon = length((vP - vec2(0.62, 0.72)) * vec2(1.78, 1.0));
  c += vec3(1.0, 0.95, 0.8) * ((1.0 - smoothstep(0.068, 0.075, moon)) + 0.12 * (1.0 - smoothstep(0.0, 0.35, moon)));
  c += vec3(0.1, 0.5, 0.4) * (1.0 - smoothstep(0.0, 0.08, abs(h - 0.34 - 0.05 * sin(vP.x * 4.0 + uTime * 0.3)))) * 0.22;
  gl_FragColor = vec4(grade(c), 1.0);
}`;

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.bindAttribLocation(p, 1, 'aNormal');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

/* ---------- Формы ---------- */
const meshes = {};
function upload(data) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return { buffer, count: data.length / 6 };
}
function grid(out, nu, nv, fn) {
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.push(...fn(i + a, j + b));
  }
}
// брусок со скруглёнными рёбрами (r = 0 — обычный)
function roundBox(w, h, d, r) {
  const key = `b${w},${h},${d},${r}`;
  if (meshes[key]) return meshes[key];
  const half = [w / 2, h / 2, d / 2], out = [];
  const steps = a => r ? [-half[a], -half[a] + r * 0.3, -half[a] + r, half[a] - r, half[a] - r * 0.3, half[a]] : [-half[a], half[a]];
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, su = steps(u), sv = steps(v);
    grid(out, su.length - 1, sv.length - 1, (i, j) => {
      const p = [0, 0, 0];
      p[axis] = side * half[axis]; p[u] = su[i]; p[v] = sv[j];
      if (!r) { const n = [0, 0, 0]; n[axis] = side; return [...p, ...n]; }
      const core = p.map((c, a) => clamp(c, -half[a] + r, half[a] - r));
      const n = p.map((c, a) => c - core[a]);
      const len = Math.hypot(...n) || 1;
      return [...core.map((c, a) => c + n[a] / len * r), ...n.map(c => c / len)];
    });
  }
  return (meshes[key] = upload(out));
}
function sphereMesh() {
  const out = [];
  grid(out, 14, 10, (i, j) => {
    const a = i / 14 * Math.PI * 2, b = j / 10 * Math.PI - Math.PI / 2;
    const n = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
    return [n[0] / 2, n[1] / 2, n[2] / 2, ...n];
  });
  return upload(out);
}
function cylinderMesh(top) {          // ось по Y; top < 1 — конус
  const out = [], N = 16;
  grid(out, N, 1, (i, j) => {
    const a = i / N * Math.PI * 2, r = j ? top / 2 : 0.5;
    return [Math.cos(a) * r, j - 0.5, Math.sin(a) * r, Math.cos(a), (1 - top) / 2, Math.sin(a)];
  });
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
    const r = s < 0 ? 0.5 : top / 2;
    out.push(0, s / 2, 0, 0, s, 0);
    for (const k of [i, i + 1]) out.push(Math.cos(k / N * Math.PI * 2) * r, s / 2, Math.sin(k / N * Math.PI * 2) * r, 0, s, 0);
  }
  return upload(out);
}

/* ---------- Вывод объектов ---------- */
let main, skyProg, skyBuffer, SPHERE, CYL, CONE;
const U = {};
const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];     // матрицы 3x3 по столбцам
const rotX = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const rotY = a => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
const rotZ = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const apply = (m, v) => [0, 1, 2].map(r => m[r] * v[0] + m[3 + r] * v[1] + m[6 + r] * v[2]);
const mul = (a, b) => [0, 3, 6].flatMap(c => apply(a, [b[c], b[c + 1], b[c + 2]]));
let group = { pos: [0, 0, 0], rot: IDENT };
let glows = [];
let busRotNow = IDENT;                           // поворот кузова в этом кадре (для лобового стекла в 2D)                                  // полупрозрачное рисуется в конце

function draw3(mesh, pos, scale, color, mat = 0, rot = IDENT, alpha = 1) {
  const p = apply(group.rot, pos).map((v, i) => v + group.pos[i]);
  const r = mul(group.rot, rot);
  if (mat === 6 || alpha < 1) { glows.push([mesh, p, scale, color, mat, r, alpha]); return; }
  submit(mesh, p, scale, color, mat, r, alpha);
}
function submit(mesh, pos, scale, color, mat, rot, alpha) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.uniform3fv(U.uOffset, pos);
  gl.uniform3fv(U.uScale, scale);
  gl.uniform3fv(U.uColor, color);
  gl.uniformMatrix3fv(U.uRot, false, rot);
  gl.uniform1f(U.uMat, mat);
  gl.uniform1f(U.uAlpha, alpha);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}
const box = (x, y, z, w, h, d, color, mat = 0, r = 0, rot = IDENT) => draw3(roundBox(w, h, d, r), [x, y, z], [1, 1, 1], color, mat, rot);
const ball = (x, y, z, sx, sy, sz, color, mat = 0) => draw3(SPHERE, [x, y, z], [sx, sy, sz], color, mat);
const tube = (x, y, z, d, len, color, mat = 0, rot = IDENT, mesh = CYL) => draw3(mesh, [x, y, z], [d, len, d], color, mat, rot);
const shadow = (x, z, w, d, alpha = 0.5, color = [0.02, 0.03, 0.08], y = 0.02) => draw3(roundBox(1, 0.01, 1, 0), [x, y, z], [w, 1, d], color, 6, IDENT, alpha);
const withGroup = (pos, rot, fn) => { const old = group; group = { pos, rot }; fn(); group = old; };

/* ---------- Модели ---------- */
const GLASS = [0.12, 0.2, 0.3], TYRE = [0.04, 0.04, 0.05], CHROME = [0.7, 0.72, 0.75], WHITE = [0.93, 0.95, 0.98];
const AXLE = rotZ(Math.PI / 2);

function wheel(x, z, r, spin) {
  tube(x, r, z, r * 2, 0.36, TYRE, 0, AXLE);
  tube(x, r, z, r * 1.1, 0.4, CHROME, 7, AXLE);
  box(x, r, z, 0.42, r * 0.9, 0.09, TYRE, 0, 0, rotX(spin));
}

const glassPane = (x, y, z, w, h, d) => draw3(roundBox(w, h, d, 0), [x, y, z], [1, 1, 1], [0.35, 0.55, 0.75], 4, IDENT, 0.28);

function drawSalon(seated) {
  const floor = [0.3, 0.22, 0.2], seat = [0.12, 0.3, 0.62], steel = [1, 0.82, 0.12], wall = [0.85, 0.78, 0.65];
  box(0, 0.72, 0, 2.34, 0.1, 7.6, floor);
  box(-1.12, 1.3, 0, 0.04, 1.1, 7.4, wall);                    // обшивка левого борта
  box(0, 2.66, -0.3, 0.3, 0.05, 6.4, [1, 0.95, 0.75], 5);      // лампа
  const places = [];
  for (let i = 0; i < 5; i++) {
    const z = -3.1 + i * 0.85;
    places.push([-0.72, z]);
    if (z < 0.8) places.push([0.72, z]);                      // напротив двери сидений нет
  }
  places.forEach(([x, z], i) => {
    box(x, 1.05, z, 0.7, 0.16, 0.5, seat, 0, 0.06);
    box(x, 1.45, z - 0.25, 0.7, 0.75, 0.14, seat, 0, 0.06);
    if (i < seated.length) {                                   // сидящий пассажир
      const t = TYPES[seated[i]];
      const lz = clamp(sp.pitch * 3.5, -0.15, 0.2), hp = Math.max(0, sp.h) * 1.5;   // качаются и подпрыгивают
      box(x, 1.5 + hp, z - 0.02 + lz * 0.5, 0.46, 0.65, 0.34, t.coat, 0, 0.14);
      ball(x, 2.03 + hp, z + lz, 0.36, 0.39, 0.36, [0.95, 0.72, 0.58]);
      ball(x, 2.18 + hp, z + lz, 0.4, 0.24, 0.4, t.hat);
    }
  });
  seated.slice(places.length).forEach((type, i) => {       // не хватило мест: стоят в проходе
    const old = group, at = apply(old.rot, [i ? 0.05 : 0, 0.77, i ? 0.95 : -1.9]).map((v, n) => v + old.pos[n]);
    group = { pos: at, rot: mul(old.rot, mul(rotZ(-sp.roll * 4), mul(rotX(sp.pitch * 4), [0.78, 0, 0, 0, 0.78, 0, 0, 0, 0.78]))) };
    drawPerson(0, 0, type, clock + i, false);
    group = old;
  });
  for (const z of [-1.8, 0.2, 1.15, 2.45]) tube(z < 1 ? 0.35 : 1.02, 1.7, z, 0.07, 1.9, steel, 7);
  box(0.35, 2.5, -1, 0.06, 0.06, 4.6, steel, 7);
  // водитель и руль
  if (!hideDriver) {
    box(-0.65, 1.35, 2.7, 0.55, 0.75, 0.38, [0.2, 0.25, 0.22], 0, 0.15);
    ball(-0.65, 1.95, 2.72, 0.4, 0.43, 0.4, [0.95, 0.72, 0.58]);
    ball(-0.65, 2.12, 2.72, 0.46, 0.2, 0.46, [0.15, 0.1, 0.08]);
  }
  const wr = mul(rotX(-0.9), rotY(busTurn === 2 ? 0 : busTurn * 0.9));        // руль поворачивается
  tube(-0.65, 1.55, 3.1, 0.55, 0.07, TYRE, 0, wr);
  box(-0.65, 1.55, 3.1, 0.5, 0.09, 0.07, CHROME, 7, 0, wr);
  box(0, 1.15, 3.45, 2.2, 0.55, 0.45, [0.16, 0.16, 0.18], 0, 0.1);
  box(-0.65, 1.435, 3.3, 0.4, 0.01, 0.12, [1, 0.7, 0.2], 5);                  // подсветка приборов
  const sway = Math.sin(clock * 3) * 0.02 - sp.roll * 1.5;                    // ёлочка-ароматизатор
  tube(-0.25 + sway * 0.5, 2.5, 3.5, 0.015, 0.3, TYRE);
  tube(-0.25 + sway, 2.22, 3.5, 0.24, 0.3, [0.1, 0.6, 0.25], 0, IDENT, CONE);
}

function drawBus(spin, door, braking, seated = []) {
  const body = [1.0, 0.68, 0.04];
  for (const wx of [-1.12, 1.12]) for (const wz of [-2.5, 2.5]) wheel(wx, wz, 0.55, spin);
  drawSalon(seated);
  box(0, 2.82, -0.2, 2.45, 0.24, 7.6, body, 7, 0.11);           // крыша
  box(0, 2.99, -0.3, 2.2, 0.14, 6.8, WHITE, 1, 0.07);
  box(0, 0.7, 0, 2.5, 0.2, 7.6, [0.12, 0.12, 0.14], 0, 0.08);
  // борта: слева сплошной, справа с дверным проёмом z от 1.2 до 2.4
  const walls = [[-1.2, [[-3.9, 3.9]]], [1.2, [[-3.9, 1.2], [2.4, 3.9]]]];
  for (const [side, parts] of walls) {
    for (const [a, b] of parts) {
      const mid = (a + b) / 2, len = b - a;
      box(side, 1.2, mid, 0.1, 0.85, len, body, 7);
      box(side, 2.62, mid, 0.1, 0.2, len, body, 7);
      box(side * 1.045, 1.45, mid, 0.03, 0.12, len, [0.75, 0.1, 0.08], 7);
      glassPane(side, 2.07, mid, 0.04, 0.9, len);
    }
    for (const z of [-3.82, -2.4, -1.05, 0.3, 1.14, 2.46, 3.82]) if (side < 0 || z < 1.2 || z > 2.4) box(side, 2.07, z, 0.11, 0.95, 0.13, body, 7);
    box(side * 1.09, 2.15, 3.55, 0.12, 0.34, 0.22, TYRE, 0, 0.05);          // зеркала
  }
  box(0, 1.2, 3.86, 2.4, 0.95, 0.12, body, 7, 0.05);             // перед
  box(0, 2.68, 3.84, 2.4, 0.18, 0.12, body, 7);
  glassPane(0, 2.12, 3.86, 2.25, 0.95, 0.05);
  const wipe = 0.18 + 1.0 * (0.5 + 0.5 * Math.sin(clock * 1.6));            // дворники
  for (const wx of [-0.6, 0.5]) {
    const old = group, at = apply(old.rot, [wx, 1.68, 3.96]).map((v, i) => v + old.pos[i]);
    group = { pos: at, rot: mul(old.rot, rotZ(wipe)) };
    box(0.43, 0, 0, 0.86, 0.035, 0.035, TYRE);
    group = old;
  }
  box(0, 1.2, -3.86, 2.4, 0.95, 0.12, body, 7, 0.05);            // зад
  box(0, 2.68, -3.84, 2.4, 0.18, 0.12, body, 7);
  for (const x of [-1.08, 1.08]) box(x, 2.12, -3.84, 0.24, 0.95, 0.12, body, 7);
  glassPane(0, 2.12, -3.86, 1.95, 0.95, 0.05);
  box(0, 2.72, -3.92, 1.1, 0.24, 0.05, [0.05, 0.05, 0.05]);      // табло маршрута
  box(0, 0.8, -3.98, 2.35, 0.3, 0.16, CHROME, 7, 0.07);
  box(0, 1.05, -3.97, 0.7, 0.2, 0.04, WHITE);
  for (const side of [-0.95, 0.95]) {
    box(side, 1.35, -3.94, 0.28, 0.42, 0.08, braking ? [1, 0.1, 0.05] : [0.55, 0.03, 0.03], 5);
    box(side, 1.2, 3.94, 0.4, 0.24, 0.08, [1, 0.97, 0.8], 5);
    if (braking) shadow(side, -4.4, 1.6, 2, 0.55, [1, 0.08, 0.02], 0.04);
  }
  if (busTurn && Math.floor(clock * 6) % 2) for (const sd of busTurn === 2 ? [-1, 1] : [busTurn]) for (const z of [-3.95, 3.95]) box(sd * 1.0, 1.5, z, 0.24, 0.2, 0.06, [1, 0.65, 0.02], 5);
  // сдвижная дверь: сначала отходит наружу, потом уезжает назад
  const out = clamp(door / 0.3, 0, 1) * 0.12, slide = clamp((door - 0.3) / 0.7, 0, 1) * 1.2;
  const dx = 1.2 + out, dz = 1.8 - slide;
  box(dx, 1.12, dz, 0.07, 0.75, 1.18, body, 7);
  for (const e of [-0.55, 0, 0.55]) box(dx, 2.05, dz + e, 0.08, 1.15, 0.09, body, 7);
  box(dx, 2.64, dz, 0.08, 0.12, 1.18, body, 7);
  glassPane(dx, 2.05, dz, 0.03, 1.1, 1.1);
  if (door > 0.05) box(1.15 + 0.22 * door, 0.45, 1.8, 0.36, 0.12, 1.15, CHROME, 7);   // ступенька
}

function drawCar(c) {
  for (const wx of [-0.92, 0.92]) for (const wz of [-1.5, 1.5]) wheel(wx, wz, 0.42, -c.x * 0.11);
  if (c.kind === 'truck') {
    box(0, 1.9, -0.7, 2.2, 2.0, 3.4, [0.55, 0.6, 0.66], 7, 0.12);
    box(0, 1.35, 1.75, 2.1, 1.6, 1.4, c.color, 7, 0.3);
    box(0, 1.7, 2.46, 1.8, 0.6, 0.05, GLASS, 4);
    box(0, 0.75, 0, 2.0, 0.3, 4.9, TYRE);
  } else {
    const jeep = c.kind === 'jeep';
    box(0, 0.88, 0, 2.1, 0.72, 4.9, c.color, 7, 0.3);
    box(0, jeep ? 1.6 : 1.45, jeep ? -0.5 : -0.3, 1.82, jeep ? 0.9 : 0.68, jeep ? 3.2 : 2.4, c.color, 7, 0.3);
    box(0, jeep ? 1.68 : 1.5, jeep ? -0.5 : -0.3, 1.86, 0.4, jeep ? 2.7 : 1.9, GLASS, 4, 0.08);
    box(0, jeep ? 1.65 : 1.48, jeep ? -2.1 : -1.5, 1.55, 0.38, 0.06, GLASS, 4);
    box(0, jeep ? 2.1 : 1.82, jeep ? -0.6 : -0.35, 1.45, 0.1, jeep ? 2.3 : 1.5, WHITE, 1, 0.05);
  }
  for (const side of [-0.75, 0.75]) {
    box(side, 1.0, -2.46, 0.35, 0.2, 0.06, c.brk > 0 ? [1, .2, .1] : [0.85, 0.05, 0.04], 5);
    if (c.brk > 0) halo(side, 1.0, -2.6, 1, [1, .1, .05], .3);
    box(side, 0.95, 2.46, 0.35, 0.2, 0.06, [1, 0.96, 0.75], 5);
  }
}

function drawBlinkers(c) {
  const turn = Math.sign(LANES[c.lane] - c.y);
  if (!turn || Math.floor(clock * 6) % 2) return;
  for (const z of [-2.47, 2.47]) box(turn * 1.0, 1.0, z, 0.24, 0.24, 0.08, [1, 0.65, 0.02], 5);
}

// человек в точке (x, y, z), повёрнутый на угол angle
function person(x, y, z, type, phase, walking, angle = 0, wave = 0) {
  withGroup([x, y, z], rotY(angle), () => drawPerson(0, 0, type, phase, walking, wave));
}

function drawPerson(x, z, type, phase, walking, wave = 0) {
  const t = TYPES[type], skin = [0.95, 0.72, 0.58], dark = [0.12, 0.13, 0.19];
  const swing = walking ? Math.sin(phase * 8) * 0.55 : Math.sin(phase * 1.5) * 0.05;
  shadow(x, z, 1.1, 0.9);
  for (const s of [-1, 1]) {
    const leg = rotX(swing * s);
    const knee = apply(leg, [0, -0.36, 0]), foot = apply(leg, [0, -0.72, 0]);
    tube(x + s * 0.15, 0.82 + knee[1], z + knee[2], 0.22, 0.76, dark, 0, leg);
    box(x + s * 0.15, 0.89 + foot[1], z + foot[2] + 0.07, 0.24, 0.16, 0.38, [0.09, 0.06, 0.04], 0, 0.07);
    const arm = wave && s > 0 ? rotZ(2.6 + Math.sin(phase * 10) * 0.35) : rotX(-swing * s * 0.8), mid = apply(arm, [0, -0.3, 0]), hand = apply(arm, [0, -0.65, 0]);
    tube(x + s * 0.39, 1.46 + mid[1], z + mid[2], 0.17, 0.64, t.coat, 0, arm);
    ball(x + s * 0.39, 1.46 + hand[1], z + hand[2], 0.15, 0.15, 0.15, [0.15, 0.1, 0.08]);
  }
  tube(x, 1.13, z, 0.7, 0.82, t.coat, 0, IDENT, CONE);
  ball(x, 1.45, z, 0.62, 0.34, 0.45, t.coat);
  tube(x, 1.57, z, 0.34, 0.13, t.hat);                        // шарф
  ball(x, 1.8, z, 0.4, 0.44, 0.4, skin);
  for (const s of [-0.08, 0.08]) {
    ball(x + s, 1.83, z - 0.18, 0.05, 0.05, 0.04, dark);
    ball(x + s, 1.83, z + 0.18, 0.05, 0.05, 0.04, dark);
  }
  ball(x, 1.96, z, 0.45, 0.28, 0.45, t.hat);
  if (type === 'plain' || type === 'student') ball(x, 2.13, z, 0.14, 0.14, 0.14, WHITE);
  if (type === 'quiet') ball(x, 1.85, z + 0.06, 0.52, 0.52, 0.44, t.coat);
  if (type === 'student') box(x, 1.25, z - 0.36, 0.5, 0.6, 0.28, [0.7, 0.2, 0.1], 0, 0.1);
  if (type === 'boss') box(x + 0.5, 0.65, z, 0.14, 0.38, 0.55, [0.25, 0.13, 0.05], 7, 0.04);
  if (type === 'granny') {
    box(x - 0.5, 0.95, z + 0.15, 0.4, 0.22, 0.65, [0.45, 0.28, 0.12]);
    for (let i = -2; i <= 2; i++) ball(x - 0.5, 1.2, z + 0.15 + i * 0.12, 0.18, 0.3, 0.14, [0.2, 0.65, 0.18]);
  }
}

function drawTowTruck(spin) {
  const orange = [1, 0.38, 0.02], on = Math.floor(clock * 6) % 2;
  for (const wx of [-1.1, 1.1]) for (const wz of [-1.6, 2.4]) wheel(wx, wz, 0.6, spin);
  box(0, 1.0, 0.2, 2.3, 0.4, 6.2, [0.15, 0.15, 0.17], 0, 0.1);
  box(0, 1.95, 2.3, 2.4, 1.6, 1.9, orange, 7, 0.35);
  box(0, 2.25, 1.34, 2.0, 0.6, 0.05, GLASS, 4);
  box(0, 1.5, -0.7, 2.35, 0.55, 3.4, orange, 7, 0.15);
  box(0, 2.5, -0.5, 0.3, 1.9, 0.3, CHROME, 7);
  box(0, 3.1, -1.9, 0.24, 0.24, 3.2, [1, 0.8, 0.05], 7, 0, rotX(0.2));     // стрела
  tube(0, 1.9, -3.4, 0.07, 1.4, TYRE);                                     // трос
  box(0, 1.15, -3.4, 0.6, 0.16, 0.16, CHROME, 7);
  for (const s of [-0.5, 0.5]) {
    const lit = (s < 0) === !!on;
    ball(s, 2.87, 2.3, 0.34, 0.3, 0.34, lit ? [1, 0.75, 0.05] : [0.45, 0.25, 0.02], 5);
    if (lit) { halo(s, 2.87, 2.3, 1.5, [1, 0.6, 0.05], 0.3); shadow(s * 5, 1, 7, 7, 0.35, [1, 0.55, 0.05], 0.05); }
  }
}
// «ореол» мигалки должен быть прозрачным
const halo = (x, y, z, size, color, alpha) => draw3(SPHERE, [x, y, z], [size, size, size], color, 5, IDENT, alpha);

function drawBuilding(i, side, z) {
  const colors = [[0.62, 0.27, 0.19], [0.72, 0.55, 0.2], [0.27, 0.4, 0.55], [0.5, 0.28, 0.45], [0.32, 0.48, 0.33], [0.65, 0.6, 0.52]];
  const n = Math.abs(i * 2 + (side > 0 ? 1 : 0)), h = 7 + (n * 47) % 9;
  const x = side * (14.5 + (n % 3) * 0.5), color = colors[(n * 5) % 6];
  gl.uniform1f(U.uSeed, n % 97);
  box(x, h / 2, z, 6, h, 11, color, 3);
  box(x, h + 0.2, z, 6.5, 0.45, 11.5, WHITE, 1, 0.2);
  box(x - side * 3.1, 0.35, z, 0.3, 0.7, 11, [0.25, 0.24, 0.28]);
  box(x, h + 0.9, z + 2, 0.7, 1.2, 0.7, [0.3, 0.2, 0.18]);
}

function drawStreetDecor(k, z) {
  for (const s of [-1, 1]) {
    tube(s * 7.3, 2.4, z, 0.16, 4.8, [0.12, 0.14, 0.18], 7);
    box(s * 6.8, 4.75, z, 1.1, 0.12, 0.12, [0.12, 0.14, 0.18]);
    ball(s * 6.3, 4.65, z, 0.42, 0.28, 0.42, [1, 0.87, 0.55], 5);
    halo(s * 6.3, 4.65, z, 1.2, [1, 0.7, 0.3], 0.18);
    const tz = z + 12, tx = s * (11.1 + (Math.abs(k) % 3) * 0.15);   // ёлки
    tube(tx, 0.4, tz, 0.3, 0.8, [0.25, 0.15, 0.08]);
    for (let j = 0; j < 3; j++) {
      tube(tx, 1.3 + j * 0.8, tz, 2.2 - j * 0.5, 1.3, [0.05, 0.27, 0.18], 0, IDENT, CONE);
      tube(tx, 1.72 + j * 0.8, tz, 1.3 - j * 0.3, 0.45, WHITE, 1, IDENT, CONE);
    }
    for (let j = 0; j < 8; j++) if ((j + Math.floor(clock * 2)) % 3) {      // мигающая гирлянда
      const a = j * 2.4 + k, r = 1.05 - (j % 3) * 0.3;
      ball(tx + Math.cos(a) * r, 1.0 + (j % 3) * 0.8, tz + Math.sin(a) * r, 0.17, 0.17, 0.17, GARLAND[(j + Math.abs(k)) % 4], 5);
    }
    const atStop = s > 0 && g && g.stops.some(t => Math.abs(depth(t.x) - z - 7) < 16);
    if (!atStop) ball(s * 6.0, 0.05, z + 7, 1.5, 0.7, 3.2, WHITE, 1);            // сугробы вдоль бордюра
  }
}

// прохожие идут по своим делам по тротуарам, часть с собаками и сумками
function drawPassersby(m) {
  const kinds = ['plain', 'boss', 'student', 'granny', 'quiet'];
  for (const [x, v, gap, shift] of [[9.1, 1.3, 17, 0], [10.2, -1.0, 23, 7], [-8.4, -1.2, 19, 3], [-10, 1.1, 15, 11]]) {
    const move = v * clock + shift;
    for (let i = Math.floor((m - 16 - move) / gap); i * gap + move - m < 90; i++) {
      const z = i * gap + move - m + (Math.abs(i * 7) % 5);
      if (z < -14) continue;
      const n = Math.abs(i * 13 + Math.round(x)), type = kinds[n % 5];
      person(x, 0.06, z, type, clock * 0.8 + n, true, v < 0 ? Math.PI : 0);
      if (n % 4 === 0) {                                    // собака на прогулке
        const dz = z + Math.sign(v) * 1.1, fur = [0.45, 0.25, 0.1];
        box(x, 0.45, dz, 0.28, 0.3, 0.65, fur, 0, 0.12);
        ball(x, 0.68, dz + Math.sign(v) * 0.38, 0.28, 0.28, 0.3, fur);
        for (const a of [-0.2, 0.2]) box(x, 0.18, dz + a, 0.2, 0.3 + Math.sin(clock * 9 + a * 8) * 0.05, 0.09, fur);
      }
    }
  }
}

function drawHazard(h, z) {
  const x = laneX(LANES[h.lane]);
  if (h.kind === 'pit') {
    tube(x, 0.02, z, 2.6, 0.04, [0.2, 0.15, 0.11]);
    tube(x, 0.04, z, 1.9, 0.03, [0.015, 0.012, 0.01]);
    for (let i = 0; i < 7; i++) ball(x + Math.cos(i * 0.9) * 1.35, 0.07, z + Math.sin(i * 0.9) * 1.35, 0.35, 0.2, 0.3, [0.18, 0.16, 0.16]);
  } else if (h.kind === 'snow') {
    shadow(x, z, 4, 4.5, 0.35);
    [[0, 0.3, 0, 2.3, 1.1], [-0.7, 0.2, 0.8, 1.4, 0.8], [0.6, 0.2, -0.7, 1.5, 0.9]].forEach(([a, b, c, w, t]) => ball(x + a, b, z + c, w, t, w, WHITE, 1));
  } else if (h.kind === 'ice') {
    draw3(CYL, [x, 0.03, z], [2.9, 0.01, 12], [0.55, 0.82, 1], 4, IDENT, 0.75);
  } else if (h.kind === 'bump') {
    for (let i = 0; i < 12; i++) tube(-4.8 + i * 0.87, 0.02, z, 0.55, 0.88, i % 2 ? TYRE : [1, 0.78, 0.05], 0, AXLE);
    for (const s of [-1, 1]) { tube(s * 5.8, 1, z, 0.1, 2, CHROME); box(s * 5.8, 2.2, z, 0.8, 0.8, 0.1, [1, 0.8, 0.05], 5); }
  } else {
    for (let i = -4; i <= 4; i++) box(i * 1.15, 0.012, z, 0.6, 0.01, 2.6, WHITE);
    const wx = walkerX(h);
    if (!tow && Math.abs(wx) < 9) person(wx, 0, z, h.side > 0 ? 'plain' : 'student', clock, h.t > 0, h.t > 0 ? -h.side * Math.PI / 2 : 0);
  }
}

/* ---------- Кадр ---------- */
let FOCAL = 2.3;
let pitch0 = 0.17, yaw = 0;
let cam = [0, 7.2, -16.5];
const laneX = y => (y - LANES[1]) / 80 * 3.5;
const depth = x => (x - g.x) / 20;
function project(x, y, z) {
  let px = x - cam[0], py = y - cam[1], pz = z - cam[2];
  [px, pz] = [px * Math.cos(yaw) - pz * Math.sin(yaw), px * Math.sin(yaw) + pz * Math.cos(yaw)];
  const c = Math.cos(pitch0), s = Math.sin(pitch0);
  [py, pz] = [py * c + pz * s, pz * c - py * s];
  return pz > 1 ? [480 + px * FOCAL / (16 / 9) / pz * 480, 270 - py * FOCAL / pz * 270, pz] : null;
}

function render() {
  const dist = g ? g.x : scroll, m = dist / 20;
  const busX = g ? laneX(g.y) : 3.5;
  const wrecked = tow && tow.t;
  const shake = tow && tow.t < 0.7 ? (0.7 - tow.t) * 0.7 : g && g.shake ? g.shake * 0.5 : 0;
  // камера плавно облетает машину при эвакуации и посадке
  const smooth = v => v * v * (3 - 2 * v);
  const k = tow ? smooth(clamp((tow.t - 0.8) / 1.5, 0, 1)) : 0;
  const door = g && !tow ? smooth(g.view) : 0;
  const dir = busX >= 0 ? -1 : 1;
  const mix = (base, towValue, doorValue) => base + (towValue - base) * k + (doorValue - base) * door;
  const steer = g ? clamp(g.vy / 1400, -0.2, 0.2) + (g.ice ? Math.sin(clock * 6) * 0.05 * g.speed / 300 : 0) : 0;
  const body = g ? mul(rotY(steer), mul(rotX(sp.pitch), rotZ(sp.roll))) : IDENT, bob = g ? sp.h : 0;
  const eye = apply(body, [-0.65, 2.12, 2.15]).map((v, i) => v + [busX, bob, 0][i]);       // глаза водителя
  const third = [mix(busX * 0.55, busX + dir * 9.5, 10.4), mix(7.2, 8, 5.2), mix(-16.5, -10, -5.5)];
  const f = fpk * (1 - k) * (1 - door);
  cam = [third[0] + (eye[0] - third[0]) * f + rand(-shake, shake), third[1] + (eye[1] - third[1]) * f + rand(-shake, shake), third[2] + (eye[2] - third[2]) * f];
  yaw = k * Math.atan2(-dir * 9.5, 15) + door * Math.atan2(4.4 - 10.4, 7.2) + f * steer * 0.9;
  pitch0 = mix(0.17, 0.3, 0.38) * (1 - f) + f * (0.1 + sp.pitch * 0.8);
  if (!g) { const o = Math.sin(clock * 0.3) * 0.6; cam = [busX + Math.sin(o) * 14, 5.5, -Math.cos(o) * 14]; yaw = -o; pitch0 = 0.2; }   // облёт в меню
  FOCAL = 2.3 * (1 + (g && !tow ? clamp((g.speed - 200) / 200, 0, 1) * 0.1 : 0) - 0.4 * f);
  hideDriver = f > 0.5;

  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.useProgram(skyProg);
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.disableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(U.skyTime, clock);
  gl.uniform1f(U.skyHorizon, Math.tan(pitch0) * FOCAL);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.useProgram(main);
  gl.enableVertexAttribArray(1);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform3fv(U.uCam, cam);
  gl.uniform3fv(U.uEye, cam);
  gl.uniform3fv(U.uBus, [busX, 0, 0]);
  gl.uniform4f(U.uProj, FOCAL / (16 / 9), FOCAL, pitch0, yaw);
  const near = 1 - 0.75 * f, farZ = 500, dB = -2 / (1 / near - 1 / farZ);
  gl.uniform2f(U.uDepth, 1 - dB / farZ, dB);
  gl.uniform1f(U.uScroll, m);
  gl.uniform1f(U.uTime, clock);
  glows = [];

  box(0, -0.35, 80, 160, 0.5, 220, [0.74, 0.8, 0.92], 1);       // снег
  box(0, -0.09, 80, 10.4, 0.18, 220, [0.17, 0.18, 0.21], 2);    // дорога
  for (const s of [-1, 1]) box(s * 5.35, 0.06, 80, 0.3, 0.22, 220, [0.45, 0.47, 0.52]);

  for (let i = Math.floor(m / 13) - 1, n = 0; n < 13; i++, n++) for (const s of [-1, 1]) drawBuilding(i, s, i * 13 - m);
  for (let k = Math.floor(m / 24) - 1, n = 0; n < 7; k++, n++) drawStreetDecor(k, k * 24 + 12 - m);

  drawPassersby(m);

  if (g) {
    if (g.runner) {
      const rz = depth(g.runner.x);
      if (rz > -13) person(6.2, 0.06, rz, 'student', clock * 1.9, true, 0, 1);
    }
    g.stops.forEach((s, i) => {
      const z = depth(s.x);
      if (z < -20 || z > 140) return;
      if (i === g.next) {
        shadow(3.5, z, 5, 16, 0.55, [1, 0.75, 0.1], 0.03);
        for (const e of [-6.5, 6.5]) box(3.5, 0.02, z + e, 3.2, 0.02, 0.18, [1, 0.8, 0.15], 5);
      }
      // павильон стоит чуть дальше двери, чтобы не закрывать посадку
      const pz = z + 9;
      for (const e of [-3, 3]) tube(8.3, 1.4, pz + e, 0.14, 2.8, CHROME, 7);
      box(7.7, 2.85, pz, 1.9, 0.16, 6.8, [0.1, 0.35, 0.6], 7, 0.07);
      box(7.7, 3.0, pz, 1.6, 0.14, 6.4, WHITE, 1, 0.06);
      draw3(roundBox(0.06, 1.9, 6, 0), [8.35, 1.45, pz], [1, 1, 1], [0.5, 0.75, 0.95], 4, IDENT, 0.45);
      box(7.95, 0.6, pz, 0.5, 0.1, 3.5, [0.35, 0.2, 0.1]);
      tube(5.9, 1.5, pz + 4.5, 0.1, 3, CHROME, 7);
      box(5.9, 3.2, pz + 4.5, 0.9, 0.7, 0.1, [1, 0.8, 0.05], 5);
      s.waiting.forEach((p, n) => {
        for (let k = 0; k < p.count; k++) person(p.spot.x + k * 0.55, 0.06, z + p.spot.z - k * 0.45, p.type, clock + n + k, false, 0, i < g.next ? 1 : 0);
      });
    });
    const ms = g.stops[Math.min(g.next, STOPS - 1)];
    if (!g.boarding && !tow && g.speed > 20 && ms.x - g.x < 1400) {         // где встанем, если тормозить сейчас
      const dz = g.speed * g.speed / (2 * (g.ice ? 50 : 420)), end = g.x + dz - ms.x;
      if (dz < 2400) box(laneX(g.y), 0.06, dz / 20, 3.4, 0.02, 0.35, Math.abs(end) < 130 ? [.3, 1, .4] : end > 0 ? [1, .25, .15] : [1, .85, .2], 5);
    }
    const b = g.boarding;
    if (b && b.current) {                         // идут к двери и поднимаются в салон
      const p = b.current, stopZ = depth(b.stop.x), passed = b.total - b.timer;
      const dur = b.total - 0.35 * (p.count - 1);
      for (let k = 0; k < p.count; k++) {
        const t = clamp((passed - k * 0.35) / dur, 0, 1);
        const walk = clamp(t / 0.75, 0, 1), up = clamp((t - 0.75) / 0.25, 0, 1);
        const x0 = p.spot.x + k * 0.55, z0 = stopZ + p.spot.z - k * 0.45, doorX = busX + 1.85;
        const x = x0 + (doorX - x0) * walk - up * 1.1, z = z0 + (1.8 - z0) * walk;
        if (t < 1) person(x, 0.06 + up * 0.5, z, p.type, clock + k, t > 0, t > 0 ? Math.atan2(doorX - x0, 1.8 - z0) * (1 - up) + up * Math.PI / 2 : 0);
      }
    }
    for (const w of g.walkers) {                  // спускаются и уходят по тротуару
      const down = clamp(w.t / w.dur, 0, 1), away = Math.max(0, w.t - w.dur);
      const x = 4.4 + 2.2 * down + Math.min(away * 0.9, 2.2);
      const z = depth(w.x) - away * (w.type === 'granny' ? 0.8 : 1.7);
      person(x, 0.06 + 0.5 * (1 - clamp(down * 2.5, 0, 1)), z, w.type, clock, true, down < 1 ? Math.PI / 2 : 0.25 * Math.PI * (away < 2.4 ? 1 : 0));
    }
    for (const h of g.hazards) { const z = depth(h.x); if (z > -14 && z < 140) drawHazard(h, z); }
    for (const c of g.cars) {
      const z = depth(c.x);
      if (z < -16 || z > 140 || (tow && z > -14 && z < 45 && c !== tow.other)) continue;
      let x = laneX(c.y);
      if (tow && c === tow.other) {          // пострадавшая машина откатывается на обочину, освобождая проезд
        const k = clamp((tow.t - 0.3) / 1.2, 0, 1);
        x += ((laneX(g.y) >= 0 ? 7 : -7) - x) * k;
      }
      shadow(x, z, 3.4, 6.4);
      const turn = rotY(tow && c === tow.other ? Math.min(wrecked, 0.4) : clamp((LANES[c.lane] - c.y) / 300, -0.22, 0.22));
      withGroup([x, 0, z], turn, () => { drawCar(c); drawBlinkers(c); });
    }
    for (const q of g.parts) { const sz = q.s || 0.18; box(q.x, q.y, q.z, sz, sz, sz, q.color, 5); }
    for (const q of g.fx) halo(q.x, q.y, q.z, q.size * (1 + 2 * (1 - q.life / q.max)), q.color, 0.4 * q.life / q.max);
  }

  // маршрутка и сцена эвакуации
  let busPos = [busX, (g && g.boarding ? 0 : Math.sin(clock * 9) * 0.012) + bob, 0], busRot = body;
  if (tow) {
    const t = tow.t;
    const arrive = clamp((t - 1.2) / 2, 0, 1), ease = 1 - Math.pow(1 - arrive, 3);
    const lift = clamp((t - 3.3) / 1, 0, 1), away = Math.pow(Math.max(0, t - 4.6), 2) * 6;
    const pitch = tow.kind === 'pit' && lift === 0 ? 0.09 : -0.13 * lift;
    busRot = mul(rotX(pitch), rotZ(tow.kind === 'pit' ? 0.12 * (1 - lift) : 0));
    busPos = [away ? pathAt(away) : busX, tow.kind === 'pit' ? -0.28 * (1 - lift) + 0.55 * lift : 0.55 * lift, away];
    if (away) busRot = mul(rotY(pathAngle(away)), busRot);
    if (t > 1.2) {
      const tz = 45 - 37.4 * ease + away;
      const tx = pathAt(tz);
      shadow(tx, tz, 3.8, 7.5);
      withGroup([tx, 0, tz], rotY(pathAngle(tz)), () => drawTowTruck(away * 2));
    }
    if (t < 3.3) for (let i = 0; i < 8; i++) {
      const k = (clock * 0.7 + i / 8) % 1;
      halo(busX + Math.sin(i * 7) * 0.8, 1.6 + k * 3, 3.6 + Math.cos(i * 5) * 0.5, 0.5 + k * 1.4, [0.45, 0.45, 0.5], 0.5 * (1 - k));
    }
  }
  shadow(busPos[0], busPos[2], 4.2, 9.8, 0.6);
  const seated = g ? g.riders.flatMap(r => Array(r.count).fill(r.type)) : ['plain', 'granny', 'student'];
  busTurn = g ? (g.boarding ? 2 : Math.abs(LANES[g.lane] - g.y) > 6 ? Math.sign(LANES[g.lane] - g.y) : 0) : 0;
  withGroup(busPos, busRot, () => drawBus(dist * 0.09, g ? g.door : 0, input.brake && mode === 'play', seated));

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  glows.sort((a, b) => b[1][2] - a[1][2]).forEach(a => submit(...a));
  gl.depthMask(true);
  busRotNow = busRot;
  drawOverlay(busPos);
}

/* ---------- Надписи и снегопад поверх 3D ---------- */
function text(s, x, y, size = 16, color = '#fff') {
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#10203a';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function tag(s, x, y, z, color, size = 1) {
  const p = z < 80 && project(x, y, z);
  if (p) { const px = clamp(size * 620 / p[2], 0, 26); if (px >= 8) text(s, p[0], p[1], px, color); }
}

function panel(x, y, w, h) {
  ctx.fillStyle = '#0a1428cc';
  ctx.fillRect(x, y, w, h);
}
function drawDashboard(stop) {
  const kmh = Math.round(g.speed * 0.18), cx = 92, cy = 452, from = Math.PI * 0.75, span = Math.PI * 1.5;
  ctx.fillStyle = '#0a1428d0';
  ctx.beginPath(); ctx.arc(cx, cy, 74, 0, 7); ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff33';
  ctx.beginPath(); ctx.arc(cx, cy, 64, from, from + span); ctx.stroke();
  ctx.strokeStyle = kmh > 54 ? '#ff5a4d' : '#ffc933';
  ctx.beginPath(); ctx.arc(cx, cy, 64, from, from + span * clamp(kmh / 80, 0, 1)); ctx.stroke();
  for (let v = 0; v <= 80; v += 20) {
    const a = from + span * v / 80;
    text(String(v), cx + Math.cos(a) * 47, cy + Math.sin(a) * 47 + 4, 11);
  }
  const a = from + span * clamp(kmh / 80, 0, 1);
  ctx.lineWidth = 3; ctx.strokeStyle = '#ff5a4d';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56); ctx.stroke();
  text(String(kmh), cx, cy + 34, 24, '#ffc933');
  text('км/ч', cx, cy + 52, 13);
  const metres = Math.max(0, Math.round((stop.x - g.x) / 20));
  panel(14, 272, 160, 24);
  text('Плавность', 94, 286, 12, '#cfd8e3');
  ctx.fillStyle = g.smooth > 60 ? '#7dffa0' : g.smooth > 25 ? '#ffc933' : '#ff5a4d';
  ctx.fillRect(18, 289, 152 * g.smooth / 100, 4);
  panel(14, 300, 160, 66);
  text('До остановки', 94, 320, 14, '#cfd8e3');
  text(`${metres} м`, 94, 347, 24, '#ffc933');
  ctx.fillStyle = '#ffffff33'; ctx.fillRect(26, 355, 136, 5);
  ctx.fillStyle = '#7dffa0'; ctx.fillRect(26, 355, 136 * clamp(1 - metres / 90, 0, 1), 5);
}

function glassPoly(pos) {                        // лобовое стекло в экранных координатах
  const pts = [[-1.1, 1.68], [1.1, 1.68], [1.1, 2.58], [-1.1, 2.58]].map(([x, y]) => {
    const w = apply(busRotNow, [x, y, 3.86]).map((v, i) => v + pos[i]);
    return project(w[0], w[1], w[2]);
  });
  return pts.every(Boolean) ? pts : null;
}
const bloomSrc = document.createElement('canvas');
bloomSrc.width = 256; bloomSrc.height = 144;
const bloomSx = bloomSrc.getContext('2d'), bloomEl = $('bloom'), bloomCtx = bloomEl.getContext('2d');
const hasBloom = !!bloomCtx && 'filter' in bloomCtx;
if (!hasBloom) bloomEl.style.display = 'none';
const grainC = document.createElement('canvas');
grainC.width = grainC.height = 128;
{
  const gx = grainC.getContext('2d'), img = gx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  gx.putImageData(img, 0, 0);
}
const grainPat = ctx.createPattern(grainC, 'repeat');
function bloomPass() {                           // свечение ярких мест: фонари, фары, мигалка, снег
  if (!hasBloom) return;
  bloomSx.drawImage($('gl'), 0, 0, 256, 144);
  bloomCtx.clearRect(0, 0, 256, 144);
  bloomCtx.filter = 'brightness(0.5) contrast(5) blur(4px)';
  bloomCtx.drawImage(bloomSrc, 0, 0, 256, 144);
  bloomCtx.filter = 'none';
}
function drawOverlay(busPos) {
  ctx.setTransform($('ui').width / 960, 0, 0, $('ui').width / 960, 0, 0);
  ctx.clearRect(0, 0, 960, 540);
  bloomPass();
  ctx.save();                                    // плёночное зерно
  ctx.translate(rand(0, 128), rand(0, 128));
  ctx.globalAlpha = 0.05; ctx.fillStyle = grainPat;
  ctx.fillRect(-128, -128, 960 + 256, 540 + 256);
  ctx.restore();
  const streak = (g ? g.speed : 90) / 400;
  ctx.lineCap = 'round';
  const cab = fpk > 0.5 && !tow, glass = cab ? glassPoly(busPos) : null;
  ctx.save();
  if (glass) {                                   // из кабины снег виден только сквозь лобовое стекло
    ctx.beginPath();
    glass.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath(); ctx.clip();
  }
  if (!cab || glass) for (let L = 0; L < 3; L++) {                  // три слоя снега: чем ближе, тем крупнее и длиннее штрих
    ctx.strokeStyle = `rgba(255,255,255,${0.4 + L * 0.2})`; ctx.lineWidth = 0.8 + L * 0.8;
    ctx.beginPath();
    for (let i = L; i < 150; i += 3) {
      const x = (i * 137 + Math.sin(clock + i) * 25 + 960) % 960, y = (i * 71 + clock * (30 + i % 50) * (1 + L)) % 540, kk = streak * 0.04 * (L + 1);
      ctx.moveTo(x, y); ctx.lineTo(x - (x - 480) * kk, y - (y - 200) * kk - 1);
    }
    ctx.stroke();
  }
  if (glass) {                                   // изморозь по краям и капли на стекле
    const xs = glass.map(p => p[0]), ys = glass.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const gx = (x0 + x1) / 2, gy = (y0 + y1) / 2, gw = x1 - x0;
    const fr = ctx.createRadialGradient(gx, gy, gw * 0.18, gx, gy, gw * 0.62);
    fr.addColorStop(0, 'rgba(210,230,255,0)'); fr.addColorStop(1, 'rgba(220,235,255,0.42)');
    ctx.fillStyle = fr; ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = 'rgba(235,245,255,0.5)';
    for (let i = 0; i < 16; i++) {
      const dx = gx + (((i * 97) % 100) / 100 - 0.5) * gw * 0.9;
      const dy = y0 + ((i * 53 + clock * (6 + i % 5) * 3) % 100) / 100 * (y1 - y0);
      ctx.beginPath(); ctx.ellipse(dx, dy, 1.6, 2.6, 0, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  if (glass) {                                   // тёмный тёплый салон вокруг светлого стекла
    ctx.fillStyle = 'rgba(14,9,6,0.3)';
    ctx.beginPath(); ctx.rect(0, 0, 960, 540);
    glass.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.closePath(); ctx.fill('evenodd');
  }
  const vg = ctx.createRadialGradient(480, 270, 180, 480, 270, 640);
  vg.addColorStop(0, 'rgba(5,10,25,0)'); vg.addColorStop(1, `rgba(5,10,25,${0.3 + streak * 0.35})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, 960, 540);
  const plate = project(busPos[0], busPos[1] + 2.72, busPos[2] - 3.97);
  if (plate && !tow && fpk < 0.5 && (!g || g.view < 0.1)) text('13', plate[0], plate[1] + 5, 15, '#ffc933');
  if (!g || mode === 'menu') return;

  if (tow) {
    if (tow.t < 0.25) { ctx.fillStyle = `rgba(255,240,210,${1 - tow.t * 4})`; ctx.fillRect(0, 0, 960, 540); }
    text(tow.kind === 'pit' ? '💥 Попали в яму!' : '💥 Авария!', 480, 70, 40, '#ff8a65');
    if (tow.t > 1.4) text('🚛 Эвакуатор приехал', 480, 112, 24, '#ffc933');
    if (tow.t > 4.6) text('Возвращаемся на предыдущую остановку', 480, 146, 20);
    if (tow.t > 6) { ctx.fillStyle = `rgba(5,10,25,${clamp(tow.t - 6, 0, 1)})`; ctx.fillRect(0, 0, 960, 540); }
    return;
  }
  for (const s of g.stops) { const z = depth(s.x); if (z > -5 && g.view < 0.2) tag(`🚏 ${s.name}`, 6.6, 4.3, z + 13.5, '#ffc933'); }
  // предупреждение о яме в своей полосе
  if (g.hazards.some(h => h.kind === 'pit' && h.lane === g.lane && h.x - g.x > 70 && h.x - g.x < 600)) text('⚠ ЯМА', 480, 130, 22, '#ff8a65');
  const stop = g.stops[Math.min(g.next, STOPS - 1)];
  const out = g.riders.some(r => r.asked && r.to === g.next && r.type !== 'quiet');
  text(`Далее: ${stop.name}${out ? ' · просят выйти!' : ''}`, 480, 30, 20);
  drawDashboard(stop);
  if (g.runner) {
    const rz = depth(g.runner.x), p = rz > -9 && project(6.2, 2.7, rz);
    if (p) text('🏃 Стойте!', p[0], p[1], 18, '#7dffa0');
    text(`🏃 Опоздавший: ${Math.max(0, Math.round((g.x + 36 - g.runner.x) / 20))} м до двери`, 480, 132, 18, '#7dffa0');
  }
  if (g.boarding) text('Двери открыты', 480, 100, 18, '#9dffb0');
  if (g.msg) {                                   // реплика вылетает с «подпрыгиванием» и гаснет
    const m = g.msg, age = m.max - m.time, a = clamp(age / 0.25, 0, 1), sc = 0.7 + 0.3 * a + Math.sin(a * Math.PI) * 0.2;
    ctx.globalAlpha = clamp(m.time / 0.5, 0, 1) * clamp(age / 0.1, 0, 1);
    text(m.text, m.small ? 300 : 480, (m.small ? 515 : 66) + (1 - a) * 14, (m.small ? (touch ? 18 : 12) : (touch ? 26 : 23)) * sc, m.small ? '#cfd8e3' : '#ffe08a');
    ctx.globalAlpha = 1;
  }
  const fp = fpk > 0.5;
  for (const p of g.pops) {                      // всплывающие +₽ и настроение
    const pr = project(laneX(g.y) + p.dx, (fp ? 2.4 : 3.4) + (1 - p.life / p.max) * 2, fp ? 7 : 1.5);
    if (!pr) continue;
    ctx.globalAlpha = clamp(p.life / 0.6, 0, 1);
    text(p.t, pr[0], pr[1], clamp(560 / pr[2], 14, 30), p.color);
    ctx.globalAlpha = 1;
  }
}

function resize() {
  const stage = $('stage');
  const fs = document.fullscreenElement || document.webkitFullscreenElement;
  const r = stage.getBoundingClientRect();
  const wCss = r.width, hCss = r.height;
  // Limit internal resolution for performance (fullscreen on large screens was too heavy).
  const dpr = Math.min(window.devicePixelRatio || 1, fs ? 1.25 : 2);
  const maxW = fs ? 1600 : 1920;
  const w = clamp(Math.round(wCss * dpr), 640, maxW);
  const h = Math.round(w * 9 / 16);
  for (const id of ['gl', 'ui']) { const c = $(id); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 100));
function initGraphics() {
  resize();
  main = program(VS, FS);
  skyProg = program(SKY_VS, SKY_FS);
  for (const n of ['uOffset', 'uScale', 'uColor', 'uRot', 'uMat', 'uAlpha', 'uCam', 'uEye', 'uBus', 'uProj', 'uDepth', 'uScroll', 'uTime', 'uSeed']) U[n] = gl.getUniformLocation(main, n);
  U.skyTime = gl.getUniformLocation(skyProg, 'uTime');
  U.skyHorizon = gl.getUniformLocation(skyProg, 'uHorizon');
  skyBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  SPHERE = sphereMesh(); CYL = cylinderMesh(1); CONE = cylinderMesh(0.25);
}

/* ================= ИНТЕРФЕЙС ================= */
function setMode(next) {
  mode = next;
  document.body.classList.toggle('playing', next !== 'menu' && next !== 'how');
  input.gas = input.brake = false;
  for (const id of ['menu', 'how', 'pause', 'end']) $(id).classList.toggle('hidden', id !== next);
  if (document.activeElement) document.activeElement.blur();
  if (next === 'menu') { const b = getBest(); $('best').textContent = b ? `🏆 Рекорд: ${b}` : ''; }
  if (sound.ac) next === 'pause' ? sound.ac.suspend() : sound.ac.resume();
}
function updateHud() {
  g.shown += (g.money - g.shown) * 0.2;
  $('money').textContent = Math.round(g.shown);
  const left = Math.max(0, Math.ceil(g.time));
  $('time').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  $('stops').textContent = `${Math.min(g.next, STOPS)}/${STOPS}`;
  $('seats').textContent = `${seatsUsed()}/${SEATS}`;
  $('lives').textContent = g.lives;
  $('face').textContent = g.mood > 60 ? '🙂' : g.mood > 30 ? '😐' : '😠';
  $('moodFill').style.width = `${g.mood}%`;
  $('moodFill').style.background = g.mood > 60 ? '#4cd964' : g.mood > 30 ? '#ffc933' : '#ff4d4d';
}
function start() { initSound(); newGame(); updateHud(); setMode('play'); }
function togglePause() { if (mode === 'play') setMode('pause'); else if (mode === 'pause') setMode('play'); }

$('startBtn').onclick = $('againBtn').onclick = start;
$('howBtn').onclick = () => { initSound(); setMode('how'); };
$('backBtn').onclick = () => setMode('menu');
$('resumeBtn').onclick = $('pauseBtn').onclick = togglePause;
function toggleCam() { camMode = camMode === 'third' ? 'first' : 'third'; $('camBtn').textContent = camMode === 'first' ? '🚌' : '🎥'; }
$('camBtn').onclick = () => { toggleCam(); $('camBtn').blur(); };
$('soundBtn').onclick = () => { toggleSound(); $('soundBtn').blur(); };
function toggleFullscreen() {
  const el = document.getElementById('app');
  const d = document;
  const fs = d.fullscreenElement || d.webkitFullscreenElement;
  if (fs) {
    const exit = d.exitFullscreen || d.webkitExitFullscreen;
    if (exit) exit.call(d);
  } else {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(el)).catch(() => {});
  }
  const b = document.getElementById('fsBtn'); if (b) b.blur();
}
function syncFullscreenBtn() {
  const fs = document.fullscreenElement || document.webkitFullscreenElement;
  const b = document.getElementById('fsBtn');
  if (b) b.textContent = fs ? '⤢' : '⛶';
  resize();
  requestAnimationFrame(() => { resize(); setTimeout(resize, 120); });
}
const fsBtn = document.getElementById('fsBtn');
if (fsBtn) fsBtn.onclick = toggleFullscreen;
document.addEventListener('fullscreenchange', syncFullscreenBtn);
document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
document.querySelectorAll('.toMenu').forEach(b => { b.onclick = () => { g = null; tow = null; renderPay(); setMode('menu'); }; });

function press(key, on) {
  if (key === 'gas' || key === 'brake') input[key] = on && mode === 'play';
  else if (on) changeLane(key === 'left' ? -1 : 1);
}
const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'brake', ArrowDown: 'brake', KeyW: 'gas', ArrowUp: 'gas' };
addEventListener('keydown', e => {
  const key = KEYS[e.code];
  if (key) { if (mode === 'play') e.preventDefault(); if (!e.repeat) press(key, true); }
  if (e.repeat) return;
  const digit = ['1', '2', '3', '4'].indexOf(e.key);
  if (digit >= 0) giveChange(digit);
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyC') toggleCam();
  if (e.code === 'KeyF') toggleFullscreen();
});
addEventListener('keyup', e => { const key = KEYS[e.code]; if (key) press(key, false); });
addEventListener('blur', () => { input.gas = input.brake = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('pause'); });
document.querySelectorAll('#touch button').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.key, true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => press(b.dataset.key, false));
});

function tick(dt) {
  if (mode === 'play') { update(dt); if (g) updateHud(); }
  else if (mode === 'tow') updateTow(dt);
  if (g && (mode === 'play' || mode === 'tow' || mode === 'end')) {
    updateFx(dt);
    g.shake = Math.max(0, g.shake - dt);
    g.door = clamp(g.door + (g.boarding && !g.boarding.closing ? dt : -dt) * 1.5, 0, 1);
    g.view = clamp(g.view + (g.boarding && g.boarding.busy && !g.boarding.closing ? dt : -dt) * 1.8, 0, 1);
    for (const w of g.walkers) w.t += dt;
    g.walkers = g.walkers.filter(w => w.t < w.dur + 4);
    for (const q of g.parts) {
      q.x += q.vx * dt; q.y = Math.max(0.1, q.y + q.vy * dt); q.z += q.vz * dt; q.vy -= (q.g || 12) * dt; q.life -= dt;
    }
    g.parts = g.parts.filter(q => q.life > 0);
  }
}

let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  if (mode !== 'pause') clock += dt;
  fpk += ((camMode === 'first' && !tow ? 1 : 0) - fpk) * Math.min(1, dt * 6);
  tick(dt);
  if (!g) scroll += 90 * dt;
  music();
  engineSound();
  render();
  requestAnimationFrame(loop);
}

renderPay();
setMode('menu');
try {
  if (!gl) throw new Error('WebGL недоступен');
  initGraphics();
  requestAnimationFrame(loop);
} catch (e) {
  console.error(e);
  $('menu').innerHTML = '<h2>Не удалось запустить 3D-графику</h2><p>Откройте игру в свежем Chrome, Edge или Firefox с включённым аппаратным ускорением.</p>';
}
