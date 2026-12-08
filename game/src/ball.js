// Ball physics, goal detection helpers and drawing.
import { FIELD, GOAL, CENTER } from './pitch.js';

export class Ball {
  constructor() {
    this.reset();
    this.trail = [];
  }

  reset() {
    this.x = CENTER.x;
    this.y = CENTER.y;
    this.vx = 0;
    this.vy = 0;
    this.r = 9;
    this.owner = null; // player object dribbling the ball, or null
    this.lastTouch = null; // 'home' | 'away'
    this.trail = [];
  }

  // Returns 'home' | 'away' when a goal is scored, else null.
  update(dt) {
    if (this.owner) {
      const o = this.owner;
      this.x = o.x + o.faceX * 22;
      this.y = o.y + o.faceY * 22;
      this.vx = o.vx;
      this.vy = o.vy;
      return null;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Grass friction.
    const drag = Math.exp(-1.1 * dt);
    this.vx *= drag;
    this.vy *= drag;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;

    // Trail for fast shots (drawn as a motion streak).
    const speed = Math.hypot(this.vx, this.vy);
    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > (speed > 300 ? 10 : 3)) this.trail.pop();

    const inMouth = Math.abs(this.y - CENTER.y) < GOAL.mouth / 2 - this.r;
    // Goal: ball centre crosses a goal line inside the mouth.
    if (this.x < FIELD.x && inMouth) return 'away';
    if (this.x > FIELD.x + FIELD.w && inMouth) return 'home';
    // Bounce off touchlines / goal lines outside the mouth.
    if (this.x - this.r < FIELD.x && !inMouth) { this.x = FIELD.x + this.r; this.vx = Math.abs(this.vx) * 0.55; }
    if (this.x + this.r > FIELD.x + FIELD.w && !inMouth) { this.x = FIELD.x + FIELD.w - this.r; this.vx = -Math.abs(this.vx) * 0.55; }
    // Allow the ball to travel into the net a little when a goal is scored
    // (the goal check above fires first, so this is just a clamp).
    if (this.x < FIELD.x - GOAL.depth) this.x = FIELD.x - GOAL.depth;
    if (this.x > FIELD.x + FIELD.w + GOAL.depth) this.x = FIELD.x + FIELD.w + GOAL.depth;
    if (this.y - this.r < FIELD.y) { this.y = FIELD.y + this.r; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y + this.r > FIELD.y + FIELD.h) { this.y = FIELD.y + FIELD.h - this.r; this.vy = -Math.abs(this.vy) * 0.55; }
    return null;
  }

  draw(ctx) {
    // Motion streak.
    if (this.trail.length > 2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (const p of this.trail) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(this.x + 3, this.y + 8, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball.
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Patches.
    ctx.fillStyle = '#222222';
    ctx.beginPath(); ctx.arc(this.x - 2, this.y - 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(this.x + 4, this.y + 3, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(this.x + 1, this.y - 5, 1.5, 0, Math.PI * 2); ctx.fill();
  }
}
