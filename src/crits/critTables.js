// Critical-hit rules and hit tables, from static analysis of WarGame3.exe build
// 131544 (DEUM tools/re/crit-notes.md). Names are the game's English crit tokens.

// MargeDeReussite_Critique of the shooter's experience level, Rookie..Elite.
export const VET_CRIT = [0.05, 0.07, 0.10, 0.15, 0.20];

export const MIN_HIT  = 0.05;  // MinimalHitProbability
export const MIN_CRIT = 0.01;  // MinimalCritProbability
export const ARMOR_MARGIN = 0.1;  // CritMarginForArmorReduction
export const DMG_MUL  = 1.5;   // CritDefaulDamagetMultiplier

// Effect kinds, for the tag on each row.
export const KINDS = {
  move:  'MOBILITY',
  fire:  'WEAPONS',
  acc:   'ACCURACY',
  eyes:  'VISION',
  fuel:  'FUEL',
  ammo:  'AMMO',
  dmg:   'DAMAGE',
  kill:  'KILL',
};

// One row: d10 range [lo, hi], crit name (null rolls nothing), what it does,
// how long (seconds, null for instant) and its kinds.
const row = (lo, hi, name, effect, dur, ...kinds) => ({ lo, hi, name, effect, dur, kinds });
const none = (lo, hi) => row(lo, hi, null, 'nothing', null);

const GROUND = {
  F: [
    none(1, 4),
    row(5, 5,  'Optical failure', 'identification reduced, vision limited to ~80 m', 120, 'eyes'),
    row(6, 7,  'Stabilization malfunctioning', "can't fire on the move", 120, 'fire'),
    row(8, 9,  'Firing computer reset', 'accuracy capped at 5 %', 60, 'acc'),
    row(10, 10, 'Weapons jammed', "can't fire", 60, 'fire'),
  ],
  S: [
    none(1, 3),
    row(4, 6,  'Track / transaxial hit', 'speed ×0.5, rotation ×0.5', 60, 'move'),
    row(7, 8,  'Fuel leak', 'loses 25 % fuel', 60, 'fuel'),
    row(9, 9,  'Lost track / transaxial broke', 'immobilised', 60, 'move'),
    row(10, 10, 'Ammo internal explosion', 'all ammo lost, +2 damage', null, 'ammo', 'dmg'),
  ],
  R: [
    none(1, 2),
    row(3, 5,  'Gearbox hit', 'speed ×0.25', 120, 'move'),
    row(6, 7,  'Major fuel leak', 'loses 50 % fuel', 60, 'fuel'),
    row(8, 9,  'Engine stall', 'immobilised', 120, 'move'),
    row(10, 10, 'Fuel tank explosion', 'all fuel lost, +1 damage', null, 'fuel', 'dmg'),
  ],
};

const HELO = {
  F: [
    none(1, 4),
    row(5, 6,  'Targeting system hit', 'accuracy capped at 5 % on all weapons', 60, 'acc'),
    row(7, 9,  'Ammo box hit', 'half the ammo lost', null, 'ammo'),
    row(10, 10, 'Fire control malfunctioning', "can't fire", 60, 'fire'),
  ],
  S: [
    none(1, 3),
    row(4, 6,  'Transaxial hit', 'speed ×0.5', 60, 'move'),
    row(7, 9,  'Fuel leak', 'loses 25 % fuel', 60, 'fuel'),
    row(10, 10, 'Turbine failure', 'all fuel lost, +2 damage', null, 'fuel', 'dmg'),
  ],
  R: [
    none(1, 2),
    row(3, 6,  'Collective malfunctioning', 'manoeuvrability ×0.25', 60, 'move'),
    row(7, 9,  'Tail rotor damage', 'disrupted: blocks firing', 10, 'fire'),
    row(10, 10, 'Tail rotor destroy', 'destroyed', null, 'kill'),
  ],
};

const PLANE = {
  F: [
    row(1, 3,  'Radar malfunctioning', 'identification reduced', 10, 'eyes'),
    row(4, 5,  '(unnamed)', 'vision limited to ~80 m', 10, 'eyes'),
    row(6, 7,  'Kerosene leak', 'loses 50 % fuel', 10, 'fuel'),
    row(8, 10, 'HUD failure', 'accuracy capped at 5 %', 20, 'acc'),
  ],
  S: [
    none(1, 1),
    row(2, 6,  'Kerosene leak', 'loses 50 % fuel', 10, 'fuel'),
    row(7, 9,  'Turbine failure', 'forced evacuation', null, 'kill'),
    row(10, 10, 'Critical incendiary', '+2 damage', null, 'dmg'),
  ],
  R: [
    none(1, 1),
    row(2, 4,  'Radar malfunctioning', 'identification reduced', 10, 'eyes'),
    row(5, 7,  'Kerosene leak', 'loses 50 % fuel', 10, 'fuel'),
    row(8, 9,  'Turbine failure', 'forced evacuation', null, 'kill'),
    row(10, 10, 'Critical incendiary', '+2 damage', null, 'dmg'),
  ],
};

