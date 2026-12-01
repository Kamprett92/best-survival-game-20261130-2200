// The renderer: paints the clearing, the survivor, the wolves and the firelight on
// one canvas, then the title, pause and game-over screens over it. The view is a
// fixed 1280x720 logical area; the canvas scales it to the window.
import { FONT, PALETTE, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

/** Ground colour by the hour: green day, amber dusk, deep night green. */
function groundColor(world) {
  const dark = world.darkness();
  if (dark <= 0) return PALETTE.groundDay;
  if (dark < 0.6) return mixColor(PALETTE.groundDay, PALETTE.groundDusk, dark / 0.6);
  return mixColor(PALETTE.groundDusk, PALETTE.groundNight, (dark - 0.6) / 0.4);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || VIEW.width;
    const height = canvas.clientHeight || VIEW.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  /** The camera: centred on the survivor, clamped to the clearing's edges. */
  function cameraFor(player) {
    const x = Math.max(VIEW.width / 2, Math.min(WORLD.width - VIEW.width / 2, player.x));
    const y = Math.max(VIEW.height / 2, Math.min(WORLD.height - VIEW.height / 2, player.y));
    return { x: x - VIEW.width / 2, y: y - VIEW.height / 2 };
  }

  function drawGround(ctx2, camera, world) {
    ctx2.fillStyle = groundColor(world);
    ctx2.fillRect(camera.x, camera.y, VIEW.width, VIEW.height);
    // A quiet checker of grass tones, so the ground reads as meadow, not flat paint.
    const tile = 128;
    const startX = Math.floor(camera.x / tile) * tile;
    const startY = Math.floor(camera.y / tile) * tile;
    for (let x = startX; x < camera.x + VIEW.width + tile; x += tile) {
      for (let y = startY; y < camera.y + VIEW.height + tile; y += tile) {
        const light = ((x / tile + y / tile) % 2 + 2) % 2 === 0;
        ctx2.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
        ctx2.fillRect(x, y, tile, tile);
      }
    }
    // Grass tufts and flowers, drawn as small strokes in the same palette.
    for (const tuft of world.state.decor) {
      if (tuft.x < camera.x - 20 || tuft.x > camera.x + VIEW.width + 20 || tuft.y < camera.y - 20 || tuft.y > camera.y + VIEW.height + 20) continue;
      if (tuft.kind === 'grass') {
        ctx2.strokeStyle = 'rgba(30, 70, 25, 0.5)';
        ctx2.lineWidth = 1.5;
        ctx2.beginPath();
        ctx2.moveTo(tuft.x - tuft.size / 2, tuft.y);
        ctx2.lineTo(tuft.x - tuft.size / 4, tuft.y - tuft.size);
        ctx2.moveTo(tuft.x + tuft.size / 2, tuft.y);
        ctx2.lineTo(tuft.x + tuft.size / 4, tuft.y - tuft.size);
        ctx2.moveTo(tuft.x, tuft.y);
        ctx2.lineTo(tuft.x, tuft.y - tuft.size - 2);
        ctx2.stroke();
      } else {
        const colours = ['#e8e06a', '#e89ac0', '#f4f4f4'];
        ctx2.fillStyle = colours[tuft.hue % 3];
        ctx2.beginPath();
        ctx2.arc(tuft.x, tuft.y, tuft.size / 2, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
  }

  function drawNode(ctx2, node, time) {
    if (!node.active) return;
    const sway = Math.sin(time * 1.2 + node.sway) * 2;
    if (node.kind === 'tree') {
      ctx2.fillStyle = PALETTE.treeTrunk;
      ctx2.fillRect(node.x - 5, node.y - 6, 10, 26);
      ctx2.fillStyle = PALETTE.treeTop;
      ctx2.beginPath();
      ctx2.moveTo(node.x - 26 + sway, node.y - 2);
      ctx2.lineTo(node.x + sway, node.y - 62);
      ctx2.lineTo(node.x + 26 + sway, node.y - 2);
      ctx2.closePath();
      ctx2.fill();
      ctx2.fillStyle = PALETTE.treeTopLight;
      ctx2.beginPath();
      ctx2.moveTo(node.x - 19 + sway, node.y - 22);
      ctx2.lineTo(node.x + sway, node.y - 62);
      ctx2.lineTo(node.x + 19 + sway, node.y - 22);
      ctx2.closePath();
      ctx2.fill();
      if (node.hits > 0) {
        ctx2.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx2.lineWidth = 2;
        ctx2.beginPath();
        ctx2.moveTo(node.x - 8, node.y - 2 + node.hits * 4);
        ctx2.lineTo(node.x + 8, node.y + 6 + node.hits * 4);
        ctx2.stroke();
      }
    } else if (node.kind === 'rock') {
      ctx2.fillStyle = PALETTE.rockDark;
      ctx2.beginPath();
      ctx2.moveTo(node.x - 24, node.y + 8);
      ctx2.lineTo(node.x - 16, node.y - 16);
      ctx2.lineTo(node.x + 8, node.y - 20);
      ctx2.lineTo(node.x + 24, node.y + 2);
      ctx2.lineTo(node.x + 14, node.y + 12);
      ctx2.lineTo(node.x - 14, node.y + 12);
      ctx2.closePath();
      ctx2.fill();
      ctx2.fillStyle = PALETTE.rock;
      ctx2.beginPath();
      ctx2.moveTo(node.x - 16, node.y - 12);
      ctx2.lineTo(node.x + 6, node.y - 16);
      ctx2.lineTo(node.x + 18, node.y + 0);
      ctx2.lineTo(node.x + 10, node.y + 8);
      ctx2.lineTo(node.x - 12, node.y + 8);
      ctx2.closePath();
      ctx2.fill();
      if (node.hits > 0) {
        ctx2.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx2.lineWidth = 2;
        ctx2.beginPath();
        ctx2.moveTo(node.x - 10, node.y - 10);
        ctx2.lineTo(node.x + 10, node.y + 4);
        ctx2.stroke();
      }
    } else {
      ctx2.fillStyle = PALETTE.berryBush;
      ctx2.beginPath();
      ctx2.arc(node.x - 12, node.y, 14, 0, Math.PI * 2);
      ctx2.arc(node.x + 12, node.y, 14, 0, Math.PI * 2);
      ctx2.arc(node.x, node.y - 10, 15, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = PALETTE.berry;
      for (const [bx, by] of [[-12, -4], [10, -12], [14, 2], [-2, -14], [0, 6]]) {
        ctx2.beginPath();
        ctx2.arc(node.x + bx, node.y + by, 3.5, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
  }

  function drawCampfire(ctx2, fire) {
    const flicker = 1 + Math.sin(fire.flame * 9) * 0.12 + Math.sin(fire.flame * 23) * 0.06;
    // A warm glow on the ground first, so the fire lights the grass around it.
    const glow = ctx2.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, 130 * flicker);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.4)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx2.fillStyle = glow;
    ctx2.beginPath();
    ctx2.arc(fire.x, fire.y, 130 * flicker, 0, Math.PI * 2);
    ctx2.fill();
    // Stone ring and crossed logs.
    ctx2.fillStyle = PALETTE.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx2.beginPath();
      ctx2.arc(fire.x + Math.cos(a) * 22, fire.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.strokeStyle = PALETTE.treeTrunk;
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 12, fire.y + 4);
    ctx2.lineTo(fire.x + 12, fire.y - 4);
    ctx2.moveTo(fire.x + 12, fire.y + 4);
    ctx2.lineTo(fire.x - 12, fire.y - 4);
    ctx2.stroke();
    // The flame: three stacked tongues that dance with the fire's clock.
    const flameHeight = 34 * flicker;
    ctx2.fillStyle = PALETTE.fireOuter;
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 12, fire.y + 2);
    ctx2.quadraticCurveTo(fire.x - 10, fire.y - flameHeight * 0.7, fire.x, fire.y - flameHeight);
    ctx2.quadraticCurveTo(fire.x + 10, fire.y - flameHeight * 0.7, fire.x + 12, fire.y + 2);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fireMid;
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 8, fire.y + 2);
    ctx2.quadraticCurveTo(fire.x - 6, fire.y - flameHeight * 0.5, fire.x, fire.y - flameHeight * 0.7);
    ctx2.quadraticCurveTo(fire.x + 6, fire.y - flameHeight * 0.5, fire.x + 8, fire.y + 2);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fireCore;
    ctx2.beginPath();
    ctx2.arc(fire.x, fire.y - 2, 5 * flicker, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawShelter(ctx2, shelter) {
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(shelter.x, shelter.y + 16, 52, 12, 0, 0, Math.PI * 2);
    ctx2.fill();
    // A lean-to: crossed poles and a hide roof, with a bedroll inside.
    ctx2.strokeStyle = PALETTE.shelterWood;
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(shelter.x - 40, shelter.y + 12);
    ctx2.lineTo(shelter.x - 8, shelter.y - 34);
    ctx2.moveTo(shelter.x + 40, shelter.y + 12);
    ctx2.lineTo(shelter.x + 8, shelter.y - 34);
    ctx2.stroke();
    ctx2.fillStyle = PALETTE.shelterCloth;
    ctx2.beginPath();
    ctx2.moveTo(shelter.x - 46, shelter.y + 12);
    ctx2.lineTo(shelter.x, shelter.y - 42);
    ctx2.lineTo(shelter.x + 46, shelter.y + 12);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.moveTo(shelter.x - 30, shelter.y + 12);
    ctx2.lineTo(shelter.x, shelter.y - 26);
    ctx2.lineTo(shelter.x + 30, shelter.y + 12);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#7a5a8a';
    ctx2.fillRect(shelter.x - 18, shelter.y + 4, 36, 8);
  }

  function drawWolf(ctx2, wolf, night) {
    const bob = Math.sin(wolf.phase) * 2;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(wolf.x, wolf.y + 12, 18, 6, 0, 0, Math.PI * 2);
    ctx2.fill();
    // A pale coat at night, so the wolf still reads against the dark ground.
    ctx2.fillStyle = night ? '#a8adb8' : (wolf.state === 'flee' ? '#9aa0ab' : PALETTE.wolf);
    ctx2.beginPath();
    ctx2.ellipse(wolf.x, wolf.y + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Head, ears and snout, facing left or right by which way it runs.
    const face = wolf.state === 'flee' ? -1 : 1;
    ctx2.beginPath();
    ctx2.arc(wolf.x + 16 * face, wolf.y - 6 + bob, 9, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.wolfDark;
    ctx2.beginPath();
    ctx2.moveTo(wolf.x + 10 * face, wolf.y - 12 + bob);
    ctx2.lineTo(wolf.x + 13 * face, wolf.y - 20 + bob);
    ctx2.lineTo(wolf.x + 17 * face, wolf.y - 12 + bob);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.wolfDark;
    ctx2.beginPath();
    ctx2.moveTo(wolf.x + 24 * face, wolf.y - 4 + bob);
    ctx2.lineTo(wolf.x + 30 * face, wolf.y - 1 + bob);
    ctx2.lineTo(wolf.x + 24 * face, wolf.y + 2 + bob);
    ctx2.closePath();
    ctx2.fill();
    // Tail, raised when it hunts.
    ctx2.strokeStyle = PALETTE.wolfDark;
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(wolf.x - 18, wolf.y + bob);
    ctx2.quadraticCurveTo(wolf.x - 30, wolf.y - 6 + bob, wolf.x - 26, wolf.y - 14 + bob);
    ctx2.stroke();
    // Eyes: pale by day, glowing red by night, so the threat reads in the dark.
    ctx2.fillStyle = night ? '#ff3b30' : '#ffd23e';
    ctx2.beginPath();
    ctx2.arc(wolf.x + 18 * face, wolf.y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawPlayer(ctx2, player, time) {
    const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(time * 2) * 1;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(player.x, player.y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx2.fill();
    const flash = player.hurtFlash > 0 && Math.floor(time * 12) % 2 === 0;
    // Body: a warm coat, a backpack, and a green hood.
    ctx2.fillStyle = flash ? '#ff5a4a' : PALETTE.player;
    ctx2.beginPath();
    ctx2.arc(player.x, player.y - bob, 15, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = flash ? '#ff5a4a' : PALETTE.playerDark;
    ctx2.beginPath();
    ctx2.arc(player.x - 12 * player.facing, player.y - 2 - bob, 7, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#3f7a3a';
    ctx2.beginPath();
    ctx2.arc(player.x, player.y - 6 - bob, 10, Math.PI, 0);
    ctx2.fill();
    ctx2.fillRect(player.x - 10, player.y - 8 - bob, 20, 3);
    // Face: two eyes looking the way the survivor walks.
    ctx2.fillStyle = '#22201c';
    ctx2.beginPath();
    ctx2.arc(player.x + 3 * player.facing, player.y - 2 - bob, 1.8, 0, Math.PI * 2);
    ctx2.arc(player.x + 8 * player.facing, player.y - 2 - bob, 1.8, 0, Math.PI * 2);
    ctx2.fill();
    // The axe, swung out while a chop or a strike is in flight.
    if (player.swing > 0) {
      const swingAngle = -0.9 + (1 - player.swing / 0.45) * 1.8;
      const handX = player.x + 14 * player.facing;
      const handY = player.y - 4 - bob;
      const tipX = handX + Math.cos(swingAngle * player.facing) * 26 * player.facing;
      const tipY = handY + Math.sin(swingAngle) * 26;
      ctx2.strokeStyle = '#8a5a33';
      ctx2.lineWidth = 4;
      ctx2.beginPath();
      ctx2.moveTo(handX, handY);
      ctx2.lineTo(tipX, tipY);
      ctx2.stroke();
      ctx2.fillStyle = '#c9c9cf';
      ctx2.beginPath();
      ctx2.arc(tipX, tipY, 6, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  /** The night itself: a dark wash with holes of light around fires and the survivor. */
  function drawDarkness(ctx2, world, camera) {
    const dark = world.darkness();
    if (dark <= 0.01) return;
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = `rgba(7, 11, 26, ${0.62 * dark})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius) {
      const gradient = lightCtx.createRadialGradient(x, y, 10, x, y, radius);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.6, 'rgba(255,255,255,0.75)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    const player = world.state.player;
    for (const fire of world.state.campfires) hole(fire.x - camera.x, fire.y - camera.y, 220);
    hole(player.x - camera.x, player.y - camera.y, 150);
    ctx2.drawImage(lightCanvas, 0, 0);
  }

  function drawScreen(ctx2, world, screen, best) {
    const state = world.state;
    ctx2.save();
    ctx2.fillStyle = 'rgba(6, 10, 8, 0.72)';
    ctx2.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx2.textAlign = 'center';
    if (screen === SCREEN_TITLE) {
      ctx2.fillStyle = '#ffd23e';
      ctx2.font = `900 84px ${FONT}`;
      ctx2.fillText('EMBERWILD', VIEW.width / 2, 190);
      ctx2.fillStyle = PALETTE.text;
      ctx2.font = `600 24px ${FONT}`;
      ctx2.fillText('Survive the Hollow — gather, build, outlast the night', VIEW.width / 2, 236);
      ctx2.font = `17px ${FONT}`;
      ctx2.fillStyle = PALETTE.muted;
      ctx2.fillText('WASD / arrows to walk · Click trees, rocks and bushes to gather', VIEW.width / 2, 320);
      ctx2.fillText('1 builds a campfire · 2 builds a shelter · E eats a berry · F gathers near', VIEW.width / 2, 348);
      ctx2.fillText('Wolves hunt after dark — keep a fire lit, or swing your axe', VIEW.width / 2, 376);
      ctx2.fillStyle = '#ffd23e';
      ctx2.font = `700 26px ${FONT}`;
      const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
      ctx2.globalAlpha = pulse;
      ctx2.fillText('Click or press Space to start', VIEW.width / 2, 448);
      ctx2.globalAlpha = 1;
      if (best > 0) {
        ctx2.fillStyle = PALETTE.muted;
        ctx2.font = `16px ${FONT}`;
        ctx2.fillText(`Best survival: ${best} day${best === 1 ? '' : 's'}`, VIEW.width / 2, 492);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx2.fillStyle = PALETTE.text;
      ctx2.font = `900 56px ${FONT}`;
      ctx2.fillText('PAUSED', VIEW.width / 2, 330);
      ctx2.font = `18px ${FONT}`;
      ctx2.fillStyle = PALETTE.muted;
      ctx2.fillText('Press P or Space to keep surviving', VIEW.width / 2, 380);
    } else if (screen === SCREEN_OVER) {
      ctx2.fillStyle = PALETTE.danger;
      ctx2.font = `900 64px ${FONT}`;
      ctx2.fillText('THE WILD TOOK YOU', VIEW.width / 2, 260);
      ctx2.fillStyle = PALETTE.text;
      ctx2.font = `600 24px ${FONT}`;
      ctx2.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} — ${state.gathered} things gathered, ${state.built} built, ${state.wolvesSlain} wolves driven off`, VIEW.width / 2, 320);
      if (state.day > best) {
        ctx2.fillStyle = '#ffd23e';
        ctx2.font = `700 20px ${FONT}`;
        ctx2.fillText('A new best survival!', VIEW.width / 2, 360);
      }
      ctx2.fillStyle = PALETTE.muted;
      ctx2.font = `18px ${FONT}`;
      ctx2.fillText('Click or press Space to try again', VIEW.width / 2, 420);
    }
    ctx2.restore();
  }

  /** A red edge marker for each wolf outside the view, so the threat is never a surprise. */
  function drawWolfMarkers(ctx2, world, camera) {
    if (!world.isNight() && !world.isDusk()) return;
    for (const wolf of world.wolves()) {
      const sx = wolf.x - camera.x;
      const sy = wolf.y - camera.y;
      if (sx >= 0 && sx <= VIEW.width && sy >= 0 && sy <= VIEW.height) continue;
      const edgeX = Math.max(24, Math.min(VIEW.width - 24, sx));
      const edgeY = Math.max(48, Math.min(VIEW.height - 24, sy));
      const angle = Math.atan2(sy - edgeY, sx - edgeX);
      ctx2.save();
      ctx2.translate(edgeX, edgeY);
      ctx2.rotate(angle);
      ctx2.fillStyle = '#ff3b30';
      ctx2.beginPath();
      ctx2.moveTo(12, 0);
      ctx2.lineTo(-8, -9);
      ctx2.lineTo(-8, 9);
      ctx2.closePath();
      ctx2.fill();
      ctx2.restore();
      ctx2.fillStyle = '#ff3b30';
      ctx2.font = `700 13px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.fillText('!', edgeX, edgeY - 14);
      ctx2.textAlign = 'left';
    }
  }

  /**
   * Paint one frame. `hover` is the mouse's world position, so the nearest
   * gatherable node gets a highlight ring when it is in reach. The world is
   * painted under a camera transform (world minus camera, scaled to the view);
   * the darkness, the wolf markers and the screens are painted under the plain
   * view transform, which is left set so the HUD (drawn after this call) lands
   * in screen coordinates.
   */
  function draw(world, screen, best, hover) {
    const state = world.state;
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const offsetX = (canvas.width - VIEW.width * scale) / 2;
    const offsetY = (canvas.height - VIEW.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0f0c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const camera = cameraFor(state.player);
    ctx.setTransform(scale, 0, 0, scale, offsetX - camera.x * scale, offsetY - camera.y * scale);
    drawGround(ctx, camera, world);

    // Draw order: shelters and fires under the nodes, then the wolves, then the
    // survivor on top, so the eye always finds the character first.
    const time = state.time;
    for (const shelter of state.shelters) drawShelter(ctx, shelter);
    for (const fire of state.campfires) drawCampfire(ctx, fire);
    const sorted = [...state.nodes].sort((a, b) => a.y - b.y);
    for (const node of sorted) drawNode(ctx, node, time);
    for (const wolf of world.wolves()) drawWolf(ctx, wolf, world.isNight());
    drawPlayer(ctx, state.player, time);

    // A soft ring on the node the mouse can gather right now.
    if (hover && screen === SCREEN_PLAY) {
      const node = world.nearestNode(state.player.x, state.player.y, 200);
      if (node && Math.hypot(node.x - hover.x, node.y - hover.y) < 60) {
        ctx.strokeStyle = 'rgba(255, 210, 62, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(node.x, node.y - 8, 34, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Back to screen coordinates for the night, the markers and the screens.
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawDarkness(ctx, world, camera);
    drawWolfMarkers(ctx, world, camera);
    if (screen !== SCREEN_PLAY) drawScreen(ctx, world, screen, best);
  }

  return { draw, resize };
}
