// Deterministic 60Hz Fixed-Timestep 2D Physics & Contraption Engine for Rube Rumble
// Zero DOM / Canvas / external dependencies so Node tests execute the exact simulation.

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const ARENA = Object.freeze({
  left: 26,
  top: 64,
  right: 1254,
  bottom: 632,
  width: 1228,
  height: 568,
});

export const FIXED_DT = 1 / 60;
export const SUBSTEPS = 2;
export const BASE_GRAVITY = 680;
export const MAX_MARBLES = 48;
export const MAX_SPEED = 1150;

export const PLAYER_COLORS = Object.freeze([
  { id: 0, name: 'Coral', hex: '#ff5d73', glow: 'rgba(255,93,115,0.55)', light: '#ff9aa8' },
  { id: 1, name: 'Cyan', hex: '#00e5ff', glow: 'rgba(0,229,255,0.55)', light: '#8cf4ff' },
  { id: 2, name: 'Lime', hex: '#7cff6b', glow: 'rgba(124,255,107,0.55)', light: '#c3ffb8' },
  { id: 3, name: 'Gold', hex: '#ffc93c', glow: 'rgba(255,201,60,0.55)', light: '#ffe594' },
]);

export const PORTAL_PAIR_COLORS = Object.freeze([
  { hex: '#00e5ff', alt: '#ff4fd8' },
  { hex: '#ffb703', alt: '#9b5de5' },
  { hex: '#7cff6b', alt: '#ff5d73' },
  { hex: '#4cc9f0', alt: '#f72585' },
]);

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist2(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function angleNorm(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Closest point on oriented line segment AB to point P
export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-8) return { x: ax, y: ay, t: 0 };
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / len2, 0, 1);
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export const GADGET_DEFS = Object.freeze({
  ramp: {
    id: 'ramp',
    name: 'Steel Ramp',
    short: 'Ramp',
    hotkey: '1',
    color: '#64d2ff',
    accent: '#9be7ff',
    w: 132,
    h: 14,
    rotatable: true,
    cost: 1,
    desc: 'Smooth angled slide to guide marble paths',
  },
  spring: {
    id: 'spring',
    name: 'Turbo Spring',
    short: 'Spring',
    hotkey: '2',
    color: '#ff9f1c',
    accent: '#ffd166',
    w: 84,
    h: 18,
    rotatable: true,
    cost: 1,
    desc: 'High-energy piston launcher pad',
  },
  bumper: {
    id: 'bumper',
    name: 'Pinball Bumper',
    short: 'Bumper',
    hotkey: '3',
    color: '#ff4d8d',
    accent: '#ff99be',
    r: 26,
    rotatable: false,
    cost: 1,
    desc: 'Bouncy arcade ring (+30 combo pts per hit)',
  },
  domino: {
    id: 'domino',
    name: 'Domino Wave',
    short: 'Domino',
    hotkey: '4',
    color: '#f8fafc',
    accent: '#ff5d73',
    w: 112,
    h: 34,
    count: 5,
    spacing: 23,
    tileW: 9,
    tileH: 34,
    rotatable: true,
    cost: 1,
    desc: '5-tile musical cascade that triggers TNT & marbles',
  },
  portal: {
    id: 'portal',
    name: 'Wormhole Portal',
    short: 'Portal',
    hotkey: '5',
    color: '#a855f7',
    accent: '#00e5ff',
    r: 23,
    rotatable: true,
    cost: 1,
    desc: 'Auto-pairs into linked warp gates (exit follows arrow)',
  },
  conveyor: {
    id: 'conveyor',
    name: 'Turbo Conveyor',
    short: 'Belt',
    hotkey: '6',
    color: '#38bdf8',
    accent: '#7dd3fc',
    w: 138,
    h: 18,
    rotatable: true,
    cost: 1,
    desc: 'Motorized chevron belt accelerates marbles sideways',
  },
  magnet: {
    id: 'magnet',
    name: 'Gravity Well',
    short: 'Gravity',
    hotkey: '7',
    color: '#6366f1',
    accent: '#a5b4fc',
    r: 18,
    fieldR: 155,
    rotatable: false,
    cost: 1,
    desc: 'Bends marble trajectories into slingshot orbits',
  },
  repulsor: {
    id: 'repulsor',
    name: 'Pulse Repulsor',
    short: 'Repulse',
    hotkey: '8',
    color: '#f43f5e',
    accent: '#fda4af',
    r: 18,
    fieldR: 140,
    rotatable: false,
    cost: 1,
    desc: 'Blasts nearby marbles outward — great for hijacking!',
  },
  spinner: {
    id: 'spinner',
    name: 'Windmill Spinner',
    short: 'Spinner',
    hotkey: '9',
    color: '#2dd4bf',
    accent: '#99f6e4',
    arm: 58,
    thick: 12,
    speed: 3.3,
    rotatable: true,
    cost: 1,
    desc: 'Motorized kinetic blade that bats marbles sky-high',
  },
  tnt: {
    id: 'tnt',
    name: 'Chain TNT',
    short: 'TNT',
    hotkey: '0',
    color: '#ef4444',
    accent: '#fde047',
    r: 22,
    blastR: 180,
    rotatable: false,
    cost: 1,
    desc: 'Explosive chain barrel (+100 pts & radial shockwave)',
  },
  booster: {
    id: 'booster',
    name: 'Hyper Ring',
    short: 'Boost',
    hotkey: '-',
    color: '#22c55e',
    accent: '#86efac',
    w: 58,
    h: 22,
    rotatable: true,
    cost: 1,
    desc: 'Pass-through speed gate rockets marbles along arrow',
  },
  prism: {
    id: 'prism',
    name: 'Splitter Prism',
    short: 'Prism',
    hotkey: '=',
    color: '#facc15',
    accent: '#fef08a',
    r: 23,
    rotatable: true,
    cost: 1,
    desc: 'Refracts 1 marble into 2 energized marbles!',
  },
});

