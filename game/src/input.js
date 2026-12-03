// Apex Drift GP — keyboard and mouse input.
// Arrows/WASD drive, Space boosts, P pauses, M mutes, R restarts, Enter
// confirms. Mouse clicks are routed through named button rects the game
// registers each frame, so menus work with a pointer too.

export class Input {
  constructor(canvas) {
    this.keys = {};
    this.pressed = {};
    this.buttons = [];
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onFirstGesture = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      if (this.onFirstGesture) { const f = this.onFirstGesture; this.onFirstGesture = null; f(); }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
      if (this.onFirstGesture) { const f = this.onFirstGesture; this.onFirstGesture = null; f(); }
    });
    window.addEventListener('blur', () => { this.keys = {}; this.pressed = {}; });
  }

  down(...codes) { return codes.some((c) => this.keys[c]); }
  hit(...codes) { return codes.some((c) => this.pressed[c]); }
  endFrame() {
    this.pressed = {};
    this.mouse.clicked = false;
    this.buttons = [];
  }

  // Register a clickable rect for this frame; returns true when clicked.
  button(x, y, w, h, id) {
    this.buttons.push({ x, y, w, h, id });
    const m = this.mouse;
    return m.clicked && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  }

  hover(x, y, w, h) {
    const m = this.mouse;
    return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  }
}
