// The HUD: health and hunger bars, the day clock, the pack, the craft buttons and
// the hint line, all drawn in the same flat art as the world. Buttons are hit-tested
// here so main.js can treat a click on one as a craft order.
import { CRAFT, FONT, PALETTE, VIEW } from './config.js';
import { healthFraction, hungerFraction, isCritical, isStarving } from './player.js';

const BAR = { x: 18, y: 16, width: 250, height: 20 };
const BUTTON = { width: 190, height: 40 };

/** The two craft buttons, in screen pixels: campfire above, shelter below. */
export function craftButtons() {
  return [
    { kind: 'campfire', x: VIEW.width - BUTTON.width - 18, y: 16, width: BUTTON.width, height: BUTTON.height },
    { kind: 'shelter', x: VIEW.width - BUTTON.width - 18, y: 16 + BUTTON.height + 8, width: BUTTON.width, height: BUTTON.height },
  ];
}

/** Which craft button (if any) holds the screen point (x, y). */
export function buttonAt(x, y) {
  for (const button of craftButtons()) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) return button.kind;
  }
  return null;
}

function drawBar(ctx, x, y, width, height, fraction, fill, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
  ctx.fillStyle = '#20241f';
  ctx.fillRect(x, y, width, height);
  const blink = flash && Math.floor(performance.now() / 300) % 2 === 0;
  ctx.fillStyle = blink ? '#ff5a4a' : fill;
  ctx.fillRect(x, y, Math.max(0, width * fraction), height);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, width + 1, height + 1);
}

function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
}

/** The day's name and a little sun or moon, for the clock line. */
export function dayLabel(day, isNight, isDusk) {
  if (isNight) return `Day ${day} · Night`;
  if (isDusk) return `Day ${day} · Dusk`;
  return `Day ${day} · Daytime`;
}

/**
 * Paint the whole HUD over the world: bars top-left, clock under them, pack and
 * craft buttons top-right, messages and the hint line at the bottom.
 */
export function drawHud(ctx, world, hint) {
  const state = world.state;
  const player = state.player;
  ctx.font = `600 15px ${FONT}`;
  ctx.textBaseline = 'middle';

  // Health and hunger, top-left, with numbers so the state is readable at a glance.
  drawBar(ctx, BAR.x, BAR.y, BAR.width, BAR.height, healthFraction(player), '#e5534b', isCritical(player));
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText(`Health ${Math.ceil(player.health)}`, BAR.x + 8, BAR.y + BAR.height / 2 + 0.5);
  drawBar(ctx, BAR.x, BAR.y + 28, BAR.width, BAR.height, hungerFraction(player), '#e8a33d', isStarving(player));
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Hunger ${Math.ceil(player.hunger)}`, BAR.x + 8, BAR.y + 28 + BAR.height / 2 + 0.5);

  // The day clock: a thin bar that fills as the day passes, labelled with the day.
  const clockY = BAR.y + 62;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(BAR.x - 2, clockY - 2, BAR.width + 4, 12);
  ctx.fillStyle = world.isNight() ? '#5a6ea8' : world.isDusk() ? '#e88a5a' : '#ffd23e';
  ctx.fillRect(BAR.x, clockY, BAR.width * world.dayProgress(), 8);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(dayLabel(state.day, world.isNight(), world.isDusk()), BAR.x, clockY + 24);

  // The pack: wood, stone and berries, top-right under the craft buttons.
  // Drawn as coloured chips, not emoji: a headless browser may have no emoji font.
  const packY = 16 + BUTTON.height * 2 + 16;
  drawPanel(ctx, VIEW.width - 208, packY, 190, 86);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Pack', VIEW.width - 196, packY + 16);
  ctx.font = `15px ${FONT}`;
  function chipRow(y, colour, label) {
    ctx.fillStyle = colour;
    ctx.fillRect(VIEW.width - 196, y - 6, 11, 11);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, VIEW.width - 179, y);
  }
  chipRow(packY + 38, '#d8b06a', `Wood  ${player.wood}`);
  chipRow(packY + 58, '#c9c9cf', `Stone  ${player.stone}`);
  chipRow(packY + 78, '#ff7d9c', `Berries  ${player.berries}`);

  // Craft buttons: lit green when affordable, dimmed when the pack is short.
  for (const button of craftButtons()) {
    const recipe = button.kind === 'campfire' ? CRAFT.campfire : CRAFT.shelter;
    const afford = world.canAfford(recipe);
    ctx.fillStyle = afford ? 'rgba(74, 143, 63, 0.9)' : 'rgba(60, 60, 60, 0.85)';
    ctx.fillRect(button.x, button.y, button.width, button.height);
    ctx.strokeStyle = afford ? '#b8e986' : PALETTE.panelEdge;
    ctx.strokeRect(button.x + 0.5, button.y + 0.5, button.width - 1, button.height - 1);
    ctx.fillStyle = afford ? '#ffffff' : PALETTE.muted;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${recipe.label}  [${button.kind === 'campfire' ? '1' : '2'}]`, button.x + button.width / 2, button.y + button.height / 2);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('Campfire 5 wood · 3 stone    Shelter 8 wood · 4 stone', VIEW.width - 18, packY + 100);
  ctx.textAlign = 'left';

  // Messages (gathered, built, warned) fade at the bottom centre.
  ctx.textAlign = 'center';
  ctx.font = `600 16px ${FONT}`;
  state.messages.forEach((message, index) => {
    const alpha = Math.max(0, 1 - message.age / 4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(message.text, VIEW.width / 2, VIEW.height - 96 + index * 22);
    ctx.globalAlpha = 1;
  });

  // The hint line: what to do next, always on screen.
  if (hint) {
    ctx.fillStyle = 'rgba(16, 22, 18, 0.72)';
    const width = ctx.measureText(hint).width + 24;
    ctx.fillRect((VIEW.width - width) / 2, VIEW.height - 40, width, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 25);
  }
  ctx.textAlign = 'left';
}
