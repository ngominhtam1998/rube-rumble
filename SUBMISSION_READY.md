# Rube Rumble — OpenGame Game Jam #1 & Chroma Awards S2 Submission Package

**Workspace:** `C:\Users\DELL\.gemini\antigravity\scratch\survival-30d\hackathons\opengame-sandbox\`  
**Primary Competition:** OpenGame Game Jam #1 (`$100,000 USD` Cash Pool — Closes **Dec 18, 2026 11:59 PM PT**, Winners **Dec 30, 2026**)  
**Stackable Competition:** Chroma Awards Season 2 Game Division (`$20,500 USD` Cash Pool — Closes **Jan 7, 2027 11:45 PM PT**)  
**Target Category:** **Party, social & sandbox** (`6%` of jam entrants — lowest-crowd track!)  
**Chroma Cross-Submit Category:** **Arcade & party** (`$3,500` prize + eligible for Meshy Game of the Year VIP Gala invite)

---

## 1. Copy-Paste Submission Metadata

- **Title (11/40 chars):** `Rube Rumble`
- **Tagline (126/140 chars):** `Build wild physics contraptions, trigger musical chain reactions, and out-chaos friends or bots in 4-player kinetic showdowns.`
- **Primary Genre Track:** `Party, social & sandbox` (`party-social-sandbox`)
- **Kind:** `game` (Original game built 100% during the Jam)
- **Controls:** `Mouse` & `Keyboard` (Desktop browser first; touch also supported)
- **Players:** `Single player` (includes `1P vs 3 Personality Bots` + `2–4P Local Hot-Seat` + shareable `#bp=` blueprint URLs; zero server/login required)
- **Description (637/1,000 chars):**
  > Rube Rumble is a tactile Rube Goldberg physics contraption sandbox and 4-player chaos party arena. Wire 12 reactive gadgets—steel ramps, turbo springs, pinball bumpers, tipping domino waves, paired wormhole portals, conveyors, gravity wells, pulse repulsors, windmill spinners, chain-reaction TNT barrels, hyper boosters, and splitter prisms—into musical pentatonic cascades. Battle 3 personality bots or 2-4P local hot-seat friends across escalating Chaos Rounds with modifiers like Low-G Moon, Double Volley, and Black Hole Core, solve the limited-budget Daily Chaos puzzle, or share exact Sandbox Lab contraptions with one-click URL blueprint seeds.

- **Controls Summary (for Game Page):**
  - `Left Click`: Place selected gadget / Drag existing gadget / Drop live bonus marble during Sandbox runs
  - `Right Click`: Remove gadget
  - `Q / E` or `Mouse Wheel`: Rotate gadget or portal exit direction
  - `Space`: Launch contraption / Finish Party turn
  - `1–9, 0, -, =`: Quick-select all 12 gadgets
  - `R`: Reset simulation to tweak contraption
  - `Ctrl+Z / Ctrl+Y`: Undo & Redo
  - `M / F / ?`: Mute Audio / Fullscreen / Controls Guide

- **AI Tools & Models Disclosure (Transparent & Accurate):**
  - Built using an AI coding agent (**Google Antigravity / Gemini**) to author original vanilla ES2022 Canvas2D physics, procedural Web Audio synthesis, vector artwork, and automated test suites.
  - Zero third-party assets, zero external CDNs, zero ads, zero crypto, zero login gates.
  - **Note on Sponsor Tracks:** Do **NOT** select ElevenLabs, fal.ai, or Meshy AI sponsor tracks (this entry is 100% pure browser-native procedural audio + Canvas2D for instant `<100ms` load & locked 60fps performance, targeting the `$50,000` Best Game Overall + `$5,000` `Party, social & sandbox` cash tracks + Chroma Awards S2 `Arcade & party`!).

---

## 2. Exact OpenGame CLI Deploy & Publish Steps

> **Important:** Per OpenGame rules, deploying/publishing must be executed under the creator's own OpenGame account (`18+`, individual entry, max 2 entries per person).

