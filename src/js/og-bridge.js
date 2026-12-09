// OpenGame SDK Bridge + LocalStorage Persistence for Rube Rumble
// Gracefully connects to global OpenGame.og when hosted on opengame.io / opengame dev,
// and falls back seamlessly to localStorage with zero errors when played offline/standalone.

const STORAGE_KEY = 'rube_rumble_save_v1';

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first_launch', title: 'Ignition!', desc: 'Launch your first Rube Goldberg contraption.' },
  { id: 'combo_master', title: 'Chain Maestro', desc: 'Reach a ×8 combo streak in a single run.' },
  { id: 'party_champ', title: 'Party Champion', desc: 'Win a full Party Rumble match.' },
  { id: 'domino_architect', title: 'Domino Architect', desc: 'Topple 10+ domino tiles in one contraption.' },
  { id: 'blueprint_sharer', title: 'Master Inventor', desc: 'Generate a shareable contraption seed code.' },
  { id: 'daily_clear', title: 'Daily Solver', desc: 'Collect all Stars & Goal in Daily Chaos.' },
]);

function loadLocalSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage restriction
  }
  return {
    bestPartyScore: 0,
    bestSandboxScore: 0,
    bestDailyScore: 0,
    partyWins: 0,
    totalLaunches: 0,
    unlocked: [],
    leaderboard: {
      party_high_score: [],
      sandbox_combo_score: [],
      daily_chaos_score: [],
    },
  };
}

function writeLocalSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage restriction
  }
}

const INLINE_MANIFEST = {
  title: 'Rube Rumble',
  leaderboards: [
    { key: 'party_high_score', order: 'desc', label: 'Party Rumble High Score', min: 0, max: 250000 },
    { key: 'sandbox_combo_score', order: 'desc', label: 'Sandbox Chain Score', min: 0, max: 250000 },
    { key: 'daily_chaos_score', order: 'desc', label: 'Daily Chaos Best', min: 0, max: 250000 },
  ],
  achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, title: a.title, description: a.desc })),
};

export class OGBridge {
  constructor() {
    this.og = typeof window !== 'undefined' && window.OpenGame ? window.OpenGame.og : null;
    this.readySent = false;
    this.playerHandle = null;
    this.save = loadLocalSave();
    this.onPlayerChangeCbs = [];
    this.onPauseCbs = [];
    this.onHostMuteCbs = [];
  }

  // Non-blocking init so frame 0 renders instantly with zero network stall or missing opengame.json 404!
  initAsync() {
    if (!this.og || typeof this.og.init !== 'function') return;
    try {
      this.og.onPause?.((paused) => {
        for (const cb of this.onPauseCbs) cb(Boolean(paused));
      });
      this.og.audio?.onHostMute?.((muted) => {
        for (const cb of this.onHostMuteCbs) cb(Boolean(muted));
      });
      this.og.player?.onChange?.((player) => {
        this.playerHandle = player?.handle || null;
        for (const cb of this.onPlayerChangeCbs) cb(this.playerHandle);
      });

      this.og
        .init({ manifest: INLINE_MANIFEST })
        .then(() => {
          if (this.og.player?.handle) {
            this.playerHandle = this.og.player.handle;
            for (const cb of this.onPlayerChangeCbs) cb(this.playerHandle);
          }
          if (!this.readySent) {
            this.readySent = true;
            try {
              this.og.ready?.();
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {
          // Offline / standalone fallback
        });
    } catch {
      // Never throw on platform bridge
    }
  }

  markReady() {
    if (this.readySent) return;
    if (this.og && typeof this.og.ready === 'function') {
      try {
        this.og.ready();
        this.readySent = true;
      } catch {
        // will retry after init resolves
      }
    }
  }

  onPlayerChange(cb) {
    this.onPlayerChangeCbs.push(cb);
    if (this.playerHandle) cb(this.playerHandle);
  }

  onPause(cb) {
    this.onPauseCbs.push(cb);
  }

  onHostMute(cb) {
    this.onHostMuteCbs.push(cb);
  }

  requestFullscreen() {
    if (this.og?.fullscreen?.request) {
      try {
        this.og.fullscreen.request();
        return;
      } catch {
        // fallback below
      }
    }
    if (typeof document !== 'undefined') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }

  trackEvent(name, props = {}) {
    try {
      this.og?.events?.track?.(name, props);
    } catch {
      // ignore
    }
  }

  unlockAchievement(id) {
    if (!this.save.unlocked.includes(id)) {
      this.save.unlocked.push(id);
      writeLocalSave(this.save);
      try {
        this.og?.achievements?.unlock?.(id);
      } catch {
        // ignore
      }
      return ACHIEVEMENTS.find((a) => a.id === id) || null;
    }
    return null;
  }

  async submitScore(boardKey, score, meta = {}) {
    const cleanScore = Math.max(0, Math.min(250000, Math.round(score)));
    if (cleanScore <= 0) return;

    if (boardKey === 'party_high_score' && cleanScore > this.save.bestPartyScore) {
      this.save.bestPartyScore = cleanScore;
    }
    if (boardKey === 'sandbox_combo_score' && cleanScore > this.save.bestSandboxScore) {
      this.save.bestSandboxScore = cleanScore;
    }
    if (boardKey === 'daily_chaos_score' && cleanScore > this.save.bestDailyScore) {
      this.save.bestDailyScore = cleanScore;
    }

    const list = this.save.leaderboard[boardKey] || [];
    list.push({
      name: this.playerHandle || 'You',
      score: cleanScore,
      mode: String(meta.mode || boardKey).slice(0, 20),
      date: new Date().toISOString().slice(0, 10),
      isMe: true,
    });
    list.sort((a, b) => b.score - a.score);
    this.save.leaderboard[boardKey] = list.slice(0, 10);
    writeLocalSave(this.save);

    if (this.og && typeof this.og.leaderboard === 'function') {
      try {
        const cleanMeta = {};
        if (meta.mode) cleanMeta.mode = String(meta.mode).slice(0, 24);
        if (meta.label) cleanMeta.label = String(meta.label).slice(0, 24);
        if (Number.isFinite(meta.combo)) cleanMeta.combo = Math.round(meta.combo);
        await this.og.leaderboard(boardKey).submit(cleanScore, cleanMeta);
      } catch {
        // offline fallback already persisted locally
      }
    }
  }

  async getLeaderboard(boardKey) {
    const local = this.save.leaderboard[boardKey] || [];
    if (this.og && typeof this.og.leaderboard === 'function') {
      try {
        const res = await this.og.leaderboard(boardKey).top({ limit: 10 });
        if (res?.ok && Array.isArray(res.value?.entries) && res.value.entries.length > 0) {
          return res.value.entries.map((e, i) => ({
            rank: e.rank ?? i + 1,
            name: e.name || 'Guest',
            score: e.score,
            isMe: Boolean(e.isMe),
          }));
        }
      } catch {
        // fallback to local entries
      }
    }
    return local.map((e, i) => ({
      rank: i + 1,
      name: e.name,
      score: e.score,
      isMe: true,
    }));
  }

  recordPartyWin() {
    this.save.partyWins = (this.save.partyWins || 0) + 1;
    writeLocalSave(this.save);
  }

  recordLaunch() {
    this.save.totalLaunches = (this.save.totalLaunches || 0) + 1;
    writeLocalSave(this.save);
  }
}
