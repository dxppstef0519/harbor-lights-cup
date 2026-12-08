// Opponent + teammate AI: pressing, attacking, goalkeeping, support runs.
// All decisions take the shared game object; kicking goes through
// game.kickBall(p, tx, ty, speed, kind) so ball rules stay in one place.
import { FIELD, CENTER, GOAL } from './pitch.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(speed, d * 4);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, 10 * dt);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, 10 * dt);
  p.faceX = dx / d;
  p.faceY = dy / d;
}

function applyMotion(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, FIELD.x + 12, FIELD.x + FIELD.w - 12);
  p.y = clamp(p.y, FIELD.y + 12, FIELD.y + FIELD.h - 12);
}

// Support spot: formation home position, pulled toward the ball.
function supportSpot(p, ball) {
  const pull = p.role === 'GK' ? 0 : 0.35;
  const x = p.homeX + (ball.x - p.homeX) * pull;
  const y = p.homeY + (ball.y - p.homeY) * (p.role === 'GK' ? 0 : 0.45);
  return { x: clamp(x, FIELD.x + 30, FIELD.x + FIELD.w - 30), y: clamp(y, FIELD.y + 30, FIELD.y + FIELD.h - 30) };
}

function ownGoal(p) {
  return p.team === 'home'
    ? { x: FIELD.x, y: CENTER.y }
    : { x: FIELD.x + FIELD.w, y: CENTER.y };
}

function attackGoal(p) {
  return p.team === 'home'
    ? { x: FIELD.x + FIELD.w, y: CENTER.y }
    : { x: FIELD.x, y: CENTER.y };
}