export const GADGET_ORDER = Object.freeze([
  'ramp',
  'spring',
  'bumper',
  'domino',
  'portal',
  'conveyor',
  'magnet',
  'repulsor',
  'spinner',
  'tnt',
  'booster',
  'prism',
]);

export function createPhysicsWorld(options = {}) {
  const seed = options.seed ?? 1337;
  const world = {
    seed,
    rng: mulberry32(seed),
    tick: 0,
    time: 0,
    running: false,
    gravityX: 0,
    gravityY: options.gravityY ?? BASE_GRAVITY,
    bounceScale: options.bounceScale ?? 1.0,
    speedScale: options.speedScale ?? 1.0,
    comboMultiplierBonus: options.comboMultiplierBonus ?? 1.0,
    blackHoleCenter: Boolean(options.blackHoleCenter),
    gadgets: [],
    launchers: [],
    targets: [],
    goals: [],
    walls: [],
    marbles: [],
    dominoTiles: [], // expanded physical tiles generated on launch/reset
    events: [],
    scores: [0, 0, 0, 0],
    combos: [0, 0, 0, 0],
    maxCombos: [0, 0, 0, 0],
    comboTimers: [0, 0, 0, 0],
    starsCollected: 0,
    totalStars: 0,
    tntDetonated: 0,
    dominoesTipped: 0,
    portalsUsed: 0,
    splitsTriggered: 0,
    nextId: 1,
  };
  return world;
}

export function resetWorldRuntime(world) {
  world.tick = 0;
  world.time = 0;
  world.rng = mulberry32(world.seed);
  world.marbles = [];
  world.events = [];
  world.scores = [0, 0, 0, 0];
  world.combos = [0, 0, 0, 0];
  world.maxCombos = [0, 0, 0, 0];
  world.comboTimers = [0, 0, 0, 0];
  world.starsCollected = 0;
  world.tntDetonated = 0;
  world.dominoesTipped = 0;
  world.portalsUsed = 0;
  world.splitsTriggered = 0;

  for (const g of world.gadgets) {
    g.anim = 0;
    g.exploded = false;
    g.spinAngle = g.angle || 0;
    g.pulsePhase = 0;
    g.hits = 0;
    g.cooldown = 0;
  }

  for (const l of world.launchers) {
    l.fired = 0;
    l.fireTimer = l.delay || 0;
    l.recoil = 0;
  }

  for (const t of world.targets) {
    t.collected = false;
    t.collectedBy = -1;
    t.anim = 0;
    t.baseX = t.baseX ?? t.x;
    t.baseY = t.baseY ?? t.y;
    t.x = t.baseX;
    t.y = t.baseY;
  }
  world.totalStars = world.targets.length;

  for (const gl of world.goals) {
    gl.flash = 0;
    gl.scoredCount = 0;
  }

  // Expand domino gadgets into individual tippable domino tiles
  world.dominoTiles = [];
  const def = GADGET_DEFS.domino;
  for (const g of world.gadgets) {
    if (g.type !== 'domino') continue;
    const count = g.count || def.count;
    const spacing = def.spacing;
    const cos = Math.cos(g.angle || 0);
    const sin = Math.sin(g.angle || 0);
    const halfSpan = ((count - 1) * spacing) / 2;
    for (let i = 0; i < count; i++) {
      const offset = -halfSpan + i * spacing;
      const bx = g.x + cos * offset;
      const by = g.y + sin * offset;
      world.dominoTiles.push({
        id: `${g.id}_${i}`,
        gadgetId: g.id,
        owner: g.owner ?? -1,
        index: i,
        count,
        baseX: bx,
        baseY: by,
        surfaceAngle: g.angle || 0,
        lean: 0, // radians from surface normal (-1.28 .. +1.28)
        angVel: 0,
        tipped: false,
        triggeredNext: false,
        colorIndex: i,
        hitCooldown: 0,
      });
    }
  }
}

export function addGadget(world, gadget) {
  const id = gadget.id ?? `g_${world.nextId++}`;
  const obj = {
    id,
    type: gadget.type,
    x: clamp(Math.round(gadget.x), ARENA.left + 20, ARENA.right - 20),
    y: clamp(Math.round(gadget.y), ARENA.top + 20, ARENA.bottom - 20),
    angle: Number.isFinite(gadget.angle) ? gadget.angle : 0,
    owner: gadget.owner ?? -1,
    pairId: gadget.pairId ?? null,
    locked: Boolean(gadget.locked),
    anim: 0,
    exploded: false,
    spinAngle: gadget.angle || 0,
    pulsePhase: 0,
    hits: 0,
    cooldown: 0,
  };
  if (obj.type === 'portal' && obj.pairId === null) {
    // Auto-pair with an unpaired portal, otherwise start a new pair
    const counts = new Map();
    for (const g of world.gadgets) {
      if (g.type === 'portal' && g.pairId !== null) {
        counts.set(g.pairId, (counts.get(g.pairId) || 0) + 1);
      }
    }
    let openPair = null;
    for (const [pid, cnt] of counts.entries()) {
      if (cnt === 1) {
        openPair = pid;
        break;
      }
    }
    if (openPair !== null) {
      obj.pairId = openPair;
    } else {
      let nextPid = 0;
      while (counts.has(nextPid)) nextPid++;
      obj.pairId = nextPid;
    }
  }
  world.gadgets.push(obj);
  return obj;
}