```powershell
cd C:\Users\DELL\.gemini\antigravity\scratch\survival-30d\hackathons\opengame-sandbox

# 1. Verify OpenGame CLI login (opens browser device approval if not logged in yet)
npx opengame whoami
# If not signed in:
npx opengame login

# 2. Verify clean static build & zero packaging blockers
npm run build
npx opengame check . --build

# 3. Inspect active jam slug & exact track/model flags
npx opengame jams

# 4. Deploy static dist/ build to OpenGame private preview & wait for automated review
npx opengame deploy . --wait

# 5. Upload 1920x1080 cover banner & gallery screenshots to the game page
npx opengame banner screenshots/opengame_banner_1920x1080.png
npx opengame media add screenshots/02_sandbox_chain.png screenshots/04_party_showdown.png screenshots/05_party_scoreboard.png

# 6. Once review status shows "Ready to publish", confirm & publish into the Jam!
#    (Or click "Confirm details & Publish" directly on the deploy URL printed in Step 4)
npx opengame publish --track party-social-sandbox
```

### OpenGame Rule Compliance Matrix (100% Verified)
| Rule | Status | Implementation |
| --- | --- | --- |
| Static browser-native bundle (`dist/index.html` root) | **PASS** | 11 files, `~256 KiB` total, verified via `npx opengame check . --build` (`findings: []`) |
| Desktop Mouse + Keyboard primary | **PASS** | Full mouse drag/place/wheel + keyboard hotkeys (`1–=`, `Q/E`, `Space`, `R`, `Ctrl+Z/Y`, `M`, `F`, `?`) |
| No login / no email / no invite gate | **PASS** | Instant live play on load; official `@opengamehq/sdk@0.5.1` (`opengame.js`) integrated gracefully |
| First frame renders offline | **PASS** | Zero external CDN calls, zero external fonts/images/audio, inline SVG favicon + inline SDK manifest |
| Free to play / No ads / No crypto / No tracking | **PASS** | Pure client-side HTML5 + official OpenGame SDK only |
| OpenGame SDK Leaderboards & Achievements | **PASS** | 3 boards (`party_high_score`, `sandbox_combo_score`, `daily_chaos_score`) & 6 achievements declared in `opengame.json` + localStorage fallback |

---

## 3. Stackable Cross-Submission: Chroma Awards Season 2 (`$20,500` Game Division)

1. Wait until **Rube Rumble** is published on `opengame.io` (by **Dec 18, 2026**).
2. Create/sign in to a free account at `https://submit.chromaawards.com/` (before **Jan 7, 2027 11:45 PM PT**).
3. Submit under **Game Division → Arcade & party** (`$3,500` cash prize):
   - **Playable Web Link:** Paste your live `https://opengame.io/...` game URL.
   - **Community Awards Section:** Explicitly list **`OpenGame`** to receive fast-tracked judging review per the OpenGame × Chroma partnership.
   - **AI Tool Disclosure:** List the AI coding assistant used during development (satisfies Chroma's "using at least one AI Tool" eligibility rule).
   - **Thumbnail:** Upload `screenshots/opengame_banner_1920x1080.png`.
   - **Gameplay Video (Chroma-only requirement — NOT required for OpenGame):** Record a crisp 30–45s screen capture of *Domino Symphony* + a 4-player *Party Rumble* showdown using OpenGame's built-in clip recorder or OBS before Jan 7, 2027.

---

## 4. Automated Verification & Visual QA Artifacts

- **Deterministic Engine Unit Tests (`npm test`):** `9 / 9 PASS` (fixed-timestep determinism, arena bounds, bumpers/springs/prisms, auto-paired portals, 5-tile domino wave -> TNT chain detonation, `RB1.` blueprint seed codec round-trip, undo/redo, full 3-round PartyMatch simulation, Daily Chaos determinism & AI move planning).
- **Official OpenGame Packaging Check (`npx opengame check . --build`):** `ok: true`, `0` blockers, `0` findings (`11` static files, `256 KiB`).
- **Headless Chromium Playwright QA (`npm run verify:visual` @ `1280×720`):**
  - `0` console errors, `0` page errors, `0` failed network requests.
  - All 12 gadgets verified unclipped inside bottom dock even with `+Ball` active.
  - Verified screenshots under `screenshots/`:
    - `screenshots/01_menu_live.png` — Title Hero Card over live animated 60fps contraption
    - `screenshots/02_sandbox_chain.png` — Sandbox Lab mid-chain reaction with trails, splits & HUD
    - `screenshots/03_share_seed_modal.png` — Share/Import `RB1.` deterministic blueprint seed modal
    - `screenshots/04_party_showdown.png` — 4-Player Simultaneous Party Rumble showdown + Chaos Modifier
    - `screenshots/05_party_scoreboard.png` — Party Round MVP & Standings modal
    - `screenshots/opengame_banner_1920x1080.png` — Ready-to-upload `1920×1080` OpenGame cover banner
