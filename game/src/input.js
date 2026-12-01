// Keyboard and mouse input: WASD or arrows to walk, mouse to gather and fight,
// number keys and HUD buttons to craft, E to eat, Space to gather the nearest thing.
// The canvas reports clicks in world coordinates so the world can act on them.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_CRAFT_FIRE = 8;
export const ACTION_CRAFT_SHELTER = 16;
export const ACTION_GATHER = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Attach listeners to `canvas` and return the live input state. `toWorld` converts a
 * pointer event's client position into world coordinates (the renderer owns the camera).
 */
export function createInput(canvas, toWorld) {
  const held = new Set();
  let queuedActions = 0;
  let mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };
  let clicked = null;

  function keyAction(code) {
    if (code === 'Space' || code === 'Enter') return ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
    if (code === 'KeyE') return ACTION_EAT;
    if (code === 'Digit1') return ACTION_CRAFT_FIRE;
    if (code === 'Digit2') return ACTION_CRAFT_SHELTER;
    if (code === 'KeyF') return ACTION_GATHER;
    return 0;
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    queuedActions |= keyAction(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const view = toWorld(event.clientX - rect.left, event.clientY - rect.top);
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, worldX: view.x, worldY: view.y, down: mouse.down };
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    mouse.down = true;
    const view = toWorld(event.clientX - canvas.getBoundingClientRect().left, event.clientY - canvas.getBoundingClientRect().top);
    clicked = { x: view.x, y: view.y };
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    /** True while the named key code is held down. */
    keyHeld(code) {
      return held.has(code);
    },
    /** The walk direction this frame, normalised: { x, y } with each in -1..1. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** One-shot actions since the last call (confirm, pause, eat, craft, gather). */
    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },
    /** The mouse position, in screen pixels and in world coordinates. */
    mouse() {
      return mouse;
    },
    /** The last click's world position since the last call, or null. */
    takeClick() {
      const point = clicked;
      clicked = null;
      return point;
    },
  };
}
