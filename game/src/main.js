// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the wilds. ?shot=cover|day|build|night (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILT, EVENT_GATHERED, EVENT_HURT, EVENT_OVER, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { isHungry } from './player.js';
import { buttonAt, drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    // The renderer leaves its view transform set, so the HUD paints in the same
    // logical coordinates right after it.
    renderer.draw(world, scene.screen, 0, null);
    drawHud(canvas.getContext('2d'), world, '');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    const camera = cameraForWorld();
    return {
      x: camera.x + (sx - offsetX) / scale,
      y: camera.y + (sy - offsetY) / scale,
    };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function cameraForWorld() {
    const player = world.state.player;
    return {
      x: Math.max(640, Math.min(2560 - 640, player.x)) - 640,
      y: Math.max(360, Math.min(1800 - 360, player.y)) - 360,
    };
  }

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood and stone, build a fire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    announce(`The wild took you. You survived ${world.state.day} days. Best ${best}.`);
  }

  /** The hint line: the one thing the survivor should do next. */
  function hintFor() {
    const player = world.state.player;
    const state = world.state;
    if (world.isNight()) {
      if (state.campfires.length === 0) return 'Night! Build a campfire [1] or keep moving — wolves are near';
      return 'Stay near your fire — wolves will not cross its light';
    }
    if (player.hunger < 30 && player.berries > 0) return 'You are hungry — press E to eat a berry';
    if (state.campfires.length === 0) return 'Gather wood and stone, then press 1 to build a campfire before dark';
    if (state.shelters.length === 0) return 'Gather more wood and stone, then press 2 to build a shelter';
    if (isHungry(player)) return 'Pick berries from a bush — press E to eat when hungry';
    return 'Explore, gather, and be ready when night falls';
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_EAT) pendingAct.eat = true;
    if (actions & ACTION_CRAFT_FIRE) pendingAct.build = 'campfire';
    if (actions & ACTION_CRAFT_SHELTER) pendingAct.build = 'shelter';
    if (actions & ACTION_GATHER) pendingAct.gather = true;
  }

  const pendingAct = { gather: false, click: null, eat: false, build: null };

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, null, true);
      return;
    }
    const mouse = input.mouse();
    const click = input.takeClick();
    // Holding the mouse down on a nearby node keeps working it, so gathering
    // does not need a click per chop.
    if (mouse.down && screen === SCREEN_PLAY) {
      const node = world.nearestNode(world.state.player.x, world.state.player.y, PLAYER.reach);
      if (node && Math.hypot(node.x - mouse.worldX, node.y - mouse.worldY) < 70) pendingAct.gather = true;
    }
    if (click) {
      // A click on a craft button builds; anywhere else it gathers or swings.
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const offsetX = (rect.width - 1280 * scale) / 2;
      const offsetY = (rect.height - 720 * scale) / 2;
      const screenX = (click.x - cameraForWorld().x) * scale + offsetX;
      const screenY = (click.y - cameraForWorld().y) * scale + offsetY;
      const button = buttonAt(screenX, screenY);
      if (button) pendingAct.build = button;
      else pendingAct.click = click;
      audio.unlock();
    }
    const events = world.step(STEP, input.direction(), pendingAct, false);
    pendingAct.gather = false;
    pendingAct.click = null;
    pendingAct.eat = false;
    pendingAct.build = null;
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_GATHERED) {
      const node = world.state.player.swingTarget;
      if (node && node.kind === 'tree') audio.chop();
      else if (node && node.kind === 'rock') audio.chip();
      else audio.pick();
    } else if (events & EVENT_BUILT) audio.build();
    else if (events & EVENT_HURT) audio.hurt();
    else if (events & EVENT_WOLF_DOWN) audio.yelp();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const hover = screen === SCREEN_PLAY ? input.mouse() : null;
    renderer.draw(world, screen, best, hover ? { x: hover.worldX, y: hover.worldY } : null);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(canvas.getContext('2d'), world, screen === SCREEN_PLAY ? hintFor() : '');
    }
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
