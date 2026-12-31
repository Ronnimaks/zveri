/* =====================================================================
   КАК РАБОТАЕТ ИГРА
   ---------------------------------------------------------------------
   Вход:   balance.js (числа), img/ (картинки), касания игрока.
   Выход:  картинка на холсте и кнопки, прогресс хранится в телефоне игрока.
   Разделы по порядку:
     1. Сохранение        2. Картинки и звуки     3. Частицы и надписи
     4. Лагерь            5. Задания              6. Бой
     7. Превращение       8. Рисование            9. Окна и кнопки
   Для показа: ?stage=3 в адресе сразу открывает третью стадию (без сохранения).
   ===================================================================== */
const $ = s => document.querySelector(s);
const icon = n => `<svg><use href="#i-${n}"/></svg>`;
const rand = (a, b) => a + Math.random() * (b - a);
const short = n => n < 10000 ? String(Math.floor(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0) + 'к' : (n / 1e6).toFixed(1) + 'м';
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

/* ---------- 1. СОХРАНЕНИЕ ---------- */
const KEY = 'zveri-v1';
const fresh = () => ({ stage: 0, level: 1, bite: 0, food: 24, stone: 0, cr: 0, f: 1, q: 1, a: 0, bkF: 6, bkS: 0,
  battle: 1, mercy: 0, pets: 0, quest: 0, collected: 0, losses: 0, played: 0, stageAt: [0], sound: true, seenEnd: false });
let S = fresh(), demo = false;
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) {}
const demoStage = +new URLSearchParams(location.search).get('stage');
if (demoStage >= 1 && demoStage <= 4) {
  demo = true;
  S = Object.assign(fresh(), { stage: demoStage - 1, level: [1, 6, 11, 16][demoStage - 1], battle: [1, 4, 8, 13][demoStage - 1],
    f: demoStage + 1, q: demoStage + 1, a: demoStage * 2, food: 300 * demoStage, stone: 60 * demoStage, quest: 99 });
}
// пока игрока не было, черепаха наполнила корзины
if (!demo && S.at && Date.now() - S.at > 20000) { S.bkF = B.fishRate(S.f) * B.BASKET_SECONDS; S.bkS = B.stoneRate(S.q) * B.BASKET_SECONDS; }
const save = () => { S.at = Date.now(); if (!demo) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };

/* ---------- 2. КАРТИНКИ И ЗВУКИ ---------- */
const IMG = {}, WHITE = {};
const FILES = ['bg', 's1', 's2', 's3', 's4', 'zhuk', 'cvetok', 'skorpion', 'golem'];
const NAMES = { zhuk: 'Уголёк', cvetok: 'Хваткий цветок', skorpion: 'Песчаный скорпион', golem: 'Лавовый голем' };
// откуда вылетает вода у каждой стадии: доли ширины и высоты картинки
const MUZZLE = [[[.89, .29]], [[.88, .33]], [[.46, .22], [.9, .27]], [[.8, .1]]];
// какую часть ширины экрана занимает черепаха: в лагере и в бою
const SIZE_CAMP = [.42, .56, .58, .8], SIZE_FIGHT = [.32, .42, .42, .5];
const SIZE_ENEMY = { zhuk: .32, cvetok: .34, skorpion: .37, golem: .43 };
const loadAll = () => Promise.all(FILES.map(n => new Promise((ok, bad) => {
  const i = new Image(); i.onload = () => {
    IMG[n] = i;
    if (n !== 'bg') { // белый силуэт для вспышек: цветовые фильтры холста на айфоне не работают
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d');
      x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#e9fbff'; x.fillRect(0, 0, c.width, c.height); WHITE[n] = c;
    } ok();
  }; i.onerror = () => bad(n); i.src = `img/${n}.webp`;
})));

let AC = null;
const unlock = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} if (AC && AC.state === 'suspended') AC.resume(); };
addEventListener('pointerdown', unlock); addEventListener('touchend', unlock);
function tone(f1, f2, len, vol = .12, type = 'sine', wait = 0) {
  if (!AC || !S.sound) return; const t = AC.currentTime + wait, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + len);
}
function noise(len, vol, freq) {
  if (!AC || !S.sound) return; const n = AC.sampleRate * len | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain();
  q.type = 'lowpass'; q.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(q).connect(g).connect(AC.destination); s.start();
}
const SFX = {
  tap: () => tone(500, 700, .07, .07), bite: () => { tone(260, 140, .09, .12, 'triangle'); noise(.05, .12, 1800); },
  take: () => { tone(620, 930, .09, .09); tone(930, 1240, .1, .07, 'sine', .06); }, level: () => [523, 659, 784].forEach((f, i) => tone(f, f, .16, .1, 'triangle', i * .07)),
  shot: () => { tone(420, 160, .14, .08); noise(.12, .1, 1400); }, hit: () => { tone(150, 60, .12, .16, 'triangle'); noise(.09, .16, 900); },
  hurt: () => { tone(200, 70, .2, .18, 'sawtooth'); }, warn: () => { tone(880, 880, .09, .1, 'square'); tone(880, 880, .09, .1, 'square', .15); },
  block: () => { tone(1200, 500, .25, .14, 'triangle'); }, ult: () => { tone(90, 700, .35, .2, 'sawtooth'); noise(.9, .3, 2600); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, .12, 'triangle', i * .11)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, f, .3, .1, 'triangle', i * .18)),
  rise: () => { tone(110, 900, 2.4, .13, 'sawtooth'); }, boom: () => { noise(1.2, .4, 3000); [262, 392, 523, 784].forEach((f, i) => tone(f, f, 1.1, .1, 'triangle', i * .05)); },
};

