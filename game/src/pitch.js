// Pitch geometry + drawing. All art is canvas-drawn; no images.
import { mulberry32, range } from './rng.js';

export const FIELD = { x: 70, y: 110, w: 1140, h: 580 };
export const GOAL = { depth: 30, mouth: 190 }; // goal mouth height in px
export const CENTER = { x: FIELD.x + FIELD.w / 2, y: FIELD.y + FIELD.h / 2 };

const CROWD_COLORS = ['#ffd9a0', '#ff9d76', '#9fd8ff', '#c9f2c7', '#f2b8c6', '#fff3c4'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx) {
  // Warm evening-harbor night sky above the pitch.
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, '#0d2233');
  g.addColorStop(0.14, '#123041');
  g.addColorStop(1, '#0a1a26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 800);

  // String lights across the top band (deterministic).
  const rng = mulberry32(11);
  for (let strand = 0; strand < 2; strand++) {
    const yBase = 14 + strand * 22;
    for (let x = 20; x <= 1260; x += 26) {
      const sag = Math.sin((x / 1280) * Math.PI * 3 + strand) * 6;
      const c = ['#ffd27a', '#ff9d76', '#9fd8ff'][Math.floor(rng() * 3)];
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, yBase + sag, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Crowd dots flanking the scoreboard (stands on either side).
  const crng = mulberry32(23);
  for (const [x0, x1] of [[24, 330], [950, 1256]]) {
    for (let y = 58; y <= 96; y += 12) {
      for (let x = x0; x <= x1; x += 13) {
        ctx.fillStyle = CROWD_COLORS[Math.floor(crng() * CROWD_COLORS.length)];
        ctx.globalAlpha = 0.55 + crng() * 0.45;
        ctx.beginPath();
        ctx.arc(x + range(crng, -2, 2), y + range(crng, -2, 2), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawPitch(ctx) {
  const F = FIELD;
  // Mow stripes.
  const stripeW = F.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e50' : '#2a8f47';
    ctx.fillRect(F.x + i * stripeW, F.y, stripeW + 1, F.h);
  }
  // Subtle vignette on the grass.
  const vg = ctx.createRadialGradient(CENTER.x, CENTER.y, 200, CENTER.x, CENTER.y, 700);
  vg.addColorStop(0, 'rgba(255,255,255,0.05)');
  vg.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(F.x, F.y, F.w, F.h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;

  // Touchlines.
  ctx.strokeRect(F.x, F.y, F.w, F.h);
  // Halfway line.
  ctx.beginPath();
  ctx.moveTo(CENTER.x, F.y);
  ctx.lineTo(CENTER.x, F.y + F.h);
  ctx.stroke();
  // Centre circle + spot.
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots (both ends).
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const bx = side === 0 ? F.x : F.x + F.w;
    // Penalty box: 150 deep, 320 tall.
    ctx.strokeRect(Math.min(bx, bx + dir * 150), CENTER.y - 160, 150, 320);
    // Six-yard box: 64 deep, 190 tall.
    ctx.strokeRect(Math.min(bx, bx + dir * 64), CENTER.y - 95, 64, 190);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, CENTER.y, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [F.x, F.y, 0, Math.PI / 2],
    [F.x + F.w, F.y, Math.PI / 2, Math.PI],
    [F.x + F.w, F.y + F.h, Math.PI, Math.PI * 1.5],
    [F.x, F.y + F.h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 20, a0, a1);
    ctx.stroke();
  }

  drawGoals(ctx);
}

export function drawGoals(ctx) {
  const F = FIELD;
  const top = CENTER.y - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? F.x - GOAL.depth : F.x + F.w;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let x = gx; x <= gx + GOAL.depth; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + GOAL.mouth); ctx.stroke();
    }
    for (let y = top; y <= top + GOAL.mouth; y += 8) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL.depth, y); ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + GOAL.mouth);
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + GOAL.depth, top);
    ctx.moveTo(gx, top + GOAL.mouth);
    ctx.lineTo(gx + GOAL.depth, top + GOAL.mouth);
    ctx.stroke();
  }
  // Goal labels (rotated, outside the touchlines).
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(30, CENTER.y);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('HARBOR LIGHTS', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(1250, CENTER.y);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('NORTH PIER', 0, 0);
  ctx.restore();
}

export { roundRect };
