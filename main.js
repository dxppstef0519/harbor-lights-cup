// Harbor Lights Cup — main game: states, loop, scoring, HUD, overlays,
// deterministic screenshot scenes (?shot=start|play|end&seed=N).
import { FIELD, GOAL, CENTER, drawBackdrop, drawPitch, roundRect } from './pitch.js';
import { HOME, AWAY, createTeam, formationSpots, drawPlayer } from './players.js';
import { Ball } from './ball.js';
import { Sound } from './sound.js';
import { Input } from './input.js';
import { updateAI, choosePassTarget } from './ai.js';
import { mulberry32, pick } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // 'start' | 'play' | 'end' | null
const seed = parseInt(params.get('seed') || '1', 10) || 1;

const MATCH_SECONDS = 120;
const CROWD_LINES = [
  'The harbor crowd erupts!',
  'What a strike under the lights!',
  'The North Pier fans go silent!',
  'Harbor lights, harbor noise — what a goal!',
  'The whole waterfront is on its feet!',
];

const sound = new Sound();
const input = new Input(canvas);
window.addEventListener('keydown', () => sound.ensure(), { once: false });
canvas.addEventListener('mousedown', () => sound.ensure());

const game = {
  state: 'title', // title | playing | goal | fulltime
  scoreHome: 0,
  scoreAway: 0,
  clock: MATCH_SECONDS,
  players: [],
  ball: new Ball(),
  controlled: null,
  goalTimer: 0,
  goalScorer: null,
  goalLine: '',
  particles: [],
  lunge: 0,
  rng: mulberry32(seed),
  time: 0,
  blink: 0,
};

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function applyFormation(kickoffTeam) {
  for (const team of ['home', 'away']) {
    const spots = formationSpots(team);
    let df = 0;
    for (const p of game.players.filter((q) => q.team === team)) {
      let spot;
      if (p.role === 'DF') spot = spots.DF[df++];
      else spot = spots[p.role];
      p.x = spot.x; p.y = spot.y;
      p.homeX = spot.x; p.homeY = spot.y;
      p.vx = 0; p.vy = 0;
      p.stamina = 100;
      p.stealCd = 0; p.kickCd = 0; p.gkHold = 0;
      p.faceX = team === 'home' ? 1 : -1;
      p.faceY = 0;
    }
  }
  // Kickoff: the kicking team's forward stands beside the ball.
  const fw = game.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (fw) { fw.x = CENTER.x + (kickoffTeam === 'home' ? -22 : 22); fw.y = CENTER.y; }
}

function resetMatch() {
  game.players = [...createTeam('home'), ...createTeam('away')];
  game.ball.reset();
  game.scoreHome = 0;
  game.scoreAway = 0;
  game.clock = MATCH_SECONDS;
  game.particles = [];
  game.goalScorer = null;
  game.goalLine = '';
  applyFormation('home');
  game.controlled = game.players.find((p) => p.team === 'home' && p.role === 'FW');
}

function kickoff(team) {
  applyFormation(team);
  game.ball.reset();
  const fw = game.players.find((p) => p.team === team && p.role === 'FW');
  game.ball.owner = fw;
  game.ball.lastTouch = team;
  if (fw) { fw.faceX = team === 'home' ? 1 : -1; fw.faceY = 0; }
  game.controlled = team === 'home'
    ? fw
    : game.players.find((p) => p.team === 'home' && p.role === 'MF');
  game.state = 'playing';
}

// Kick the ball from player p toward (tx, ty) at speed px/s.
game.kickBall = function (p, tx, ty, speed, kind) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  game.ball.owner = null;
  game.ball.vx = (dx / d) * speed;
  game.ball.vy = (dy / d) * speed;
  game.ball.lastTouch = p.team;
  game.ball.trail = [];
  if (kind === 'shoot') sound.kick(0.9);
  else sound.pass();
};

function passBall(p) {
  const mv = input.moveVector();
  let dx = mv.x, dy = mv.y;
  if (dx === 0 && dy === 0) { dx = p.team === 'home' ? 1 : -1; dy = 0; }
  const target = choosePassTarget(game, p, dx, dy);
  if (target) {
    game.kickBall(p, target.x + target.vx * 0.18, target.y + target.vy * 0.18, 560, 'pass');
  } else {
    game.kickBall(p, p.x + dx * 200, p.y + dy * 200, 420, 'pass');
  }
}

