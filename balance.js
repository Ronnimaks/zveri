/* =====================================================================
   БАЛАНС ИГРЫ - все числа, от которых зависит скорость и сложность.
   Хочешь быстрее, медленнее, легче или труднее - меняй только этот файл.
   Проверка после правки: node ../проверка_баланса.js (покажет, за сколько
   минут обычный игрок дорастёт до гиганта).
   ===================================================================== */
(function (root) {
  const B = {
    // --- СТАДИИ: имя, звёзды, во сколько раз сильнее первой ---
    STAGES: [
      { name: 'Капля',  stars: 1, power: 1.0 },
      { name: 'Ручей',  stars: 3, power: 1.5 },
      { name: 'Прибой', stars: 4, power: 2.2 },
      { name: 'Цунами', stars: 5, power: 3.3 },
    ],
    LEVEL_CAP: [5, 10, 15, 30],     // до какого уровня растёт каждая стадия
    CRYSTALS_TO_EVOLVE: [3, 6, 9],  // сколько кристаллов стоит превращение

    // --- ЛАГЕРЬ: сколько в секунду и сколько секунд копится до полной корзины ---
    fishRate:  u => 1.7 * Math.pow(1.5, u - 1),
    stoneRate: u => 0.8 * Math.pow(1.5, u - 1),
    BASKET_SECONDS: 20,
    CAMP_MAX: 8,

    // --- ЦЕНЫ ---
    foodForLevel: l => Math.round(24 * Math.pow(1.3, l - 1)),     // рыбы на следующий уровень
    BITES: 4,                                                    // за сколько укусов съедает уровень
    fishCost:  u => Math.round(10 * Math.pow(1.8, u - 1)),       // камня на улучшение рыбалки
    stoneCost: u => Math.round(8 * Math.pow(1.8, u - 1)),        // камня на улучшение каменоломни
    armorCost: a => Math.round(12 * Math.pow(1.55, a)),          // камня на броню

    // --- ЛАСКА: сколько поглаживаний до радости и что она даёт ---
    PETS_TO_JOY: 8, JOY_SECONDS: 25, JOY_BONUS: 2,

    // --- СИЛА ЧЕРЕПАХИ ---
    attack: (l, s, a) => (6 + 1.5 * (l - 1)) * B.STAGES[s].power * (1 + 0.12 * a),
    health: (l, s, a) => (70 + 14 * (l - 1)) * B.STAGES[s].power * (1 + 0.12 * a),
    ATTACK_EVERY: 0.95,     // секунд между выстрелами
    ULT_CHARGE: 7,          // выстрелов до залпа
    ULT_POWER: 6,           // залп сильнее обычного выстрела во столько раз
    SHIELD_SECONDS: 0.9, SHIELD_COOLDOWN: 2.2, SHIELD_LEFT: 0.12, // сколько урона проходит сквозь щит

    // --- ВРАГИ: бой номер n, каждый четвёртый - с боссом ---
    // mercy - сколько раз подряд игрок проиграл этот бой: каждый раз враги на 10% слабее (не больше чем вдвое)
    GROWTH: 1.31, EHP: 1.15, EATK: 0.95,   // рост врагов за бой, множитель их здоровья, множитель их удара
    battle(n, mercy = 0) {
      const k = Math.pow(B.GROWTH, n - 1) * Math.max(0.5, 1 - 0.1 * mercy);
      const kinds = ['zhuk', 'cvetok', 'skorpion'];
      const mk = (kind, hp, atk) => ({ kind, hp: Math.round(hp * k * B.EHP), atk: Math.round(atk * k * B.EATK * 10) / 10 });
      const boss = n % 4 === 0;
      if (boss) return [mk(kinds[n / 4 % 3], 26, 6), mk('golem', 105, 11)];
      return [0, 1, 2].slice(0, n === 1 ? 2 : 3).map(i => mk(kinds[(n + i - 1) % 3], 24 + i * 5, 6 + i));
    },
    ENEMY_ATTACK_EVERY: 1.7,
    HEAVY_EACH: 3,          // каждый третий удар врага тяжёлый, его надо ловить щитом
    HEAVY_POWER: 4, HEAVY_WARNING: 1.0,
    reward(n) {
      const k = Math.pow(1.2, n - 1), boss = n % 4 === 0;
      return { crystals: boss ? 3 : 1, food: Math.round((boss ? 30 : 14) * k), stone: Math.round((boss ? 20 : 8) * k) };
    },
  };
  if (typeof module !== 'undefined') module.exports = B; else root.B = B;
})(typeof window !== 'undefined' ? window : globalThis);
