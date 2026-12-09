// Blueprint serialization (URL-safe shareable seeds), Undo/Redo stack,
// Hand-crafted Showcase Rube Goldberg Contraptions, and Daily Chaos generator.

import {
  ARENA,
  GADGET_ORDER,
  addGadget,
  clamp,
  mulberry32,
  resetWorldRuntime,
} from './physics.js';

const TYPE_TO_CODE = Object.fromEntries(GADGET_ORDER.map((t, i) => [t, i]));
const CODE_TO_TYPE = Object.fromEntries(GADGET_ORDER.map((t, i) => [i, t]));

// Base64url helpers safe in both browser and Node
function toBase64Url(str) {
  let b64;
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(str, 'utf8').toString('base64');
  } else {
    b64 = btoa(unescape(encodeURIComponent(str)));
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u) {
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  return decodeURIComponent(escape(atob(b64)));
}

// Compact deterministic blueprint codec: RB1.<base64url(compactJSON)>
export function encodeBlueprint(snapshot) {
  const payload = {
    v: 1,
    n: (snapshot.name || 'Custom Lab').slice(0, 32),
    s: snapshot.seed ?? 1337,
    g: (snapshot.gadgets || []).map((g) => {
      const row = [
        TYPE_TO_CODE[g.type] ?? 0,
        Math.round(g.x),
        Math.round(g.y),
        Math.round((g.angle || 0) * 1000) / 1000,
      ];
      if (g.pairId !== null && g.pairId !== undefined) row.push(g.pairId);
      return row;
    }),
    l: (snapshot.launchers || []).map((l) => [
      Math.round(l.x),
      Math.round(l.y),
      Math.round((l.angle || 0) * 1000) / 1000,
      Math.round(l.speed ?? 520),
      l.count ?? 4,
      l.owner ?? 0,
    ]),
    t: (snapshot.targets || []).map((t) => [
      Math.round(t.baseX ?? t.x),
      Math.round(t.baseY ?? t.y),
      t.value ?? 150,
      t.jackpot ? 1 : 0,
    ]),
    o: (snapshot.goals || []).map((o) => [
      Math.round(o.x),
      Math.round(o.y),
      o.value ?? 250,
      o.owner ?? -1,
    ]),
  };
  return 'RB1.' + toBase64Url(JSON.stringify(payload));
}

export function decodeBlueprint(code) {
  if (!code || typeof code !== 'string') return null;
  const trimmed = code.trim();
  const raw = trimmed.startsWith('RB1.') ? trimmed.slice(4) : trimmed;
  try {
    const parsed = JSON.parse(fromBase64Url(raw));
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.g)) return null;
    const gadgets = parsed.g.slice(0, 80).map((row) => ({
      type: CODE_TO_TYPE[row[0]] || 'ramp',
      x: clamp(Number(row[1]) || 640, ARENA.left + 20, ARENA.right - 20),
      y: clamp(Number(row[2]) || 340, ARENA.top + 20, ARENA.bottom - 20),
      angle: Number(row[3]) || 0,
      pairId: row.length >= 5 ? Number(row[4]) : null,
      owner: -1,
    }));
    const launchers = Array.isArray(parsed.l) && parsed.l.length > 0
      ? parsed.l.slice(0, 8).map((row) => ({
          x: clamp(Number(row[0]) || 120, ARENA.left + 26, ARENA.right - 26),
          y: clamp(Number(row[1]) || 160, ARENA.top + 26, ARENA.bottom - 26),
          angle: Number(row[2]) || 0.2,
          speed: clamp(Number(row[3]) || 520, 260, 920),
          count: clamp(Number(row[4]) || 4, 1, 10),
          owner: clamp(Number(row[5]) || 0, 0, 3),
          interval: 0.32,
          delay: 0.05,
        }))
      : [{ x: 110, y: 150, angle: 0.18, speed: 520, count: 4, owner: 0, interval: 0.32, delay: 0.05 }];
    const targets = Array.isArray(parsed.t)
      ? parsed.t.slice(0, 20).map((row) => ({
          x: clamp(Number(row[0]) || 640, ARENA.left + 26, ARENA.right - 26),
          y: clamp(Number(row[1]) || 300, ARENA.top + 26, ARENA.bottom - 26),
          value: clamp(Number(row[2]) || 150, 50, 1000),
          jackpot: Boolean(row[3]),
          r: row[3] ? 23 : 18,
        }))
      : [];
    const goals = Array.isArray(parsed.o)
      ? parsed.o.slice(0, 8).map((row) => ({
          x: clamp(Number(row[0]) || 1140, ARENA.left + 36, ARENA.right - 36),
          y: clamp(Number(row[1]) || 540, ARENA.top + 36, ARENA.bottom - 36),
          value: clamp(Number(row[2]) || 250, 100, 1000),
          owner: Number.isFinite(Number(row[3])) ? Number(row[3]) : -1,
          r: 31,
        }))
      : [];
    return {
      name: String(parsed.n || 'Shared Blueprint').slice(0, 32),
      seed: Number(parsed.s) || 1337,
      gadgets,
      launchers,
      targets,
      goals,
      walls: [],
    };
  } catch {
    return null;
  }
}

