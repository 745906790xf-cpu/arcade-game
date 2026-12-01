// Starlight Salvage — keyboard and mouse input. One job: turn raw DOM
// events into one small state object the world steps with. Keyboard thrust
// (WASD / arrows) and mouse steering both work; SPACE or a click fires the
// tractor surge; P pauses, M mutes, R restarts. Edge-triggered actions
// (pressed this frame) are consumed by the loop so a held key fires once.
const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  const pressed = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false, clicked: false };
  let lastMouseMoveAt = 0;

  function onKeyDown(event) {
    const action = KEYS[event.code];
    if (action) {
      held[action] = true;
      event.preventDefault();
      return;
    }
    if (['Space', 'KeyP', 'KeyM', 'KeyR', 'Enter'].includes(event.code)) {
      if (!event.repeat) pressed.add(event.code);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const action = KEYS[event.code];
    if (action) held[action] = false;
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onMouseMove(event) {
    const pos = pointerPosition(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.active = true;
    lastMouseMoveAt = performance.now();
  }

  function onMouseDown(event) {
    const pos = pointerPosition(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.active = true;
    mouse.down = true;
    mouse.clicked = true;
    lastMouseMoveAt = performance.now();
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    held.up = held.down = held.left = held.right = false;
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Thrust direction from keys, as a unit-ish vector {x, y}. */
    thrust() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const length = Math.hypot(x, y);
      if (length === 0) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    /** True while any thrust key is held. */
    thrusting() {
      return held.up || held.down || held.left || held.right;
    },
    /** Mouse position in game coordinates, and whether it was used lately. */
    mouse() {
      const fresh = performance.now() - lastMouseMoveAt < 4000;
      return { x: mouse.x, y: mouse.y, active: mouse.active && fresh, down: mouse.down };
    },
    /** True once when SPACE was pressed or the mouse was clicked. */
    consumeSurge() {
      const surge = pressed.has('Space') || mouse.clicked;
      pressed.delete('Space');
      mouse.clicked = false;
      return surge;
    },
    /** True once when the key was pressed (P, M, R, Enter). */
    consumeKey(code) {
      const hit = pressed.has(code);
      pressed.delete(code);
      return hit;
    },
    /** True once when SPACE or Enter or a click happened (start / confirm). */
    consumeConfirm() {
      const hit = pressed.has('Space') || pressed.has('Enter') || mouse.clicked;
      pressed.delete('Space');
      pressed.delete('Enter');
      mouse.clicked = false;
      return hit;
    },
    /** Clear one-frame flags at the end of a loop tick. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
