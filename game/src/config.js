// Emberwild: every tuning number and colour in one place.
// The world is a fixed 2560x1800 clearing; the camera follows the survivor and the
// renderer scales the 1280x720 view to the window, so no rule depends on screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 90 s of daylight, 15 s of dusk, 45 s of night. */
export const DAY = { lengthSeconds: 150, dayEnd: 0.6, duskEnd: 0.7 };

export const PLAYER = {
  radius: 16,
  speed: 210,
  reach: 110,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second while walking the wilds. */
  hungerDrain: 0.55,
  /** Health lost per second while starving. */
  starveDamage: 2,
  /** Health regained per second beside a lit campfire. */
  fireHeal: 2.5,
  /** Health regained per second resting inside a shelter. */
  shelterHeal: 4,
  axeDamage: 1,
  axeRange: 120,
  axeCooldown: 0.45,
  /** Hunger restored by eating one berry. */
  eatAmount: 25,
};

export const GATHER = {
  treeHits: 3,
  rockHits: 3,
  bushHits: 1,
  hitSeconds: 0.45,
  woodPerTree: 3,
  stonePerRock: 2,
  berriesPerBush: 3,
  /** Seconds before a picked berry bush grows fruit again. */
  bushRegrowSeconds: 60,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  shelter: { wood: 8, stone: 4, label: 'Shelter' },
};

export const WOLF = {
  radius: 15,
  speed: 185,
  health: 3,
  biteDamage: 10,
  biteCooldown: 1.1,
  /** A wolf will not step inside a lit campfire's glow. */
  fireKeepOut: 150,
  /** A wolf will not step inside a shelter's yard. */
  shelterKeepOut: 110,
  /** Wolves melt away at dawn. */
  maxPack: 5,
  /** Chance per second that another wolf joins the hunt, once night has fallen. */
  spawnChancePerSecond: 0.5,
};

export const WORLD_GEN = {
  trees: 46,
  rocks: 26,
  bushes: 22,
  grassTufts: 320,
  flowers: 90,
  /** Nothing spawns this close to the survivor's starting clearing. */
  clearRadius: 170,
};

export const PALETTE = {
  skyDay: '#8ec9ee',
  skyDusk: '#e88a5a',
  skyNight: '#0d1526',
  groundDay: '#7fae5a',
  groundDusk: '#8a7a4e',
  groundNight: '#2c3a2e',
  grassDark: '#6d9c4c',
  grassLight: '#93c46a',
  treeTrunk: '#6b4a2f',
  treeTop: '#2f6b33',
  treeTopLight: '#4a8f3f',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#3d7a35',
  berry: '#d43d5e',
  player: '#e8b34b',
  playerDark: '#b07f2e',
  wolf: '#7d838f',
  wolfDark: '#565b66',
  fireCore: '#ffd23e',
  fireMid: '#ff7b2e',
  fireOuter: '#e83e1f',
  shelterWood: '#8a5a33',
  shelterCloth: '#c98f4e',
  panel: 'rgba(16, 22, 18, 0.78)',
  panelEdge: 'rgba(240, 230, 200, 0.35)',
  text: '#f4eedd',
  muted: '#c9c2a8',
  danger: '#ff6b5e',
  good: '#8fe388',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best survival (days) is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best-days';
