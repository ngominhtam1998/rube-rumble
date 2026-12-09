// High-Contrast Tactile Toybox-Meets-Blueprint-Neon Canvas2D Renderer for Rube Rumble
// Locked 60fps, pooled FX particles, shockwaves, floating popups, hitstop & spring screen-shake.

import {
  ARENA,
  GADGET_DEFS,
  PLAYER_COLORS,
  PORTAL_PAIR_COLORS,
  WORLD_H,
  WORLD_W,
  computeTrajectoryPreview,
} from './physics.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Juice FX state
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakeMag = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.hitstop = 0;
    this.bgTime = 0;

    // Offscreen pre-baked blueprint drafting backdrop for ultra-smooth 60fps
    this.bgCanvas = null;
    this._bakeBackdrop();
    this.resize();
  }

  _bakeBackdrop() {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const g = c.getContext('2d');

    // Deep atmospheric midnight drafting-table radial gradient
    const bgGrad = g.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.45, 80, WORLD_W * 0.5, WORLD_H * 0.5, 820);
    bgGrad.addColorStop(0, '#132038');
    bgGrad.addColorStop(0.58, '#0c1426');
    bgGrad.addColorStop(1, '#070b15');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Arena recessed drafting board surface
    g.save();
    this._roundRect(g, ARENA.left, ARENA.top, ARENA.width, ARENA.height, 16);
    const boardGrad = g.createLinearGradient(0, ARENA.top, 0, ARENA.bottom);
    boardGrad.addColorStop(0, '#101b31');
    boardGrad.addColorStop(1, '#0b1324');
    g.fillStyle = boardGrad;
    g.fill();
    g.clip();

    // Subtle minor blueprint grid (32px)
    g.strokeStyle = 'rgba(100, 180, 255, 0.055)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = ARENA.left + 32; x < ARENA.right; x += 32) {
      g.moveTo(x + 0.5, ARENA.top);
      g.lineTo(x + 0.5, ARENA.bottom);
    }
    for (let y = ARENA.top + 32; y < ARENA.bottom; y += 32) {
      g.moveTo(ARENA.left, y + 0.5);
      g.lineTo(ARENA.right, y + 0.5);
    }
    g.stroke();

    // Major blueprint grid (128px) + subtle crosshair intersections
    g.strokeStyle = 'rgba(100, 200, 255, 0.11)';
    g.beginPath();
    for (let x = ARENA.left + 128; x < ARENA.right; x += 128) {
      g.moveTo(x + 0.5, ARENA.top);
      g.lineTo(x + 0.5, ARENA.bottom);
    }
    for (let y = ARENA.top + 128; y < ARENA.bottom; y += 128) {
      g.moveTo(ARENA.left, y + 0.5);
      g.lineTo(ARENA.right, y + 0.5);
    }
    g.stroke();

    // Subtle inner vignette
    const vig = g.createRadialGradient(
      WORLD_W * 0.5,
      (ARENA.top + ARENA.bottom) * 0.5,
      260,
      WORLD_W * 0.5,
      (ARENA.top + ARENA.bottom) * 0.5,
      740
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,6,14,0.42)');
    g.fillStyle = vig;
    g.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

    // Drafting ruler tick marks along top and bottom inner edge
    g.strokeStyle = 'rgba(148, 210, 255, 0.18)';
    g.beginPath();
    for (let x = ARENA.left + 16; x < ARENA.right; x += 16) {
      const tall = (x - ARENA.left) % 64 === 0 ? 8 : 4;
      g.moveTo(x + 0.5, ARENA.top);
      g.lineTo(x + 0.5, ARENA.top + tall);
      g.moveTo(x + 0.5, ARENA.bottom);
      g.lineTo(x + 0.5, ARENA.bottom - tall);
    }
    g.stroke();
    g.restore();

    // Crisp metallic blueprint frame border + corner rivets
    this._roundRect(g, ARENA.left, ARENA.top, ARENA.width, ARENA.height, 16);
    g.strokeStyle = 'rgba(94, 195, 255, 0.34)';
    g.lineWidth = 2.5;
    g.stroke();

    // Subtle brass corner bolts
    const corners = [
      [ARENA.left + 12, ARENA.top + 12],
      [ARENA.right - 12, ARENA.top + 12],
      [ARENA.left + 12, ARENA.bottom - 12],
      [ARENA.right - 12, ARENA.bottom - 12],
    ];
    for (const [cx, cy] of corners) {
      g.fillStyle = '#33486b';
      g.beginPath();
      g.arc(cx, cy, 4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(148,210,255,0.45)';
      g.lineWidth = 1;
      g.stroke();
    }

    this.bgCanvas = c;
  }

  resize() {
    if (typeof window === 'undefined') return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);

    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = (w - WORLD_W * this.scale) * 0.5;
    this.offsetY = (h - WORLD_H * this.scale) * 0.5;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this.offsetX) / this.scale;
    const y = (clientY - rect.top - this.offsetY) / this.scale;
    return { x, y };
  }

  clearFX() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakeMag = 0;
    this.hitstop = 0;
  }

  addShake(amount) {
    this.shakeMag = Math.min(18, Math.max(this.shakeMag, amount));
  }

  addHitstop(seconds) {
    this.hitstop = Math.max(this.hitstop, seconds);
  }

  spawnBurst(x, y, color, count = 14, speed = 220, size = 4) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 360) this.particles.shift();
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.42 + Math.random() * 0.45,
        maxLife: 0.85,
        size: size * (0.65 + Math.random() * 0.7),
        color,
        confetti: false,
      });
    }
  }

  spawnConfetti(x, y, count = 24) {
    const colors = ['#ff5d73', '#00e5ff', '#7cff6b', '#ffc93c', '#c084fc', '#ffffff'];
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 420) this.particles.shift();
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const spd = 160 + Math.random() * 290;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
        size: 5 + Math.random() * 4,
        color: colors[i % colors.length],
        confetti: true,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 14,
      });
    }
  }

  spawnRing(x, y, color, maxR = 64, lineWidth = 4) {
    if (this.rings.length > 45) this.rings.shift();
    this.rings.push({ x, y, color, r: 8, maxR, life: 0.42, maxLife: 0.42, lineWidth });
  }

  spawnPopup(x, y, text, color = '#ffffff', big = false) {
    if (this.popups.length > 36) this.popups.shift();
    let py = y;
    let px = x;
    // Automatically stagger nearby recent popups so burst scores never overlap!
    for (let pass = 0; pass < 4; pass++) {
      let collided = false;
      for (const existing of this.popups) {
        if (Math.abs(existing.x - px) < 76 && Math.abs(existing.y - py) < 22) {
          py -= 23;
          px += pass % 2 === 0 ? 12 : -12;
          collided = true;
          break;
        }
      }
      if (!collided) break;
    }
    this.popups.push({
      x: Math.max(ARENA.left + 70, Math.min(ARENA.right - 70, px)),
      y: Math.max(ARENA.top + 28, py),
      text,
      color,
      big,
      life: big ? 1.25 : 0.9,
      maxLife: big ? 1.25 : 0.9,
    });
  }

  consumeEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'launch':
          this.spawnBurst(ev.x, ev.y, ev.color || '#ffffff', 8, 150, 3.2);
          break;
        case 'bumper':
          this.spawnRing(ev.x, ev.y, '#ff4d8d', 64, 4);
          this.spawnBurst(ev.x, ev.y, '#ff99be', 10, 210, 3.5);
          this.addShake(3.2);
          break;
        case 'spring':
          this.spawnRing(ev.x, ev.y, '#ff9f1c', 58, 3.5);
          this.spawnBurst(ev.x, ev.y, '#ffd166', 12, 240, 3.5);
          this.addShake(3.0);
          break;
        case 'domino':
          this.spawnBurst(ev.x, ev.y, '#f8fafc', 6, 130, 2.8);
          break;
        case 'portal':
          this.spawnRing(ev.fromX, ev.fromY, '#a855f7', 58, 4);
          this.spawnRing(ev.x, ev.y, '#00e5ff', 68, 4.5);
          this.spawnBurst(ev.x, ev.y, '#00e5ff', 14, 240, 3.5);
          break;
        case 'boost':
          this.spawnRing(ev.x, ev.y, '#22c55e', 62, 4);
          this.spawnBurst(ev.x, ev.y, '#86efac', 12, 260, 3.5);
          break;
        case 'prism':
          this.spawnRing(ev.x, ev.y, '#facc15', 74, 4.5);
          this.spawnConfetti(ev.x, ev.y, 16);
          this.addShake(4.0);
          break;
        case 'explosion':
          this.spawnRing(ev.x, ev.y, '#fde047', ev.radius || 180, 7);
          this.spawnRing(ev.x, ev.y, '#ef4444', (ev.radius || 180) * 0.72, 5);
          this.spawnBurst(ev.x, ev.y, '#ff7b00', 26, 380, 5.5);
          this.spawnBurst(ev.x, ev.y, '#fde047', 16, 260, 4);
          this.addShake(13);
          this.addHitstop(0.036);
          break;
        case 'star':
          this.spawnRing(ev.x, ev.y, '#38bdf8', 72, 4.5);
          this.spawnConfetti(ev.x, ev.y, 16);
          this.addShake(4.2);
          break;
        case 'jackpot':
          this.spawnRing(ev.x, ev.y, '#ffc93c', 110, 6);
          this.spawnConfetti(ev.x, ev.y, 32);
          this.addShake(9.5);
          this.addHitstop(0.042);
          break;
        case 'goal':
          this.spawnRing(ev.x, ev.y, ev.color || '#7cff6b', 96, 5.5);
          this.spawnConfetti(ev.x, ev.y, 26);
          this.addShake(6.5);
          break;
        case 'score': {
          const comboTxt = ev.combo >= 3 ? ` ×${ev.combo}` : '';
          const txt = ev.label ? `${ev.label} +${ev.points}` : `+${ev.points}${comboTxt}`;
          this.spawnPopup(ev.x, ev.y, txt, ev.color || '#ffffff', ev.points >= 250 || Boolean(ev.label));
          break;
        }
        default:
          break;
      }
    }
  }

  updateFX(dt) {
    this.bgTime += dt;
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
    }
    if (this.shakeMag > 0.1) {
      this.shakeMag *= Math.pow(0.0008, dt);
      const a = Math.random() * Math.PI * 2;
      this.shakeX = Math.cos(a) * this.shakeMag;
      this.shakeY = Math.sin(a) * this.shakeMag;
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += (p.confetti ? 260 : 420) * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.confetti) p.rot += p.rotV * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - prog, 3));
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y -= 36 * dt;
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  render(world, uiState = {}) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Outer frame fill
    ctx.fillStyle = '#060a13';
    ctx.fillRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);

    // Apply responsive world transform + screen shake
    ctx.translate(this.offsetX + this.shakeX * this.scale, this.offsetY + this.shakeY * this.scale);
    ctx.scale(this.scale, this.scale);

    // Pre-baked blueprint backdrop
    if (this.bgCanvas) {
      ctx.drawImage(this.bgCanvas, 0, 0);
    }

    // Black Hole Center modifier visual if active
    if (world.blackHoleCenter) {
      this._drawBlackHole(ctx, (ARENA.left + ARENA.right) / 2, (ARENA.top + ARENA.bottom) / 2);
    }

    // Portal quantum tether arcs (drawn under gadgets)
    this._drawPortalLinks(ctx, world);

    // Trajectory dotted previews when building/aiming
    if (!world.running || uiState.showTrajectory) {
      for (const l of world.launchers) {
        this._drawTrajectory(ctx, world, l);
      }
    }

    // Static Arena Walls
    for (const w of world.walls) {
      this._drawWall(ctx, w);
    }

    // Scoring Goals / Hoops
    for (const gl of world.goals) {
      this._drawGoal(ctx, gl);
    }

    // Collectible Stars & Jackpot Crowns
    for (const t of world.targets) {
      if (!t.collected) this._drawTarget(ctx, t);
    }

    // Placed Gadgets
    for (const g of world.gadgets) {
      const isSelected = uiState.selectedId === g.id;
      const isHovered = uiState.hoveredId === g.id;
      this._drawGadget(ctx, g, world, isSelected, isHovered);
    }

    // Expanded Domino Tiles (when running or placed)
    this._drawDominoTiles(ctx, world);

    // Launchers / Cannons
    for (const l of world.launchers) {
      this._drawLauncher(ctx, l, uiState.partyPlayers);
    }

    // Live Marbles & Ribbon Trails
    for (const m of world.marbles) {
      if (m.alive) this._drawMarble(ctx, m);
    }

    // Placement Ghost Preview (when hovering inside arena during Build phase)
    if (uiState.ghost && uiState.ghost.visible) {
      ctx.save();
      ctx.globalAlpha = uiState.ghost.valid ? 0.65 : 0.35;
      this._drawGadget(
        ctx,
        {
          id: 'ghost',
          type: uiState.ghost.type,
          x: uiState.ghost.x,
          y: uiState.ghost.y,
          angle: uiState.ghost.angle,
          pairId: uiState.ghost.nextPairId ?? 0,
          anim: 0,
          spinAngle: uiState.ghost.angle,
          pulsePhase: (this.bgTime * 0.7) % 1,
          exploded: false,
        },
        world,
        true,
        false
      );
      if (!uiState.ghost.valid) {
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(uiState.ghost.x, uiState.ghost.y, 34, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwave Rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles & Confetti
    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.5)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.confetti) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating Score / Combo Popups
    for (const pop of this.popups) {
      const prog = 1 - pop.life / pop.maxLife;
      const alpha = prog < 0.7 ? 1 : Math.max(0, (1 - prog) / 0.3);
      const popScale = prog < 0.14 ? 0.65 + (prog / 0.14) * 0.5 : 1.0;
      ctx.save();
      ctx.translate(pop.x, pop.y);
      ctx.scale(popScale, popScale);
      ctx.globalAlpha = alpha;
      ctx.font = pop.big
        ? '800 18px "Segoe UI", system-ui, -apple-system, sans-serif'
        : '700 14px "Segoe UI", system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 11, 21, 0.88)';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    // Diegetic 5-Second On-Canvas Interactive Hint (never blocks gameplay!)
    if (uiState.canvasHint) {
      this._drawCanvasHint(ctx, uiState.canvasHint);
    }

    ctx.restore();
  }

  _drawBlackHole(ctx, cx, cy) {
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 175);
    grad.addColorStop(0, 'rgba(139, 92, 246, 0.55)');
    grad.addColorStop(0.4, 'rgba(79, 70, 229, 0.18)');
    grad.addColorStop(1, 'rgba(79, 70, 229, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 175, 0, Math.PI * 2);
    ctx.fill();

    // Swirl rings
    for (let i = 0; i < 3; i++) {
      const r = 34 + i * 32;
      ctx.strokeStyle = `rgba(167, 139, 250, ${0.4 - i * 0.1})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const start = this.bgTime * (1.8 - i * 0.4) + i * 2.1;
      ctx.arc(cx, cy, r, start, start + Math.PI * 1.25);
      ctx.stroke();
    }
    ctx.fillStyle = '#09061a';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawPortalLinks(ctx, world) {
    const groups = new Map();
    for (const g of world.gadgets) {
      if (g.type === 'portal' && g.pairId !== null) {
        if (!groups.has(g.pairId)) groups.set(g.pairId, []);
        groups.get(g.pairId).push(g);
      }
    }
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -this.bgTime * 28;
    ctx.lineWidth = 2;
    for (const [pid, pair] of groups.entries()) {
      if (pair.length < 2) continue;
      const pCol = PORTAL_PAIR_COLORS[pid % PORTAL_PAIR_COLORS.length];
      ctx.strokeStyle = pCol.hex + '55';
      ctx.beginPath();
      ctx.moveTo(pair[0].x, pair[0].y);
      const mx = (pair[0].x + pair[1].x) * 0.5;
      const my = (pair[0].y + pair[1].y) * 0.5 - 32;
      ctx.quadraticCurveTo(mx, my, pair[1].x, pair[1].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTrajectory(ctx, world, launcher) {
    const pts = computeTrajectoryPreview(world, launcher, 48);
    const col = PLAYER_COLORS[(launcher.owner ?? 0) % 4];
    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const alpha = (1 - i / pts.length) * 0.55;
      ctx.fillStyle = col.hex;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 3.2 - (i / pts.length) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWall(ctx, w) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle || 0);
    const hw = w.w / 2;
    const hh = (w.h || 16) / 2;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    this._roundRect(ctx, -hw, -hh, w.w, w.h || 16, 6);
    const grad = ctx.createLinearGradient(0, -hh, 0, hh);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Hazard diagonal stripe accent
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.32)';
    ctx.lineWidth = 2;
    for (let x = -hw + 14; x < hw - 8; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x - 4, hh - 2);
      ctx.lineTo(x + 4, -hh + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGoal(ctx, gl) {
    ctx.save();
    ctx.translate(gl.x, gl.y);
    const ownerCol = gl.owner >= 0 ? PLAYER_COLORS[gl.owner % 4].hex : '#7cff6b';
    const r = gl.r || 31;
    const pulse = 1 + Math.sin(this.bgTime * 4) * 0.04 + gl.flash * 0.25;
    ctx.scale(pulse, pulse);

    // Outer neon aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.65);
    aura.addColorStop(0, ownerCol + '66');
    aura.addColorStop(1, ownerCol + '00');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Dark vortex interior
    ctx.fillStyle = '#091122';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Spinning dashed energy hoop
    ctx.save();
    ctx.rotate(this.bgTime * 2.2);
    ctx.strokeStyle = ownerCol;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner bright ring
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gl.owner >= 0 ? `P${gl.owner + 1} HOOP` : 'GOAL', 0, -4);
    ctx.fillStyle = ownerCol;
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`+${gl.value || 250}`, 0, 9);
    ctx.restore();
  }

  _drawTarget(ctx, t) {
    ctx.save();
    const bob = Math.sin(this.bgTime * 3.4 + (t.baseX || 0) * 0.02) * 3.2;
    ctx.translate(t.x, t.y + bob);
    const isJackpot = Boolean(t.jackpot);
    const r = t.r || (isJackpot ? 23 : 18);
    const col = isJackpot ? '#ffc93c' : t.value >= 250 ? '#fbbf24' : '#38bdf8';

    // Glow halo
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
    aura.addColorStop(0, col + '77');
    aura.addColorStop(1, col + '00');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 5-point glossy star
    ctx.save();
    ctx.rotate(Math.sin(this.bgTime * 1.9 + t.x) * 0.16);
    ctx.beginPath();
    const spikes = isJackpot ? 6 : 5;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.48;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.45, col);
    g.addColorStop(1, isJackpot ? '#d97706' : '#0284c7');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Points pill underneath
    ctx.fillStyle = 'rgba(7, 11, 21, 0.78)';
    this._roundRect(ctx, -20, r + 3, 40, 14, 7);
    ctx.fill();
    ctx.fillStyle = isJackpot ? '#ffe594' : '#e0f2fe';
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isJackpot ? `★${t.value}` : `+${t.value}`, 0, r + 10);
    ctx.restore();
  }

  _drawGadget(ctx, g, world, isSelected, isHovered) {
    ctx.save();
    ctx.translate(g.x, g.y);

    // Selection / Hover ring
    if (isSelected || isHovered) {
      ctx.save();
      ctx.strokeStyle = isSelected ? '#ffc93c' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Owner ring badge in Party Mode
    if (g.owner >= 0 && g.id !== 'ghost') {
      const pCol = PLAYER_COLORS[g.owner % 4].hex;
      ctx.save();
      ctx.strokeStyle = pCol + '88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const bouncePop = 1 + (g.anim || 0) * 0.16;

    switch (g.type) {
      case 'ramp': {
        const def = GADGET_DEFS.ramp;
        ctx.rotate(g.angle || 0);
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        this._roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 7);
        const gr = ctx.createLinearGradient(0, -def.h / 2, 0, def.h / 2);
        gr.addColorStop(0, '#9be7ff');
        gr.addColorStop(0.38, '#38bdf8');
        gr.addColorStop(1, '#0369a1');
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // End bolts
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-def.w / 2 + 9, 0, 2.8, 0, Math.PI * 2);
        ctx.arc(def.w / 2 - 9, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'spring': {
        const def = GADGET_DEFS.spring;
        ctx.rotate(g.angle || 0);
        const ext = (g.anim || 0) * 14;
        // Coil zig-zag
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, 6);
        ctx.lineTo(-14, -4 - ext * 0.5);
        ctx.lineTo(-4, 5);
        ctx.lineTo(6, -4 - ext * 0.5);
        ctx.lineTo(16, 5);
        ctx.lineTo(22, -4 - ext * 0.5);
        ctx.stroke();

        // Dark base
        this._roundRect(ctx, -def.w / 2, 2, def.w, 8, 4);
        ctx.fillStyle = '#334155';
        ctx.fill();

        // Glowing top bouncy cushion
        ctx.shadowColor = 'rgba(255,159,28,0.5)';
        ctx.shadowBlur = 12;
        this._roundRect(ctx, -def.w / 2, -def.h / 2 - ext * 0.6, def.w, 11, 5.5);
        const gr = ctx.createLinearGradient(0, -def.h / 2 - ext * 0.6, 0, 4);
        gr.addColorStop(0, '#fde68a');
        gr.addColorStop(0.5, '#ff9f1c');
        gr.addColorStop(1, '#ea580c');
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        break;
      }

      case 'bumper': {
        const r = GADGET_DEFS.bumper.r;
        ctx.scale(bouncePop, bouncePop);
        ctx.shadowColor = 'rgba(255,77,141,0.55)';
        ctx.shadowBlur = 16;
        const gr = ctx.createRadialGradient(-6, -6, 3, 0, 0, r);
        gr.addColorStop(0, '#ffe4ef');
        gr.addColorStop(0.45, '#ff4d8d');
        gr.addColorStop(1, '#9d174d');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Inner neon star cap
        ctx.strokeStyle = '#ffd6e7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'domino': {
        // Draw base rail strip; individual tiles are drawn in _drawDominoTiles (or previewed here if ghost/idle)
        const def = GADGET_DEFS.domino;
        ctx.rotate(g.angle || 0);
        this._roundRect(ctx, -def.w / 2 - 4, 2, def.w + 8, 8, 4);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (g.id === 'ghost' || !world.dominoTiles.some((dt) => dt.gadgetId === g.id)) {
          const halfSpan = ((def.count - 1) * def.spacing) / 2;
          for (let i = 0; i < def.count; i++) {
            const ox = -halfSpan + i * def.spacing;
            this._drawSingleDomino(ctx, ox, 2, 0, i);
          }
        }
        break;
      }

      case 'portal': {
        const r = GADGET_DEFS.portal.r;
        const pCol = PORTAL_PAIR_COLORS[(g.pairId || 0) % PORTAL_PAIR_COLORS.length];
        ctx.scale(bouncePop, bouncePop);
        // Exit direction arrow
        ctx.save();
        ctx.rotate(g.angle || 0);
        ctx.fillStyle = pCol.hex;
        ctx.beginPath();
        ctx.moveTo(r + 14, 0);
        ctx.lineTo(r + 3, -7);
        ctx.lineTo(r + 3, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Swirling portal disk
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
        grad.addColorStop(0, '#09071a');
        grad.addColorStop(0.55, pCol.alt + 'cc');
        grad.addColorStop(1, pCol.hex);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(this.bgTime * 3.4 * ((g.pairId || 0) % 2 === 0 ? 1 : -1));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String.fromCharCode(65 + ((g.pairId || 0) % 26)), 0, 0);
        break;
      }

      case 'conveyor': {
        const def = GADGET_DEFS.conveyor;
        ctx.rotate(g.angle || 0);
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        this._roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 9);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Animated scrolling chevrons
        ctx.save();
        this._roundRect(ctx, -def.w / 2 + 4, -def.h / 2 + 2, def.w - 8, def.h - 4, 6);
        ctx.clip();
        const scroll = (this.bgTime * 68) % 22;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.2;
        for (let x = -def.w / 2 - 22 + scroll; x < def.w / 2 + 22; x += 22) {
          ctx.beginPath();
          ctx.moveTo(x - 5, -5);
          ctx.lineTo(x + 3, 0);
          ctx.lineTo(x - 5, 5);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'magnet': {
        const def = GADGET_DEFS.magnet;
        // Pulsing inward gravity rings
        for (let i = 0; i < 3; i++) {
          const prog = (1 - ((this.bgTime * 0.55 + i / 3) % 1));
          const rr = def.r + prog * (def.fieldR - def.r);
          ctx.strokeStyle = `rgba(129, 140, 248, ${(1 - prog) * 0.34})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Core orb
        ctx.shadowColor = 'rgba(99, 102, 241, 0.7)';
        ctx.shadowBlur = 16;
        const gr = ctx.createRadialGradient(-4, -4, 2, 0, 0, def.r);
        gr.addColorStop(0, '#e0e7ff');
        gr.addColorStop(0.5, '#6366f1');
        gr.addColorStop(1, '#312e81');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(0, 0, def.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#c7d2fe';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Plus / inward dot
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('G', 0, 0.5);
        break;
      }

      case 'repulsor': {
        const def = GADGET_DEFS.repulsor;
        // Pulsing outward shock rings
        for (let i = 0; i < 3; i++) {
          const prog = (this.bgTime * 0.72 + i / 3) % 1;
          const rr = def.r + prog * (def.fieldR - def.r);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - prog) * 0.38})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.shadowColor = 'rgba(244, 63, 94, 0.7)';
        ctx.shadowBlur = 16;
        const gr = ctx.createRadialGradient(-4, -4, 2, 0, 0, def.r);
        gr.addColorStop(0, '#ffe4e6');
        gr.addColorStop(0.5, '#f43f5e');
        gr.addColorStop(1, '#881337');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(0, 0, def.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', 0, 0.5);
        break;
      }

      case 'spinner': {
        const def = GADGET_DEFS.spinner;
        ctx.rotate(g.spinAngle ?? g.angle ?? 0);
        ctx.shadowColor = 'rgba(45, 212, 191, 0.45)';
        ctx.shadowBlur = 10;
        this._roundRect(ctx, -def.arm, -def.thick / 2, def.arm * 2, def.thick, 6);
        const gr = ctx.createLinearGradient(-def.arm, 0, def.arm, 0);
        gr.addColorStop(0, '#14b8a6');
        gr.addColorStop(0.5, '#99f6e4');
        gr.addColorStop(1, '#14b8a6');
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#f0fdfa';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Center brass gear hub
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffc93c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        break;
      }

      case 'tnt': {
        const r = GADGET_DEFS.tnt.r;
        if (g.exploded) {
          // Charred crater mark after detonation
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
          ctx.shadowBlur = 14;
          const gr = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
          gr.addColorStop(0, '#fca5a5');
          gr.addColorStop(0.45, '#ef4444');
          gr.addColorStop(1, '#991b1b');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          // Fuse spark
          const sp = 2.5 + Math.sin(this.bgTime * 24) * 1.4;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, -r - 3, sp, 0, Math.PI * 2);
          ctx.fill();
          // Crisp TNT label
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TNT', 0, 1);
        }
        break;
      }

      case 'booster': {
        const def = GADGET_DEFS.booster;
        ctx.rotate(g.angle || 0);
        ctx.scale(bouncePop, bouncePop);
        // Twin emerald rails (open pass-through)
        ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
        this._roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 8);
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        this._roundRect(ctx, -def.w / 2, -def.h / 2 - 2, def.w, 5, 2.5);
        ctx.fill();
        this._roundRect(ctx, -def.w / 2, def.h / 2 - 3, def.w, 5, 2.5);
        ctx.fill();

        // Animated forward turbo chevrons
        const off = (this.bgTime * 54) % 16;
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 2.4;
        for (let x = -18 + off; x < 22; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x - 6, -6);
          ctx.lineTo(x + 2, 0);
          ctx.lineTo(x - 6, 6);
          ctx.stroke();
        }
        break;
      }

      case 'prism': {
        const r = GADGET_DEFS.prism.r;
        ctx.rotate((g.angle || 0) + Math.sin(this.bgTime * 2) * 0.08);
        ctx.scale(bouncePop, bouncePop);
        ctx.shadowColor = 'rgba(250, 204, 21, 0.65)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(0, -r - 2);
        ctx.lineTo(r + 2, 0);
        ctx.lineTo(0, r + 2);
        ctx.lineTo(-r - 2, 0);
        ctx.closePath();
        const gr = ctx.createLinearGradient(-r, -r, r, r);
        gr.addColorStop(0, '#fef08a');
        gr.addColorStop(0.5, '#facc15');
        gr.addColorStop(0.78, '#38bdf8');
        gr.addColorStop(1, '#f472b6');
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 10.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×2', 0, 0.5);
        break;
      }

      default:
        break;
    }

    // Lock pin icon for fixed challenge/arena gadgets
    if (g.locked) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawSingleDomino(ctx, bx, by, lean, colorIdx) {
    const dDef = GADGET_DEFS.domino;
    const pipColors = ['#ff5d73', '#00e5ff', '#7cff6b', '#ffc93c', '#c084fc'];
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(lean);
    this._roundRect(ctx, -dDef.tileW / 2, -dDef.tileH, dDef.tileW, dDef.tileH, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Colored tactile domino pip stripe
    ctx.fillStyle = pipColors[colorIdx % pipColors.length];
    ctx.fillRect(-dDef.tileW / 2 + 2, -dDef.tileH + 5, dDef.tileW - 4, 8);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -10, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawDominoTiles(ctx, world) {
    for (const tile of world.dominoTiles) {
      ctx.save();
      ctx.translate(tile.baseX, tile.baseY);
      ctx.rotate(tile.surfaceAngle);
      this._drawSingleDomino(ctx, 0, 2, tile.lean, tile.colorIndex);
      ctx.restore();
    }
  }

  _drawLauncher(ctx, l, partyPlayers = null) {
    const col = PLAYER_COLORS[(l.owner ?? 0) % 4];
    const recoil = (l.recoil || 0) * 6;
    ctx.save();
    ctx.translate(l.x, l.y);

    // Subtle mounting halo
    ctx.fillStyle = col.hex + '22';
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();

    // Barrel
    ctx.save();
    ctx.rotate(l.angle || 0);
    ctx.shadowColor = col.glow;
    ctx.shadowBlur = 12;
    this._roundRect(ctx, -6 - recoil, -11, 34, 22, 6);
    const gr = ctx.createLinearGradient(0, -11, 0, 11);
    gr.addColorStop(0, col.light);
    gr.addColorStop(0.5, col.hex);
    gr.addColorStop(1, '#1e293b');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Muzzle ring
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22 - recoil, -8, 5, 16);
    ctx.restore();

    // Turret hub
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col.hex;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Remaining marble count or player label
    const rem = Math.max(0, (l.count ?? 3) - (l.fired ?? 0));
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rem > 0 ? String(rem) : '✓', 0, 0.5);

    // Optional player name tag below cannon in Party mode
    if (partyPlayers && partyPlayers[l.owner]) {
      const p = partyPlayers[l.owner];
      ctx.fillStyle = 'rgba(7,11,21,0.85)';
      this._roundRect(ctx, -34, 20, 68, 16, 8);
      ctx.fill();
      ctx.strokeStyle = col.hex + '88';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = col.light;
      ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(p.shortName || `P${l.owner + 1}`, 0, 28);
    }

    ctx.restore();
  }

  _drawMarble(ctx, m) {
    // Glowing tapered motion trail
    if (m.trail.length > 1) {
      ctx.save();
      for (let i = 1; i < m.trail.length; i++) {
        const t = i / m.trail.length;
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = t * 0.42;
        ctx.lineWidth = m.r * 1.3 * t;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.trail[i - 1].x, m.trail[i - 1].y);
        ctx.lineTo(m.trail[i].x, m.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Glossy 3D sphere marble
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.shadowColor = m.color;
    ctx.shadowBlur = 12;
    const gr = ctx.createRadialGradient(-m.r * 0.35, -m.r * 0.35, 1.5, 0, 0, m.r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.32, m.light || '#ffffff');
    gr.addColorStop(0.75, m.color);
    gr.addColorStop(1, '#0f172a');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Specular highlight dot
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(-m.r * 0.32, -m.r * 0.32, m.r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCanvasHint(ctx, hint) {
    ctx.save();
    const cx = WORLD_W * 0.5;
    const cy = ARENA.top + 30;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    const tw = Math.min(720, ctx.measureText(hint).width + 38);
    this._roundRect(ctx, cx - tw / 2, cy - 17, tw, 34, 17);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, cx, cy);
    ctx.restore();
  }
}