/* ---------- 3. ЧАСТИЦЫ, НАДПИСИ, ТРЯСКА ---------- */
const cv = $('#cv'), C = cv.getContext('2d');
let W = 390, H = 844, ground = 520, now = 0, shake = 0;
let parts = [], texts = [], shots = [];
function resize() {
  const r = $('#game').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; C.setTransform(d, 0, 0, d, 0, 0); layout();
}
function layout() { // земля под ногами всегда чуть выше нижней панели
  const p = $('#panel').offsetHeight || H * .38;
  ground = mode === 'camp' ? H - p - 26 : Math.min(H - 170, H * .69);
  $('#bk-food').style.cssText = `left:10px;top:${ground - 78}px`; $('#bk-stone').style.cssText = `right:10px;top:${ground - 78}px`;
}
function burst(x, y, n, color, speed = 160, size = 5, up = 60) {
  for (let i = 0; i < n && parts.length < 350; i++) { const a = rand(0, 6.28), v = rand(.3, 1) * speed; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, r: rand(.4, 1) * size, t: 0, life: rand(.35, .8), color, g: 380 }); }
}
const say = (x, y, s, color = '#fff', size = 22) => texts.push({ x, y, s, color, size, t: 0 });

/* ---------- 4. ЛАГЕРЬ ---------- */
let mode = 'camp', joy = 0, joyLeft = 0, hop = 0, squash = 0, campT = 0;
const atCap = () => S.level >= B.LEVEL_CAP[S.stage];
const canEvolve = () => S.stage < 3 && atCap() && S.cr >= B.CRYSTALS_TO_EVOLVE[S.stage];
const stats = () => ({ atk: B.attack(S.level, S.stage, S.a), hp: B.health(S.level, S.stage, S.a) });
const headY = () => ground - spriteBox(S.stage, SIZE_CAMP[S.stage]).h;
const cost = { f: () => B.fishCost(S.f), q: () => B.stoneCost(S.q), a: () => B.armorCost(S.a) };

function campTick(dt) { // добыча капает в корзины всегда, даже во время боя
  if (joyLeft > 0) joyLeft -= dt; const k = joyLeft > 0 ? B.JOY_BONUS : 1;
  S.bkF = Math.min(B.fishRate(S.f) * B.BASKET_SECONDS * k, S.bkF + B.fishRate(S.f) * k * dt);
  S.bkS = Math.min(B.stoneRate(S.q) * B.BASKET_SECONDS * k, S.bkS + B.stoneRate(S.q) * k * dt);
  if (!document.hidden) S.played += dt;
}
function collect(kind) {
  const food = kind === 'food', n = Math.floor(food ? S.bkF : S.bkS); if (n < 1) return;
  if (food) { S.food += n; S.bkF -= n; } else { S.stone += n; S.bkS -= n; }
  S.collected++; SFX.take(); fly(food ? 'fish' : 'stone', $(food ? '#bk-food' : '#bk-stone'), $(food ? '#r-food' : '#r-stone')); draw(); save();
}
function fly(name, from, to) { // значки летят из корзины к счётчику наверху
  const g = $('#game').getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  for (let i = 0; i < 5; i++) { const e = document.createElement('div'); e.innerHTML = icon(name); e.style.cssText = `position:absolute;z-index:8;width:26px;height:26px;pointer-events:none;left:${a.x - g.x + a.width / 2 - 13}px;top:${a.y - g.y + 20}px`;
    $('#game').append(e); const dx = b.x - a.x - a.width / 2 + 16, dy = b.y - a.y - 16;
    const an = e.animate([{ transform: 'none' }, { transform: `translate(${rand(-34, 34)}px,${rand(-40, 10)}px) scale(1.2)`, offset: .3 }, { transform: `translate(${dx}px,${dy}px) scale(.7)` }], { duration: 480 + i * 60, easing: 'ease-in' });
    an.onfinish = () => { e.remove(); to.classList.remove('pop'); void to.offsetWidth; to.classList.add('pop'); }; }
}
function feed() {
  if (mode !== 'camp' || !$('#modal').hidden) return false;
  if (atCap()) { if (S.stage < 3) say(W / 2, headY() - 8, canEvolve() ? 'Пора превращаться!' : 'Нужны кристаллы из боёв', '#ffe08a', 19); return false; }
  const price = Math.ceil(B.foodForLevel(S.level) / B.BITES);
  if (S.food < price) { say(W / 2, headY() - 8, 'Мало рыбы', '#ffb199', 20); return false; }
  S.food -= price; S.bite++; squash = 1; SFX.bite(); burst(W / 2 + W * .12, ground - spriteBox(S.stage, SIZE_CAMP[S.stage]).h * .6, 6, '#ffb066', 90, 4);
  if (S.bite >= B.BITES) { S.bite = 0; S.level++; hop = 1; SFX.level(); const y = headY(); say(W / 2, y - 6, 'Уровень ' + S.level, '#9df3ff', 28); burst(W / 2, ground - 60, 26, '#7be7ff', 230, 6); }
  draw(); save(); return true;
}
function pet() {
  if (joyLeft > 0) { hop = .5; SFX.tap(); return; }
  S.pets++; joy++; hop = .6; SFX.tap(); const b = spriteBox(S.stage, SIZE_CAMP[S.stage]);
  parts.push({ x: W / 2 + rand(-40, 40), y: ground - b.h * .85, vx: rand(-20, 20), vy: -90, r: 9, t: 0, life: 1, color: '#ff7d8f', g: 0, heart: 1 });
  if (joy >= B.PETS_TO_JOY) { joy = 0; joyLeft = B.JOY_SECONDS; SFX.level(); burst(W / 2, ground - b.h / 2, 24, '#ffc63d', 220, 6); } draw();
}
function upgrade(k) {
  const c = cost[k](); if (k !== 'a' && S[k] >= B.CAMP_MAX) return;
  if (S.stone < c) { say(W / 2, headY() - 8, 'Мало камня', '#ffb199', 20); return; }
  S.stone -= c; S[k]++; SFX.level(); burst(W / 2, ground - 40, 18, '#e8b277', 200, 5); if (k === 'a') { hop = 1; say(W / 2, headY(), 'Крепче и сильнее', '#ffe08a', 20); } draw(); save();
}