export function spawnMarble(world, opts) {
  if (world.marbles.length >= MAX_MARBLES) return null;
  const owner = opts.owner ?? 0;
  const pColor = PLAYER_COLORS[owner % PLAYER_COLORS.length];
  const marble = {
    id: `m_${world.nextId++}`,
    owner,
    color: opts.color || pColor.hex,
    light: opts.light || pColor.light,
    x: opts.x,
    y: opts.y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    r: opts.r ?? 11,
    age: 0,
    portalCooldown: 0,
    prismCooldown: 0,
    alive: true,
    trail: [],
    splitGen: opts.splitGen ?? 0,
    scored: false,
  };
  world.marbles.push(marble);
  return marble;
}

function awardPoints(world, owner, basePoints, x, y, label = '', boostCombo = true) {
  const pIdx = owner >= 0 && owner < 4 ? owner : 0;
  if (boostCombo) {
    world.combos[pIdx] = Math.min(25, world.combos[pIdx] + 1);
    world.comboTimers[pIdx] = 2.6;
    if (world.combos[pIdx] > world.maxCombos[pIdx]) {
      world.maxCombos[pIdx] = world.combos[pIdx];
    }
  }
  const mult = (1 + Math.floor((world.combos[pIdx] - 1) / 3) * 0.5) * world.comboMultiplierBonus;
  const pts = Math.round(basePoints * mult);
  world.scores[pIdx] += pts;
  world.events.push({
    type: 'score',
    owner: pIdx,
    points: pts,
    combo: world.combos[pIdx],
    x,
    y,
    label,
    color: PLAYER_COLORS[pIdx].hex,
  });
  return pts;
}

function detonateTNT(world, gadget, triggerOwner, depth = 0) {
  if (gadget.exploded || depth > 8) return;
  gadget.exploded = true;
  gadget.anim = 1.0;
  world.tntDetonated += 1;
  const owner = triggerOwner >= 0 ? triggerOwner : gadget.owner >= 0 ? gadget.owner : 0;
  const blastR = GADGET_DEFS.tnt.blastR;

  awardPoints(world, owner, 100, gadget.x, gadget.y - 16, 'BOOM!');
  world.events.push({
    type: 'explosion',
    x: gadget.x,
    y: gadget.y,
    radius: blastR,
    owner,
    intensity: 1.0,
    pitchIdx: world.combos[owner],
  });

  // Push all marbles in blast radius
  for (const m of world.marbles) {
    if (!m.alive) continue;
    const dx = m.x - gadget.x;
    const dy = m.y - gadget.y;
    const d = Math.hypot(dx, dy);
    if (d < blastR) {
      const falloff = 1 - d / blastR;
      const nx = d > 1 ? dx / d : Math.cos(world.rng() * Math.PI * 2);
      const ny = d > 1 ? dy / d : -1;
      const kick = (520 + 460 * falloff) * world.bounceScale;
      m.vx += nx * kick;
      m.vy += ny * kick - 120 * falloff;
    }
  }

  // Tip nearby domino tiles
  for (const tile of world.dominoTiles) {
    if (tile.tipped) continue;
    const dx = tile.baseX - gadget.x;
    const dy = tile.baseY - gadget.y;
    const d = Math.hypot(dx, dy);
    if (d < blastR * 0.85) {
      const tx = Math.cos(tile.surfaceAngle);
      const ty = Math.sin(tile.surfaceAngle);
      const dir = dx * tx + dy * ty >= 0 ? 1 : -1;
      tile.angVel += dir * 10.5;
      tile.tipped = true;
      tile.owner = owner;
      world.dominoesTipped += 1;
    }
  }

  // Chain-detonate nearby TNT barrels
  for (const other of world.gadgets) {
    if (other.id === gadget.id || other.type !== 'tnt' || other.exploded) continue;
    if (dist2(gadget.x, gadget.y, other.x, other.y) <= blastR * blastR) {
      detonateTNT(world, other, owner, depth + 1);
    }
  }
}

function resolveSegmentCollision(m, ax, ay, bx, by, halfThick, restitution, friction, extraTangential = 0, extraNormalImpulse = 0) {
  const cp = closestPointOnSegment(m.x, m.y, ax, ay, bx, by);
  const dx = m.x - cp.x;
  const dy = m.y - cp.y;
  const d2 = dx * dx + dy * dy;
  const minD = m.r + halfThick;
  if (d2 >= minD * minD) return null;

  const d = Math.sqrt(d2);
  let nx, ny;
  if (d > 1e-5) {
    nx = dx / d;
    ny = dy / d;
  } else {
    const sx = bx - ax;
    const sy = by - ay;
    const sl = Math.hypot(sx, sy) || 1;
    nx = -sy / sl;
    ny = sx / sl;
  }

  // Push out of overlap
  const pen = minD - d;
  m.x += nx * pen;
  m.y += ny * pen;

  const vn = m.vx * nx + m.vy * ny;
  // Tangent vector along A->B
  const sx = bx - ax;
  const sy = by - ay;
  const sl = Math.hypot(sx, sy) || 1;
  const tx = sx / sl;
  const ty = sy / sl;

  let hitStrength = 0;
  if (vn < 0) {
    hitStrength = -vn;
    const bounce = -(1 + restitution) * vn;
    m.vx += nx * bounce;
    m.vy += ny * bounce;

    // Tangential friction
    const vt = m.vx * tx + m.vy * ty;
    m.vx -= tx * vt * friction;
    m.vy -= ty * vt * friction;
  }

  if (extraNormalImpulse > 0) {
    const outSpeed = Math.max(extraNormalImpulse, Math.abs(vn) * 1.15);
    m.vx = m.vx - (m.vx * nx + m.vy * ny) * nx + nx * outSpeed;
    m.vy = m.vy - (m.vx * nx + m.vy * ny) * ny + ny * outSpeed;
    hitStrength = Math.max(hitStrength, outSpeed);
  }

  if (extraTangential !== 0) {
    m.vx += tx * extraTangential;
    m.vy += ty * extraTangential;
  }

  return { x: cp.x, y: cp.y, nx, ny, hitStrength };
}

