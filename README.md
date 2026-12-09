# Rube Rumble

**Physics Contraption Sandbox & 4-Player Kinetic Party Arena**  
Built for **OpenGame Game Jam #1** (`Party, social & sandbox` track) and cross-eligible for **Chroma Awards Season 2** (`Arcade & party`).

## What Makes Rube Rumble Special
- **Zero-Friction <3s Hook:** Live 60fps Rube Goldberg chain-reaction showcase running immediately behind the title screen — no login, no ads, zero external CDN dependencies (`~256 KiB` total static bundle including the official OpenGame SDK).
- **12 Reactive Tactile Physics Gadgets:**
  1. **Steel Ramp** (`1`) — Smooth angled slide
  2. **Turbo Spring** (`2`) — High-energy squash-and-stretch piston launcher
  3. **Pinball Bumper** (`3`) — Neon arcade ring with combo score bursts
  4. **Domino Wave** (`4`) — 5-tile tipping musical domino cascade that triggers TNT & marbles
  5. **Wormhole Portal** (`5`) — Auto-paired quantum warp gates with directional exit aim
  6. **Turbo Conveyor** (`6`) — Motorized scrolling chevron belt
  7. **Gravity Well** (`7`) — Orbital attractor field for slingshot curves
  8. **Pulse Repulsor** (`8`) — Pulsing outward shockwave core for sabotage & deflection
  9. **Windmill Spinner** (`9`) — Continuously rotating kinetic bat
  10. **Chain TNT** (`0`) — Volatile explosive barrel triggering shockwaves & chain blasts
  11. **Hyper Ring** (`-`) — Open pass-through turbo accelerator gate
  12. **Splitter Prism** (`=`) — Refracts 1 marble into 2 energized marbles for pachinko cascades!
- **3 Cohesive Modes on One Deterministic 60Hz Fixed-Timestep Engine:**
  - **Party Rumble (1P vs 3 Personality Bots OR 2–4P Local Hot-Seat):** Shared-board tactical building + 6 escalating Chaos Modifiers (*Hyper Bounce*, *Double Volley*, *Low-G Moon*, *Black Hole Core*, *Jackpot Fever*, *Turbo Overdrive*) + simultaneous 4-cannon kinetic showdowns!
  - **Sandbox Lab:** Free contraption workshop with 5 showcase blueprints, live dotted trajectory preview, undo/redo, live bonus marble drops, and compact deterministic URL blueprint seeds (`#bp=RB1....`).
  - **Daily Chaos Challenge:** Date-seeded limited-budget contraption puzzle ranked on the leaderboard.
- **Musical Procedural Web Audio:** Pentatonic marimba/chime combo pitch-scaling + tactile mechanical SFX + adaptive groove soundtrack, synced with both in-game mute and OpenGame host mute.

## Local Development & Verification

```bash
npm install
npm run build         # Builds clean static bundle into dist/
npm test              # Runs deterministic physics/contraption/party unit tests
npx opengame check . --build   # Runs official OpenGame packaging validator
npm run verify:visual # Runs headless Chromium 1280x720 smoke + visual QA
```

## Controls
- **Left Click:** Place selected gadget / Drag existing gadget / Drop live marble (Sandbox running)
- **Right Click:** Remove gadget
- **Q / E or Mouse Wheel:** Rotate gadget / launch direction
- **Space:** Launch contraption / Finish Party build turn
- **1–9, 0, -, =:** Quick-select all 12 gadgets
- **R:** Reset contraption to tweak build
- **Ctrl+Z / Ctrl+Y:** Undo / Redo
- **M / F / ?:** Mute / Fullscreen / Quick Controls
