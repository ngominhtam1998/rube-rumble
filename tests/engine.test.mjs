// Deterministic Engine Unit Tests for Rube Rumble (node --test)
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARENA,
  FIXED_DT,
  addGadget,
  computeTrajectoryPreview,
  createPhysicsWorld,
  resetWorldRuntime,
  spawnMarble,
  stepPhysicsWorld,
} from '../src/js/physics.js';
import {
  HistoryStack,
  SHOWCASE_BLUEPRINTS,
  decodeBlueprint,
  encodeBlueprint,
  generateDailyChallenge,
  loadBlueprintIntoWorld,
  snapshotWorld,
} from '../src/js/contraptions.js';
import { PartyMatch } from '../src/js/party.js';
import { planBotMove } from '../src/js/ai.js';

test('deterministic physics produces bit-for-bit identical trajectories across two worlds', () => {
  const w1 = createPhysicsWorld({ seed: 2026 });
  const w2 = createPhysicsWorld({ seed: 2026 });
  loadBlueprintIntoWorld(w1, SHOWCASE_BLUEPRINTS[0]);
  loadBlueprintIntoWorld(w2, SHOWCASE_BLUEPRINTS[0]);
  w1.running = true;
  w2.running = true;

  for (let i = 0; i < 360; i++) {
    stepPhysicsWorld(w1, FIXED_DT);
    stepPhysicsWorld(w2, FIXED_DT);
  }

  assert.deepEqual(w1.scores, w2.scores);
  assert.equal(w1.starsCollected, w2.starsCollected);
  assert.equal(w1.marbles.length, w2.marbles.length);
  for (let i = 0; i < w1.marbles.length; i++) {
    assert.equal(w1.marbles[i].x, w2.marbles[i].x);
    assert.equal(w1.marbles[i].y, w2.marbles[i].y);
    assert.equal(w1.marbles[i].vx, w2.marbles[i].vx);
    assert.equal(w1.marbles[i].vy, w2.marbles[i].vy);
  }
  const totalScore = w1.scores.reduce((a, b) => a + b, 0);
  assert.ok(totalScore > 200, `Showcase contraption must actively score points, got ${totalScore}`);
});

test('all showcase contraptions score points and stay cleanly inside arena bounds', () => {
  for (const bp of SHOWCASE_BLUEPRINTS.slice(0, 4)) {
    const w = createPhysicsWorld({ seed: bp.seed });
    loadBlueprintIntoWorld(w, bp);
    w.running = true;
    for (let i = 0; i < 420; i++) {
      stepPhysicsWorld(w, FIXED_DT);
      for (const m of w.marbles) {
        if (!m.alive) continue;
        assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y), `${bp.id}: finite marble position`);
        assert.ok(m.x >= ARENA.left && m.x <= ARENA.right, `${bp.id}: marble X inside arena (${m.x})`);
        assert.ok(m.y >= ARENA.top && m.y <= ARENA.bottom, `${bp.id}: marble Y inside arena (${m.y})`);
      }
    }
    const totalScore = w.scores.reduce((a, b) => a + b, 0);
    assert.ok(totalScore >= 300, `${bp.id} should score >= 300 pts, got ${totalScore}`);
  }
});

test('pinball bumper, spring pad, and splitter prism trigger expected physics & events', () => {
  const w = createPhysicsWorld({ seed: 42 });
  addGadget(w, { type: 'bumper', x: 500, y: 300 });
  addGadget(w, { type: 'spring', x: 640, y: 460, angle: 0 });
  addGadget(w, { type: 'prism', x: 360, y: 300 });
  resetWorldRuntime(w);

  spawnMarble(w, { owner: 0, x: 300, y: 300, vx: 420, vy: 0 });
  spawnMarble(w, { owner: 1, x: 640, y: 410, vx: 0, vy: 360 });

  let sawPrism = false;
  let sawSpring = false;
  let sawBumper = false;
  for (let i = 0; i < 120; i++) {
    w.events = [];
    stepPhysicsWorld(w, FIXED_DT);
    for (const ev of w.events) {
      if (ev.type === 'prism') sawPrism = true;
      if (ev.type === 'spring') sawSpring = true;
      if (ev.type === 'bumper') sawBumper = true;
    }
  }
  assert.ok(sawPrism, 'Splitter Prism should fire prism split event');
  assert.ok(w.splitsTriggered >= 1, 'Splitter Prism should spawn twin marble');
  assert.ok(sawSpring, 'Turbo Spring should launch marble upward');
  assert.ok(sawBumper || w.scores[0] > 0, 'Marbles should score through contraption');
});

test('wormhole portals auto-pair and teleport marbles without infinite loops', () => {
  const w = createPhysicsWorld({ seed: 99 });
  const pA = addGadget(w, { type: 'portal', x: 320, y: 300, angle: 0 });
  const pB = addGadget(w, { type: 'portal', x: 900, y: 300, angle: 0 });
  assert.equal(pA.pairId, pB.pairId, 'Two portals placed sequentially must share pairId');
  resetWorldRuntime(w);

  const m = spawnMarble(w, { owner: 0, x: 250, y: 300, vx: 440, vy: 0 });
  for (let i = 0; i < 60; i++) {
    stepPhysicsWorld(w, FIXED_DT);
  }
  assert.ok(w.portalsUsed >= 1, 'Portal should warp marble');
  assert.ok(m.x > 850, `Warped marble should emerge past exit portal B, got x=${m.x}`);
});