/* ---------- 5. ЗАДАНИЯ: ведут новичка за руку ---------- */
const QUESTS = [
  ['Собери рыбу из корзины слева', () => S.collected >= 1, { food: 12 }],
  ['Накорми Каплю до 2 уровня', () => S.level >= 2, { food: 24 }],
  ['Погладь черепаху 5 раз', () => S.pets >= 5, { stone: 10 }],
  ['Победи в первом бою', () => S.battle >= 2, { food: 30 }],
  ['Улучши рыбалку', () => S.f >= 2, { stone: 12 }],
  ['Подрасти до 5 уровня', () => S.level >= 5, { stone: 15 }],
  ['Собери 3 кристалла и превратись', () => S.stage >= 1, { food: 60 }],
  ['Надень первую броню', () => S.a >= 1, { stone: 20 }],
  ['Победи Лавового голема', () => S.battle >= 5, { food: 120 }],
  ['Улучши каменоломню до 3', () => S.q >= 3, { stone: 40 }],
  ['Дорасти до стадии «Прибой»', () => S.stage >= 2, { food: 300 }],
  ['Броня 5 уровня', () => S.a >= 5, { stone: 90 }],
  ['Победи второго голема', () => S.battle >= 9, { food: 600 }],
  ['Стань гигантом - «Цунами»', () => S.stage >= 3, { stone: 400 }],
  ['Пройди 16 боёв', () => S.battle >= 17, { food: 3000 }],
];
function questTap() {
  const q = QUESTS[S.quest]; if (!q || !q[1]()) return; const [kind, n] = Object.entries(q[2])[0];
  S[kind] += n; S.quest++; SFX.take(); fly(kind === 'food' ? 'fish' : 'stone', $('#quest'), $(kind === 'food' ? '#r-food' : '#r-stone')); draw(); save();
}

