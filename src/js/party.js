// Party Rumble Mode Engine: 1v3 Bots or 2-4P Local Hot-Seat, Escalating Chaos Modifiers,
// Shared-Board Tactical Turns, Simultaneous Kinetic Showdowns, and Podium Awards.

import {
  PLAYER_COLORS,
  addGadget,
  mulberry32,
  resetWorldRuntime,
} from './physics.js';
import { loadBlueprintIntoWorld } from './contraptions.js';
import { BOT_PERSONAS, planBotMove } from './ai.js';

export const CHAOS_MODIFIERS = Object.freeze([
  {
    id: 'hyper-bounce',
    name: 'HYPER BOUNCE',
    badge: 'BOUNCE ×1.35',
    desc: 'Super-elastic bumpers & walls — wild pinball ricochets!',
    color: '#ff4d8d',
    apply(world) {
      world.bounceScale = 1.35;
    },
  },
  {
    id: 'double-volley',
    name: 'DOUBLE VOLLEY',
    badge: '5 MARBLES EACH',
    desc: 'Every cannon fires a massive 5-marble barrage!',
    color: '#00e5ff',
    apply(world) {
      for (const l of world.launchers) {
        l.count = 5;
        l.interval = 0.26;
      }
    },
  },
  {
    id: 'moon-gravity',
    name: 'LOW-G MOON',
    badge: '45% GRAVITY',
    desc: 'Floaty lunar arcs — springs & portals soar across the arena!',
    color: '#a855f7',
    apply(world) {
      world.gravityY = 310;
    },
  },
  {
    id: 'black-hole',
    name: 'BLACK HOLE CORE',
    badge: 'CENTER SINGULARITY',
    desc: 'A pulsing gravity vortex pulls all marbles toward the center!',
    color: '#c084fc',
    apply(world) {
      world.blackHoleCenter = true;
    },
  },
  {
    id: 'jackpot-fever',
    name: 'JACKPOT FEVER',
    badge: '1.5× POINTS',
    desc: 'All combo multipliers & targets pay 1.5× Chaos Bonus!',
    color: '#ffc93c',
    apply(world) {
      world.comboMultiplierBonus = 1.5;
    },
  },
  {
    id: 'turbo-rumble',
    name: 'TURBO OVERDRIVE',
    badge: '1.25× SPEED',
    desc: 'High-speed hyper-kinetic chain-reaction showdown!',
    color: '#7cff6b',
    apply(world) {
      world.speedScale = 1.25;
      world.bounceScale = 1.15;
    },
  },
]);

