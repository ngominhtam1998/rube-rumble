// Rube Rumble — Main Game Orchestrator & Tactile Input Controller
// Connects fixed-timestep PhysicsWorld, Canvas2D Renderer, Procedural SoundEngine,
// PartyMatch, Sandbox Lab, Daily Chaos, Shareable URL Blueprints, and OpenGame SDK Bridge.

import {
  ARENA,
  FIXED_DT,
  GADGET_DEFS,
  GADGET_ORDER,
  PLAYER_COLORS,
  addGadget,
  clamp,
  createPhysicsWorld,
  dist2,
  resetWorldRuntime,
  spawnMarble,
  stepPhysicsWorld,
} from './physics.js';
import {
  HistoryStack,
  SHOWCASE_BLUEPRINTS,
  decodeBlueprint,
  encodeBlueprint,
  generateDailyChallenge,
  loadBlueprintIntoWorld,
  snapshotWorld,
} from './contraptions.js';
import { SoundEngine } from './audio.js';
import { GameRenderer } from './renderer.js';
import { PartyMatch } from './party.js';
import { ACHIEVEMENTS, OGBridge } from './og-bridge.js';

// Crisp custom inline SVG icons for the 12 tactile gadgets in the bottom dock
const GADGET_SVGS = {
  ramp: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="10" width="20" height="5" rx="2.5" transform="rotate(-18 12 12)" fill="#64d2ff" stroke="#e0f2fe" stroke-width="1.3"/></svg>`,
  spring: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 18 L8 13 L11 17 L14 13 L17 17 L19 13" fill="none" stroke="#ffd166" stroke-width="2"/><rect x="3" y="7" width="18" height="4.5" rx="2" fill="#ff9f1c" stroke="#fff" stroke-width="1.1"/></svg>`,
  bumper: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="8.5" fill="#ff4d8d" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="#ffd6e7" stroke-width="1.5"/></svg>`,
  domino: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="6" width="4" height="13" rx="1" fill="#f8fafc"/><rect x="10" y="6" width="4" height="13" rx="1" fill="#f8fafc"/><rect x="16" y="6" width="4" height="13" rx="1" fill="#f8fafc"/><rect x="4.8" y="8" width="2.4" height="3" fill="#ff5d73"/><rect x="10.8" y="8" width="2.4" height="3" fill="#00e5ff"/><rect x="16.8" y="8" width="2.4" height="3" fill="#ffc93c"/></svg>`,
  portal: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="8" fill="#1e103d" stroke="#00e5ff" stroke-width="2.2" stroke-dasharray="4 2"/><circle cx="12" cy="12" r="4" fill="#a855f7"/></svg>`,
  conveyor: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="8" width="20" height="8" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/><path d="M8 10 L11 12 L8 14 M13 10 L16 12 L13 14" fill="none" stroke="#7dd3fc" stroke-width="1.8"/></svg>`,
  magnet: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="9" fill="none" stroke="#818cf8" stroke-width="1.4" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="5" fill="#6366f1" stroke="#e0e7ff" stroke-width="1.4"/></svg>`,
  repulsor: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="9" fill="none" stroke="#fda4af" stroke-width="1.5"/><circle cx="12" cy="12" r="5" fill="#f43f5e" stroke="#fff" stroke-width="1.4"/></svg>`,
  spinner: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="10" width="20" height="4" rx="2" transform="rotate(-35 12 12)" fill="#2dd4bf" stroke="#f0fdfa" stroke-width="1.1"/><circle cx="12" cy="12" r="3.5" fill="#1e293b" stroke="#ffc93c" stroke-width="1.6"/></svg>`,
  tnt: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="13" r="7.5" fill="#ef4444" stroke="#fde047" stroke-width="1.7"/><circle cx="12" cy="4" r="2" fill="#fef08a"/><text x="12" y="15.5" text-anchor="middle" font-size="6.5" font-weight="900" fill="#fff">TNT</text></svg>`,
  booster: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="5" width="18" height="3" rx="1.5" fill="#22c55e"/><rect x="3" y="16" width="18" height="3" rx="1.5" fill="#22c55e"/><path d="M8 9 L12 12 L8 15 M13 9 L17 12 L13 15" fill="none" stroke="#86efac" stroke-width="2"/></svg>`,
  prism: `<svg viewBox="0 0 24 24" width="22" height="22"><polygon points="12,3 21,12 12,21 3,12" fill="#facc15" stroke="#fff" stroke-width="1.6"/></svg>`,
};

class RubeRumbleApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.topHud = document.getElementById('top-hud');
    this.modePill = document.getElementById('mode-pill');
    this.hudCenter = document.getElementById('hud-center');
    this.bottomDock = document.getElementById('bottom-dock');
    this.gadgetTray = document.getElementById('gadget-tray');
    this.toastStack = document.getElementById('toast-stack');
    this.menuOverlay = document.getElementById('menu-overlay');
    this.modalBackdrop = document.getElementById('modal-backdrop');
    this.modalCard = document.getElementById('modal-card');

    this.btnHome = document.getElementById('btn-home');
    this.btnShare = document.getElementById('btn-share');
    this.btnRanks = document.getElementById('btn-ranks');
    this.btnMute = document.getElementById('btn-mute');
    this.btnFull = document.getElementById('btn-full');
    this.btnHelp = document.getElementById('btn-help');
    this.btnRotL = document.getElementById('btn-rot-l');
    this.btnRotR = document.getElementById('btn-rot-r');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnDrop = document.getElementById('btn-drop');
    this.btnClear = document.getElementById('btn-clear');
    this.btnLaunch = document.getElementById('btn-launch');

    this.world = createPhysicsWorld({ seed: 2026 });
    this.renderer = new GameRenderer(this.canvas);
    this.sound = new SoundEngine();
    this.og = new OGBridge();
    this.history = new HistoryStack();

    // App State
    this.mode = 'menu'; // 'menu' | 'sandbox' | 'party' | 'daily'
    this.paused = false;
    this.selectedTool = 'ramp';
    this.toolAngle = 0.2;
    this.selectedGadgetId = null;
    this.hoveredGadgetId = null;
    this.draggingGadget = null;
    this.dragOffset = { x: 0, y: 0 };
    this.pointer = { x: 640, y: 340, inside: false };

    // Menu configuration
    this.partyHumans = 1;
    this.partyRounds = 3;

    // Mode specifics
    this.currentBlueprintId = SHOWCASE_BLUEPRINTS[0].id;
    this.currentBlueprintName = SHOWCASE_BLUEPRINTS[0].name;
    this.party = null;
    this.dailyChallenge = null;
    this.dailyCleared = false;
    this.dailyBaseCount = 0;
    this.sandboxSubmittedThisRun = false;

    // 5-second interactive tutorial progress
    this.tutorialPlaced = false;
    this.tutorialLaunched = false;

    // Attract-mode auto-loop timer on Title Menu
    this.attractTimer = 0;
    this.attractIdx = 0;

    // Loop timing
    this.lastTs = 0;
    this.accum = 0;
    this.hudDirty = true;

    this._buildGadgetTray();
    this._bindEvents();
    this._initPlatformBridge();

    // Check if URL carries a shared blueprint seed (#bp=RB1....)
    const hashBp = this._readHashBlueprint();
    if (hashBp) {
      this.enterSandbox(hashBp);
      this.showToast(`Loaded shared contraption: ${hashBp.name}!`, '#00e5ff');
    } else {
      this.enterMenu();
    }

    // Expose safe debug/QA handle for automated verification
    window.__RUBE_RUMBLE__ = this;

    requestAnimationFrame((ts) => this._loop(ts));
  }

  _initPlatformBridge() {
    this.og.onPause((paused) => {
      this.paused = paused;
    });
    this.og.onHostMute((muted) => {
      this.sound.setHostMuted(muted);
      this._syncMuteBtn();
    });
    this.og.onPlayerChange((handle) => {
      if (handle && this.party && !this.party.players[0].isBot) {
        this.party.players[0].name = handle.slice(0, 14);
        this.party.players[0].shortName = handle.slice(0, 10);
        this.hudDirty = true;
      }
    });
    this.og.initAsync();
  }

  _readHashBlueprint() {
    const h = window.location.hash || '';
    const m = h.match(/bp=([A-Za-z0-9._-]+)/);
    if (!m) return null;
    return decodeBlueprint(m[1]);
  }

  _buildGadgetTray() {
    this.gadgetTray.innerHTML = '';
    for (const id of GADGET_ORDER) {
      const def = GADGET_DEFS[id];
      const btn = document.createElement('button');
      btn.className = 'gadget-btn';
      btn.dataset.tool = id;
      btn.style.setProperty('--gcol', def.color);
      btn.title = `${def.name} (${def.hotkey}) — ${def.desc}`;
      btn.innerHTML = `
        <span class="g-key">${def.hotkey}</span>
        <span class="g-icon">${GADGET_SVGS[id] || ''}</span>
        <span class="g-label">${def.short}</span>
      `;
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.selectTool(id);
      });
      this.gadgetTray.appendChild(btn);
    }
    this.selectTool('ramp');
  }

  selectTool(id) {
    if (!GADGET_DEFS[id]) return;
    this.selectedTool = id;
    this.selectedGadgetId = null;
    if (id === 'ramp') this.toolAngle = 0.22;
    else if (id === 'spring' || id === 'domino' || id === 'conveyor' || id === 'booster') this.toolAngle = 0;
    else this.toolAngle = 0;

    for (const el of this.gadgetTray.querySelectorAll('.gadget-btn')) {
      el.classList.toggle('selected', el.dataset.tool === id);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    // Menu buttons
    document.getElementById('btn-start-party').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this.enterParty();
    });
    document.getElementById('btn-start-sandbox').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this.enterSandbox();
    });
    document.getElementById('btn-start-daily').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this.enterDaily();
    });

    // Party setup segment toggles
    document.getElementById('seg-humans').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      this.sound.playClick();
      this.partyHumans = Number(btn.dataset.humans) || 1;
      for (const b of document.querySelectorAll('#seg-humans .seg-btn')) {
        b.classList.toggle('active', b === btn);
      }
    });
    document.getElementById('seg-rounds').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      this.sound.playClick();
      this.partyRounds = Number(btn.dataset.rounds) || 3;
      for (const b of document.querySelectorAll('#seg-rounds .seg-btn')) {
        b.classList.toggle('active', b === btn);
      }
    });

    // Top HUD actions
    this.btnHome.addEventListener('click', () => {
      this.sound.playClick();
      this.enterMenu();
    });
    this.btnShare.addEventListener('click', () => {
      this.sound.playClick();
      this.openShareModal();
    });
    this.btnRanks.addEventListener('click', () => {
      this.sound.playClick();
      this.openLeaderboardModal();
    });
    this.btnMute.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.setMuted(!this.sound.userMuted);
      this._syncMuteBtn();
    });
    this.btnFull.addEventListener('click', () => {
      this.sound.playClick();
      this.og.requestFullscreen();
    });
    this.btnHelp.addEventListener('click', () => {
      this.sound.playClick();
      this.openHelpModal();
    });

    // Bottom Dock actions
    this.btnRotL.addEventListener('click', () => this.rotateCurrent(-Math.PI / 12));
    this.btnRotR.addEventListener('click', () => this.rotateCurrent(Math.PI / 12));
    this.btnUndo.addEventListener('click', () => this.doUndo());
    this.btnRedo.addEventListener('click', () => this.doRedo());
    this.btnDrop.addEventListener('click', () => this.dropExtraMarble());
    this.btnClear.addEventListener('click', () => this.clearUserGadgets());
    this.btnLaunch.addEventListener('click', () => this.handlePrimaryAction());

    // Modal close on backdrop click
    this.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.modalBackdrop) this.closeModal();
    });

    // Canvas Pointer interactions (Mouse + Touch)
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointermove', (e) => {
      const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.pointer.inside =
        pt.x >= ARENA.left && pt.x <= ARENA.right && pt.y >= ARENA.top && pt.y <= ARENA.bottom;

      if (this.draggingGadget) {
        this.draggingGadget.x = clamp(Math.round(pt.x + this.dragOffset.x), ARENA.left + 26, ARENA.right - 26);
        this.draggingGadget.y = clamp(Math.round(pt.y + this.dragOffset.y), ARENA.top + 26, ARENA.bottom - 26);
        resetWorldRuntime(this.world);
        if (this.mode === 'party' && this.party?.currentModifier) {
          this.party.currentModifier.apply(this.world);
        }
        return;
      }

      const hit = this._hitTestGadget(pt.x, pt.y);
      this.hoveredGadgetId = hit ? hit.id : null;
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
      this.hoveredGadgetId = null;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.mode === 'menu' || !this.modalBackdrop.classList.contains('hidden')) return;
      const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
      if (pt.x < ARENA.left || pt.x > ARENA.right || pt.y < ARENA.top || pt.y > ARENA.bottom) return;

      // Right-click deletes hovered unlocked gadget
      if (e.button === 2) {
        const hit = this._hitTestGadget(pt.x, pt.y);
        if (hit && !hit.locked && this._canEditBoard()) {
          this._deleteGadget(hit.id);
        }
        return;
      }

      // If running in Sandbox, clicking drops a live bonus marble right at pointer!
      if (this.world.running && this.mode === 'sandbox') {
        const owner = Math.floor(Math.random() * 4);
        const m = spawnMarble(this.world, { owner, x: pt.x, y: pt.y, vx: (Math.random() - 0.5) * 160, vy: -80 });
        if (m) {
          this.sound.playLaunch();
          this.renderer.spawnBurst(pt.x, pt.y, m.color, 10, 140, 3);
        }
        return;
      }

      if (!this._canEditBoard()) return;

      // Clicking existing unlocked gadget selects & drags it (only in Sandbox/Daily, not overwriting Party rivals)
      const hit = this._hitTestGadget(pt.x, pt.y);
      if (hit && !hit.locked && this.mode !== 'party') {
        this.selectedGadgetId = hit.id;
        this.draggingGadget = hit;
        this.dragOffset = { x: hit.x - pt.x, y: hit.y - pt.y };
        this.history.push(this.world.gadgets);
        this.sound.playClick();
        return;
      }

      // Place new gadget at pointer
      if (this._isPlacementValid(pt.x, pt.y)) {
        this._placeGadgetAt(pt.x, pt.y);
      } else {
        this.showToast('Too close to a cannon, hoop, or another gadget!', '#ff5d73');
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.draggingGadget) {
        this.draggingGadget = null;
        this._syncDockButtons();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'menu') return;
        e.preventDefault();
        const delta = e.deltaY > 0 ? Math.PI / 16 : -Math.PI / 16;
        this.rotateCurrent(delta);
      },
      { passive: false }
    );

    // Keyboard controls (Desktop-first per OpenGame Jam rules!)
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (!this.modalBackdrop.classList.contains('hidden')) {
          this.closeModal();
        } else if (this.mode !== 'menu') {
          this.selectedGadgetId = null;
        }
        return;
      }

      if (this.mode === 'menu') {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          this.sound.unlock();
          this.enterParty();
        }
        return;
      }

      if (!this.modalBackdrop.classList.contains('hidden')) return;

      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.doRedo();
        else this.doUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        this.doRedo();
        return;
      }

      if (key === ' ') {
        e.preventDefault();
        this.handlePrimaryAction();
        return;
      }
      if (key === 'r') {
        if (this.mode === 'sandbox' || this.mode === 'daily') {
          this.resetSimulation();
        }
        return;
      }
      if (key === 'q' || key === 'arrowleft') {
        this.rotateCurrent(-Math.PI / 12);
        return;
      }
      if (key === 'e' || key === 'arrowright') {
        this.rotateCurrent(Math.PI / 12);
        return;
      }
      if (key === 'm') {
        this.sound.unlock();
        this.sound.setMuted(!this.sound.userMuted);
        this._syncMuteBtn();
        return;
      }
      if (key === 'f') {
        this.og.requestFullscreen();
        return;
      }
      if (key === '?' || key === '/') {
        this.openHelpModal();
        return;
      }
      if (key === 'backspace' || key === 'delete') {
        if (this.selectedGadgetId && this._canEditBoard()) {
          this._deleteGadget(this.selectedGadgetId);
        }
        return;
      }

      // Hotkeys 1-9, 0, -, = select gadgets
      for (const id of GADGET_ORDER) {
        if (GADGET_DEFS[id].hotkey === e.key) {
          this.sound.playClick();
          this.selectTool(id);
          return;
        }
      }
    });
  }

  _canEditBoard() {
    if (this.mode === 'sandbox') return !this.world.running;
    if (this.mode === 'daily') {
      if (this.world.running) return false;
      const used = this.world.gadgets.filter((g) => !g.locked).length;
      return used < (this.dailyChallenge?.budget || 5);
    }
    if (this.mode === 'party') {
      return Boolean(this.party?.canHumanPlaceNow());
    }
    return false;
  }

  _hitTestGadget(x, y) {
    for (let i = this.world.gadgets.length - 1; i >= 0; i--) {
      const g = this.world.gadgets[i];
      const rad = g.type === 'ramp' || g.type === 'conveyor' || g.type === 'domino' ? 42 : 30;
      if (dist2(x, y, g.x, g.y) <= rad * rad) return g;
    }
    return null;
  }

  _isPlacementValid(x, y) {
    if (x < ARENA.left + 26 || x > ARENA.right - 26 || y < ARENA.top + 26 || y > ARENA.bottom - 26) {
      return false;
    }
    for (const l of this.world.launchers) {
      if (dist2(x, y, l.x, l.y) < 52 * 52) return false;
    }
    for (const gl of this.world.goals) {
      if (dist2(x, y, gl.x, gl.y) < 50 * 50) return false;
    }
    for (const g of this.world.gadgets) {
      if (dist2(x, y, g.x, g.y) < 34 * 34) return false;
    }
    return true;
  }

  _placeGadgetAt(x, y) {
    if (this.mode !== 'party') {
      this.history.push(this.world.gadgets);
    }
    const g = addGadget(this.world, {
      type: this.selectedTool,
      x,
      y,
      angle: this.toolAngle,
      owner: this.mode === 'party' ? this.party.activePlayer.id : -1,
    });
    resetWorldRuntime(this.world);
    if (this.mode === 'party' && this.party?.currentModifier) {
      this.party.currentModifier.apply(this.world);
    }
    this.sound.playPlace();
    this.renderer.spawnRing(g.x, g.y, GADGET_DEFS[g.type].color, 52, 3);
    this.tutorialPlaced = true;

    if (this.mode === 'party') {
      this.party.recordHumanPlacement(this.world, g);
      if (this.party.phase === 'showdown') {
        this.sound.setIntensity(1.0);
        this.showToast('3-2-1 RUMBLE LAUNCH!!', '#ffc93c');
      }
    }

    this.hudDirty = true;
    this._syncDockButtons();
  }

  _deleteGadget(id) {
    const idx = this.world.gadgets.findIndex((g) => g.id === id);
    if (idx === -1 || this.world.gadgets[idx].locked) return;
    this.history.push(this.world.gadgets);
    const removed = this.world.gadgets.splice(idx, 1)[0];
    if (this.selectedGadgetId === id) this.selectedGadgetId = null;
    resetWorldRuntime(this.world);
    this.sound.playDelete();
    this.renderer.spawnBurst(removed.x, removed.y, '#ff5d73', 10, 140, 3);
    this.hudDirty = true;
    this._syncDockButtons();
  }

  rotateCurrent(delta) {
    this.sound.playRotate();
    if (this.selectedGadgetId && this._canEditBoard()) {
      const g = this.world.gadgets.find((x) => x.id === this.selectedGadgetId);
      if (g && !g.locked) {
        g.angle = (g.angle || 0) + delta;
        g.spinAngle = g.angle;
        resetWorldRuntime(this.world);
        return;
      }
    }
    this.toolAngle += delta;
  }

  doUndo() {
    if (this.mode === 'party' || this.world.running) return;
    const prev = this.history.undo(this.world.gadgets);
    if (!prev) return;
    this.world.gadgets = [];
    for (const g of prev) addGadget(this.world, g);
    resetWorldRuntime(this.world);
    this.sound.playClick();
    this.hudDirty = true;
    this._syncDockButtons();
  }

  doRedo() {
    if (this.mode === 'party' || this.world.running) return;
    const next = this.history.redo(this.world.gadgets);
    if (!next) return;
    this.world.gadgets = [];
    for (const g of next) addGadget(this.world, g);
    resetWorldRuntime(this.world);
    this.sound.playClick();
    this.hudDirty = true;
    this._syncDockButtons();
  }

  clearUserGadgets() {
    if (this.mode === 'party') return;
    if (this.world.running) this.resetSimulation();
    this.history.push(this.world.gadgets);
    this.world.gadgets = this.world.gadgets.filter((g) => g.locked);
    resetWorldRuntime(this.world);
    this.sound.playDelete();
    this.hudDirty = true;
    this._syncDockButtons();
  }

  dropExtraMarble() {
    if (this.mode !== 'sandbox' || !this.world.running) return;
    const l = this.world.launchers[0] || { x: 140, y: 160, angle: 0.2, speed: 520 };
    const m = spawnMarble(this.world, {
      owner: Math.floor(Math.random() * 4),
      x: l.x + Math.cos(l.angle) * 28,
      y: l.y + Math.sin(l.angle) * 28,
      vx: Math.cos(l.angle) * (l.speed || 520),
      vy: Math.sin(l.angle) * (l.speed || 520),
    });
    if (m) {
      this.sound.playLaunch();
      this.renderer.spawnBurst(m.x, m.y, m.color, 8, 130, 3);
    }
  }

  handlePrimaryAction() {
    this.sound.unlock();
    if (this.mode === 'party') {
      if (this.party?.phase === 'build' && !this.party.activePlayer.isBot) {
        this.sound.playClick();
        this.party.finishHumanTurnEarly(this.world);
        this.hudDirty = true;
        this._syncDockButtons();
      }
      return;
    }

    if (this.world.running) {
      this.resetSimulation();
    } else {
      this.launchSimulation();
    }
  }

  launchSimulation() {
    resetWorldRuntime(this.world);
    if (this.mode === 'daily' && this.dailyChallenge) {
      if (this.dailyChallenge.gravityY) this.world.gravityY = this.dailyChallenge.gravityY;
      if (this.dailyChallenge.bounceScale) this.world.bounceScale = this.dailyChallenge.bounceScale;
    }
    this.world.running = true;
    this.sandboxSubmittedThisRun = false;
    this.dailyCleared = false;
    this.tutorialLaunched = true;
    this.sound.setIntensity(0.95);
    this.sound.playLaunch();
    this.og.recordLaunch();
    const unlocked = this.og.unlockAchievement('first_launch');
    if (unlocked) this.showToast(`★ Unlocked: ${unlocked.title}`, '#ffc93c');
    this.og.trackEvent('contraption_launch', { mode: this.mode });
    this._syncDockButtons();
    this.hudDirty = true;
  }

  resetSimulation() {
    this.world.running = false;
    resetWorldRuntime(this.world);
    if (this.mode === 'daily' && this.dailyChallenge) {
      if (this.dailyChallenge.gravityY) this.world.gravityY = this.dailyChallenge.gravityY;
      if (this.dailyChallenge.bounceScale) this.world.bounceScale = this.dailyChallenge.bounceScale;
    }
    this.renderer.clearFX();
    this.sound.setIntensity(0.1);
    this.sound.playClick();
    this._syncDockButtons();
    this.hudDirty = true;
  }

  // ==================== MODE TRANSITIONS ====================
  enterMenu() {
    this.mode = 'menu';
    this.party = null;
    this.closeModal();
    this.topHud.classList.add('hidden');
    this.bottomDock.classList.add('hidden');
    this.menuOverlay.classList.remove('hidden');
    this.sound.setIntensity(0.25);

    // Live self-looping showcase contraption right behind the title card!
    this.attractIdx = 0;
    this.attractTimer = 0;
    loadBlueprintIntoWorld(this.world, SHOWCASE_BLUEPRINTS[0]);
    this.world.running = true;
    this.renderer.clearFX();
  }

  enterSandbox(customBlueprint = null) {
    this.mode = 'sandbox';
    this.party = null;
    this.closeModal();
    this.menuOverlay.classList.add('hidden');
    this.topHud.classList.remove('hidden');
    this.bottomDock.classList.remove('hidden');
    this.modePill.textContent = 'SANDBOX LAB';
    this.history.clear();
    this.renderer.clearFX();

    const bp = customBlueprint || SHOWCASE_BLUEPRINTS[0];
    this.currentBlueprintId = bp.id || 'custom';
    this.currentBlueprintName = bp.name || 'Custom Lab';
    loadBlueprintIntoWorld(this.world, bp);
    this.world.running = false;
    this.sound.setIntensity(0.1);
    this.hudDirty = true;
    this._syncDockButtons();
  }

  enterDaily() {
    this.mode = 'daily';
    this.party = null;
    this.closeModal();
    this.menuOverlay.classList.add('hidden');
    this.topHud.classList.remove('hidden');
    this.bottomDock.classList.remove('hidden');
    this.modePill.textContent = 'DAILY CHAOS';
    this.history.clear();
    this.renderer.clearFX();

    this.dailyChallenge = generateDailyChallenge();
    this.dailyCleared = false;
    loadBlueprintIntoWorld(this.world, this.dailyChallenge);
    this.dailyBaseCount = this.world.gadgets.filter((g) => g.locked).length;
    this.world.running = false;
    this.sound.setIntensity(0.15);
    this.hudDirty = true;
    this._syncDockButtons();
    this.showToast(`${this.dailyChallenge.name}: Budget ${this.dailyChallenge.budget} gadgets!`, '#c084fc');
  }

  enterParty() {
    this.mode = 'party';
    this.closeModal();
    this.menuOverlay.classList.add('hidden');
    this.topHud.classList.remove('hidden');
    this.bottomDock.classList.remove('hidden');
    this.history.clear();
    this.renderer.clearFX();

    this.party = new PartyMatch({
      humanCount: this.partyHumans,
      totalRounds: this.partyRounds,
      playerName: this.og.playerHandle || 'You',
      seed: Math.floor(Date.now() % 100000),
    });

    const info = this.party.startNextRound(this.world);
    this.sound.setIntensity(0.2);
    this.showToast(`Round 1: ${info.arena.name} — ${info.modifier.name}!`, info.modifier.color);
    this.hudDirty = true;
    this._syncDockButtons();
  }

  // ==================== HUD & DOCK SYNC ====================
  _syncMuteBtn() {
    const m = this.sound.muted;
    this.btnMute.textContent = m ? 'Muted' : 'SFX On';
    this.btnMute.classList.toggle('active', m);
  }

  _syncDockButtons() {
    const isParty = this.mode === 'party';
    this.btnUndo.classList.toggle('hidden', isParty);
    this.btnRedo.classList.toggle('hidden', isParty);
    this.btnClear.classList.toggle('hidden', isParty);
    this.btnDrop.classList.toggle('hidden', !(this.mode === 'sandbox' && this.world.running));

    this.btnUndo.disabled = !this.history.canUndo() || this.world.running;
    this.btnRedo.disabled = !this.history.canRedo() || this.world.running;

    this.btnLaunch.classList.remove('reset-state', 'party-state');

    if (isParty && this.party) {
      if (this.party.phase === 'build') {
        const p = this.party.activePlayer;
        if (p.isBot) {
          this.btnLaunch.textContent = `${p.shortName} Building...`;
          this.btnLaunch.disabled = true;
          this.btnLaunch.classList.add('party-state');
        } else {
          const left = this.party.gadgetsPerTurn - this.party.gadgetsPlacedThisTurn;
          this.btnLaunch.textContent = left > 0 ? `Done (${left} left)` : 'Ready!';
          this.btnLaunch.disabled = false;
          this.btnLaunch.classList.add('party-state');
        }
      } else if (this.party.phase === 'showdown') {
        const rem = Math.max(0, this.party.maxShowdownTime - this.party.showdownTimer).toFixed(1);
        this.btnLaunch.textContent = `Rumble ${rem}s`;
        this.btnLaunch.disabled = true;
        this.btnLaunch.classList.add('reset-state');
      } else {
        this.btnLaunch.textContent = 'Round Complete';
        this.btnLaunch.disabled = true;
      }
      return;
    }

    this.btnLaunch.disabled = false;
    if (this.world.running) {
      this.btnLaunch.textContent = '↺ Reset (R)';
      this.btnLaunch.classList.add('reset-state');
    } else {
      this.btnLaunch.textContent = '▶ Launch (Space)';
    }
  }

  _renderTopHudCenter() {
    if (this.mode === 'sandbox') {
      const totalScore = this.world.scores.reduce((a, b) => a + b, 0);
      const maxCombo = Math.max(...this.world.maxCombos);
      const opts = SHOWCASE_BLUEPRINTS.map(
        (b) => `<option value="${b.id}" ${b.id === this.currentBlueprintId ? 'selected' : ''}>${b.name}</option>`
      ).join('');
      const customOpt =
        this.currentBlueprintId === 'custom'
          ? `<option value="custom" selected>${this.currentBlueprintName}</option>`
          : '';
      this.hudCenter.innerHTML = `
        <select id="bp-select" class="blueprint-select" aria-label="Showcase Contraptions">
          ${opts}${customOpt}
        </select>
        <div class="stat-chip">Score <strong id="hud-score">${totalScore.toLocaleString()}</strong></div>
        <div class="stat-chip">Max Combo <strong id="hud-combo">×${maxCombo}</strong></div>
        <div class="stat-chip">Stars <strong id="hud-stars">${this.world.starsCollected}/${this.world.totalStars}</strong></div>
      `;
      const sel = document.getElementById('bp-select');
      if (sel) {
        sel.addEventListener('change', () => {
          const bp = SHOWCASE_BLUEPRINTS.find((x) => x.id === sel.value);
          if (bp) {
            this.sound.playClick();
            this.currentBlueprintId = bp.id;
            this.currentBlueprintName = bp.name;
            this.history.clear();
            loadBlueprintIntoWorld(this.world, bp);
            this.world.running = false;
            this.renderer.clearFX();
            this._syncDockButtons();
            this.hudDirty = true;
            this.showToast(`Loaded: ${bp.name}`, '#00e5ff');
          }
        });
      }
    } else if (this.mode === 'daily' && this.dailyChallenge) {
      const placed = this.world.gadgets.filter((g) => !g.locked).length;
      const left = Math.max(0, this.dailyChallenge.budget - placed);
      const score = this.world.scores[0];
      this.hudCenter.innerHTML = `
        <div class="stat-chip">${this.dailyChallenge.name}</div>
        <div class="stat-chip">Budget <strong style="color:${left > 0 ? '#7cff6b' : '#ff5d73'}">${left}/${this.dailyChallenge.budget}</strong></div>
        <div class="stat-chip">Stars <strong>${this.world.starsCollected}/${this.world.totalStars}</strong></div>
        <div class="stat-chip">Score <strong>${score.toLocaleString()}</strong></div>
      `;
    } else if (this.mode === 'party' && this.party) {
      this.modePill.textContent = `PARTY • R${this.party.round}/${this.party.totalRounds}`;
      const mod = this.party.currentModifier;
      const pills = this.party.players
        .map((p, idx) => {
          const liveTotal = p.totalScore + (this.party.phase === 'showdown' ? this.world.scores[idx] : 0);
          const isActive = this.party.phase === 'build' && this.party.currentTurnIdx === idx;
          return `
            <div class="player-pill ${isActive ? 'active-turn' : ''}" style="--pcol:${p.color}">
              <span class="player-dot"></span>
              <span>${p.shortName}</span>
              <span class="player-score" data-pscore="${idx}">${liveTotal.toLocaleString()}</span>
            </div>
          `;
        })
        .join('');
      this.hudCenter.innerHTML = `
        <div class="party-pills">${pills}</div>
        ${mod ? `<span class="mod-pill" title="${mod.desc}">${mod.name}</span>` : ''}
      `;
    }
  }

  _updateLiveHudNumbers() {
    if (this.mode === 'sandbox') {
      const scoreEl = document.getElementById('hud-score');
      const comboEl = document.getElementById('hud-combo');
      const starsEl = document.getElementById('hud-stars');
      if (scoreEl) scoreEl.textContent = this.world.scores.reduce((a, b) => a + b, 0).toLocaleString();
      if (comboEl) comboEl.textContent = `×${Math.max(...this.world.maxCombos)}`;
      if (starsEl) starsEl.textContent = `${this.world.starsCollected}/${this.world.totalStars}`;
    } else if (this.mode === 'party' && this.party) {
      for (let i = 0; i < 4; i++) {
        const el = this.hudCenter.querySelector(`[data-pscore="${i}"]`);
        if (el) {
          const liveTotal = this.party.players[i].totalScore + (this.party.phase === 'showdown' ? this.world.scores[i] : 0);
          el.textContent = liveTotal.toLocaleString();
        }
      }
      if (this.party.phase === 'showdown') {
        const rem = Math.max(0, this.party.maxShowdownTime - this.party.showdownTimer).toFixed(1);
        this.btnLaunch.textContent = `Rumble ${rem}s`;
      }
    } else if (this.mode === 'daily') {
      this._renderTopHudCenter();
    }
  }

  // ==================== MODALS ====================
  openModal(html) {
    this.modalCard.innerHTML = html;
    this.modalBackdrop.classList.remove('hidden');
  }

  closeModal() {
    this.modalBackdrop.classList.add('hidden');
  }

  openShareModal() {
    const snap = snapshotWorld(this.world, this.currentBlueprintName);
    const seedCode = encodeBlueprint(snap);
    const shareUrl = `${window.location.origin}${window.location.pathname}#bp=${seedCode}`;

    const unlocked = this.og.unlockAchievement('blueprint_sharer');
    if (unlocked) this.showToast(`★ Unlocked: ${unlocked.title}`, '#ffc93c');

    this.openModal(`
      <div class="modal-head">
        <h3>Share or Import Contraption Seed</h3>
        <button class="modal-close" id="m-close">✕</button>
      </div>
      <p style="margin:0 0 10px;font-size:13px;color:#cbd5e1;">
        Copy this deterministic blueprint code (or full URL) to share your exact contraption — or paste any <code>RB1...</code> code below to load it!
      </p>
      <textarea id="seed-textarea" class="seed-box" spellcheck="false">${seedCode}</textarea>
      <div class="modal-row">
        <button id="btn-copy-code" class="btn-primary">Copy Seed Code</button>
        <button id="btn-copy-url" class="btn-secondary">Copy Share URL</button>
        <button id="btn-load-seed" class="btn-gold">Load Pasted Seed</button>
      </div>
    `);

    document.getElementById('m-close').onclick = () => this.closeModal();
    document.getElementById('btn-copy-code').onclick = () => {
      navigator.clipboard?.writeText(seedCode).catch(() => {});
      this.sound.playClick();
      this.showToast('Seed code copied to clipboard!', '#7cff6b');
    };
    document.getElementById('btn-copy-url').onclick = () => {
      try {
        window.history.replaceState(null, '', `#bp=${seedCode}`);
      } catch {
        // ignore
      }
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      this.sound.playClick();
      this.showToast('Shareable URL updated & copied!', '#00e5ff');
    };
    document.getElementById('btn-load-seed').onclick = () => {
      const txt = document.getElementById('seed-textarea').value.trim();
      const extracted = txt.includes('#bp=') ? txt.split('#bp=')[1] : txt;
      const decoded = decodeBlueprint(extracted);
      if (!decoded) {
        this.showToast('Invalid blueprint seed format!', '#ff5d73');
        return;
      }
      this.sound.playStar(false);
      this.closeModal();
      this.enterSandbox(decoded);
      this.showToast(`Loaded contraption: ${decoded.name}!`, '#7cff6b');
    };
  }

  async openLeaderboardModal() {
    this.openModal(`
      <div class="modal-head">
        <h3>Leaderboards &amp; Achievements</h3>
        <button class="modal-close" id="m-close">✕</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <button class="seg-btn active" data-board="party_high_score">Party Rumble</button>
        <button class="seg-btn" data-board="sandbox_combo_score">Sandbox Lab</button>
        <button class="seg-btn" data-board="daily_chaos_score">Daily Chaos</button>
      </div>
      <div id="lb-rows" class="standings-list">Loading scores...</div>
      <h4 style="margin:12px 0 6px;font-size:13px;color:#ffc93c;text-transform:uppercase;letter-spacing:0.06em;">
        Achievements (${this.og.save.unlocked.length}/${ACHIEVEMENTS.length})
      </h4>
      <div class="ach-grid">
        ${ACHIEVEMENTS.map((a) => {
          const ok = this.og.save.unlocked.includes(a.id);
          return `<div class="ach-item ${ok ? 'unlocked' : ''}"><b>${ok ? '★ ' : '○ '}${a.title}</b><span>${a.desc}</span></div>`;
        }).join('')}
      </div>
    `);

    document.getElementById('m-close').onclick = () => this.closeModal();

    const loadBoard = async (key) => {
      const rowsEl = document.getElementById('lb-rows');
      if (!rowsEl) return;
      const entries = await this.og.getLeaderboard(key);
      if (!entries.length) {
        rowsEl.innerHTML = `<div class="standing-row"><span style="color:#94a3b8">No scores recorded yet — launch a contraption or finish a Party match!</span></div>`;
        return;
      }
      rowsEl.innerHTML = entries
        .slice(0, 5)
        .map(
          (e) => `
          <div class="standing-row ${e.rank === 1 ? 'rank-1' : ''}">
            <div class="standing-left"><span class="rank-badge">${e.rank}</span><span>${e.name}</span></div>
            <div class="standing-pts"><strong>${Number(e.score).toLocaleString()}</strong></div>
          </div>
        `
        )
        .join('');
    };

    for (const btn of this.modalCard.querySelectorAll('[data-board]')) {
      btn.addEventListener('click', () => {
        for (const b of this.modalCard.querySelectorAll('[data-board]')) b.classList.remove('active');
        btn.classList.add('active');
        loadBoard(btn.dataset.board);
      });
    }
    loadBoard('party_high_score');
  }

  openHelpModal() {
    this.openModal(`
      <div class="modal-head">
        <h3>Controls &amp; Contraption Guide</h3>
        <button class="modal-close" id="m-close">✕</button>
      </div>
      <div class="help-list">
        <div class="help-item"><kbd>Left Click</kbd> Place gadget / Drag to move</div>
        <div class="help-item"><kbd>Right Click</kbd> Remove gadget</div>
        <div class="help-item"><kbd>Q / E</kbd> or <kbd>Wheel</kbd> Rotate gadget</div>
        <div class="help-item"><kbd>Space</kbd> Launch / Finish Party Turn</div>
        <div class="help-item"><kbd>1 – =</kbd> Select any of 12 gadgets</div>
        <div class="help-item"><kbd>R</kbd> Reset run to tweak build</div>
        <div class="help-item"><kbd>Ctrl+Z / Y</kbd> Undo &amp; Redo</div>
        <div class="help-item"><kbd>M / F</kbd> Toggle Audio / Fullscreen</div>
      </div>
      <p style="margin:8px 0 0;font-size:12.5px;color:#cbd5e1;line-height:1.45;">
        <strong>Pro Tip:</strong> Wire a <b>Domino Wave</b> into a <b>Chain TNT Barrel</b>, split marbles with a
        <b>Splitter Prism (×2)</b>, and place <b>Wormhole Portals</b> in pairs — exit arrows control launch direction!
      </p>
    `);
    document.getElementById('m-close').onclick = () => this.closeModal();
  }

  showPartyResultModal(summary) {
    const isFinal = summary.phase === 'match_end';
    const winner = summary.standings[0];
    this.sound.playVictory();
    this.renderer.spawnConfetti(640, 260, 48);

    if (isFinal) {
      const humanBest = Math.max(
        ...this.party.players.filter((p) => !p.isBot).map((p) => p.totalScore),
        0
      );
      this.og.submitScore('party_high_score', humanBest, {
        mode: `${this.partyHumans}p_${this.partyRounds}r`,
        combo: Math.max(...this.party.players.map((p) => p.bestCombo)),
      });
      if (!winner.isBot) {
        this.og.recordPartyWin();
        const ach = this.og.unlockAchievement('party_champ');
        if (ach) this.showToast(`★ Unlocked: ${ach.title}`, '#ffc93c');
      }
    }

    const rows = summary.standings
      .map((p, idx) => {
        const badge = idx === 0 ? '👑' : `#${idx + 1}`;
        return `
          <div class="standing-row ${idx === 0 ? 'rank-1' : ''}">
            <div class="standing-left">
              <span class="rank-badge">${badge}</span>
              <span class="player-dot" style="--pcol:${p.color}"></span>
              <span>${p.name}</span>
            </div>
            <div class="standing-pts">
              <strong>${p.totalScore.toLocaleString()} pts</strong>
              <small>+${p.roundScore.toLocaleString()} this round</small>
            </div>
          </div>
        `;
      })
      .join('');

    this.openModal(`
      <div class="modal-head">
        <h3>${isFinal ? `🏆 ${winner.name} Wins the Party!` : `Round ${summary.round}/${summary.totalRounds} Complete!`}</h3>
      </div>
      <div style="font-size:12.5px;color:#cbd5e1;margin-bottom:8px;">
        Round MVP: <strong style="color:${summary.roundWinner.color}">${summary.roundWinner.name}</strong> (+${summary.roundWinner.roundScore.toLocaleString()} pts)
        • Stars: ${summary.stats.stars}/${summary.stats.totalStars}
        • Splits: ${summary.stats.splits} • TNT: ${summary.stats.tnt}
      </div>
      <div class="standings-list">${rows}</div>
      <div class="modal-row">
        ${
          isFinal
            ? `<button id="btn-party-again" class="btn-gold">Play Another Party</button>
               <button id="btn-party-menu" class="btn-secondary">Main Menu</button>`
            : `<button id="btn-party-next" class="btn-gold">Start Round ${summary.round + 1} →</button>`
        }
      </div>
    `);

    if (isFinal) {
      document.getElementById('btn-party-again').onclick = () => this.enterParty();
      document.getElementById('btn-party-menu').onclick = () => this.enterMenu();
    } else {
      document.getElementById('btn-party-next').onclick = () => {
        this.sound.playClick();
        this.closeModal();
        const info = this.party.startNextRound(this.world);
        this.showToast(`Round ${info.round}: ${info.arena.name} — ${info.modifier.name}!`, info.modifier.color);
        this.hudDirty = true;
        this._syncDockButtons();
      };
    }
  }

  showDailyClearModal() {
    const used = this.world.gadgets.filter((g) => !g.locked).length;
    const bonus = Math.max(0, (this.dailyChallenge.budget - used) * 350);
    const total = this.world.scores[0] + bonus;
    this.sound.playVictory();
    this.renderer.spawnConfetti(640, 260, 44);
    this.og.submitScore('daily_chaos_score', total, {
      mode: 'daily',
      label: this.dailyChallenge.id.slice(0, 24),
      combo: this.world.maxCombos[0],
    });
    const ach = this.og.unlockAchievement('daily_clear');
    if (ach) this.showToast(`★ Unlocked: ${ach.title}`, '#ffc93c');

    this.openModal(`
      <div class="modal-head">
        <h3>⚡ Daily Chaos Cleared!</h3>
        <button class="modal-close" id="m-close">✕</button>
      </div>
      <div class="standings-list">
        <div class="standing-row rank-1">
          <div class="standing-left"><span class="rank-badge">★</span><span>Final Challenge Score</span></div>
          <div class="standing-pts"><strong>${total.toLocaleString()} pts</strong><small>Efficiency Bonus +${bonus}</small></div>
        </div>
      </div>
      <div class="modal-row">
        <button id="btn-daily-share" class="btn-primary">Share Winning Seed</button>
        <button id="btn-daily-sandbox" class="btn-gold">Open Sandbox Lab</button>
      </div>
    `);
    document.getElementById('m-close').onclick = () => this.closeModal();
    document.getElementById('btn-daily-share').onclick = () => this.openShareModal();
    document.getElementById('btn-daily-sandbox').onclick = () => this.enterSandbox();
  }

  showToast(text, color = '#00e5ff') {
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.borderColor = color;
    el.textContent = text;
    this.toastStack.appendChild(el);
    while (this.toastStack.children.length > 2) {
      this.toastStack.removeChild(this.toastStack.firstChild);
    }
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3100);
  }

  // ==================== MAIN FIXED-TIMESTEP LOOP ====================
  _getCanvasHint() {
    if (this.mode === 'menu') return null;
    if (this.mode === 'party' && this.party) {
      if (this.party.phase === 'build') {
        const p = this.party.activePlayer;
        if (p.isBot) {
          return `${p.name} is rigging the arena... ${this.party.lastBotQuip ? '— ' + this.party.lastBotQuip : ''}`;
        }
        const rem = this.party.gadgetsPerTurn - this.party.gadgetsPlacedThisTurn;
        return `${p.name}'s Turn: Click anywhere to place ${rem} gadget${rem > 1 ? 's' : ''} • Q/E or Scroll to Rotate • ${Math.ceil(this.party.turnTimer)}s`;
      }
      if (this.party.phase === 'showdown') {
        return null;
      }
    }
    if (this.mode === 'sandbox' && !this.world.running) {
      if (!this.tutorialPlaced && !this.tutorialLaunched) {
        return 'Click arena to place gadgets • Drag to move • Q/E or Scroll to Rotate • Press SPACE to Launch!';
      }
      if (!this.tutorialLaunched) {
        return 'Awesome placement! Press SPACE or click ▶ LAUNCH to trigger your chain reaction!';
      }
    }
    if (this.mode === 'daily' && !this.world.running && this.dailyChallenge) {
      const left = Math.max(0, this.dailyChallenge.budget - this.world.gadgets.filter((g) => !g.locked).length);
      return `${this.dailyChallenge.desc} (${left} gadget${left === 1 ? '' : 's'} remaining)`;
    }
    return null;
  }

  _getNextPortalPairId() {
    const counts = new Map();
    for (const g of this.world.gadgets) {
      if (g.type === 'portal' && g.pairId !== null) {
        counts.set(g.pairId, (counts.get(g.pairId) || 0) + 1);
      }
    }
    for (const [pid, cnt] of counts.entries()) {
      if (cnt === 1) return pid;
    }
    let nextPid = 0;
    while (counts.has(nextPid)) nextPid++;
    return nextPid;
  }

  _stepFixed(dt) {
    // Menu attract-mode auto-looping live showcase!
    if (this.mode === 'menu') {
      this.attractTimer += dt;
      if (this.attractTimer > 11.5) {
        this.attractTimer = 0;
        this.attractIdx = (this.attractIdx + 1) % 3;
        loadBlueprintIntoWorld(this.world, SHOWCASE_BLUEPRINTS[this.attractIdx]);
        this.world.running = true;
        this.renderer.clearFX();
      }
    }

    // Party mode state progression
    if (this.mode === 'party' && this.party) {
      const prevTurn = this.party.currentTurnIdx;
      const prevPhase = this.party.phase;
      const summary = this.party.update(this.world, dt, (bot, gadget, quip) => {
        this.sound.playPlace();
        this.renderer.spawnRing(gadget.x, gadget.y, bot.color, 64, 4);
        this.showToast(`${bot.shortName}: "${quip}"`, bot.color);
      });
      if (prevTurn !== this.party.currentTurnIdx || prevPhase !== this.party.phase) {
        this.hudDirty = true;
        this._syncDockButtons();
        if (this.party.phase === 'showdown') {
          this.sound.setIntensity(1.0);
          this.showToast('ALL CANNONS FIRE!!', '#ffc93c');
        }
      }
      if (summary) {
        this.sound.setIntensity(0.2);
        this.hudDirty = true;
        this._syncDockButtons();
        this.showPartyResultModal(summary);
      }
    }

    // Run physics when active and not in micro-hitstop freeze
    if (this.world.running && this.renderer.hitstop <= 0) {
      this.world.events = [];
      stepPhysicsWorld(this.world, dt);
      if (this.world.events.length > 0) {
        this.renderer.consumeEvents(this.world.events);
        if (this.mode !== 'menu') {
          this.sound.consumeEvents(this.world.events);
        }
      }

      // Achievements & high-score checks
      if (this.mode !== 'menu') {
        const bestCombo = Math.max(...this.world.maxCombos);
        if (bestCombo >= 8) {
          const a = this.og.unlockAchievement('combo_master');
          if (a) this.showToast(`★ Unlocked: ${a.title}`, '#ffc93c');
        }
        if (this.world.dominoesTipped >= 10) {
          const a = this.og.unlockAchievement('domino_architect');
          if (a) this.showToast(`★ Unlocked: ${a.title}`, '#ffc93c');
        }

        if (this.mode === 'sandbox' && !this.sandboxSubmittedThisRun && this.world.time > 4.5) {
          const sc = this.world.scores.reduce((a, b) => a + b, 0);
          if (sc >= 300) {
            this.sandboxSubmittedThisRun = true;
            this.og.submitScore('sandbox_combo_score', sc, {
              mode: 'sandbox',
              combo: bestCombo,
            });
          }
        }

        if (this.mode === 'daily' && !this.dailyCleared) {
          const allStars = this.world.starsCollected >= this.world.totalStars;
          const anyGoal = this.world.goals.some((g) => g.scoredCount > 0);
          if (allStars && anyGoal) {
            this.dailyCleared = true;
            this.showDailyClearModal();
          }
        }
      }
    }

    this.renderer.updateFX(dt);
  }

  _loop(ts) {
    if (!this.lastTs) this.lastTs = ts;
    const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (!this.paused) {
      this.accum += rawDt;
      let steps = 0;
      while (this.accum >= FIXED_DT && steps < 4) {
        this._stepFixed(FIXED_DT);
        this.accum -= FIXED_DT;
        steps++;
      }
    }

    if (this.mode !== 'menu') {
      if (this.hudDirty) {
        this._renderTopHudCenter();
        this.hudDirty = false;
      } else {
        this._updateLiveHudNumbers();
      }
    }

    const showGhost =
      this.mode !== 'menu' &&
      this.pointer.inside &&
      !this.draggingGadget &&
      this._canEditBoard() &&
      this.modalBackdrop.classList.contains('hidden');

    this.renderer.render(this.world, {
      selectedId: this.selectedGadgetId,
      hoveredId: this.hoveredGadgetId,
      showTrajectory: this.mode !== 'menu' && !this.world.running,
      partyPlayers: this.mode === 'party' && this.party ? this.party.players : null,
      canvasHint: this._getCanvasHint(),
      ghost: showGhost
        ? {
            visible: true,
            type: this.selectedTool,
            x: Math.round(this.pointer.x),
            y: Math.round(this.pointer.y),
            angle: this.toolAngle,
            nextPairId: this.selectedTool === 'portal' ? this._getNextPortalPairId() : 0,
            valid: this._isPlacementValid(this.pointer.x, this.pointer.y),
          }
        : null,
    });

    // Mark OpenGame SDK ready immediately after first painted frame
    this.og.markReady();

    requestAnimationFrame((nextTs) => this._loop(nextTs));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new RubeRumbleApp();
});