/* ---------- 6. БОЙ ---------- */
let F = null;
function startFight() {
  const st = stats(); mode = 'fight'; parts = []; texts = []; shots = [];
  F = { n: S.battle, list: B.battle(S.battle, S.mercy), i: -1, hp: st.hp, max: st.hp, atk: st.atk, charge: 0, ta: .8, te: 1.5, cnt: 0, warn: 0, shield: 0, cd: 0, ultT: 0, meHurt: 0, enHurt: 0, lunge: 0, recoil: 0, wait: 0, over: 0, enterX: 1 };
  $('#camp').hidden = true; $('#fight').hidden = false; $('#n1').textContent = B.STAGES[S.stage].name; layout(); nextEnemy(); tip(`Бой ${F.n}`, 1.2);
}
function nextEnemy() {
  F.i++; const e = F.list[F.i]; if (!e) { F.over = 1; F.wait = .9; return; }
  F.e = { ...e, max: e.hp, dead: 0 }; F.enterX = 1; F.te = B.ENEMY_ATTACK_EVERY; F.cnt = 0; F.warn = 0; F.ta = Math.max(F.ta, .6);
  $('#n2').textContent = NAMES[e.kind] + (F.list.length > 1 ? ` ${F.i + 1}/${F.list.length}` : ''); if (e.kind === 'golem') { tip('Босс!', 1.4); SFX.warn(); shake = 8; }
}
let tipT = 0; const tip = (s, t, hot) => { const e = $('#tip'); e.textContent = s; e.className = hot ? 'hot' : ''; tipT = t; };
const mePos = () => ({ x: W * (S.stage === 3 ? .26 : .24), y: ground }), enPos = () => ({ x: W * (F.e.kind === 'golem' ? .78 : .79) + F.enterX * W * .6, y: ground });
const muzzles = () => { const b = spriteBox(S.stage, SIZE_FIGHT[S.stage]), p = mePos(); return MUZZLE[S.stage].map(m => [p.x - b.w / 2 + m[0] * b.w, p.y - b.h + m[1] * b.h]); };
const enBox = () => { const i = IMG[F.e.kind], w = W * SIZE_ENEMY[F.e.kind]; return { w, h: w * i.height / i.width }; };
function hitEnemy(dmg, big) {
  if (!F || F.e.dead) return; const p = enPos(), b = enBox(); F.e.hp -= dmg; F.enHurt = 1; SFX.hit(); shake = Math.max(shake, big ? 14 : 3);
  burst(p.x - b.w * .1, p.y - b.h * .5, big ? 60 : 12, '#8eeaff', big ? 380 : 190, big ? 8 : 5); say(p.x + rand(-18, 18), p.y - b.h - 4, short(dmg), big ? '#9df3ff' : '#fff', big ? 42 : 23);
  if (F.e.hp <= 0) { F.e.hp = 0; F.e.dead = .001; F.warn = 0; $('#b-shield').classList.remove('now'); burst(p.x, p.y - b.h / 2, 40, '#ff9b45', 260, 7); }
}
function fightTick(dt) {
  for (const k of ['meHurt', 'enHurt', 'lunge', 'recoil']) F[k] = Math.max(0, F[k] - dt * 4);
  F.shield = Math.max(0, F.shield - dt); F.cd = Math.max(0, F.cd - dt); F.enterX = Math.max(0, F.enterX - dt * 2.2);
  if (F.over) { F.wait -= dt; if (F.wait <= 0) endFight(F.over > 0); return; }
  if (F.e.dead) { F.e.dead += dt; if (F.e.dead > .55) nextEnemy(); return; }
  if (F.enterX > 0) return;
  if (F.ultT > 0) { // залп: луч бьёт в середине показа, враг в это время замирает
    const was = F.ultT; F.ultT -= dt; if (was > .45 && F.ultT <= .45) hitEnemy(F.atk * B.ULT_POWER, true); return;
  }
  // --- наш выстрел ---
  F.ta -= dt;
  if (F.ta <= 0) { F.ta = B.ATTACK_EVERY; F.recoil = 1; SFX.shot(); F.charge = Math.min(B.ULT_CHARGE, F.charge + 1); const p = enPos(), b = enBox(), m = muzzles();
    m.forEach(q => shots.push({ x: q[0], y: q[1], x0: q[0], y0: q[1], x1: p.x - b.w * .15, y1: p.y - b.h * .5, t: 0, dmg: F.atk / m.length, r: [7, 10, 9, 17][S.stage] })); }
  // --- удар врага: каждый третий тяжёлый, с предупреждением ---
  if (F.warn > 0) { F.warn -= dt; if (F.warn <= 0) enemyHit(true); }
  else { F.te -= dt; if (F.te <= 0) { F.te = B.ENEMY_ATTACK_EVERY; F.cnt++;
    if (F.cnt % B.HEAVY_EACH === 0) { F.warn = B.HEAVY_WARNING; SFX.warn(); tip('Жми щит!', B.HEAVY_WARNING, true); $('#b-shield').classList.add('now'); } else enemyHit(false); } }
}
function enemyHit(heavy) {
  $('#b-shield').classList.remove('now'); F.lunge = 1; const p = mePos(), b = spriteBox(S.stage, SIZE_FIGHT[S.stage]), up = F.shield > 0;
  const d = F.e.atk * (heavy ? B.HEAVY_POWER : 1) * (up ? B.SHIELD_LEFT : 1); F.hp -= d;
  if (up) { SFX.block(); say(p.x, p.y - b.h - 8, 'Отбил!', '#9df3ff', 28); burst(p.x + b.w * .4, p.y - b.h * .5, 22, '#9df3ff', 260, 5); if (heavy) F.charge = Math.min(B.ULT_CHARGE, F.charge + 2); }
  else { SFX.hurt(); F.meHurt = 1; shake = Math.max(shake, heavy ? 13 : 4); say(p.x, p.y - b.h, '-' + short(Math.max(1, d)), '#ff8f78', heavy ? 34 : 21); burst(p.x + b.w * .2, p.y - b.h * .5, heavy ? 26 : 9, '#ff9b45', 200, 5); }
  if (F.hp <= 0) { F.hp = 0; F.over = -1; F.wait = 1; }
}
function shieldUp() { if (!F || F.cd > 0 || F.over) return; F.shield = B.SHIELD_SECONDS; F.cd = B.SHIELD_COOLDOWN; tone(300, 600, .15, .1, 'triangle'); }
function ult() { if (!F || F.over || F.ultT > 0 || F.charge < B.ULT_CHARGE || F.e.dead || F.enterX > 0) return; F.charge = 0; F.ultT = 1; F.warn = 0; F.te = Math.max(F.te, .8); $('#b-shield').classList.remove('now'); SFX.ult(); tip('Залп!', .8, true); }
function endFight(win) {
  mode = 'pause'; const n = F.n;
  if (win) { const r = B.reward(n); S.cr += r.crystals; S.food += r.food; S.stone += r.stone; S.battle++; S.mercy = 0; SFX.win(); save(); draw();
    show(`<h2>Победа!</h2><div class="loot"><span>${icon('crystal')}+${r.crystals}</span><span>${icon('fish')}+${short(r.food)}</span><span>${icon('stone')}+${short(r.stone)}</span></div>` + (canEvolve() ? '<p>Кристаллов хватает. Пора превращаться!</p>' : atCap() ? '' : '<p>Рыбы прибавилось - самое время кормить.</p>'),
      canEvolve() ? [['В лагерь', toCamp]] : [['Следующий бой', () => startFight()], ['В лагерь', toCamp, 1]]);
  } else { S.losses++; S.mercy++; const gift = Math.round(B.fishRate(S.f) * 12); S.food += gift; SFX.lose(); save(); draw();
    show(`<h2>Не хватило сил</h2><p>${B.STAGES[S.stage].name} отдохнёт и вернётся. Подкорми, надень броню и лови щитом тяжёлые удары.</p><div class="loot"><span>${icon('fish')}+${short(gift)}</span></div>`, [['В лагерь', toCamp], ['Ещё раз', () => startFight(), 1]]); }
}
function toCamp() { mode = 'camp'; F = null; shots = []; $('#fight').hidden = true; $('#camp').hidden = false; draw(); layout(); }