export const PARTY_ARENAS = [
  {
    id: 'pinball-pit',
    name: 'Pinball Pit',
    seed: 5101,
    launchers: [
      { x: 94, y: 145, angle: 0.34, speed: 530, count: 3, interval: 0.36, delay: 0.05, owner: 0 },
      { x: 1186, y: 145, angle: Math.PI - 0.34, speed: 530, count: 3, interval: 0.36, delay: 0.08, owner: 1 },
      { x: 94, y: 530, angle: -0.58, speed: 620, count: 3, interval: 0.36, delay: 0.11, owner: 2 },
      { x: 1186, y: 530, angle: -Math.PI + 0.58, speed: 620, count: 3, interval: 0.36, delay: 0.14, owner: 3 },
    ],
    gadgets: [
      { type: 'bumper', x: 640, y: 245, angle: 0, locked: true },
      { type: 'bumper', x: 515, y: 390, angle: 0, locked: true },
      { type: 'bumper', x: 765, y: 390, angle: 0, locked: true },
      { type: 'prism', x: 640, y: 480, angle: 0, locked: true },
    ],
    targets: [
      { x: 350, y: 235, value: 150 },
      { x: 930, y: 235, value: 150 },
      { x: 350, y: 455, value: 200 },
      { x: 930, y: 455, value: 200 },
      { x: 640, y: 350, value: 500, jackpot: true, orbitR: 26, orbitSpeed: 1.5 },
    ],
    goals: [
      { x: 640, y: 565, value: 300, owner: -1 },
      { x: 640, y: 130, value: 300, owner: -1 },
    ],
    walls: [],
  },
  {
    id: 'skybridge-clash',
    name: 'Skybridge Clash',
    seed: 5202,
    launchers: [
      { x: 105, y: 135, angle: 0.18, speed: 550, count: 3, interval: 0.36, delay: 0.05, owner: 0 },
      { x: 1175, y: 135, angle: Math.PI - 0.18, speed: 550, count: 3, interval: 0.36, delay: 0.08, owner: 1 },
      { x: 255, y: 565, angle: -1.12, speed: 660, count: 3, interval: 0.36, delay: 0.11, owner: 2 },
      { x: 1025, y: 565, angle: -Math.PI + 1.12, speed: 660, count: 3, interval: 0.36, delay: 0.14, owner: 3 },
    ],
    walls: [
      { x: 430, y: 315, w: 195, h: 15, angle: 0.14 },
      { x: 850, y: 315, w: 195, h: 15, angle: -0.14 },
    ],
    gadgets: [
      { type: 'tnt', x: 640, y: 325, angle: 0, locked: true },
      { type: 'spring', x: 640, y: 560, angle: 0, locked: true },
      { type: 'spinner', x: 430, y: 205, angle: 0, locked: true },
      { type: 'spinner', x: 850, y: 205, angle: Math.PI, locked: true },
    ],
    targets: [
      { x: 640, y: 175, value: 500, jackpot: true, orbitR: 34, orbitSpeed: 1.7 },
      { x: 315, y: 245, value: 200 },
      { x: 965, y: 245, value: 200 },
      { x: 475, y: 465, value: 200 },
      { x: 805, y: 465, value: 200 },
    ],
    goals: [
      { x: 120, y: 450, value: 300, owner: 0 },
      { x: 1160, y: 450, value: 300, owner: 1 },
    ],
  },
  {
    id: 'domino-colosseum',
    name: 'Domino Colosseum',
    seed: 5303,
    launchers: [
      { x: 110, y: 200, angle: 0.25, speed: 540, count: 3, interval: 0.34, delay: 0.05, owner: 0 },
      { x: 1170, y: 200, angle: Math.PI - 0.25, speed: 540, count: 3, interval: 0.34, delay: 0.08, owner: 1 },
      { x: 110, y: 475, angle: -0.42, speed: 600, count: 3, interval: 0.34, delay: 0.11, owner: 2 },
      { x: 1170, y: 475, angle: -Math.PI + 0.42, speed: 600, count: 3, interval: 0.34, delay: 0.14, owner: 3 },
    ],
    walls: [],
    gadgets: [
      { type: 'domino', x: 485, y: 350, angle: 0, locked: true },
      { type: 'domino', x: 795, y: 350, angle: 0, locked: true },
      { type: 'tnt', x: 640, y: 355, angle: 0, locked: true },
      { type: 'portal', x: 640, y: 155, angle: Math.PI / 2, pairId: 0, locked: true },
      { type: 'portal', x: 640, y: 545, angle: -Math.PI / 2, pairId: 0, locked: true },
    ],
    targets: [
      { x: 355, y: 260, value: 200 },
      { x: 925, y: 260, value: 200 },
      { x: 355, y: 455, value: 200 },
      { x: 925, y: 455, value: 200 },
      { x: 640, y: 255, value: 500, jackpot: true, orbitR: 22, orbitSpeed: -2.0 },
    ],
    goals: [
      { x: 450, y: 555, value: 320, owner: -1 },
      { x: 830, y: 555, value: 320, owner: -1 },
    ],
  },
];

export class PartyMatch {
  constructor({ humanCount = 1, totalRounds = 3, playerName = 'You', seed = 2026 } = {}) {
    this.humanCount = Math.max(1, Math.min(4, humanCount));
    this.totalRounds = Math.max(1, Math.min(5, totalRounds));
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.round = 0; // 1-based once started
    this.phase = 'idle'; // 'build' | 'showdown' | 'round_end' | 'match_end'
    this.currentTurnIdx = 0;
    this.gadgetsPerTurn = 2;
    this.gadgetsPlacedThisTurn = 0;
    this.turnTimer = 22;
    this.showdownTimer = 0;
    this.maxShowdownTime = 9.2;
    this.botThinkTimer = 0;
    this.lastBotQuip = '';
    this.currentModifier = null;
    this.currentArena = null;

    this.players = [];
    for (let i = 0; i < 4; i++) {
      const isBot = i >= this.humanCount;
      const persona = BOT_PERSONAS[(i - this.humanCount + BOT_PERSONAS.length) % BOT_PERSONAS.length];
      const name = isBot
        ? persona.name
        : i === 0
        ? (playerName || 'You').slice(0, 14)
        : `Player ${i + 1}`;
      this.players.push({
        id: i,
        name,
        shortName: isBot ? persona.shortName : name.slice(0, 10),
        isBot,
        personaIdx: isBot ? (i - this.humanCount) % BOT_PERSONAS.length : 0,
        color: PLAYER_COLORS[i].hex,
        totalScore: 0,
        roundScore: 0,
        bestCombo: 0,
        roundWins: 0,
      });
    }
  }