function shootBall(p, tx, ty, power) {
  game.kickBall(p, tx, ty, 700 + power * 280, 'shoot');
}

function shootAtGoal(p, power) {
  const goal = p.team === 'home'
    ? { x: FIELD.x + FIELD.w, y: CENTER.y }
    : { x: FIELD.x, y: CENTER.y };
  const mv = input.moveVector();
  const corner = p.y > goal.y ? -56 : 56;
  shootBall(p, goal.x, goal.y + corner + mv.y * 22, power);
}

function nearestHomeOutfield(x, y) {
  let best = null, bd = Infinity;
  for (const p of game.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function updateControlled(dt) {
  const p = game.controlled;
  if (!p) return;
  const mv = input.moveVector();
  const wantSprint = input.sprint && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  const maxSpeed = p.speed * (wantSprint ? 1.42 : 1);
  if (wantSprint) p.stamina = Math.max(0, p.stamina - 32 * dt);
  else p.stamina = Math.min(100, p.stamina + 14 * dt);

  p.vx += (mv.x * maxSpeed - p.vx) * Math.min(1, 12 * dt);
  p.vy += (mv.y * maxSpeed - p.vy) * Math.min(1, 12 * dt);
  if (mv.x !== 0 || mv.y !== 0) { p.faceX = mv.x; p.faceY = mv.y; }
  else if (game.ball.owner === p) {
    const gx = p.team === 'home' ? FIELD.x + FIELD.w : FIELD.x;
    const d = Math.hypot(gx - p.x, CENTER.y - p.y) || 1;
    p.faceX = (gx - p.x) / d; p.faceY = (CENTER.y - p.y) / d;
  }
  if (game.lunge > 0) {
    game.lunge -= dt;
    const d = dist(p.x, p.y, game.ball.x, game.ball.y) || 1;
    p.vx += ((game.ball.x - p.x) / d) * 500 * dt;
    p.vy += ((game.ball.y - p.y) / d) * 500 * dt;
  }
  p.x = clamp(p.x + p.vx * dt, FIELD.x + 12, FIELD.x + FIELD.w - 12);
  p.y = clamp(p.y + p.vy * dt, FIELD.y + 12, FIELD.y + FIELD.h - 12);
  p.stealCd = Math.max(0, p.stealCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
}

// Ball pickup + tackles.
function handleBallContact() {
  const ball = game.ball;
  if (ball.owner) {
    // Tackle: an opponent touching the carrier steals the ball.
    for (const p of game.players) {
      if (p.team === ball.owner.team || p.stealCd > 0) continue;
      const reach = game.lunge > 0 && p === game.controlled ? 32 : 23;
      if (dist(p.x, p.y, ball.owner.x, ball.owner.y) < reach) {
        const carrier = ball.owner;
        ball.owner = null;
        const d = dist(p.x, p.y, carrier.x, carrier.y) || 1;
        ball.vx = ((carrier.x - p.x) / d) * 150 + carrier.vx * 0.4;
        ball.vy = ((carrier.y - p.y) / d) * 150 + carrier.vy * 0.4;
        ball.lastTouch = p.team;
        carrier.stealCd = 0.5;
        p.stealCd = 0.7;
        sound.bounce();
        return;
      }
    }
    return;
  }
  // Loose ball: nearest player in range traps it.
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of game.players) {
    if (p.stealCd > 0) continue;
    const reach = p.role === 'GK' ? 30 : 24;
    if (speed < 640 || p.role === 'GK') {
      if (dist(p.x, p.y, ball.x, ball.y) < reach) {
        ball.owner = p;
        ball.lastTouch = p.team;
        ball.vx = 0; ball.vy = 0;
        ball.trail = [];
        return;
      }
    }
  }
}

function spawnCelebration(x, y) {
  const colors = ['#ffd27a', '#ff9d76', '#9fd8ff', '#ffffff', '#f5a623', '#14b8b8'];
  for (let i = 0; i < 90; i++) {
    const a = game.rng() * Math.PI * 2;
    const s = 60 + game.rng() * 260;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
      life: 1.2 + game.rng() * 0.9,
      color: colors[Math.floor(game.rng() * colors.length)],
      size: 3 + game.rng() * 4,
    });
  }
}