/* ---------- 7. ПРЕВРАЩЕНИЕ ---------- */
let EV = null;
function evolve() {
  if (!canEvolve() || mode !== 'camp') return; const old = stats();
  S.cr -= B.CRYSTALS_TO_EVOLVE[S.stage]; S.stage++; S.level++; S.bite = 0; S.stageAt[S.stage] = S.played; S.mercy = 0; save();
  mode = 'evo'; EV = { t: 0, from: S.stage - 1, boom: false, old }; $('#camp').hidden = true; $('#top').hidden = true; SFX.rise();
}
function evoTick(dt) {
  EV.t += dt; const cy = H * .42;
  if (EV.t < 2.5 && Math.random() < .7) { const a = rand(0, 6.28), d = rand(150, 260); parts.push({ x: W / 2 + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: -Math.cos(a) * d * 1.6, vy: -Math.sin(a) * d * 1.6, r: rand(2, 6), t: 0, life: .55, color: '#7be7ff', g: 0 }); }
  if (EV.t >= 2.5 && !EV.boom) { EV.boom = true; shake = 22; SFX.boom(); burst(W / 2, cy, 130, '#8eeaff', 520, 9); burst(W / 2, cy, 50, '#ffd27a', 420, 7);
    const s = stats(), g = B.STAGES[S.stage], ev = EV; setTimeout(() => { if (EV !== ev) return; $('#evo-text p').textContent = `Стадия ${S.stage + 1} из 4`; $('#evo-text h2').textContent = g.name;
      $('#evo-text div').innerHTML = `<span>Удар ${short(ev.old.atk)} → <b>${short(s.atk)}</b></span><span>Здоровье ${short(ev.old.hp)} → <b>${short(s.hp)}</b></span>`; $('#evo-text').hidden = false; }, 700); }
}
function evoDone() {
  EV = null; parts = []; $('#evo-text').hidden = true; $('#top').hidden = false; toCamp();
  if (S.stage === 3 && !S.seenEnd) { S.seenEnd = true; save(); const a = S.stageAt;
    show(`<h2>Ты вырастил гиганта!</h2><p>Путь от яйца занял ${clock(a[3])}. Превращения: ${[1, 2, 3].map(i => clock(a[i] || 0)).join(', ')}. Поражений: ${S.losses}.</p><p>Бои продолжаются, враги дальше сильнее.</p>`, [['Играть дальше', () => {}]]); }
}

/* ---------- 8. РИСОВАНИЕ ---------- */
const spriteBox = (st, part) => { const i = IMG['s' + (st + 1)]; let w = W * part; let h = w * i.height / i.width; const max = (ground - 150) * .98; if (h > max) { w *= max / h; h = max; } return { w, h }; };
function sprite(img, x, y, w, h, sx = 1, sy = 1, rot = 0, alpha = 1) { C.save(); C.translate(x, y); C.rotate(rot); C.scale(sx, sy); C.globalAlpha = alpha; C.drawImage(img, -w / 2, -h, w, h); C.restore(); }
function shadow(x, y, w) { C.save(); C.globalAlpha = .38; C.fillStyle = '#0a1a12'; C.beginPath(); C.ellipse(x, y - 3, w * .46, w * .085, 0, 0, 7); C.fill(); C.restore(); }
function bolt(x0, y0, x1, y1, amp) { C.beginPath(); C.moveTo(x0, y0); for (let i = 1; i < 9; i++) C.lineTo(x0 + (x1 - x0) * i / 9, y0 + (y1 - y0) * i / 9 + rand(-amp, amp)); C.lineTo(x1, y1); C.stroke(); }
function backdrop() { const i = IMG.bg, k = Math.max(W / i.width, H / i.height), w = i.width * k, h = i.height * k; C.drawImage(i, (W - w) / 2, (H - h) / 2, w, h); }

