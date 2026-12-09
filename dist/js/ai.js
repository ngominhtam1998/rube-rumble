// Personality AI Bots for Rube Rumble Party Mode
// Analyzes own cannon trajectory, high-value targets, and rival launchers to make smart + funny plays.

import {
  ARENA,
  clamp,
  computeTrajectoryPreview,
  dist2,
} from './physics.js';

export const BOT_PERSONAS = Object.freeze([
  {
    id: 'dr-boing',
    name: 'Dr. Boing',
    shortName: 'Dr. Boing',
    favorites: ['spring', 'bumper', 'prism', 'booster'],
    quips: [
      'Needs more BOING!',
      'Maximum bounce velocity!',
      'Split those marbles ×2!',
      'Pinball physics perfected!',
    ],
  },
  {
    id: 'nova-warp',
    name: 'Nova Warp',
    shortName: 'Nova',
    favorites: ['magnet', 'booster', 'ramp', 'spinner'],
    quips: [
      'Bending spacetime!',
      'Slingshot orbit engaged!',
      'Turbo gate online!',
      'Calculated to 0.01°!',
    ],
  },
  {
    id: 'captain-boom',
    name: 'Capt. Boom',
    shortName: 'Cpt. Boom',
    favorites: ['tnt', 'repulsor', 'domino', 'bumper'],
    quips: [
      'Special delivery: TNT!',
      'Domino chain armed!',
      'Hijacking rival marbles!',
      'Light the fuse!!',
    ],
  },
]);

function isSpotClear(world, x, y, minDist = 66) {
  if (x < ARENA.left + 68 || x > ARENA.right - 68 || y < ARENA.top + 64 || y > ARENA.bottom - 64) {
    return false;
  }
  const md2 = minDist * minDist;
  for (const g of world.gadgets) {
    if (dist2(x, y, g.x, g.y) < md2) return false;
  }
  for (const l of world.launchers) {
    if (dist2(x, y, l.x, l.y) < 82 * 82) return false;
  }
  for (const gl of world.goals) {
    if (dist2(x, y, gl.x, gl.y) < 76 * 76) return false;
  }
  return true;
}

export function planBotMove(world, playerIndex, personaIndex, rng = Math.random) {
  const persona = BOT_PERSONAS[personaIndex % BOT_PERSONAS.length];
  const myLauncher = world.launchers.find((l) => l.owner === playerIndex) || world.launchers[0];
  const rivalLaunchers = world.launchers.filter((l) => l.owner !== playerIndex);
  const jackpot = world.targets.find((t) => t.jackpot) || world.targets[0];
  const myGoal = world.goals.find((g) => g.owner === playerIndex) || world.goals[0];

  const choiceType = persona.favorites[Math.floor(rng() * persona.favorites.length)];
  const quip = persona.quips[Math.floor(rng() * persona.quips.length)];

  // Strategy 1: Place gadget directly along own launcher's initial trajectory arc aimed toward Jackpot/Goal
  if (myLauncher && (choiceType === 'prism' || choiceType === 'booster' || choiceType === 'ramp' || choiceType === 'spring')) {
    const pts = computeTrajectoryPreview(world, myLauncher, 38);
    const goalTarget = jackpot || myGoal || { x: 640, y: 340 };
    for (let attempt = 0; attempt < 10; attempt++) {
      const idx = Math.floor((0.25 + rng() * 0.5) * (pts.length - 1));
      const p = pts[clamp(idx, 2, pts.length - 1)];
      if (!p) continue;
      const x = clamp(Math.round(p.x + (rng() - 0.5) * 32), ARENA.left + 80, ARENA.right - 80);
      const y = clamp(Math.round(p.y + (rng() - 0.5) * 32), ARENA.top + 74, ARENA.bottom - 74);
      if (isSpotClear(world, x, y, 64)) {
        const angToTarget = Math.atan2(goalTarget.y - y, goalTarget.x - x);
        let angle = angToTarget;
        if (choiceType === 'spring') {
          // Spring normal points perpendicular (-sin, -cos) -> rotate so normal aims at target
          angle = angToTarget + Math.PI / 2;
        } else if (choiceType === 'ramp') {
          angle = clamp(angToTarget * 0.45, -0.55, 0.55);
        }
        return { type: choiceType, x, y, angle, quip };
      }
    }
  }

  // Strategy 2: Sabotage near a rival's trajectory with Repulsor or TNT, or build around Jackpot
  if ((choiceType === 'repulsor' || choiceType === 'tnt' || choiceType === 'bumper') && rivalLaunchers.length > 0) {
    const rival = rivalLaunchers[Math.floor(rng() * rivalLaunchers.length)];
    const rPts = computeTrajectoryPreview(world, rival, 30);
    for (let attempt = 0; attempt < 10; attempt++) {
      const idx = Math.floor((0.22 + rng() * 0.45) * (rPts.length - 1));
      const p = rPts[clamp(idx, 2, rPts.length - 1)];
      if (!p) continue;
      const x = clamp(Math.round(p.x + (rng() - 0.5) * 44), ARENA.left + 80, ARENA.right - 80);
      const y = clamp(Math.round(p.y + (rng() - 0.5) * 44), ARENA.top + 74, ARENA.bottom - 74);
      if (isSpotClear(world, x, y, 64)) {
        return { type: choiceType, x, y, angle: 0, quip };
      }
    }
  }

  // Strategy 3: Place near high-value Jackpot or center arena
  const anchor = jackpot || { x: 640, y: 340 };
  for (let attempt = 0; attempt < 24; attempt++) {
    const rad = 75 + rng() * 220;
    const a = rng() * Math.PI * 2;
    const x = clamp(Math.round(anchor.x + Math.cos(a) * rad), ARENA.left + 85, ARENA.right - 85);
    const y = clamp(Math.round(anchor.y + Math.sin(a) * rad), ARENA.top + 80, ARENA.bottom - 80);
    if (isSpotClear(world, x, y, 60)) {
      const angle = choiceType === 'domino' ? (rng() - 0.5) * 0.25 : (rng() - 0.5) * 0.9;
      return { type: choiceType, x, y, angle, quip };
    }
  }

  // Deterministic fallback spot
  return {
    type: 'bumper',
    x: Math.round(320 + rng() * 640),
    y: Math.round(180 + rng() * 320),
    angle: 0,
    quip,
  };
}