function onGoal(scorer) {
  if (scorer === 'home') game.scoreHome += 1;
  else game.scoreAway += 1;
  game.goalScorer = scorer;
  game.goalLine = pick(game.rng, CROWD_LINES);
  game.state = 'goal';
  game.goalTimer = 2.6;
  const gx = scorer === 'home' ? FIELD.x + FIELD.w - 20 : FIELD.x + 20;
  spawnCelebration(gx, CENTER.y);
  sound.cheer();
  sound.whistle(1);
}

function update(dt) {
  game.time += dt;
  game.blink += dt;

  if (game.state === 'goal') {
    game.goalTimer -= dt;
    for (const pt of game.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += 320 * dt; pt.life -= dt;
    }
    game.particles = game.particles.filter((pt) => pt.life > 0);
    if (game.goalTimer <= 0) {
      if (game.clock <= 0) { game.state = 'fulltime'; sound.whistle(3); }
      else kickoff(game.goalScorer === 'home' ? 'away' : 'home');
    }
    return;
  }
  if (game.state !== 'playing') return;

  // Match clock.
  game.clock -= dt;
  if (game.clock <= 0) {
    game.clock = 0;
    game.state = 'fulltime';
    sound.whistle(3);
    return;
  }

  // Controlled-player switching (with hysteresis).
  const ball = game.ball;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') {
    game.controlled = ball.owner;
  } else {
    const near = nearestHomeOutfield(ball.x, ball.y);
    if (near && near !== game.controlled) {
      const dNew = dist(near.x, near.y, ball.x, ball.y);
      const dOld = game.controlled ? dist(game.controlled.x, game.controlled.y, ball.x, ball.y) : Infinity;
      if (dNew < dOld - 25) game.controlled = near;
    }
  }

  // Space: tap = pass, hold + release = charged shot. Without the ball: lunge.
  const ctrl = game.controlled;
  if (input.spacePressed) {
    input.spacePressed = false;
    if (ctrl && ball.owner !== ctrl) {
      game.lunge = 0.18;
      ctrl.stealCd = 0;
    }
  }
  if (input.spaceReleased) {
    input.spaceReleased = false;
    if (ctrl && ball.owner === ctrl) {
      const charge = Math.min(1, (performance.now() - input.spaceDownAt) / 800);
      if (charge < 0.18) passBall(ctrl);
      else shootAtGoal(ctrl, charge);
    }
  }
  // Mouse click: shoot toward cursor, or pass to the team-mate near the click.
  const click = input.consumeClick();
  if (click && ctrl) {
    if (ball.owner === ctrl) {
      shootBall(ctrl, click.x, click.y, 0.7);
    } else if (ball.owner && ball.owner.team === 'home') {
      // Pass to the team-mate nearest the click.
      let best = null, bd = Infinity;
      for (const t of game.players) {
        if (t.team !== 'home' || t === ball.owner) continue;
        const d = dist(t.x, t.y, click.x, click.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (best) game.kickBall(ball.owner, best.x + best.vx * 0.15, best.y + best.vy * 0.15, 560, 'pass');
    }
  }

  updateControlled(dt);
  updateAI(game, dt);
  handleBallContact();
  const scorer = ball.update(dt);
  if (scorer) onGoal(scorer);

  // Player-to-player soft separation (keeps the pack readable).
  const ps = game.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 26) {
        const push = (26 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

function fmtClock(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${String(ss).padStart(2, '0')}`;
}

function drawScoreboard() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  roundRect(ctx, 400, 8, 480, 62, 12);
  ctx.fillStyle = 'rgba(6,18,26,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,122,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('★  HARBOR LIGHTS CUP  ★', 640, 24);
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillStyle = '#f5a623';
  ctx.textAlign = 'right';
  ctx.fillText('HARBOR LIGHTS', 596, 52);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.scoreHome} – ${game.scoreAway}`, 640, 52);
  ctx.fillStyle = '#2fd4d4';
  ctx.textAlign = 'left';
  ctx.fillText('NORTH PIER', 684, 52);
  // Clock chip.
  roundRect(ctx, 896, 16, 78, 46, 10);
  ctx.fillStyle = 'rgba(6,18,26,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtClock(game.clock), 935, 47);
  ctx.restore();
}

function drawHUD() {
  const p = game.controlled;
  ctx.save();
  ctx.textAlign = 'left';
  // Stamina bar.
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('SPRINT  (SHIFT)', 70, 736);
  roundRect(ctx, 70, 744, 210, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.fillStyle = p && p.stamina > 25 ? '#ffd27a' : '#ff7a5c';
  if (p) {
    roundRect(ctx, 70, 744, 210 * (p.stamina / 100), 13, 6);
    ctx.fill();
  }
  // Controls hint.
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / Arrows — move      SPACE tap pass · hold to shoot      SHIFT sprint      CLICK shoot toward cursor', 640, 754);
  ctx.restore();

  // Shot-charge meter above the controlled player.
  if (p && input.spaceHeld && game.ball.owner === p) {
    const charge = input.chargeSeconds(performance.now());
    const w = 56;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y - 56, w, 8);
    ctx.fillStyle = charge > 0.66 ? '#ff5c5c' : '#ffd27a';
    ctx.fillRect(p.x - w / 2, p.y - 56, w * charge, 8);
  }
}

function drawParticles() {
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function dimOverlay(alpha) {
  ctx.fillStyle = `rgba(5,16,24,${alpha})`;
  ctx.fillRect(0, 0, 1280, 800);
}

function drawTitle() {
  dimOverlay(0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 68px Arial, sans-serif';
  ctx.fillText('HARBOR LIGHTS CUP', 640, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('5-a-side street soccer — pass, sprint, charged shot,', 640, 262);
  ctx.fillText('beat the clock in 2 minutes', 640, 296);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#f5a623';
  ctx.fillText('●  HARBOR LIGHTS', 500, 322);
  ctx.fillStyle = '#2fd4d4';
  ctx.fillText('●  NORTH PIER', 780, 322);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('2:00 on the clock  ·  first to shine wins the cup', 640, 356);

  // Controls box (kept clear of the centre spot so the ball stays visible).
  roundRect(ctx, 400, 430, 480, 148, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('HOW TO PLAY', 640, 462);
  ctx.font = '16px Arial, sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    'WASD / Arrow keys — move the circled player',
    'SPACE tap — pass   ·   hold SPACE — charge a shot',
    'SHIFT — sprint (watch the stamina bar)',
    'CLICK — shoot toward the cursor',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, 440, 490 + i * 24));
  ctx.textAlign = 'center';

  const visible = shotMode ? true : Math.floor(game.blink * 1.6) % 2 === 0;
  if (visible) {
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('▶  PRESS ENTER OR CLICK TO KICK OFF', 640, 624);
  }
  ctx.restore();
}

function drawGoalOverlay() {
  dimOverlay(0.25);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText('GOAL!', 640, 300);
  const scorerName = game.goalScorer === 'home' ? HOME.name : AWAY.name;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(`${scorerName} score!   ${game.scoreHome} – ${game.scoreAway}`, 640, 352);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(game.goalLine, 640, 392);
  ctx.restore();
}

function drawFullTime() {
  dimOverlay(0.62);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('FULL TIME', 640, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText(`${game.scoreHome}  –  ${game.scoreAway}`, 640, 356);
  ctx.font = '26px Arial, sans-serif';
  ctx.fillStyle = '#f5a623';
  ctx.textAlign = 'right';
  ctx.fillText('HARBOR LIGHTS', 560, 420);
  ctx.fillStyle = '#2fd4d4';
  ctx.textAlign = 'left';
  ctx.fillText('NORTH PIER', 720, 420);
  const winner = game.scoreHome > game.scoreAway ? HOME.name
    : game.scoreAway > game.scoreHome ? AWAY.name : null;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText(
    winner ? `${winner} lift the Harbor Lights Cup!` : 'Dead level — a draw under the harbor lights!',
    640, 478,
  );
  const visible = shotMode ? true : Math.floor(game.blink * 1.6) % 2 === 0;
  if (visible) {
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('Press R or click to play again', 640, 540);
  }
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, 1280, 800);
  drawBackdrop(ctx);
  drawPitch(ctx);
  // Players, sorted so lower ones draw on top.
  const sorted = [...game.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, { controlled: p === game.controlled && game.state === 'playing' });
  game.ball.draw(ctx);
  drawParticles();
  if (game.state === 'playing' || game.state === 'goal') drawHUD();
  if (game.state === 'title') drawTitle();
  if (game.state === 'goal') drawGoalOverlay();
  if (game.state === 'fulltime') drawFullTime();
  drawScoreboard(); // always crisp, above any overlay dim
}

// --- Deterministic screenshot scenes ---------------------------------------
function setupShot(mode) {
  resetMatch();
  if (mode === 'start') {
    game.state = 'title';
    game.clock = MATCH_SECONDS;
    game.ball.owner = game.players.find((p) => p.team === 'home' && p.role === 'FW');
    game.controlled = game.ball.owner;
  } else if (mode === 'play') {
    game.state = 'playing';
    game.scoreHome = 1;
    game.scoreAway = 0;
    game.clock = 84; // 1:24 left
    // Scripted mid-match attack: home forward has just shot, ball flying
    // at the North Pier goal, players spread across the pitch.
    const seen = {};
    const set = (team, role, x, y, vx = 0, vy = 0) => {
      const key = `${team}-${role}`;
      seen[key] = (seen[key] || 0) + 1;
      const nth = seen[key];
      let count = 0;
      const p = game.players.find((q) => {
        if (q.team !== team || q.role !== role) return false;
        count += 1;
        return count === nth;
      });
      if (!p) return p;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.faceX = team === 'home' ? 1 : -1; p.faceY = 0;
      return p;
    };
    set('home', 'GK', 108, 402);
    set('home', 'DF', 512, 258);
    set('home', 'DF', 500, 548);
    set('home', 'MF', 742, 296, 40, -12);
    const fw = set('home', 'FW', 928, 384, 120, -20);
    set('away', 'GK', 1152, 372, -30, 30);
    set('away', 'DF', 1008, 296, -40, 10);
    set('away', 'DF', 996, 470, -30, -14);
    set('away', 'MF', 812, 522, -50, 0);
    set('away', 'FW', 690, 430, -60, 8);
    game.controlled = fw;
    game.ball.owner = null;
    game.ball.x = 986; game.ball.y = 356;
    game.ball.vx = 430; game.ball.vy = 52;
    game.ball.lastTouch = 'home';
    game.ball.trail = [];
    for (let i = 1; i <= 9; i++) {
      game.ball.trail.push({ x: 986 - i * 11, y: 356 - i * 1.4 });
    }
  } else if (mode === 'end') {
    game.state = 'fulltime';
    game.scoreHome = 2;
    game.scoreAway = 1;
    game.clock = 0;
    const spots = [
      ['home', 'GK', 130, 430], ['home', 'DF', 420, 300], ['home', 'DF', 430, 520],
      ['home', 'MF', 790, 260], ['home', 'FW', 820, 420],
      ['away', 'GK', 1130, 380], ['away', 'DF', 900, 280], ['away', 'DF', 880, 540],
      ['away', 'MF', 700, 520], ['away', 'FW', 520, 470],
    ];
    const seenEnd = {};
    for (const [team, role, x, y] of spots) {
      const key = `${team}-${role}`;
      seenEnd[key] = (seenEnd[key] || 0) + 1;
      const nth = seenEnd[key];
      let count = 0;
      const p = game.players.find((q) => {
        if (q.team !== team || q.role !== role) return false;
        count += 1;
        return count === nth;
      });
      if (p) { p.x = x; p.y = y; }
    }
    game.ball.x = 640; game.ball.y = 400;
    game.ball.owner = null;
  }
}

// --- Boot ------------------------------------------------------------------
if (shotMode === 'start' || shotMode === 'play' || shotMode === 'end') {
  setupShot(shotMode);
  render(); // single deterministic frame; no loop, no randomness
  window.__shotReady = true;
} else {
  resetMatch();
  game.state = 'title';
  render();
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    // Title / full-time clicks and keys.
    if (input.enterPressed || input.consumeClick()) {
      input.enterPressed = false;
      if (game.state === 'title') {
        sound.ensure();
        sound.whistle(1);
        kickoff('home');
      } else if (game.state === 'fulltime') {
        sound.ensure();
        resetMatch();
        kickoff('home');
      }
    }
    if (input.rPressed) {
      input.rPressed = false;
      if (game.state === 'fulltime') { resetMatch(); kickoff('home'); }
    }
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