function findPartnerPortal(world, portal) {
  for (const g of world.gadgets) {
    if (g.type === 'portal' && g.id !== portal.id && g.pairId === portal.pairId) {
      return g;
    }
  }
  return null;
}

export function stepPhysicsWorld(world, dt = FIXED_DT) {
  const scaledDt = dt * world.speedScale;
  const subDt = scaledDt / SUBSTEPS;

  world.tick += 1;
  world.time += scaledDt;

  // Decay combo timers
  for (let i = 0; i < 4; i++) {
    if (world.comboTimers[i] > 0) {
      world.comboTimers[i] = Math.max(0, world.comboTimers[i] - scaledDt);
      if (world.comboTimers[i] === 0) {
        world.combos[i] = 0;
      }
    }
  }

  // Decay animations
  for (const g of world.gadgets) {
    if (g.anim > 0) g.anim = Math.max(0, g.anim - scaledDt * 3.8);
    if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - scaledDt);
    if (g.type === 'repulsor') {
      g.pulsePhase = (g.pulsePhase + scaledDt * 0.72) % 1;
    }
  }
  for (const gl of world.goals) {
    if (gl.flash > 0) gl.flash = Math.max(0, gl.flash - scaledDt * 3.0);
  }
  for (const t of world.targets) {
    if (t.anim > 0) t.anim = Math.max(0, t.anim - scaledDt * 3.0);
    if (!t.collected && t.orbitR && t.orbitSpeed) {
      const a = (t.orbitPhase || 0) + world.time * t.orbitSpeed;
      t.x = t.baseX + Math.cos(a) * t.orbitR;
      t.y = t.baseY + Math.sin(a) * t.orbitR;
    }
  }

  // Fire launchers
  for (const l of world.launchers) {
    if (l.recoil > 0) l.recoil = Math.max(0, l.recoil - scaledDt * 5.0);
    const totalCount = l.count ?? 3;
    if (l.fired < totalCount) {
      l.fireTimer -= scaledDt;
      if (l.fireTimer <= 0) {
        const spd = l.speed ?? 520;
        const spread = (l.fired - (totalCount - 1) / 2) * (l.spread ?? 0.045);
        const ang = l.angle + spread;
        const muzzle = 26;
        const m = spawnMarble(world, {
          owner: l.owner ?? 0,
          x: l.x + Math.cos(ang) * muzzle,
          y: l.y + Math.sin(ang) * muzzle,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
        });
        if (m) {
          l.fired += 1;
          l.fireTimer = l.interval ?? 0.34;
          l.recoil = 1.0;
          world.events.push({
            type: 'launch',
            x: l.x + Math.cos(ang) * muzzle,
            y: l.y + Math.sin(ang) * muzzle,
            angle: ang,
            owner: l.owner ?? 0,
            color: PLAYER_COLORS[(l.owner ?? 0) % 4].hex,
          });
        }
      }
    }
  }

  for (let sub = 0; sub < SUBSTEPS; sub++) {
    // Rotate windmill spinners
    for (const g of world.gadgets) {
      if (g.type === 'spinner') {
        const dir = Math.cos(g.angle || 0) >= 0 ? 1 : -1;
        g.spinAngle = (g.spinAngle ?? g.angle ?? 0) + GADGET_DEFS.spinner.speed * dir * subDt;
      }
    }

    // Update domino tiles
    const dDef = GADGET_DEFS.domino;
    for (const tile of world.dominoTiles) {
      if (tile.hitCooldown > 0) tile.hitCooldown = Math.max(0, tile.hitCooldown - subDt);
      if (tile.tipped || Math.abs(tile.angVel) > 0.05 || Math.abs(tile.lean) > 0.03) {
        const gravDir = tile.lean >= 0 ? 1 : -1;
        tile.angVel += gravDir * 24.0 * Math.sin(Math.min(1.4, Math.abs(tile.lean) + 0.16)) * subDt;
        tile.lean += tile.angVel * subDt;
        if (Math.abs(tile.lean) >= 1.24) {
          tile.lean = Math.sign(tile.lean) * 1.24;
          tile.angVel = 0;
        }
      }
    }

    // Propagate domino chain cascades
    for (let i = 0; i < world.dominoTiles.length; i++) {
      const t = world.dominoTiles[i];
      if (!t.tipped || t.triggeredNext || Math.abs(t.lean) < 0.44) continue;
      t.triggeredNext = true;
      const dir = t.lean >= 0 ? 1 : -1;
      const tx = Math.cos(t.surfaceAngle);
      const ty = Math.sin(t.surfaceAngle);
      const tipX = t.baseX + Math.sin(t.lean) * dDef.tileH * tx + Math.cos(t.lean) * dDef.tileH * ty;
      const tipY = t.baseY + Math.sin(t.lean) * dDef.tileH * ty - Math.cos(t.lean) * dDef.tileH * tx;

      // Knock adjacent domino tile (same or neighboring domino strip!)
      let knockedDomino = false;
      for (let j = 0; j < world.dominoTiles.length; j++) {
        if (i === j) continue;
        const o = world.dominoTiles[j];
        if (o.tipped) continue;
        const ddx = o.baseX - t.baseX;
        const ddy = o.baseY - t.baseY;
        const d = Math.hypot(ddx, ddy);
        if (d < 34) {
          const along = ddx * tx + ddy * ty;
          if (along * dir > 4) {
            o.tipped = true;
            o.owner = t.owner;
            o.angVel = dir * 7.8;
            world.dominoesTipped += 1;
            knockedDomino = true;
            const ownerIdx = t.owner >= 0 ? t.owner : 0;
            awardPoints(world, ownerIdx, 20, o.baseX, o.baseY - 14, '', true);
            world.events.push({
              type: 'domino',
              x: o.baseX,
              y: o.baseY - 14,
              owner: ownerIdx,
              pitchIdx: world.combos[ownerIdx],
            });
          }
        }
      }

      // If final domino tips near a TNT or marble, trigger it!
      if (!knockedDomino) {
        const triggerX = t.baseX + tx * dir * 32;
        const triggerY = t.baseY + ty * dir * 32;
        for (const g of world.gadgets) {
          if (g.type === 'tnt' && !g.exploded && dist2(triggerX, triggerY, g.x, g.y) < 52 * 52) {
            detonateTNT(world, g, t.owner);
          }
        }
        for (const m of world.marbles) {
          if (!m.alive) continue;
          if (dist2(triggerX, triggerY, m.x, m.y) < 42 * 42) {
            m.vx += tx * dir * 340;
            m.vy += ty * dir * 340 - 120;
          }
        }
      }
      // Suppress unused tip vars lint cleanly
      void tipX;
      void tipY;
    }

    // Update each marble
    for (const m of world.marbles) {
      if (!m.alive) continue;
      m.age += subDt;
      if (m.portalCooldown > 0) m.portalCooldown = Math.max(0, m.portalCooldown - subDt);
      if (m.prismCooldown > 0) m.prismCooldown = Math.max(0, m.prismCooldown - subDt);

      // Base gravity
      m.vx += world.gravityX * subDt;
      m.vy += world.gravityY * subDt;

      // Optional chaos modifier: Black Hole Center
      if (world.blackHoleCenter) {
        const cx = (ARENA.left + ARENA.right) / 2;
        const cy = (ARENA.top + ARENA.bottom) / 2;
        const dx = cx - m.x;
        const dy = cy - m.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 22 * 22 && d2 < 240 * 240) {
          const d = Math.sqrt(d2);
          const pull = 125000 / (d2 + 900);
          m.vx += (dx / d) * pull * subDt;
          m.vy += (dy / d) * pull * subDt;
        }
      }

      // Field forces (Gravity Wells & Repulsors)
      for (const g of world.gadgets) {
        if (g.type === 'magnet') {
          const fieldR = GADGET_DEFS.magnet.fieldR;
          const dx = g.x - m.x;
          const dy = g.y - m.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < fieldR * fieldR && d2 > 14 * 14) {
            const d = Math.sqrt(d2);
            const pull = 165000 / (d2 + 850);
            m.vx += (dx / d) * pull * subDt;
            m.vy += (dy / d) * pull * subDt;
          }
        } else if (g.type === 'repulsor') {
          const fieldR = GADGET_DEFS.repulsor.fieldR;
          const dx = m.x - g.x;
          const dy = m.y - g.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < fieldR * fieldR && d2 > 8 * 8) {
            const d = Math.sqrt(d2);
            const pulseBoost = g.pulsePhase < 0.16 ? 2.1 : 1.0;
            const push = (175000 * pulseBoost) / (d2 + 700);
            m.vx += (dx / d) * push * subDt;
            m.vy += (dy / d) * push * subDt;
          }
        }
      }

      // Light aerodynamic drag & speed cap
      const drag = Math.pow(0.996, subDt * 60);
      m.vx *= drag;
      m.vy *= drag;
      const spd = Math.hypot(m.vx, m.vy);
      if (spd > MAX_SPEED) {
        const s = MAX_SPEED / spd;
        m.vx *= s;
        m.vy *= s;
      }

      // Integrate position
      m.x += m.vx * subDt;
      m.y += m.vy * subDt;

      // Arena boundary bounces
      const wallRest = clamp(0.68 * world.bounceScale, 0.35, 0.96);
      if (m.x - m.r < ARENA.left) {
        m.x = ARENA.left + m.r;
        m.vx = Math.abs(m.vx) * wallRest;
      } else if (m.x + m.r > ARENA.right) {
        m.x = ARENA.right - m.r;
        m.vx = -Math.abs(m.vx) * wallRest;
      }
      if (m.y - m.r < ARENA.top) {
        m.y = ARENA.top + m.r;
        m.vy = Math.abs(m.vy) * wallRest;
      } else if (m.y + m.r > ARENA.bottom) {
        m.y = ARENA.bottom - m.r;
        if (Math.abs(m.vy) > 95) {
          m.vy = -Math.abs(m.vy) * clamp(0.55 * world.bounceScale, 0.3, 0.92);
          m.vx *= 0.96;
        } else {
          m.vy = 0;
          m.vx *= 0.985;
        }
      }

      // Static arena walls
      for (const w of world.walls) {
        const halfL = w.w / 2;
        const cos = Math.cos(w.angle || 0);
        const sin = Math.sin(w.angle || 0);
        const ax = w.x - cos * halfL;
        const ay = w.y - sin * halfL;
        const bx = w.x + cos * halfL;
        const by = w.y + sin * halfL;
        const hit = resolveSegmentCollision(
          m,
          ax,
          ay,
          bx,
          by,
          (w.h || 14) / 2,
          clamp(0.62 * world.bounceScale, 0.3, 0.95),
          0.04
        );
        if (hit && hit.hitStrength > 120) {
          world.events.push({ type: 'clink', x: hit.x, y: hit.y, intensity: clamp(hit.hitStrength / 500, 0.2, 1) });
        }
      }

      // Gadget interactions
      for (const g of world.gadgets) {
        if (g.type === 'ramp') {
          const def = GADGET_DEFS.ramp;
          const cos = Math.cos(g.angle || 0);
          const sin = Math.sin(g.angle || 0);
          const half = def.w / 2;
          const hit = resolveSegmentCollision(
            m,
            g.x - cos * half,
            g.y - sin * half,
            g.x + cos * half,
            g.y + sin * half,
            def.h / 2,
            clamp(0.45 * world.bounceScale, 0.25, 0.9),
            0.02
          );
          if (hit && hit.hitStrength > 130) {
            g.anim = 0.6;
            world.events.push({ type: 'clink', x: hit.x, y: hit.y, intensity: clamp(hit.hitStrength / 520, 0.2, 0.9) });
          }
        } else if (g.type === 'conveyor') {
          const def = GADGET_DEFS.conveyor;
          const cos = Math.cos(g.angle || 0);
          const sin = Math.sin(g.angle || 0);
          const half = def.w / 2;
          const hit = resolveSegmentCollision(
            m,
            g.x - cos * half,
            g.y - sin * half,
            g.x + cos * half,
            g.y + sin * half,
            def.h / 2,
            0.25,
            0.01,
            24 * world.speedScale
          );
          if (hit) {
            g.anim = Math.max(g.anim, 0.35);
          }
        } else if (g.type === 'spring') {
          const def = GADGET_DEFS.spring;
          const cos = Math.cos(g.angle || 0);
          const sin = Math.sin(g.angle || 0);
          const half = def.w / 2;
          const hit = resolveSegmentCollision(
            m,
            g.x - cos * half,
            g.y - sin * half,
            g.x + cos * half,
            g.y + sin * half,
            def.h / 2,
            0.85,
            0.0,
            0,
            780 * world.bounceScale
          );
          if (hit) {
            g.anim = 1.0;
            g.hits += 1;
            const pts = awardPoints(world, m.owner, 25, hit.x, hit.y - 12, 'BOING!');
            void pts;
            world.events.push({
              type: 'spring',
              x: hit.x,
              y: hit.y,
              owner: m.owner,
              pitchIdx: world.combos[m.owner],
              color: def.color,
            });
          }
        } else if (g.type === 'bumper') {
          const r = GADGET_DEFS.bumper.r;
          const dx = m.x - g.x;
          const dy = m.y - g.y;
          const d2 = dx * dx + dy * dy;
          const minD = m.r + r;
          if (d2 < minD * minD) {
            const d = Math.sqrt(d2) || 1;
            const nx = dx / d;
            const ny = dy / d;
            m.x = g.x + nx * minD;
            m.y = g.y + ny * minD;
            const kick = Math.max(540 * world.bounceScale, Math.hypot(m.vx, m.vy) * 1.12);
            m.vx = nx * kick;
            m.vy = ny * kick;
            g.anim = 1.0;
            g.hits += 1;
            awardPoints(world, m.owner, 30, g.x, g.y - r - 6, '');
            world.events.push({
              type: 'bumper',
              x: g.x,
              y: g.y,
              owner: m.owner,
              pitchIdx: world.combos[m.owner],
              color: GADGET_DEFS.bumper.color,
            });
          }
        } else if (g.type === 'spinner') {
          const def = GADGET_DEFS.spinner;
          const cos = Math.cos(g.spinAngle);
          const sin = Math.sin(g.spinAngle);
          const ax = g.x - cos * def.arm;
          const ay = g.y - sin * def.arm;
          const bx = g.x + cos * def.arm;
          const by = g.y + sin * def.arm;
          const hit = resolveSegmentCollision(
            m,
            ax,
            ay,
            bx,
            by,
            def.thick / 2,
            0.78 * world.bounceScale,
            0.02,
            0,
            420 * world.bounceScale
          );
          if (hit) {
            const dir = Math.cos(g.angle || 0) >= 0 ? 1 : -1;
            // Tangential bat kick from spinning arm
            const rx = hit.x - g.x;
            const ry = hit.y - g.y;
            m.vx += (-ry * dir) * 4.5;
            m.vy += (rx * dir) * 4.5;
            g.anim = 0.85;
            world.events.push({
              type: 'clink',
              x: hit.x,
              y: hit.y,
              intensity: 0.75,
              pitchIdx: world.combos[m.owner],
            });
          }
        } else if (g.type === 'portal' && m.portalCooldown <= 0) {
          const r = GADGET_DEFS.portal.r;
          if (dist2(m.x, m.y, g.x, g.y) < (r + m.r * 0.55) ** 2) {
            const partner = findPartnerPortal(world, g);
            if (partner) {
              const spd = Math.max(380, Math.hypot(m.vx, m.vy) * 1.06);
              const outAngle = partner.angle || 0;
              m.x = partner.x + Math.cos(outAngle) * (r + m.r + 4);
              m.y = partner.y + Math.sin(outAngle) * (r + m.r + 4);
              m.vx = Math.cos(outAngle) * spd;
              m.vy = Math.sin(outAngle) * spd;
              m.portalCooldown = 0.24;
              m.trail = []; // crisp non-streaking warp trail
              g.anim = 1.0;
              partner.anim = 1.0;
              world.portalsUsed += 1;
              awardPoints(world, m.owner, 45, partner.x, partner.y - 24, 'WARP!');
              world.events.push({
                type: 'portal',
                fromX: g.x,
                fromY: g.y,
                x: partner.x,
                y: partner.y,
                owner: m.owner,
                pitchIdx: world.combos[m.owner],
              });
            }
          }
        } else if (g.type === 'booster') {
          const def = GADGET_DEFS.booster;
          const dx = m.x - g.x;
          const dy = m.y - g.y;
          if (dx * dx + dy * dy < (def.w * 0.55) ** 2 && g.cooldown <= 0) {
            const outSpd = Math.max(790, Math.hypot(m.vx, m.vy) * 1.15);
            const ang = g.angle || 0;
            m.vx = Math.cos(ang) * outSpd;
            m.vy = Math.sin(ang) * outSpd;
            g.anim = 1.0;
            g.cooldown = 0.09;
            awardPoints(world, m.owner, 35, g.x, g.y - 18, 'TURBO!');
            world.events.push({
              type: 'boost',
              x: g.x,
              y: g.y,
              angle: ang,
              owner: m.owner,
              pitchIdx: world.combos[m.owner],
            });
          }
        } else if (g.type === 'tnt' && !g.exploded) {
          const r = GADGET_DEFS.tnt.r;
          if (dist2(m.x, m.y, g.x, g.y) < (r + m.r) ** 2) {
            detonateTNT(world, g, m.owner);
          }
        } else if (g.type === 'prism' && m.prismCooldown <= 0) {
          const r = GADGET_DEFS.prism.r;
          if (dist2(m.x, m.y, g.x, g.y) < (r + m.r) ** 2) {
            const baseAng = Math.atan2(m.vy, m.vx);
            const spd = Math.max(430, Math.hypot(m.vx, m.vy) * 1.02);
            const spread = 0.42; // +/- 24 degrees
            m.vx = Math.cos(baseAng - spread) * spd;
            m.vy = Math.sin(baseAng - spread) * spd;
            m.prismCooldown = 0.48;
            g.anim = 1.0;
            if (m.splitGen < 2 && world.marbles.length < MAX_MARBLES) {
              const twin = spawnMarble(world, {
                owner: m.owner,
                color: m.color,
                light: m.light,
                x: m.x + Math.cos(baseAng + spread) * 8,
                y: m.y + Math.sin(baseAng + spread) * 8,
                vx: Math.cos(baseAng + spread) * spd,
                vy: Math.sin(baseAng + spread) * spd,
                r: Math.max(8.5, m.r - 1),
                splitGen: m.splitGen + 1,
              });
              if (twin) twin.prismCooldown = 0.48;
              world.splitsTriggered += 1;
            }
            awardPoints(world, m.owner, 60, g.x, g.y - 22, 'SPLIT ×2!');
            world.events.push({
              type: 'prism',
              x: g.x,
              y: g.y,
              owner: m.owner,
              pitchIdx: world.combos[m.owner],
            });
          }
        } else if (g.type === 'magnet' || g.type === 'repulsor') {
          // Solid core bounce so marbles orbit cleanly around core
          const r = GADGET_DEFS[g.type].r;
          const dx = m.x - g.x;
          const dy = m.y - g.y;
          const d2 = dx * dx + dy * dy;
          const minD = m.r + r;
          if (d2 < minD * minD) {
            const d = Math.sqrt(d2) || 1;
            const nx = dx / d;
            const ny = dy / d;
            m.x = g.x + nx * minD;
            m.y = g.y + ny * minD;
            const kick = g.type === 'repulsor' ? 620 : 340;
            m.vx = nx * kick;
            m.vy = ny * kick;
            g.anim = 0.9;
          }
        }
      }

      // Marble -> Domino tile tipping
      for (const tile of world.dominoTiles) {
        if (tile.tipped || tile.hitCooldown > 0) continue;
        const nx = Math.sin(tile.surfaceAngle);
        const ny = -Math.cos(tile.surfaceAngle);
        const cx = tile.baseX + nx * (dDef.tileH * 0.5);
        const cy = tile.baseY + ny * (dDef.tileH * 0.5);
        if (dist2(m.x, m.y, cx, cy) < (m.r + 14) ** 2) {
          const tx = Math.cos(tile.surfaceAngle);
          const ty = Math.sin(tile.surfaceAngle);
          const proj = m.vx * tx + m.vy * ty;
          const dir = Math.abs(proj) > 10 ? Math.sign(proj) : 1;
          tile.tipped = true;
          tile.owner = m.owner;
          tile.angVel = dir * 8.6;
          tile.hitCooldown = 0.25;
          world.dominoesTipped += 1;
          m.vx *= 0.84;
          m.vy *= 0.84;
          awardPoints(world, m.owner, 25, cx, cy - 12, 'DOMINO!');
          world.events.push({
            type: 'domino',
            x: cx,
            y: cy,
            owner: m.owner,
            pitchIdx: world.combos[m.owner],
          });
        }
      }

      // Collectible Score Stars
      for (const t of world.targets) {
        if (t.collected) continue;
        const tr = t.r || 18;
        if (dist2(m.x, m.y, t.x, t.y) < (m.r + tr) ** 2) {
          t.collected = true;
          t.collectedBy = m.owner;
          t.anim = 1.0;
          world.starsCollected += 1;
          const label = t.jackpot ? 'JACKPOT!' : t.value >= 250 ? 'GOLD STAR!' : 'STAR!';
          awardPoints(world, m.owner, t.value || 150, t.x, t.y - 16, label, true);
          world.events.push({
            type: t.jackpot ? 'jackpot' : 'star',
            x: t.x,
            y: t.y,
            owner: m.owner,
            value: t.value || 150,
            pitchIdx: world.combos[m.owner],
            color: t.jackpot ? '#ffc93c' : '#38bdf8',
          });
        }
      }

      // Scoring Goal Hoops / Vortexes
      for (const gl of world.goals) {
        const gr = gl.r || 30;
        if (dist2(m.x, m.y, gl.x, gl.y) < (gr + m.r * 0.4) ** 2) {
          m.alive = false;
          m.scored = true;
          gl.flash = 1.0;
          gl.scoredCount += 1;
          // If goal belongs to a specific player (Steal Hoop!), award to hoop owner or marble owner!
          const scorer = gl.owner >= 0 ? gl.owner : m.owner;
          const stolen = gl.owner >= 0 && gl.owner !== m.owner;
          awardPoints(
            world,
            scorer,
            gl.value || 250,
            gl.x,
            gl.y - 26,
            stolen ? 'HIJACKED!' : 'GOAL!',
            true
          );
          world.events.push({
            type: 'goal',
            x: gl.x,
            y: gl.y,
            owner: scorer,
            stolen,
            pitchIdx: world.combos[scorer],
            color: PLAYER_COLORS[scorer % 4].hex,
          });
          break;
        }
      }
    }

    // Marble-to-marble elastic collisions
    for (let i = 0; i < world.marbles.length; i++) {
      const a = world.marbles[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < world.marbles.length; j++) {
        const b = world.marbles[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (minD - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const e = clamp(0.84 * world.bounceScale, 0.5, 0.98);
            const imp = -(1 + e) * velAlongNormal * 0.5;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }
        }
      }
    }
  }

  // Record marble motion trails once per 60Hz frame
  for (const m of world.marbles) {
    if (!m.alive) continue;
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 14) m.trail.shift();
  }

  return world.events;
}

