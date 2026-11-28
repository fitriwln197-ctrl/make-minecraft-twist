// Keyboard and pointer. Held keys walk and jump, the pointer aims at a cell, left drag mines,
// right drag builds, 1-7 pick a block, G flips gravity and P plants. One-shot presses become bit
// flags that the loop takes exactly once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLIP = 4;
export const ACTION_PLANT = 8;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let slot = -1;
  let firstGesture = null;

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  }

  function touch() {
    if (firstGesture) {
      const fn = firstGesture;
      firstGesture = null;
      fn();
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code === 'Escape' && !event.repeat) actions |= ACTION_PAUSE;
    if (event.code === 'KeyG' && !event.repeat) actions |= ACTION_FLIP;
    if (event.code === 'KeyP' && !event.repeat) actions |= ACTION_PLANT;
    if (/^Digit[1-7]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow')) event.preventDefault();
    touch();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
    mouse.place = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (event) => {
    aim(event);
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
    touch();
    canvas.setPointerCapture?.(event.pointerId);
  });
  const release = (event) => {
    if (event.button === 0) mouse.dig = false;
    if (event.button === 2) mouse.place = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const current = slot >= 0 ? slot : 0;
    slot = (current + (event.deltaY > 0 ? 1 : 6)) % 7;
  }, { passive: false });

  return {
    mouse,
    /** Run once, on the first key or button, so audio may start. */
    onFirstGesture(fn) {
      firstGesture = fn;
    },
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    controls() {
      return {
        move: this.move(),
        jump: this.jump(),
        dig: mouse.dig,
        place: mouse.place,
        slot: this.takeSlot(),
        mouse,
      };
    },
  };
}
