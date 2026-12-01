// The wilds: one seeded clearing of trees, rocks and berry bushes, the day-night
// clock, campfires and shelters the survivor builds, and the wolves that hunt at
// night. The world owns the rules; the renderer only paints what is here.
import { CRAFT, DAY, GATHER, PLAYER, STEP, WOLF, WORLD, WORLD_GEN } from './config.js';
import { pickInt, pickRange } from './random.js';
import { createWolfPack } from './creatures.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_GATHERED = 2;
export const EVENT_BUILT = 4;
export const EVENT_HURT = 8;
export const EVENT_ATE = 16;
export const EVENT_DAY = 32;
export const EVENT_WOLF_DOWN = 64;

const START = { x: WORLD.width / 2, y: WORLD.height / 2 };

/** A resource node: a tree to chop, a rock to mine, or a berry bush to pick. */
function makeNode(kind, x, y, random) {
  const node = { kind, x, y, hits: 0, active: true, regrow: 0, sway: random() * Math.PI * 2 };
  if (kind === KIND_TREE) node.maxHits = GATHER.treeHits;
  else if (kind === KIND_ROCK) node.maxHits = GATHER.rockHits;
  else node.maxHits = GATHER.bushHits;
  return node;
}

/** Scatter nodes across the clearing, keeping the starting glade open. */
function scatterNodes(random) {
  const nodes = [];
  const kinds = [];
  for (let i = 0; i < WORLD_GEN.trees; i += 1) kinds.push(KIND_TREE);
  for (let i = 0; i < WORLD_GEN.rocks; i += 1) kinds.push(KIND_ROCK);
  for (let i = 0; i < WORLD_GEN.bushes; i += 1) kinds.push(KIND_BUSH);
  for (const kind of kinds) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries += 1) {
      x = pickRange(random, 90, WORLD.width - 90);
      y = pickRange(random, 90, WORLD.height - 90);
      if (Math.hypot(x - START.x, y - START.y) > WORLD_GEN.clearRadius) break;
    }
    nodes.push(makeNode(kind, x, y, random));
  }
  return nodes;
}

/** Grass tufts and flowers: decoration only, drawn cheaply from a fixed list. */
function scatterDecor(random) {
  const decor = [];
  for (let i = 0; i < WORLD_GEN.grassTufts; i += 1) {
    decor.push({ kind: 'grass', x: pickRange(random, 30, WORLD.width - 30), y: pickRange(random, 30, WORLD.height - 30), size: pickRange(random, 5, 11) });
  }
  for (let i = 0; i < WORLD_GEN.flowers; i += 1) {
    decor.push({ kind: 'flower', x: pickRange(random, 30, WORLD.width - 30), y: pickRange(random, 30, WORLD.height - 30), size: pickRange(random, 5, 8), hue: pickInt(random, 3) });
  }
  return decor;
}

