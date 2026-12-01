// The survivor: where they stand, what they carry, and the small numbers the HUD
// reads. Movement and the rules live in world.js; this file is the survivor's own
// state and the few helpers the HUD and the renderer ask about.
import { PLAYER } from './config.js';

/** The survivor's starting loadout: empty hands, a full belly, a whole heart. */
export function freshSurvivor(x, y) {
  return {
    x, y,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    wood: 0,
    stone: 0,
    berries: 0,
    facing: 1,
    walkPhase: 0,
    moving: false,
    swing: 0,
    swingTarget: null,
    hurtFlash: 0,
    dead: false,
  };
}

/** 0..1 fractions the HUD bars read directly. */
export function healthFraction(player) {
  return Math.max(0, player.health / PLAYER.maxHealth);
}

export function hungerFraction(player) {
  return Math.max(0, player.hunger / PLAYER.maxHunger);
}

/** True when the survivor is starving and the hunger bar should flash. */
export function isStarving(player) {
  return player.hunger <= 0;
}

/** True when the survivor is peckish enough that a berry is worth eating. */
export function isHungry(player) {
  return player.hunger < 50;
}

/** True when the survivor is badly hurt and the health bar should flash. */
export function isCritical(player) {
  return player.health <= 25;
}

/** The whole pack, as one line the HUD can print: "Wood 12 · Stone 6 · Berries 4". */
export function packLine(player) {
  return `Wood ${player.wood} · Stone ${player.stone} · Berries ${player.berries}`;
}