// Best passing team-mate in a desired direction (dx, dy).
export function choosePassTarget(game, passer, dirX, dirY) {
  let best = null, bestScore = -Infinity;
  for (const t of game.players) {
    if (t.team !== passer.team || t === passer) continue;
    const dx = t.x - passer.x, dy = t.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dirX + dy * dirY) / d; // -1..1
    const openness = 1 - Math.min(1, nearestOpponent(game, t.x, t.y) / 160);
    const score = align * 2 + openness * 0.8 - d / 900 + (t.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

function nearestOpponent(game, x, y) {
  let best = Infinity;
  for (const p of game.players) {
    if (p.team === game.ball.lastTouch) continue;
    best = Math.min(best, dist(x, y, p.x, p.y));
  }
  return best;
}

function nearestOfTeam(game, team, x, y, excludeRole) {
  let best = null, bd = Infinity;
  for (const p of game.players) {
    if (p.team !== team || p.role === excludeRole) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function updateGoalkeeper(game, p, dt) {
  const ball = game.ball;
  const goal = ownGoal(p);
  const dirIn = p.team === 'home' ? 1 : -1;
  // Stay on the goal line, shading toward the ball.
  const gx = goal.x + dirIn * 30;
  const gy = clamp(CENTER.y + (ball.y - CENTER.y) * 0.55, CENTER.y - 80, CENTER.y + 80);
  // Rush out for a loose ball near the box.
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  const ballComing = ball.owner === null && Math.abs(ball.vx) > 60 &&
    ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
  if ((!ball.owner && dBall < 130) || (ballComing && dBall < 220)) {
    moveToward(p, ball.x, ball.y, p.speed * 1.05, dt);
  } else {
    moveToward(p, gx, gy, p.speed, dt);
  }
  // With the ball: hold briefly, then pass out to a defender.
  if (ball.owner === p) {
    p.gkHold += dt;
    if (p.gkHold > 0.8) {
      p.gkHold = 0;
      const target = choosePassTarget(game, p, dirIn, 0) || nearestOfTeam(game, p.team, p.x, p.y, 'GK');
      if (target) game.kickBall(p, target.x, target.y, 560, 'pass');
    }
  } else {
    p.gkHold = 0;
  }
  applyMotion(p, dt);
}

function updateAttacker(game, p, dt) {
  // AI player has the ball: dribble at the goal, shoot in range, pass if pressed.
  const ball = game.ball;
  const goal = attackGoal(p);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  const presser = nearestOfTeam(game, p.team === 'home' ? 'away' : 'home', p.x, p.y, 'GK');
  const dPress = presser ? dist(p.x, p.y, presser.x, presser.y) : 999;

  p.kickCd -= dt;
  if (dGoal < 300 && p.kickCd <= 0) {
    // Shoot: aim at a corner, power by distance.
    const aimY = goal.y + (p.y > goal.y ? -52 : 52);
    game.kickBall(p, goal.x, aimY, 760 + Math.max(0, 300 - dGoal), 'shoot');
    p.kickCd = 1.4;
    return;
  }
  if (dPress < 48 && p.kickCd <= 0 && game.rng() < 0.6) {
    const target = choosePassTarget(game, p, goal.x - p.x, goal.y - p.y);
    if (target) {
      game.kickBall(p, target.x, target.y, 540, 'pass');
      p.kickCd = 1.0;
      return;
    }
  }
  // Dribble: toward goal, sidestepping the nearest defender.
  let tx = goal.x, ty = goal.y;
  if (presser && dPress < 90) {
    const away = Math.atan2(p.y - presser.y, p.x - presser.x);
    tx = p.x + Math.cos(away) * 60 + (goal.x - p.x) * 0.4;
    ty = p.y + Math.sin(away) * 60 + (goal.y - p.y) * 0.4;
  }
  moveToward(p, tx, ty, p.speed * 0.92, dt);
  applyMotion(p, dt);
}

export function updateAI(game, dt) {
  const ball = game.ball;
  const ballTeam = ball.owner ? ball.owner.team : ball.lastTouch;

  // Nearest chaser for a loose ball, per team.
  const chaserHome = nearestOfTeam(game, 'home', ball.x, ball.y, 'GK');
  const chaserAway = nearestOfTeam(game, 'away', ball.x, ball.y, 'GK');

  for (const p of game.players) {
    if (p === game.controlled) continue;
    p.stealCd = Math.max(0, p.stealCd - dt);
    if (p.role === 'GK') { updateGoalkeeper(game, p, dt); continue; }

    if (ball.owner === p) { updateAttacker(game, p, dt); continue; }

    if (ball.owner === null) {
      // Loose ball: nearest outfield player chases, others hold shape.
      const chaser = p.team === 'home' ? chaserHome : chaserAway;
      if (p === chaser) {
        moveToward(p, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, p.speed * 1.05, dt);
      } else {
        const s = supportSpot(p, ball);
        moveToward(p, s.x, s.y, p.speed * 0.8, dt);
      }
      applyMotion(p, dt);
      continue;
    }

    if (ball.owner.team === p.team) {
      // Our team has it: spread out to support.
      const s = supportSpot(p, ball);
      // Push up a little when attacking.
      const push = p.team === 'home' ? 40 : -40;
      moveToward(p, clamp(s.x + push, FIELD.x + 30, FIELD.x + FIELD.w - 30), s.y, p.speed * 0.85, dt);
      applyMotion(p, dt);
    } else {
      // Defending: nearest presses the carrier, the rest get goal-side.
      const carrier = ball.owner;
      const chaser = p.team === 'home' ? chaserHome : chaserAway;
      if (p === chaser) {
        moveToward(p, carrier.x, carrier.y, p.speed * 1.06, dt);
      } else {
        const gx = ownGoal(p).x;
        const mx = carrier.x + (gx - carrier.x) * 0.35;
        const my = carrier.y + (CENTER.y - carrier.y) * 0.3;
        moveToward(p, clamp(mx, FIELD.x + 30, FIELD.x + FIELD.w - 30), clamp(my, FIELD.y + 30, FIELD.y + FIELD.h - 30), p.speed * 0.9, dt);
      }
      applyMotion(p, dt);
    }
  }
}