function paint(dt) {
  C.save(); if (shake > .3) { C.translate(rand(-shake, shake) * .5, rand(-shake, shake) * .5); shake *= Math.pow(.02, dt); }
  backdrop();
  if (mode === 'camp') paintCamp(dt); else if (mode === 'evo') paintEvo(); else if (F) paintFight();
  // частицы и надписи поверх всего
  parts = parts.filter(p => (p.t += dt) < p.life);
  for (const p of parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const a = 1 - p.t / p.life; C.globalAlpha = a; C.fillStyle = p.color; C.beginPath();
    if (p.heart) { const r = p.r; C.moveTo(p.x, p.y + r); C.bezierCurveTo(p.x - r * 2, p.y - r * .4, p.x - r * .8, p.y - r * 1.6, p.x, p.y - r * .5); C.bezierCurveTo(p.x + r * .8, p.y - r * 1.6, p.x + r * 2, p.y - r * .4, p.x, p.y + r); } else C.arc(p.x, p.y, p.r * (.4 + a * .6), 0, 7); C.fill(); }
  texts = texts.filter(t => (t.t += dt) < 1); C.textAlign = 'center'; C.lineJoin = 'round';
  for (const t of texts) { C.globalAlpha = Math.min(1, 2 - t.t * 2); C.font = `${t.size * (t.t < .12 ? .7 + t.t * 2.5 : 1)}px "Russo One",Rubik,sans-serif`; C.lineWidth = 5; C.strokeStyle = 'rgba(4,20,24,.85)'; const y = Math.max(130, t.y) - t.t * 38; const half = C.measureText(t.s).width / 2 + 8, x = Math.max(half, Math.min(W - half, t.x)); C.strokeText(t.s, x, y); C.fillStyle = t.color; C.fillText(t.s, x, y); }
  C.restore();
}
function paintCamp(dt) {
  hop = Math.max(0, hop - dt * 2.4); squash = Math.max(0, squash - dt * 5); const b = spriteBox(S.stage, SIZE_CAMP[S.stage]), n = 's' + (S.stage + 1);
  const br = Math.sin(now * 2.1) * .014, up = Math.sin(Math.min(1, hop) * Math.PI) * 26, sq = Math.sin(squash * Math.PI) * .07; shadow(W / 2, ground, b.w * (1 - up / 160));
  if (canEvolve()) { const g = C.createRadialGradient(W / 2, ground - b.h / 2, 10, W / 2, ground - b.h / 2, b.h * .85); g.addColorStop(0, `rgba(120,235,255,${.55 + Math.sin(now * 5) * .2})`); g.addColorStop(1, 'rgba(120,235,255,0)'); C.fillStyle = g; C.fillRect(0, ground - b.h * 1.5, W, b.h * 2); }
  sprite(IMG[n], W / 2, ground - up, b.w, b.h, 1 - br + sq, 1 + br - sq, Math.sin(now * 1.1) * .008);
}
function paintFight() {
  C.fillStyle = 'rgba(28,14,10,.16)'; C.fillRect(0, 0, W, H);
  // --- враг ---
  const e = F.e, p = enPos(), eb = enBox(), d = e.dead ? Math.min(1, e.dead / .5) : 0, lx = Math.sin(F.lunge * Math.PI) * W * .2, w = F.warn > 0 ? Math.sin(now * 40) * 3 : 0;
  if (F.i < F.list.length || d) { shadow(p.x - lx, p.y, eb.w * (1 - d));
    if (F.warn > 0) { const g = C.createRadialGradient(p.x, p.y - eb.h / 2, 5, p.x, p.y - eb.h / 2, eb.w * .85); g.addColorStop(0, 'rgba(255,70,30,.75)'); g.addColorStop(1, 'rgba(255,70,30,0)'); C.fillStyle = g; C.fillRect(p.x - eb.w, p.y - eb.h * 1.5, eb.w * 2, eb.h * 2); }
    const k = F.warn > 0 ? 1.1 : 1, br = Math.sin(now * 3) * .02; sprite(IMG[e.kind], p.x - lx + w + F.enHurt * 8, p.y, eb.w, eb.h, (1 - br) * k * (1 + d * .3), (1 + br) * k * (1 - d * .8), F.enHurt * .06, 1 - d);
    if (F.enHurt > .4) sprite(WHITE[e.kind], p.x - lx + w + F.enHurt * 8, p.y, eb.w, eb.h, k, k, F.enHurt * .06, F.enHurt * .75 * (1 - d)); }
  // --- черепаха ---
  const m = mePos(), b = spriteBox(S.stage, SIZE_FIGHT[S.stage]), n = 's' + (S.stage + 1), br = Math.sin(now * 2.6) * .016, sh = F.shield > 0, lose = F.over < 0 ? Math.min(1, 1 - F.wait) : 0;
  const x = m.x - F.recoil * 9 - F.meHurt * 9; shadow(m.x, m.y, b.w); sprite(IMG[n], x, m.y, b.w, b.h, (1 - br) * (sh ? 1.05 : 1), (1 + br) * (sh ? .88 : 1) * (1 - lose * .3), -F.recoil * .03 - lose * .25);
  if (F.meHurt > .3) sprite(WHITE[n], x, m.y, b.w, b.h, 1, 1, 0, F.meHurt * .55);
  if (sh) { C.save(); const r = Math.max(b.w, b.h) * .6, g = C.createRadialGradient(m.x, m.y - b.h * .45, r * .4, m.x, m.y - b.h * .45, r); g.addColorStop(0, 'rgba(120,230,255,.08)'); g.addColorStop(.85, 'rgba(120,230,255,.45)'); g.addColorStop(1, 'rgba(230,252,255,.95)'); C.fillStyle = g; C.beginPath(); C.arc(m.x, m.y - b.h * .45, r, 0, 7); C.fill(); C.restore(); }
  // --- вода ---
  for (const s of shots) { const px = s.x, py = s.y; C.save(); C.strokeStyle = 'rgba(90,205,245,.55)'; C.lineWidth = s.r * 1.3; C.lineCap = 'round'; C.beginPath(); const q = Math.max(0, s.t - .28); C.moveTo(s.x0 + (s.x1 - s.x0) * q, s.y0 + (s.y1 - s.y0) * q - Math.sin(q * Math.PI) * 34); C.lineTo(px, py); C.stroke(); C.fillStyle = '#d9f8ff'; C.beginPath(); C.arc(px, py, s.r, 0, 7); C.fill(); C.restore(); }
  // --- луч залпа ---
  if (F.ultT > 0) { const t = 1 - F.ultT, z = muzzles(), k = t < .4 ? t / .4 : 1;
    for (const q of z) { if (t < .4) { C.fillStyle = 'rgba(200,247,255,.9)'; C.beginPath(); C.arc(q[0], q[1], 5 + k * 22, 0, 7); C.fill(); }
      else { const a = Math.sin((t - .4) / .6 * Math.PI), ex = p.x - eb.w * .1, ey = p.y - eb.h * .5, wd = [26, 34, 26, 58][S.stage] * a; C.save(); C.lineCap = 'round'; for (const [c, f] of [['rgba(40,150,220,.55)', 1.5], ['rgba(100,220,255,.9)', 1], ['#fff', .45]]) { C.strokeStyle = c; C.lineWidth = Math.max(1, wd * f); C.beginPath(); C.moveTo(q[0], q[1]); C.lineTo(ex, ey); C.stroke(); } C.strokeStyle = '#e6fbff'; C.lineWidth = 2.5; bolt(q[0], q[1], ex, ey, 26); bolt(q[0], q[1], ex, ey, 34); C.restore(); } } }
}
function paintEvo() {
  const t = EV.t, cy = H * .64; C.fillStyle = `rgba(3,18,26,${Math.min(.82, t)})`; C.fillRect(-30, -30, W + 60, H + 60);
  const one = (st, img) => { const i = IMG['s' + (st + 1)]; let w = W * [.5, .64, .66, .92][st], h = w * i.height / i.width; const m = H * .5; if (h > m) { w *= m / h; h = m; } return [img ? WHITE['s' + (st + 1)] : i, w, h]; };
  if (t < 2.5) { // силуэты старого и нового зверя сменяют друг друга всё быстрее
    const flip = t > .9 && Math.sin(Math.pow(t, 2.6) * 3) > 0, [im, w, h] = one(flip ? S.stage : EV.from, t > .5), j = t * 3; sprite(im, W / 2 + rand(-j, j), cy, w, h); if (t <= .5) sprite(WHITE['s' + (EV.from + 1)], W / 2, cy, w, h, 1, 1, 0, t * 2); return; }
  const k = t - 2.5; C.save(); C.translate(W / 2, H * .42); C.rotate(k * .25); C.fillStyle = 'rgba(110,225,255,.16)'; for (let i = 0; i < 12; i++) { C.rotate(Math.PI / 6); C.beginPath(); C.moveTo(0, 0); C.lineTo(-46, -H); C.lineTo(46, -H); C.fill(); } C.restore();
  const [im, w, h] = one(S.stage), z = 1 + Math.exp(-k * 6) * .5 * Math.cos(k * 14), br = Math.sin(now * 2) * .012; sprite(im, W / 2, cy, w, h, z - br, z + br); if (k < .5) { sprite(WHITE['s' + (S.stage + 1)], W / 2, cy, w, h, z, z, 0, 1 - k * 2); C.fillStyle = `rgba(235,252,255,${1 - k * 2})`; C.fillRect(-30, -30, W + 60, H + 60); }
}

