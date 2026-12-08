// Teams, formations and player drawing.
import { FIELD, CENTER } from './pitch.js';

export const HOME = {
  name: 'Harbor Lights', short: 'HAR', kit: '#f5a623', trim: '#8a5a00',
  gkKit: '#e84a7f', gkTrim: '#7a1f45',
};
export const AWAY = {
  name: 'North Pier', short: 'NPI', kit: '#14b8b8', trim: '#065a5a',
  gkKit: '#8bc34a', gkTrim: '#4a6b1d',
};

const NUMBERS = { GK: 1, DF: 2, MF: 8, FW: 9 };

// Kickoff formation: GK + 2 DF + 1 MF + 1 FW (5-a-side).
// Home attacks right, away attacks left.
export function formationSpots(team) {
  const F = FIELD;
  if (team === 'home') {
    return {
      GK: { x: F.x + 42, y: CENTER.y },
      DF: [{ x: F.x + 200, y: CENTER.y - 130 }, { x: F.x + 200, y: CENTER.y + 130 }],
      MF: { x: F.x + 400, y: CENTER.y - 10 },
      FW: { x: CENTER.x - 24, y: CENTER.y },
    };
  }
  return {
    GK: { x: F.x + F.w - 42, y: CENTER.y },
    DF: [{ x: F.x + F.w - 200, y: CENTER.y - 130 }, { x: F.x + F.w - 200, y: CENTER.y + 130 }],
    MF: { x: F.x + F.w - 400, y: CENTER.y - 10 },
    FW: { x: CENTER.x + 24, y: CENTER.y },
  };
}

export function createTeam(team) {
  const info = team === 'home' ? HOME : AWAY;
  const spots = formationSpots(team);
  const roles = ['GK', 'DF', 'DF', 'MF', 'FW'];
  const players = [];
  let dfIdx = 0;
  roles.forEach((role, i) => {
    let spot;
    if (role === 'DF') spot = spots.DF[dfIdx++];
    else spot = spots[role];
    players.push({
      id: `${team}-${i}`,
      team,
      info,
      role,
      num: NUMBERS[role] + (role === 'DF' ? dfIdx - 1 : 0),
      x: spot.x, y: spot.y,
      vx: 0, vy: 0,
      faceX: team === 'home' ? 1 : -1, faceY: 0,
      speed: role === 'GK' ? 235 : 252,
      stamina: 100,
      stealCd: 0,
      kickCd: 0,
      gkHold: 0,
      homeX: spot.x, homeY: spot.y,
    });
  });
  return players;
}

export function drawPlayer(ctx, p, opts = {}) {
  const isGK = p.role === 'GK';
  const kit = isGK ? p.info.gkKit : p.info.kit;
  const trim = isGK ? p.info.gkTrim : p.info.trim;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.controlled) {
    // White control ring + marker.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34);
    ctx.lineTo(p.x - 8, p.y - 24);
    ctx.lineTo(p.x + 8, p.y - 24);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', p.x, p.y - 40);
  }

  // Body.
  ctx.fillStyle = kit;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 13, p.y + p.faceY * 13);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  ctx.textBaseline = 'alphabetic';
}