  startNextRound(world) {
    this.round += 1;
    const arena = PARTY_ARENAS[(this.round - 1) % PARTY_ARENAS.length];
    const modIdx = (this.round - 1 + Math.floor(this.rng() * CHAOS_MODIFIERS.length)) % CHAOS_MODIFIERS.length;
    const modifier = CHAOS_MODIFIERS[modIdx];

    this.currentArena = arena;
    this.currentModifier = modifier;
    this.phase = 'build';
    this.currentTurnIdx = 0;
    this.gadgetsPlacedThisTurn = 0;
    this.turnTimer = 24;
    this.showdownTimer = 0;
    this.botThinkTimer = 0.55;
    this.lastBotQuip = '';

    for (const p of this.players) {
      p.roundScore = 0;
    }

    loadBlueprintIntoWorld(world, {
      ...arena,
      seed: arena.seed + this.round * 97,
    });
    modifier.apply(world);
    resetWorldRuntime(world);
    world.running = false;

    return { round: this.round, arena, modifier };
  }

  get activePlayer() {
    return this.players[this.currentTurnIdx] || this.players[0];
  }

  canHumanPlaceNow() {
    return this.phase === 'build' && !this.activePlayer.isBot && this.gadgetsPlacedThisTurn < this.gadgetsPerTurn;
  }

  recordHumanPlacement(world, gadget) {
    if (!this.canHumanPlaceNow()) return false;
    gadget.owner = this.activePlayer.id;
    this.gadgetsPlacedThisTurn += 1;
    if (this.gadgetsPlacedThisTurn >= this.gadgetsPerTurn) {
      this._advanceTurn(world);
    }
    return true;
  }

  finishHumanTurnEarly(world) {
    if (this.phase !== 'build' || this.activePlayer.isBot) return;
    this._advanceTurn(world);
  }

  _advanceTurn(world) {
    this.currentTurnIdx += 1;
    this.gadgetsPlacedThisTurn = 0;
    this.turnTimer = 24;
    this.botThinkTimer = 0.52;
    if (this.currentTurnIdx >= this.players.length) {
      this.startShowdown(world);
    }
  }

  startShowdown(world) {
    this.phase = 'showdown';
    this.showdownTimer = 0;
    resetWorldRuntime(world);
    this.currentModifier.apply(world);
    world.running = true;
  }

  update(world, dt, onBotPlace = null) {
    if (this.phase === 'build') {
      const p = this.activePlayer;
      if (p.isBot) {
        this.botThinkTimer -= dt;
        if (this.botThinkTimer <= 0) {
          const move = planBotMove(world, p.id, p.personaIdx, this.rng);
          const g = addGadget(world, {
            type: move.type,
            x: move.x,
            y: move.y,
            angle: move.angle,
            owner: p.id,
          });
          resetWorldRuntime(world);
          this.currentModifier.apply(world);
          this.lastBotQuip = `${p.name}: "${move.quip}"`;
          if (onBotPlace) onBotPlace(p, g, move.quip);
          this.gadgetsPlacedThisTurn += 1;
          this.botThinkTimer = 0.48;
          if (this.gadgetsPlacedThisTurn >= this.gadgetsPerTurn) {
            this._advanceTurn(world);
          }
        }
      } else {
        this.turnTimer -= dt;
        if (this.turnTimer <= 0) {
          this._advanceTurn(world);
        }
      }
      return null;
    }

    if (this.phase === 'showdown') {
      this.showdownTimer += dt;
      for (let i = 0; i < 4; i++) {
        this.players[i].roundScore = world.scores[i];
        if (world.maxCombos[i] > this.players[i].bestCombo) {
          this.players[i].bestCombo = world.maxCombos[i];
        }
      }

      // Check early settle once all cannons fired and all marbles either scored or stopped
      const allFired = world.launchers.every((l) => l.fired >= (l.count ?? 3));
      const anyActiveMarble = world.marbles.some((m) => m.alive && Math.hypot(m.vx, m.vy) > 28);
      const settledEarly = this.showdownTimer > 3.0 && allFired && !anyActiveMarble;

      if (this.showdownTimer >= this.maxShowdownTime || settledEarly) {
        return this.finishShowdown(world);
      }
    }

    return null;
  }

  finishShowdown(world) {
    world.running = false;
    let topRound = -1;
    let roundWinnerId = 0;
    for (let i = 0; i < 4; i++) {
      this.players[i].roundScore = world.scores[i];
      this.players[i].totalScore += world.scores[i];
      if (world.scores[i] > topRound) {
        topRound = world.scores[i];
        roundWinnerId = i;
      }
    }
    this.players[roundWinnerId].roundWins += 1;

    this.phase = this.round >= this.totalRounds ? 'match_end' : 'round_end';

    const standings = [...this.players].sort((a, b) => b.totalScore - a.totalScore);
    const roundStandings = [...this.players].sort((a, b) => b.roundScore - a.roundScore);

    return {
      phase: this.phase,
      round: this.round,
      totalRounds: this.totalRounds,
      roundWinner: this.players[roundWinnerId],
      standings,
      roundStandings,
      stats: {
        stars: world.starsCollected,
        totalStars: world.totalStars,
        tnt: world.tntDetonated,
        dominoes: world.dominoesTipped,
        portals: world.portalsUsed,
        splits: world.splitsTriggered,
      },
    };
  }
}
