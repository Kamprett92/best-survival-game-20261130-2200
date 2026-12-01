// The grey wolves: they come with the dark, circle the survivor, and bite when
// they get close. A lit campfire's glow and a shelter's yard turn them away, and
// three axe swings send one yelping back into the trees.
import { WOLF, WORLD } from './config.js';
import { chance } from './random.js';

const MAX_WOLVES = 8;

export function createWolfPack(random) {
  let wolves = [];

  function reset() {
    wolves = [];
  }

  function clear() {
    wolves = [];
  }

  /** How many wolves this night calls for: one more each day, up to five. */
  function packSize(day) {
    return Math.min(WOLF.maxPack, 1 + day);
  }

  /** Put a fresh wolf at the clearing's edge, downwind of the survivor. */
  function spawn(day, player) {
    if (wolves.length >= Math.min(packSize(day), MAX_WOLVES)) return;
    const angle = random() * Math.PI * 2;
    const distance = 620 + random() * 220;
    const x = Math.max(40, Math.min(WORLD.width - 40, player.x + Math.cos(angle) * distance));
    const y = Math.max(40, Math.min(WORLD.height - 40, player.y + Math.sin(angle) * distance));
    wolves.push({
      x, y, health: WOLF.health, biteIn: 0, phase: random() * Math.PI * 2,
      circling: random() < 0.5 ? 1 : -1, state: 'hunt', fleeIn: 0,
    });
  }

  /** The nearest wolf within `range` of (x, y), or null. */
  function nearest(x, y, range) {
    let best = null;
    let bestDistance = range;
    for (const wolf of wolves) {
      const distance = Math.hypot(wolf.x - x, wolf.y - y);
      if (distance < bestDistance) {
        best = wolf;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Land an axe hit: true when the wolf is down and flees. */
  function strike(wolf, damage) {
    wolf.health -= damage;
    wolf.fleeIn = 0.6;
    if (wolf.health <= 0) {
      wolf.state = 'flee';
      wolf.fleeIn = 2.5;
      return true;
    }
    return false;
  }

  function nearFire(state, wolf) {
    for (const fire of state.campfires) {
      if (Math.hypot(fire.x - wolf.x, fire.y - wolf.y) < WOLF.fireKeepOut) return true;
    }
    return false;
  }

  function nearShelter(state, wolf) {
    for (const shelter of state.shelters) {
      if (Math.hypot(shelter.x - wolf.x, shelter.y - wolf.y) < WOLF.shelterKeepOut) return true;
    }
    return false;
  }

  /**
   * Advance the pack one step. `night` is true once dusk falls: only then do new
   * wolves arrive. With no `player` (title screen, daylight) the pack only thins
   * out: fleeing wolves run for the trees and vanish.
   */
  function step(dt, state, player, night) {
    if (player && night) {
      if (wolves.length < packSize(state.day) && chance(random, dt * WOLF.spawnChancePerSecond)) spawn(state.day, player);
    }
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      wolf.phase += dt * 6;
      if (wolf.biteIn > 0) wolf.biteIn -= dt;
      if (wolf.fleeIn > 0) wolf.fleeIn -= dt;

      if (!player || player.dead) {
        wolf.state = 'flee';
      } else if (wolf.state === 'flee') {
        // Run from the survivor until clear of the clearing, then gone.
        const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        wolf.x += Math.cos(away) * WOLF.speed * 1.25 * dt;
        wolf.y += Math.sin(away) * WOLF.speed * 1.25 * dt;
        if (wolf.fleeIn <= 0) wolves.splice(i, 1);
        continue;
      } else if (nearFire(state, wolf) || nearShelter(state, wolf)) {
        // The fire's glow and the shelter's yard are no-wolf land: circle outside.
        wolf.state = 'circle';
      } else {
        wolf.state = 'hunt';
      }

      if (player && !player.dead && wolf.state !== 'flee') {
        const dx = player.x - wolf.x;
        const dy = player.y - wolf.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (wolf.state === 'circle') {
          // Circle the glow's edge, looking for a way in.
          const tangent = Math.atan2(dy, dx) + (Math.PI / 2) * wolf.circling;
          wolf.x += Math.cos(tangent) * WOLF.speed * 0.7 * dt;
          wolf.y += Math.sin(tangent) * WOLF.speed * 0.7 * dt;
        } else if (distance > 34) {
          wolf.x += (dx / distance) * WOLF.speed * dt;
          wolf.y += (dy / distance) * WOLF.speed * dt;
        } else if (wolf.biteIn <= 0) {
          // A bite: the survivor flashes red and loses health.
          player.health -= WOLF.biteDamage;
          player.hurtFlash = 0.5;
          wolf.biteIn = WOLF.biteCooldown;
          wolf.x -= (dx / distance) * 26;
          wolf.y -= (dy / distance) * 26;
          if (state.say) state.say('A wolf bit you! (-10 health)');
        }
        wolf.x = Math.max(30, Math.min(WORLD.width - 30, wolf.x));
        wolf.y = Math.max(30, Math.min(WORLD.height - 30, wolf.y));
      }
    }
  }

  return {
    get list() {
      return wolves;
    },
    reset,
    clear,
    spawn,
    nearest,
    strike,
    step,
  };
}