export function snapshotWorld(world, name = 'Custom Lab') {
  return {
    name,
    seed: world.seed,
    gadgets: world.gadgets.map((g) => ({
      type: g.type,
      x: g.x,
      y: g.y,
      angle: g.angle,
      pairId: g.pairId,
      owner: g.owner,
      locked: g.locked,
    })),
    launchers: world.launchers.map((l) => ({
      x: l.x,
      y: l.y,
      angle: l.angle,
      speed: l.speed,
      count: l.count,
      owner: l.owner,
      interval: l.interval,
      delay: l.delay,
    })),
    targets: world.targets.map((t) => ({
      x: t.baseX ?? t.x,
      y: t.baseY ?? t.y,
      baseX: t.baseX ?? t.x,
      baseY: t.baseY ?? t.y,
      value: t.value,
      jackpot: t.jackpot,
      r: t.r,
      orbitR: t.orbitR,
      orbitSpeed: t.orbitSpeed,
      orbitPhase: t.orbitPhase,
    })),
    goals: world.goals.map((o) => ({
      x: o.x,
      y: o.y,
      value: o.value,
      owner: o.owner,
      r: o.r,
    })),
    walls: (world.walls || []).map((w) => ({ ...w })),
  };
}

export function loadBlueprintIntoWorld(world, bp) {
  world.seed = bp.seed ?? 1337;
  world.gravityY = bp.gravityY ?? 680;
  world.bounceScale = bp.bounceScale ?? 1.0;
  world.speedScale = bp.speedScale ?? 1.0;
  world.comboMultiplierBonus = bp.comboMultiplierBonus ?? 1.0;
  world.blackHoleCenter = Boolean(bp.blackHoleCenter);

  world.gadgets = [];
  world.launchers = (bp.launchers || []).map((l, idx) => ({
    id: `l_${idx}`,
    x: l.x,
    y: l.y,
    angle: l.angle ?? 0,
    speed: l.speed ?? 520,
    count: l.count ?? 4,
    interval: l.interval ?? 0.34,
    delay: l.delay ?? 0.06,
    owner: l.owner ?? 0,
    fired: 0,
    fireTimer: l.delay ?? 0.06,
    recoil: 0,
  }));
  world.targets = (bp.targets || []).map((t, idx) => ({
    id: `t_${idx}`,
    x: t.x,
    y: t.y,
    baseX: t.x,
    baseY: t.y,
    value: t.value ?? 150,
    jackpot: Boolean(t.jackpot),
    r: t.r ?? (t.jackpot ? 23 : 18),
    orbitR: t.orbitR || 0,
    orbitSpeed: t.orbitSpeed || 0,
    orbitPhase: t.orbitPhase || 0,
    collected: false,
    collectedBy: -1,
    anim: 0,
  }));
  world.goals = (bp.goals || []).map((o, idx) => ({
    id: `gl_${idx}`,
    x: o.x,
    y: o.y,
    value: o.value ?? 250,
    owner: o.owner ?? -1,
    r: o.r ?? 31,
    flash: 0,
    scoredCount: 0,
  }));
  world.walls = (bp.walls || []).map((w, idx) => ({
    id: `w_${idx}`,
    ...w,
  }));

  for (const g of bp.gadgets || []) {
    addGadget(world, g);
  }
  resetWorldRuntime(world);
}

// Undo / Redo manager for gadgets list
export class HistoryStack {
  constructor(maxSize = 60) {
    this.maxSize = maxSize;
    this.undoStack = [];
    this.redoStack = [];
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }

