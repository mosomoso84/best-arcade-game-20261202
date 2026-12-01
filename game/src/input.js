// Keyboard and mouse, reduced to two per-frame questions: which way does the pilot
// want to move, and which one-frame actions did the keys just trigger? Edges are
// latched on keydown and drained once per frame, so a press is never missed and a
// held key never repeats an action.
export const ACTION_CONFIRM = 1; // Space / Enter / click: start, restart

const MOVE_KEYS = {
  ArrowLeft: -1, KeyA: -1,
  ArrowRight: 1, KeyD: 1,
};
const VERT_KEYS = {
  ArrowUp: -1, KeyW: -1,
  ArrowDown: 1, KeyS: 1,
};

export function createInput(canvas) {
  const down = new Set();
  let latched = 0;

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] !== undefined || VERT_KEYS[event.code] !== undefined || event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
    }
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') latched |= ACTION_CONFIRM;
    down.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    down.delete(event.code);
  });

  canvas.addEventListener('mousedown', () => {
    latched |= ACTION_CONFIRM;
  });

  // A frame's movement intent as { dx, dy } in -1..1, read straight from key state
  // so a direction change lands in the very frame the key moved.
  function direction() {
    const dx = (down.has('ArrowRight') || down.has('KeyD') ? 1 : 0) + (down.has('ArrowLeft') || down.has('KeyA') ? -1 : 0);
    const dy = (down.has('ArrowDown') || down.has('KeyS') ? 1 : 0) + (down.has('ArrowUp') || down.has('KeyW') ? -1 : 0);
    return { dx, dy };
  }

  function firing() {
    return down.has('Space');
  }

  /** The actions latched since the last drain (ACTION_CONFIRM bits). */
  function takeActions() {
    const actions = latched;
    latched = 0;
    return actions;
  }

  return { direction, firing, takeActions };
}