// Fast trajectory preview (pure non-mutating lookahead of a launcher shot for crisp UX!)
export function computeTrajectoryPreview(world, launcher, steps = 58) {
  const pts = [];
  const muzzle = 26;
  const spd = launcher.speed ?? 520;
  let x = launcher.x + Math.cos(launcher.angle) * muzzle;
  let y = launcher.y + Math.sin(launcher.angle) * muzzle;
  let vx = Math.cos(launcher.angle) * spd;
  let vy = Math.sin(launcher.angle) * spd;
  const dt = FIXED_DT;

  for (let i = 0; i < steps; i++) {
    vx += world.gravityX * dt;
    vy += world.gravityY * dt;

    if (world.blackHoleCenter) {
      const cx = (ARENA.left + ARENA.right) / 2;
      const cy = (ARENA.top + ARENA.bottom) / 2;
      const dx = cx - x;
      const dy = cy - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 22 * 22 && d2 < 240 * 240) {
        const d = Math.sqrt(d2);
        const pull = 125000 / (d2 + 900);
        vx += (dx / d) * pull * dt;
        vy += (dy / d) * pull * dt;
      }
    }

    for (const g of world.gadgets) {
      if (g.type === 'magnet') {
        const dx = g.x - x;
        const dy = g.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < GADGET_DEFS.magnet.fieldR ** 2 && d2 > 14 * 14) {
          const d = Math.sqrt(d2);
          const pull = 165000 / (d2 + 850);
          vx += (dx / d) * pull * dt;
          vy += (dy / d) * pull * dt;
        }
      } else if (g.type === 'repulsor') {
        const dx = x - g.x;
        const dy = y - g.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < GADGET_DEFS.repulsor.fieldR ** 2 && d2 > 8 * 8) {
          const d = Math.sqrt(d2);
          const push = 175000 / (d2 + 700);
          vx += (dx / d) * push * dt;
          vy += (dy / d) * push * dt;
        }
      }
    }

    vx *= 0.996;
    vy *= 0.996;
    x += vx * dt;
    y += vy * dt;

    if (x < ARENA.left + 11) {
      x = ARENA.left + 11;
      vx = Math.abs(vx) * 0.68;
    } else if (x > ARENA.right - 11) {
      x = ARENA.right - 11;
      vx = -Math.abs(vx) * 0.68;
    }
    if (y < ARENA.top + 11) {
      y = ARENA.top + 11;
      vy = Math.abs(vy) * 0.68;
    } else if (y > ARENA.bottom - 11) {
      y = ARENA.bottom - 11;
      vy = -Math.abs(vy) * 0.55;
    }

    if (i % 2 === 0) pts.push({ x, y });
  }
  return pts;
}
