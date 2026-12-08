// Keyboard + mouse input. Tracks held keys, click position and
// Space press/release edges (tap = pass, hold + release = charged shot).
export class Input {
  constructor(canvas) {
    this.keys = {};
    this.mouseX = 640;
    this.mouseY = 400;
    this.clicked = null; // {x, y} consumed by the game each frame
    this.spaceDownAt = 0;
    this.spacePressed = false; // edge: set true on keydown, cleared by game
    this.spaceReleased = false; // edge: set true on keyup, cleared by game
    this.spaceHeld = false;
    this.enterPressed = false;
    this.rPressed = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') {
        this.spaceHeld = true;
        this.spaceDownAt = performance.now();
        this.spacePressed = true;
      }
      if (e.key === 'Enter') this.enterPressed = true;
      if (e.key.toLowerCase() === 'r') this.rPressed = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
      if (e.key === ' ') {
        this.spaceHeld = false;
        this.spaceReleased = true;
      }
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * 1280;
      this.mouseY = ((e.clientY - r.top) / r.height) * 800;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicked = {
        x: ((e.clientX - r.left) / r.width) * 1280,
        y: ((e.clientY - r.top) / r.height) * 800,
      };
    });
  }

  // Movement vector from WASD / arrows, normalised.
  moveVector() {
    let x = 0, y = 0;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    if (this.keys['w'] || this.keys['arrowup']) y -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x, y };
  }

  get sprint() {
    return !!(this.keys['shift']);
  }

  chargeSeconds(now) {
    if (!this.spaceHeld) return 0;
    return Math.min(1, (now - this.spaceDownAt) / 800);
  }

  consumeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }
}