const BOAT_MH = {
  F: [
    none(1, 3),
    row(4, 4,  'Officers injured on bridge', 'speed ×0.5', 30, 'move'),
    row(5, 5,  'Radar operator killed', 'vision limited to ~80 m', 60, 'eyes'),
    row(6, 6,  'Fire in arms room', "can't fire", 15, 'fire'),
    row(7, 7,  'Weapon operator injured', 'accuracy capped at 5 %', 30, 'acc'),
    row(8, 9,  'Water ingress', 'speed ×0.5', 15, 'move'),
    row(10, 10, 'Explosion in ammo room', '+25 damage, 25 % ammo lost', null, 'dmg', 'ammo'),
  ],
  S: [
    none(1, 2),
    row(3, 3,  'Radar antenna crippled', 'vision limited to ~80 m', 20, 'eyes'),
    row(4, 4,  'Weapon system reboot', "can't fire", 60, 'fire'),
    row(5, 5,  'Weapon officer down', 'accuracy capped at 15 %', 60, 'acc'),
    row(6, 8,  'Water ingress', 'speed ×0.5', 45, 'move'),
    row(9, 9,  'Explosion in ammo room', '+50 damage, 25 % ammo lost', null, 'dmg', 'ammo'),
    row(10, 10, 'Captain killed on bridge', 'speed ×0.1', 60, 'move'),
  ],
  R: [
    none(1, 4),
    row(5, 5,  'Panic in engine room', 'speed ×0.9', 20, 'move'),
    row(6, 9,  'Propeller hit', 'speed ×0.5', 45, 'move'),
    row(10, 10, 'Fuel tank fire', '+50 damage, all fuel lost', null, 'dmg', 'fuel'),
  ],
};

const BOAT_S = {
  F: [
    none(1, 3),
    row(4, 4,  'Officers injured on bridge', 'speed ×0.5', 60, 'move'),
    row(5, 5,  'Smoke on bridge', 'vision limited to ~80 m', 20, 'eyes'),
    row(6, 6,  'Turret crew unconscious', "can't fire", 30, 'fire'),
    row(7, 7,  'Turret crew injured', 'accuracy capped at 5 %', 30, 'acc'),
    row(8, 9,  'Small water ingress', 'speed ×0.5', 15, 'move'),
    row(10, 10, 'Ammo box explosion', '+5 damage, 25 % ammo lost', null, 'dmg', 'ammo'),
  ],
  S: [
    none(1, 2),
    row(3, 3,  'Spotter crew stunned', 'vision limited to ~80 m', 20, 'eyes'),
    row(4, 4,  'Turret crew losses', "can't fire", 10, 'fire'),
    row(5, 5,  'Weapon officer down', 'accuracy capped at 15 %', 60, 'acc'),
    row(6, 8,  'Water ingress', 'speed ×0.5', 60, 'move'),
    row(9, 9,  'Ammo box explosion', '+5 damage, 25 % ammo lost', null, 'dmg', 'ammo'),
    row(10, 10, 'Captain killed on bridge', 'speed ×0.1', 60, 'move'),
  ],
  R: [
    none(1, 4),
    row(5, 5,  'Engine stall', 'speed ×0.9', 30, 'move'),
    row(6, 9,  'Propeller hit', 'speed ×0.25', 80, 'move'),
    row(10, 10, 'Engine fire', '+5 damage, all fuel lost', null, 'dmg', 'fuel'),
  ],
};

// Target types, in picker order. table: side → rows; null for none at all.
export const TARGETS = [
  { key: 'veh',  name: 'VEHICLE',  long: 'Ground vehicle (tracked, truck, wheeled)', table: GROUND },
  { key: 'inf',  name: 'INFANTRY', long: 'Infantry: no hit table, only the damage change', table: null },
  { key: 'helo', name: 'HELO',     long: 'Helicopter', table: HELO },
  { key: 'air',  name: 'PLANE',    long: 'Aircraft', table: PLANE },
  { key: 'shipL', name: 'SHIP M/H', long: 'Boat, medium or heavy', table: BOAT_MH },
  { key: 'shipS', name: 'SHIP S',  long: 'Boat, small', table: BOAT_S },
];