export function createWorld(random) {
  const wolves = createWolfPack(random);
  const state = {
    time: 0,
    day: 1,
    player: null,
    nodes: [],
    decor: [],
    campfires: [],
    shelters: [],
    messages: [],
    gathered: 0,
    built: 0,
    wolvesSlain: 0,
  };

  function reset() {
    state.time = 0;
    state.day = 1;
    state.nodes = scatterNodes(random);
    state.decor = scatterDecor(random);
    state.campfires = [];
    state.shelters = [];
    state.messages = [];
    state.gathered = 0;
    state.built = 0;
    state.wolvesSlain = 0;
    state.player = {
      x: START.x, y: START.y, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      wood: 0, stone: 0, berries: 0, facing: 1, walkPhase: 0, moving: false,
      swing: 0, swingTarget: null, hurtFlash: 0, dead: false,
    };
    wolves.reset();
  }

  /** 0..1 through the day: 0 is dawn, 0.6 dusk begins, 0.7 night, 1 the next dawn. */
  function dayProgress() {
    return (state.time % DAY.lengthSeconds) / DAY.lengthSeconds;
  }

  function isNight() {
    return dayProgress() >= DAY.duskEnd;
  }

  function isDusk() {
    const p = dayProgress();
    return p >= DAY.dayEnd && p < DAY.duskEnd;
  }

  /** 0 in full daylight, 1 in the deep night: drives the sky and the dark overlay. */
  function darkness() {
    const p = dayProgress();
    if (p < DAY.dayEnd) return 0;
    if (p < DAY.duskEnd) return (p - DAY.dayEnd) / (DAY.duskEnd - DAY.dayEnd) * 0.6;
    return 0.6 + 0.4 * Math.min(1, (p - DAY.duskEnd) / 0.08);
  }

  function say(text) {
    state.messages.push({ text, age: 0 });
    if (state.messages.length > 3) state.messages.shift();
  }

  /** The nearest active node within the survivor's reach of (x, y), or null. */
  function nearestNode(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const node of state.nodes) {
      if (!node.active) continue;
      const distance = Math.hypot(node.x - x, node.y - y);
      if (distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** One chop / pick at `node`: returns the EVENT_GATHERED bit when it pays out.
   * A swing takes its time (GATHER.hitSeconds), so chopping is a rhythm, not a blur. */
  function gather(node) {
    const player = state.player;
    if (player.swing > 0) return EVENT_NONE;
    player.swing = GATHER.hitSeconds;
    player.swingTarget = node;
    node.hits += 1;
    if (node.hits < node.maxHits) return EVENT_NONE;
    if (node.kind === KIND_TREE) {
      player.wood += GATHER.woodPerTree;
      say(`+${GATHER.woodPerTree} wood`);
    } else if (node.kind === KIND_ROCK) {
      player.stone += GATHER.stonePerRock;
      say(`+${GATHER.stonePerRock} stone`);
    } else {
      player.berries += GATHER.berriesPerBush;
      say(`+${GATHER.berriesPerBush} berries`);
    }
    state.gathered += 1;
    if (node.kind === KIND_BUSH) {
      node.active = false;
      node.regrow = GATHER.bushRegrowSeconds;
      node.hits = 0;
    } else {
      node.active = false;
    }
    return EVENT_GATHERED;
  }

  function canAfford(recipe) {
    return state.player.wood >= recipe.wood && state.player.stone >= recipe.stone;
  }

  /** Build a campfire or a shelter beside the survivor; returns EVENT_BUILT or 0. */
  function build(kind) {
    const recipe = kind === 'campfire' ? CRAFT.campfire : CRAFT.shelter;
    const player = state.player;
    if (!canAfford(recipe)) {
      say(`Need ${recipe.wood} wood and ${recipe.stone} stone for a ${recipe.label.toLowerCase()}`);
      return EVENT_NONE;
    }
    player.wood -= recipe.wood;
    player.stone -= recipe.stone;
    const spot = { x: player.x + 70 * player.facing, y: player.y + 46 };
    if (kind === 'campfire') {
      state.campfires.push({ ...spot, lit: true, flame: 0 });
      say('Campfire lit — wolves keep their distance');
    } else {
      state.shelters.push({ ...spot, roof: true });
      say('Shelter built — rest here to recover');
    }
    state.built += 1;
    return EVENT_BUILT;
  }

  function eatBerry() {
    const player = state.player;
    if (player.berries <= 0) {
      say('No berries — pick some from a bush');
      return EVENT_NONE;
    }
    if (player.hunger >= PLAYER.maxHunger) {
      say('Already full');
      return EVENT_NONE;
    }
    player.berries -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + PLAYER.eatAmount);
    say(`Ate a berry (+${PLAYER.eatAmount} hunger)`);
    return EVENT_ATE;
  }

  function nearFire(player) {
    for (const fire of state.campfires) {
      if (Math.hypot(fire.x - player.x, fire.y - player.y) < 120) return true;
    }
    return false;
  }

  function nearShelter(player) {
    for (const shelter of state.shelters) {
      if (Math.hypot(shelter.x - player.x, shelter.y - player.y) < 110) return true;
    }
    return false;
  }

  /**
   * Advance the world one fixed step. `move` is the normalised walk direction,
   * `act` is what the survivor does this step ({ gather, click, eat, build }).
   * `attract` keeps the title screen's backdrop alive without a player.
   */
  function step(dt, move, act, attract) {
    const player = state.player;
    let events = EVENT_NONE;
    state.time += dt;

    // Day rollover: a new dawn, a fresh count, and the wolves melt away.
    const dayNow = Math.floor(state.time / DAY.lengthSeconds) + 1;
    if (dayNow !== state.day) {
      state.day = dayNow;
      wolves.clear();
      events |= EVENT_DAY;
      say(`Day ${state.day} — you survived the night`);
    }

    for (const message of state.messages) message.age += dt;
    state.messages = state.messages.filter((m) => m.age < 4);
    for (const fire of state.campfires) fire.flame += dt;

    for (const node of state.nodes) {
      if (!node.active && node.kind === KIND_BUSH) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          node.active = true;
          node.hits = 0;
        }
      }
    }

    if (attract || !player || player.dead) {
      wolves.step(dt, state, null, false);
      return events;
    }

    // Walk, clamped to the clearing.
    player.moving = move.x !== 0 || move.y !== 0;
    if (player.moving) {
      player.x = Math.max(24, Math.min(WORLD.width - 24, player.x + move.x * PLAYER.speed * dt));
      player.y = Math.max(24, Math.min(WORLD.height - 24, player.y + move.y * PLAYER.speed * dt));
      if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
      player.walkPhase += dt * 11;
    }
    if (player.swing > 0) player.swing -= dt;
    if (player.hurtFlash > 0) player.hurtFlash -= dt;

    // Hunger drains; starving hurts; fire and shelter mend.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) player.health -= PLAYER.starveDamage * dt;
    if (nearFire(player)) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.fireHeal * dt);
    if (nearShelter(player)) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.shelterHeal * dt);

    // Gather: a click on a node, Space/F on the nearest one, or a held swing.
    if (act) {
      if (act.eat) events |= eatBerry();
      if (act.build) events |= build(act.build);
      if (act.gather) {
        const node = nearestNode(player.x, player.y, PLAYER.reach);
        if (node) events |= gather(node);
      }
      if (act.click) {
        const wolf = wolves.nearest(player.x, player.y, PLAYER.axeRange);
        if (wolf && player.swing <= 0) {
          player.swing = PLAYER.axeCooldown;
          player.swingTarget = wolf;
          if (wolves.strike(wolf, PLAYER.axeDamage)) {
            state.wolvesSlain += 1;
            events |= EVENT_WOLF_DOWN;
            say('Wolf driven off!');
          }
        } else if (!wolf) {
          const node = nearestNode(act.click.x, act.click.y, PLAYER.reach + 40);
          if (node && Math.hypot(node.x - player.x, node.y - player.y) <= PLAYER.reach + 30) {
            events |= gather(node);
          }
        }
      }
    }

    // Night brings the pack; dawn sends it home.
    if (isNight() || isDusk()) wolves.step(dt, state, player, true);
    else wolves.step(dt, state, null, false);

    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  // The wolves' bite message goes through the world's own announcer.
  state.say = say;

  reset();
  return {
    state,
    reset,
    step,
    dayProgress,
    isNight,
    isDusk,
    darkness,
    nearestNode,
    canAfford,
    build,
    eatBerry,
    nearFire,
    nearShelter,
    say,
    /** The live pack, for the renderer and the screenshot staging. */
    wolves() {
      return wolves.list;
    },
    /** Call one wolf in for a staged scene (the night would do it on its own). */
    wolvesSpawn(day, player) {
      wolves.spawn(day, player);
    },
  };
}