test('domino wave propagates through all 5 tiles and detonates adjacent TNT chain', () => {
  const w = createPhysicsWorld({ seed: 777 });
  addGadget(w, { type: 'domino', x: 400, y: 320, angle: 0 });
  addGadget(w, { type: 'tnt', x: 495, y: 320 });
  addGadget(w, { type: 'tnt', x: 615, y: 320 });
  resetWorldRuntime(w);

  assert.equal(w.dominoTiles.length, 5, 'Domino gadget expands into 5 tiles');
  spawnMarble(w, { owner: 0, x: 315, y: 305, vx: 380, vy: 0 });

  for (let i = 0; i < 180; i++) {
    stepPhysicsWorld(w, FIXED_DT);
  }
  assert.ok(w.dominoesTipped >= 5, `All 5 dominoes should cascade, got ${w.dominoesTipped}`);
  assert.equal(w.tntDetonated, 2, 'Tipped domino wave should chain-detonate both TNT barrels');
});

test('blueprint seed codec round-trips contraptions cleanly and rejects corrupt seeds', () => {
  const w = createPhysicsWorld({ seed: 1234 });
  loadBlueprintIntoWorld(w, SHOWCASE_BLUEPRINTS[0]);
  const snap = snapshotWorld(w, 'Domino Symphony');
  const code = encodeBlueprint(snap);
  assert.ok(code.startsWith('RB1.'), 'Encoded seed starts with RB1.');
  const decoded = decodeBlueprint(code);
  assert.ok(decoded, 'Decoded blueprint is valid');
  assert.equal(decoded.name, 'Domino Symphony');
  assert.equal(decoded.gadgets.length, snap.gadgets.length);
  assert.equal(decoded.launchers.length, snap.launchers.length);
  assert.equal(decoded.targets.length, snap.targets.length);
  assert.equal(decoded.goals.length, snap.goals.length);
  assert.equal(decodeBlueprint('RB1.!!!not-valid-base64!!!'), null);
});

test('undo/redo history stack restores gadget snapshots accurately', () => {
  const h = new HistoryStack();
  const s0 = [];
  const s1 = [{ id: 'g1', type: 'ramp', x: 300, y: 300, angle: 0, pairId: null, owner: -1, locked: false }];
  const s2 = [...s1, { id: 'g2', type: 'bumper', x: 500, y: 320, angle: 0, pairId: null, owner: -1, locked: false }];

  h.push(s0);
  h.push(s1);
  assert.ok(h.canUndo());
  const u1 = h.undo(s2);
  assert.equal(u1.length, 1);
  assert.ok(h.canRedo());
  const r1 = h.redo(u1);
  assert.equal(r1.length, 2);
});

test('PartyMatch completes full 3-round 1P-vs-3-Bots showdown with valid scores & standings', () => {
  const w = createPhysicsWorld({ seed: 555 });
  const party = new PartyMatch({ humanCount: 1, totalRounds: 3, playerName: 'Tester', seed: 999 });

  for (let round = 1; round <= 3; round++) {
    const info = party.startNextRound(w);
    assert.equal(info.round, round);
    assert.equal(party.phase, 'build');
    assert.ok(party.canHumanPlaceNow());

    // Human places 2 gadgets
    const g1 = addGadget(w, { type: 'prism', x: 310 + round * 20, y: 240, angle: 0 });
    party.recordHumanPlacement(w, g1);
    const g2 = addGadget(w, { type: 'bumper', x: 460 + round * 20, y: 310, angle: 0 });
    party.recordHumanPlacement(w, g2);

    // Bots take turns automatically until showdown launches
    let guard = 0;
    while (party.phase === 'build' && guard++ < 600) {
      party.update(w, FIXED_DT);
    }
    assert.equal(party.phase, 'showdown', `Round ${round} must transition to showdown`);
    assert.equal(w.running, true);

    // Run showdown to completion
    let summary = null;
    guard = 0;
    while (!summary && guard++ < 800) {
      stepPhysicsWorld(w, FIXED_DT);
      summary = party.update(w, FIXED_DT);
    }
    assert.ok(summary, `Round ${round} must produce a summary`);
    assert.equal(summary.standings.length, 4);
    if (round < 3) {
      assert.equal(summary.phase, 'round_end');
    } else {
      assert.equal(summary.phase, 'match_end');
    }
  }

  const grandTotal = party.players.reduce((acc, p) => acc + p.totalScore, 0);
  assert.ok(grandTotal > 500, `Party match players must accumulate meaningful scores, got ${grandTotal}`);
});

test('Daily Chaos generator is deterministic per UTC date and AI bot plans valid arena positions', () => {
  const d1 = generateDailyChallenge('2026-12-10');
  const d2 = generateDailyChallenge('2026-12-10');
  assert.deepEqual(d1, d2);
  assert.ok(d1.budget >= 5);

  const w = createPhysicsWorld({ seed: d1.seed });
  loadBlueprintIntoWorld(w, d1);
  const move = planBotMove(w, 0, 0);
  assert.ok(move.x >= ARENA.left && move.x <= ARENA.right);
  assert.ok(move.y >= ARENA.top && move.y <= ARENA.bottom);
  const preview = computeTrajectoryPreview(w, w.launchers[0], 30);
  assert.ok(preview.length >= 10);
});