/* ---------- 9. ОКНА, КНОПКИ, ОБНОВЛЕНИЕ ЭКРАНА ---------- */
function show(html, buttons) { const b = $('#box'); b.innerHTML = html; buttons.forEach(([t, fn, dim]) => { const e = document.createElement('button'); e.className = 'cta' + (dim ? ' dim' : ''); e.textContent = t; e.onclick = () => { SFX.tap(); $('#modal').hidden = true; fn(); }; b.append(e); }); $('#modal').hidden = false; }
function draw() { // обновить все цифры и кнопки
  $('#r-food b').textContent = short(S.food); $('#r-stone b').textContent = short(S.stone); $('#r-cr b').textContent = short(S.cr);
  const g = B.STAGES[S.stage], st = stats(); $('#who h1').textContent = g.name; $('#stars').innerHTML = icon('star').repeat(g.stars); $('#who em').textContent = `удар ${short(st.atk)}, здоровье ${short(st.hp)}`;
  $('#xp i').style.transform = `scaleX(${atCap() ? 1 : S.bite / B.BITES})`; $('#xp span').textContent = atCap() ? `Уровень ${S.level} - предел стадии` : `Уровень ${S.level}`;
  const price = Math.ceil(B.foodForLevel(S.level) / B.BITES), fd = $('#b-feed'); fd.classList.toggle('off', atCap() || S.food < price); fd.querySelector('small').innerHTML = atCap() ? 'сыт' : icon('fish') + short(price);
  $('#b-fight small').textContent = S.battle % 4 === 0 ? `бой ${S.battle} - босс` : `бой ${S.battle}`;
  const ev = $('#b-evo'); ev.hidden = S.stage >= 3; if (!ev.hidden) { const need = B.CRYSTALS_TO_EVOLVE[S.stage]; ev.classList.toggle('ok', canEvolve()); ev.innerHTML = canEvolve() ? 'Превратить!' : `Превращение: уровень ${S.level}/${B.LEVEL_CAP[S.stage]}, ${icon('crystal')} ${S.cr}/${need}`; }
  const text = { f: `ур. ${S.f} - ${B.fishRate(S.f).toFixed(1)}/с`, q: `ур. ${S.q} - ${B.stoneRate(S.q).toFixed(1)}/с`, a: `ур. ${S.a} - +${S.a * 12}%` };
  document.querySelectorAll('[data-up]').forEach(e => { const k = e.dataset.up, max = k !== 'a' && S[k] >= B.CAMP_MAX; e.querySelector('em').textContent = text[k]; e.querySelector('small').innerHTML = max ? 'предел' : icon('stone') + short(cost[k]()); e.classList.toggle('can', !max && S.stone >= cost[k]()); });
  const q = QUESTS[S.quest], qe = $('#quest'); qe.hidden = !q; if (q) { const ok = q[1](), [k, n] = Object.entries(q[2])[0]; qe.classList.toggle('ok', ok); qe.firstElementChild.textContent = q[0]; qe.lastElementChild.textContent = ok ? 'Забрать' : `+${n} ${k === 'food' ? 'рыбы' : 'камня'}`; }
}
function hud() { // то, что меняется каждый кадр
  if (mode === 'camp') { const k = joyLeft > 0 ? B.JOY_BONUS : 1; for (const [id, v, m] of [['food', S.bkF, B.fishRate(S.f) * B.BASKET_SECONDS * k], ['stone', S.bkS, B.stoneRate(S.q) * B.BASKET_SECONDS * k]]) { const e = $('#bk-' + id); e.querySelector('.p').style.strokeDashoffset = 176 * (1 - Math.min(1, v / m)); e.querySelector('b').textContent = short(v); e.classList.toggle('full', v >= m * .98); } $('#joy').classList.toggle('on', joyLeft > 0); }
  else if (F && mode === 'fight') { $('#hp1 i').style.transform = `scaleX(${Math.max(0, F.hp / F.max)})`; $('#hp1 span').textContent = short(Math.ceil(F.hp)); $('#hp2 i').style.transform = `scaleX(${F.e.hp / F.e.max})`; $('#hp2 span').textContent = short(Math.ceil(F.e.hp));
    $('#b-shield .cd').style.transform = `scaleY(${F.cd / B.SHIELD_COOLDOWN})`; $('#b-ult .fill').style.transform = `scaleY(${F.charge / B.ULT_CHARGE})`; $('#b-ult').classList.toggle('ok', F.charge >= B.ULT_CHARGE); }
}
function book() {
  show(`<h2>Коллекция</h2><h3>Черепаха - стадии роста</h3><div class="cards">${B.STAGES.map((g, i) => `<div class="${i > S.stage ? 'no' : ''}"><img src="img/s${i + 1}.webp" alt="">${i > S.stage ? '?' : g.name}</div>`).join('')}</div>
    <h3>Другие звери</h3><div class="cards" style="grid-template-columns:repeat(3,1fr);margin-bottom:18px">${'<div>' .concat(icon('lock'), 'Скоро</div>').repeat(3)}</div>`, [['Закрыть', () => {}, 1]]);
}
function settings() {
  show(`<h2>Настройки</h2><p>Время в игре: ${clock(S.played)}. Поражений: ${S.losses}.</p>`, [[S.sound ? 'Выключить звук' : 'Включить звук', () => { S.sound = !S.sound; save(); }], ['Начать заново', () => show('<h2>Начать заново?</h2><p>Черепаха снова станет малышом, весь прогресс сотрётся.</p>', [['Нет, вернуться', () => {}], ['Да, стереть', () => { S = Object.assign(fresh(), { sound: S.sound }); joy = joyLeft = 0; save(); draw(); layout(); }, 1]]), 1], ['Закрыть', () => {}, 1]]);
}
function bind() {
  $('#bk-food').onclick = () => collect('food'); $('#bk-stone').onclick = () => collect('stone'); $('#quest').onclick = questTap;
  $('#b-fight').onclick = () => { if (mode === 'camp') { SFX.tap(); startFight(); } }; $('#b-evo').onclick = evolve; $('#evo-text button').onclick = evoDone;
  $('#b-book').onclick = () => { if (mode === 'camp') book(); }; $('#b-set').onclick = () => { if (mode === 'camp') settings(); };
  document.querySelectorAll('[data-up]').forEach(e => e.onclick = () => upgrade(e.dataset.up));
  $('#b-shield').onpointerdown = shieldUp; $('#b-ult').onpointerdown = ult; $('#b-flee').onclick = () => { if (mode === 'fight' && !F.over) toCamp(); };
  // кормление: нажал - укус, держишь - ест подряд
  let hold = 0; const stop = () => { clearInterval(hold); hold = 0; }; $('#b-feed').onpointerdown = () => { stop(); if (feed()) hold = setInterval(() => { if (!feed()) stop(); }, 190); };
  for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, stop);
  cv.onpointerdown = e => { if (mode !== 'camp') return; const r = cv.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y, b = spriteBox(S.stage, SIZE_CAMP[S.stage]); if (Math.abs(x - W / 2) < b.w / 2 && y > ground - b.h && y < ground + 10) pet(); };
  addEventListener('resize', resize); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); document.addEventListener('gesturestart', e => e.preventDefault());
}
let last = 0, uiT = 0, saveT = 0;
function step(dt) {
  now += dt; if (mode === 'camp' || mode === 'fight') campTick(dt);
  if (mode === 'fight') { fightTick(dt); if (tipT > 0 && (tipT -= dt) <= 0) $('#tip').textContent = '';
    for (const s of shots) { s.t += dt * 3.2; s.x = s.x0 + (s.x1 - s.x0) * s.t; s.y = s.y0 + (s.y1 - s.y0) * s.t - Math.sin(Math.min(1, s.t) * Math.PI) * 34; if (s.t >= 1 && mode === 'fight') hitEnemy(s.dmg); } shots = shots.filter(s => s.t < 1); }
  if (mode === 'evo') evoTick(dt);
}
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; step(dt); paint(dt); hud(); uiT += dt; saveT += dt; if (uiT > .4) { uiT = 0; if (mode === 'camp') draw(); } if (saveT > 5) { saveT = 0; save(); } requestAnimationFrame(frame);
}
loadAll().then(() => { bind(); draw(); resize(); if (document.fonts) document.fonts.ready.then(layout); $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 450); requestAnimationFrame(frame); })
  .catch(n => { $('#load').textContent = 'Не загрузилась картинка: ' + n + '. Обнови страницу.'; });