  push(gadgets) {
    const snap = gadgets.map((g) => ({
      id: g.id,
      type: g.type,
      x: g.x,
      y: g.y,
      angle: g.angle,
      pairId: g.pairId,
      owner: g.owner,
      locked: g.locked,
    }));
    this.undoStack.push(snap);
    if (this.undoStack.length > this.maxSize) this.undoStack.shift();
    this.redoStack = [];
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo(currentGadgets) {
    if (!this.undoStack.length) return null;
    this.redoStack.push(
      currentGadgets.map((g) => ({
        id: g.id,
        type: g.type,
        x: g.x,
        y: g.y,
        angle: g.angle,
        pairId: g.pairId,
        owner: g.owner,
        locked: g.locked,
      }))
    );
    return this.undoStack.pop();
  }

  redo(currentGadgets) {
    if (!this.redoStack.length) return null;
    this.undoStack.push(
      currentGadgets.map((g) => ({
        id: g.id,
        type: g.type,
        x: g.x,
        y: g.y,
        angle: g.angle,
        pairId: g.pairId,
        owner: g.owner,
        locked: g.locked,
      }))
    );
    return this.redoStack.pop();
  }
}

// 6 Jaw-Dropping Hand-Crafted Showcase Rube Goldberg Contraptions!
// Tuned against exact 1280x720 ARENA (left:26, top:64, right:1254, bottom:632)
export const SHOWCASE_BLUEPRINTS = [
  {
    id: 'symphony-cascade',
    name: 'Domino Symphony',
    subtitle: 'Full Rube Goldberg chain: Ramp → Prism Split → Portals → Domino TNT Finale!',
    seed: 2026,
    launchers: [
      { x: 96, y: 158, angle: 0.14, speed: 510, count: 4, interval: 0.42, delay: 0.05, owner: 0 },
      { x: 96, y: 270, angle: -0.1, speed: 540, count: 2, interval: 0.55, delay: 0.3, owner: 1 },
    ],
    gadgets: [
      { type: 'ramp', x: 250, y: 245, angle: 0.24 },
      { type: 'prism', x: 385, y: 275, angle: 0 },
      { type: 'bumper', x: 500, y: 210, angle: 0 },
      { type: 'bumper', x: 515, y: 345, angle: 0 },
      { type: 'spring', x: 465, y: 490, angle: -0.22 },
      { type: 'portal', x: 655, y: 220, angle: 0, pairId: 0 },
      { type: 'portal', x: 750, y: 470, angle: -0.58, pairId: 0 },
      { type: 'conveyor', x: 640, y: 555, angle: 0.02 },
      { type: 'booster', x: 870, y: 365, angle: -0.18 },
      { type: 'domino', x: 930, y: 255, angle: 0.04 },
      { type: 'tnt', x: 1035, y: 265, angle: 0 },
      { type: 'spinner', x: 895, y: 515, angle: 0 },
      { type: 'magnet', x: 1090, y: 445, angle: 0 },
      { type: 'ramp', x: 1015, y: 350, angle: 0.26 },
    ],
    targets: [
      { x: 320, y: 215, value: 150 },
      { x: 580, y: 275, value: 200 },
      { x: 760, y: 250, value: 200 },
      { x: 965, y: 195, value: 250 },
      { x: 1095, y: 335, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1175, y: 530, value: 300, owner: -1 },
      { x: 1175, y: 190, value: 300, owner: -1 },
    ],
    walls: [],
  },
  {
    id: 'prism-pachinko',
    name: 'Prism Pachinko',
    subtitle: 'Triple-split rainbow avalanche through musical pinball bumpers & TNT!',
    seed: 4242,
    launchers: [
      { x: 640, y: 112, angle: Math.PI / 2 - 0.08, speed: 340, count: 4, interval: 0.36, delay: 0.04, owner: 3 },
    ],
    gadgets: [
      { type: 'prism', x: 640, y: 215, angle: 0 },
      { type: 'prism', x: 510, y: 310, angle: 0 },
      { type: 'prism', x: 770, y: 310, angle: 0 },
      { type: 'bumper', x: 640, y: 345, angle: 0 },
      { type: 'bumper', x: 400, y: 390, angle: 0 },
      { type: 'bumper', x: 880, y: 390, angle: 0 },
      { type: 'bumper', x: 550, y: 455, angle: 0 },
      { type: 'bumper', x: 730, y: 455, angle: 0 },
      { type: 'spring', x: 340, y: 560, angle: -0.35 },
      { type: 'spring', x: 940, y: 560, angle: 0.35 },
      { type: 'tnt', x: 640, y: 525, angle: 0 },
      { type: 'spinner', x: 465, y: 225, angle: 0 },
      { type: 'spinner', x: 815, y: 225, angle: Math.PI },
    ],
    targets: [
      { x: 445, y: 315, value: 150 },
      { x: 835, y: 315, value: 150 },
      { x: 505, y: 520, value: 200 },
      { x: 775, y: 520, value: 200 },
      { x: 640, y: 435, value: 500, jackpot: true },
    ],
    goals: [
      { x: 225, y: 550, value: 300, owner: -1 },
      { x: 1055, y: 550, value: 300, owner: -1 },
    ],
    walls: [],
  },
  {
    id: 'portal-slingshot',
    name: 'Wormhole Orbit',
    subtitle: 'Dual quantum portals + Gravity Well slingshots at hyper velocity!',
    seed: 7777,
    launchers: [
      { x: 112, y: 520, angle: -0.78, speed: 620, count: 4, interval: 0.35, delay: 0.05, owner: 1 },
    ],
    gadgets: [
      { type: 'booster', x: 265, y: 360, angle: -0.58 },
      { type: 'portal', x: 435, y: 210, angle: 0, pairId: 0 },
      { type: 'portal', x: 560, y: 520, angle: -0.72, pairId: 0 },
      { type: 'magnet', x: 690, y: 330, angle: 0 },
      { type: 'prism', x: 745, y: 220, angle: 0 },
      { type: 'portal', x: 915, y: 195, angle: 0, pairId: 1 },
      { type: 'portal', x: 295, y: 170, angle: 0.25, pairId: 1 },
      { type: 'repulsor', x: 895, y: 465, angle: 0 },
      { type: 'bumper', x: 1030, y: 345, angle: 0 },
      { type: 'spring', x: 1045, y: 555, angle: -0.35 },
    ],
    targets: [
      { x: 350, y: 280, value: 150 },
      { x: 645, y: 420, value: 200 },
      { x: 825, y: 245, value: 250 },
      { x: 1030, y: 240, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1165, y: 450, value: 350, owner: -1 },
    ],
    walls: [],
  },
  {
    id: 'tnt-domino-chain',
    name: 'Domino Powder Keg',
    subtitle: 'Three-tier domino highway feeding a cascading TNT barrel explosion!',
    seed: 9001,
    launchers: [
      { x: 115, y: 185, angle: 0.08, speed: 460, count: 3, interval: 0.45, delay: 0.05, owner: 0 },
    ],
    gadgets: [
      { type: 'conveyor', x: 255, y: 235, angle: 0.05 },
      { type: 'domino', x: 390, y: 245, angle: 0.04 },
      { type: 'domino', x: 510, y: 252, angle: 0.04 },
      { type: 'tnt', x: 620, y: 262, angle: 0 },
      { type: 'tnt', x: 735, y: 315, angle: 0 },
      { type: 'tnt', x: 855, y: 375, angle: 0 },
      { type: 'ramp', x: 525, y: 455, angle: 0.2 },
      { type: 'spring', x: 705, y: 545, angle: -0.38 },
      { type: 'prism', x: 870, y: 230, angle: 0 },
      { type: 'bumper', x: 995, y: 310, angle: 0 },
      { type: 'booster', x: 985, y: 495, angle: -0.25 },
    ],
    targets: [
      { x: 455, y: 195, value: 150 },
      { x: 675, y: 215, value: 200 },
      { x: 810, y: 270, value: 250 },
      { x: 1090, y: 255, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1170, y: 430, value: 350, owner: -1 },
    ],
    walls: [],
  },
  {
    id: 'clean-canvas',
    name: 'Blank Workshop',
    subtitle: 'Fresh drafting table with 1 Cannon + 3 Stars + Goal Hoop — build anything!',
    seed: 101,
    launchers: [
      { x: 120, y: 185, angle: 0.12, speed: 520, count: 4, interval: 0.36, delay: 0.05, owner: 0 },
    ],
    gadgets: [],
    targets: [
      { x: 480, y: 300, value: 150 },
      { x: 790, y: 255, value: 250 },
      { x: 940, y: 445, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1150, y: 520, value: 300, owner: -1 },
    ],
    walls: [],
  },
];

// Deterministic Daily Chaos Challenge generator (same seed for everyone on a UTC date, or pick challenge #1-#5!)
export const DAILY_CHALLENGES = [
  {
    id: 'ch-1',
    name: 'Challenge #1: Twin Peaks',
    desc: 'Use up to 5 gadgets to collect all 4 Stars and sink a marble in the Goal Hoop!',
    budget: 5,
    seed: 31415,
    launchers: [
      { x: 110, y: 470, angle: -0.78, speed: 600, count: 4, interval: 0.38, delay: 0.05, owner: 0 },
    ],
    walls: [
      { x: 480, y: 445, w: 220, h: 16, angle: -Math.PI / 2 },
      { x: 820, y: 250, w: 210, h: 16, angle: -Math.PI / 2 },
    ],
    gadgets: [
      { type: 'bumper', x: 650, y: 360, angle: 0, locked: true },
    ],
    targets: [
      { x: 315, y: 225, value: 200 },
      { x: 645, y: 190, value: 250 },
      { x: 650, y: 525, value: 250 },
      { x: 1015, y: 235, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1140, y: 525, value: 400, owner: -1 },
    ],
  },
  {
    id: 'ch-2',
    name: 'Challenge #2: Quantum Vault',
    desc: 'Route your shot past the steel vault divider with up to 6 gadgets!',
    budget: 6,
    seed: 27182,
    launchers: [
      { x: 120, y: 165, angle: 0.15, speed: 530, count: 4, interval: 0.36, delay: 0.05, owner: 1 },
    ],
    walls: [
      { x: 640, y: 315, w: 360, h: 18, angle: Math.PI / 2 },
      { x: 965, y: 430, w: 230, h: 16, angle: 0 },
    ],
    gadgets: [
      { type: 'tnt', x: 965, y: 380, angle: 0, locked: true },
    ],
    targets: [
      { x: 425, y: 260, value: 200 },
      { x: 430, y: 515, value: 250 },
      { x: 965, y: 255, value: 300 },
      { x: 1125, y: 530, value: 500, jackpot: true },
    ],
    goals: [
      { x: 830, y: 545, value: 400, owner: -1 },
    ],
  },
  {
    id: 'ch-3',
    name: 'Challenge #3: Zero-G Ricochet',
    desc: 'Low gravity! Bounce and split marbles across the floating constellation.',
    budget: 6,
    seed: 16180,
    gravityY: 220,
    bounceScale: 1.15,
    launchers: [
      { x: 115, y: 350, angle: -0.25, speed: 520, count: 4, interval: 0.35, delay: 0.05, owner: 2 },
    ],
    walls: [
      { x: 640, y: 350, w: 180, h: 16, angle: 0.78 },
    ],
    gadgets: [
      { type: 'magnet', x: 640, y: 350, angle: 0, locked: true },
    ],
    targets: [
      { x: 400, y: 175, value: 200 },
      { x: 410, y: 530, value: 200 },
      { x: 880, y: 185, value: 300 },
      { x: 880, y: 520, value: 500, jackpot: true },
    ],
    goals: [
      { x: 1155, y: 345, value: 450, owner: -1 },
    ],
  },
];

export function generateDailyChallenge(dateKey = null) {
  const today = dateKey || new Date().toISOString().slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < today.length; i++) {
    hash ^= today.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rng = mulberry32(hash >>> 0);
  const baseIdx = Math.floor(rng() * DAILY_CHALLENGES.length);
  const template = DAILY_CHALLENGES[baseIdx];
  // Perturb non-jackpot star positions slightly deterministically for today's date
  const targets = template.targets.map((t) => ({
    ...t,
    x: clamp(Math.round(t.x + (rng() - 0.5) * 60), ARENA.left + 120, ARENA.right - 120),
    y: clamp(Math.round(t.y + (rng() - 0.5) * 50), ARENA.top + 80, ARENA.bottom - 80),
  }));
  return {
    ...template,
    id: `daily-${today}`,
    name: `Daily Chaos (${today})`,
    seed: hash >>> 0,
    targets,
  };
}