export const SIDES = [
  { key: 'F', name: 'FRONT', title: 'Incoming within ±45° of the hull front' },
  { key: 'S', name: 'SIDE',  title: 'The two 90° arcs between front and rear' },
  { key: 'R', name: 'REAR',  title: 'Incoming within ±45° of the hull rear' },
  { key: 'T', name: 'TOP',   title: 'Submunitions and some indirect fire. No stock unit has a top table, so nothing is rolled' },
];

export const WEAPONS = [
  { key: 'ap',    name: 'AP',    title: 'AP weapons (KE and HEAT, damage families 5..64): the crit strips armour on the side hit' },
  { key: 'other', name: 'OTHER', title: `Small arms, HE and the rest: the crit does ×${DMG_MUL} damage` },
];

// The d10 rows for a target and side; empty when nothing is rolled.
export function rowsFor(targetKey, side) {
  const tg = TARGETS.find(x => x.key === targetKey);
  return tg?.table?.[side] ?? [];
}

// Crit chances for a final hit chance h (0..1) and veterancy index.
export function critOdds(h, vet) {
  const hit = Math.min(1, Math.max(MIN_HIT, h));
  const factor = VET_CRIT[vet];
  const raw = hit * factor;
  const fired = Math.max(raw, MIN_CRIT);
  const landed = fired / hit;
  // The margin critP − u is uniform on [0, critP]; past 0.1 the armour drops twice.
  const twoLevels = fired > ARMOR_MARGIN ? (fired - ARMOR_MARGIN) / fired : 0;
  return { hit, factor, raw, fired, landed, floored: raw < MIN_CRIT, twoLevels };
}

// Share of d10 rolls with any effect.
export const effectShare = rows => rows.filter(r => r.name).reduce((a, r) => a + (r.hi - r.lo + 1), 0) / 10;

// Terrain crits: while a vehicle moves, every TerrainCriticalEffectTimer it
// makes one check in its current terrain; on success a d10 picks the effect.
// Changing terrain restarts the countdown.
export const TERRAIN_TIMER = 5;  // seconds, ground vehicles

export const TERRAINS = [
  { key: 'df', name: 'D.FOREST', long: 'Dense forest (ForetDense)', p: 0.02 },
  { key: 'lf', name: 'L.FOREST', long: 'Light forest (ForetLegere)', p: 0.02 },
  { key: 'dh', name: 'D.HEDGE',  long: 'Dense hedged farmland (BocageLourd)', p: 0.02 },
  { key: 'mh', name: 'M.HEDGE',  long: 'Medium hedged farmland (BocageMoyen)', p: 0.01 },
  { key: 'sw', name: 'SWAMP',    long: 'Swamp (ChampFriche)', p: 0.01 },
];

export const MOVEMENTS = [
  { key: 'tracked', name: 'TRACKED', long: 'Tracked (Chenilles)', rows: [
    row(1, 5,  'Rough ground', 'fuel use ×2', 30, 'fuel'),
    none(6, 7),
    row(8, 9,  'Track in the mud', 'speed ×0.5', 15, 'move'),
    row(10, 10, 'Detracked', 'immobilised', 60, 'move'),
  ] },
  { key: 'truck', name: 'TRUCK', long: 'Truck (Roues)', rows: [
    row(1, 2,  'Rough ground', 'fuel use ×2', 60, 'fuel'),
    none(3, 3),
    row(4, 5,  'Mud', 'speed ×0.5', 30, 'move'),
    none(6, 7),
    row(8, 10, 'Stuck in the mud', 'immobilised', 60, 'move'),
  ] },
  { key: 'wheeled', name: 'WHEELED', long: 'Wheeled (ToutTerrain)', rows: [
    row(1, 4,  'Rough ground', 'fuel use ×2', 60, 'fuel'),
    none(5, 5),
    row(6, 7,  'Mud', 'speed ×0.5', 30, 'move'),
    none(8, 8),
    row(9, 10, 'Stuck in the mud', 'immobilised', 30, 'move'),
  ] },
];

// Chance that an event with chance p per check happens at least once in sec seconds of driving.
export const within = (p, sec) => 1 - (1 - p) ** Math.floor(sec / TERRAIN_TIMER);
