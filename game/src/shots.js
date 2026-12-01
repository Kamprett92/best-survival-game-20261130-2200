// The screenshot scenes behind ?shot=cover|day|build|night. Each one plays the real
// rules forward from a fresh world with a simple autopilot — walk to the nearest
// node, gather it, craft when the pack allows, eat when hungry, swing at wolves —
// so every frame is what a short game really looks like, and the same seed always
// gives the same frame.
import { EVENT_OVER, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { DAY, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** The nearest active node of any kind, and how far away it is. */
function nearestResource(world) {
  const player = world.state.player;
  let best = null;
  let bestDistance = Infinity;
  for (const node of world.state.nodes) {
    if (!node.active) continue;
    const distance = Math.hypot(node.x - player.x, node.y - player.y);
    if (distance < bestDistance) {
      best = node;
      bestDistance = distance;
    }
  }
  return { node: best, distance: bestDistance };
}

/** The nearest wolf, and how far away it is. */
function nearestWolf(world) {
  const player = world.state.player;
  let best = null;
  let bestDistance = Infinity;
  for (const wolf of world.wolves()) {
    const distance = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (distance < bestDistance) {
      best = wolf;
      bestDistance = distance;
    }
  }
  return { wolf: best, distance: bestDistance };
}

/**
 * One autopilot decision: where to walk and what to do. Berries first when hungry,
 * then the nearest node; craft a fire as soon as the pack allows, a shelter after
 * that; swing the axe at any wolf that gets close. At night it stays by the fire,
 * and once the pack is stocked it stops gathering and rests instead of hoarding.
 */
function autopilot(world) {
  const state = world.state;
  const player = state.player;
  const act = { gather: false, click: null, eat: false, build: null };

  if (player.hunger < 45 && player.berries > 0) act.eat = true;

  const wolf = nearestWolf(world);
  if (wolf.wolf && wolf.distance < 100) {
    act.click = { x: wolf.wolf.x, y: wolf.wolf.y };
    return { move: { x: 0, y: 0 }, act };
  }

  if (world.canAfford({ wood: 5, stone: 3 }) && state.campfires.length === 0) {
    act.build = 'campfire';
    return { move: { x: 0, y: 0 }, act };
  }
  if (world.canAfford({ wood: 8, stone: 4 }) && state.shelters.length === 0) {
    // Raise the shelter by the fire, not wherever the trail happened to end:
    // the two belong together, and the night shot wants them in one frame.
    if (state.campfires.length > 0) {
      const fire = state.campfires[0];
      const dx = fire.x - player.x;
      const dy = fire.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > 160) return { move: { x: dx / distance, y: dy / distance }, act };
    }
    act.build = 'shelter';
    return { move: { x: 0, y: 0 }, act };
  }

  // Night: walk to the fire and stay in its light.
  if (world.isNight() && state.campfires.length > 0) {
    const fire = state.campfires[0];
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > 80) return { move: { x: dx / distance, y: dy / distance }, act };
    return { move: { x: 0, y: 0 }, act };
  }

  // Stocked: a full pack is enough — rest by the shelter instead of hoarding.
  const stocked = player.wood >= 25 && player.stone >= 15 && player.berries >= 12;
  if (stocked) {
    if (state.shelters.length > 0) {
      const shelter = state.shelters[0];
      const dx = shelter.x - player.x;
      const dy = shelter.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > 70) return { move: { x: dx / distance, y: dy / distance }, act };
    }
    return { move: { x: 0, y: 0 }, act };
  }

  const target = nearestResource(world);
  if (!target.node) return { move: { x: 0, y: 0 }, act };
  const dx = target.node.x - player.x;
  const dy = target.node.y - player.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (target.distance < 70) {
    act.gather = true;
    // Step back a little while chopping so the swing reads on screen.
    return { move: { x: -dx / distance * 0.2, y: -dy / distance * 0.2 }, act };
  }
  return { move: { x: dx / distance, y: dy / distance }, act };
}

/** Run the world forward for `seconds` of autopilot play, or until it ends. */
function playFor(world, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const decision = autopilot(world);
    const events = world.step(SAMPLE, decision.move, decision.act, false);
    if (events & EVENT_OVER) break;
  }
}

/** Run the world forward until the clock reaches `progress` of the current day. */
function playUntil(world, progress, limitSeconds) {
  const steps = Math.round(limitSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.dayProgress() >= progress) break;
    const decision = autopilot(world);
    const events = world.step(SAMPLE, decision.move, decision.act, false);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - cover: night on day 1, fire lit, shelter up, a wolf circling, pack full.
 * - day: mid-morning, mid-chop on a tree, berries in the pack.
 * - build: the moment the shelter goes up, in golden afternoon light.
 * - night: deep night, a wolf closing in while the fire holds it back.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    playFor(world, 16);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    // Catch the shelter the moment it goes up: play until one stands, then stop.
    for (let i = 0; i < 120 && world.state.shelters.length === 0; i += 1) playFor(world, 1);
    playFor(world, 0.5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    playUntil(world, 0.82, DAY.lengthSeconds);
    playFor(world, 8);
    // The night shot must show the threat: if the pack has not arrived, call one in.
    if (world.wolves().length === 0) world.wolvesSpawn(world.state.day, world.state.player);
    // Let a freshly called wolf close in, so the threat is on screen, not at the edge.
    playFor(world, 5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'cover') {
    playUntil(world, 0.72, DAY.lengthSeconds);
    playFor(world, 3);
    // Make sure the cover shows the whole game: a wolf close by, the fire lit.
    const state = world.state;
    if (state.campfires.length === 0 && state.player.wood >= 5 && state.player.stone >= 3) world.build('campfire');
    if (state.shelters.length === 0 && state.player.wood >= 8 && state.player.stone >= 4) world.build('shelter');
    if (world.wolves().length === 0) world.wolvesSpawn(state.day, state.player);
    // Let a freshly called wolf close in, so the threat is on screen, not at the edge.
    playFor(world, 4);
    return { screen: SCREEN_PLAY };
  }
  // Anything else is the title screen, five seconds into the attract backdrop.
  for (let i = 0; i < 5 / SAMPLE; i += 1) world.step(SAMPLE, { x: 0, y: 0 }, null, true);
  return { screen: SCREEN_TITLE };
}
