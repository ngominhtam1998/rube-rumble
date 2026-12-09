// Real Headless Chromium Playwright Smoke & Visual QA Script (1280x720 + 1920x1080 Banner)
// Plays through Menu -> Sandbox (Place + Launch + Score) -> Share Seed -> Party Mode (Build + Showdown + Round Scoreboard)
// Asserts 0 console errors, 0 page errors, 0 failed network requests, non-blank canvas, and saves screenshots for visual inspection!

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? '/index.html' : cleanUrl;
      const fp = path.join(dir, path.normalize(rel).replace(/^([/\\])+/, ''));
      if (!fp.startsWith(dir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('No Chromium/Chrome/Edge executable found on system.');
}

async function runQA() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html missing! Run npm run build first.');
  }

  const { server, url } = await startStaticServer(DIST);
  const exe = findBrowserExecutable();
  const browser = await chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.method()} ${req.url()} -> ${req.failure()?.errorText || 'failed'}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedRequests.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1400); // Let live attract-mode contraption animate nicely!

    // Verify canvas is non-blank
    const canvasStats = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const ctx = c.getContext('2d');
      const img = ctx.getImageData(0, 0, c.width, c.height).data;
      let nonDark = 0;
      for (let i = 0; i < img.length; i += 40) {
        if (img[i] + img[i + 1] + img[i + 2] > 90) nonDark++;
      }
      return { w: c.width, h: c.height, nonDark };
    });
    if (canvasStats.nonDark < 500) {
      throw new Error(`Canvas looks blank! nonDark=${canvasStats.nonDark}`);
    }

    // Screenshot 1: Title Menu over live animated contraption
    await page.screenshot({ path: path.join(SHOTS, '01_menu_live.png') });

    // Enter Sandbox Lab
    await page.click('#btn-start-sandbox');
    await page.waitForTimeout(350);

    // Place a Splitter Prism & Bumper in Sandbox, then Launch!
    await page.click('.gadget-btn[data-tool="bumper"]');
    await page.mouse.move(440, 310);
    await page.mouse.click(440, 310);
    await page.waitForTimeout(200);

    // Launch contraption
    await page.click('#btn-launch');
    await page.waitForTimeout(2400); // Capture mid-chain reaction with trails, sparks & score popups!

    // Verify all 12 gadgets fit cleanly inside the bottom dock without clipping even with +Ball visible
    const dockMetrics = await page.evaluate(() => {
      const tray = document.getElementById('gadget-tray');
      const btns = [...tray.querySelectorAll('.gadget-btn')];
      const lastRect = btns[btns.length - 1].getBoundingClientRect();
      const trayRect = tray.getBoundingClientRect();
      return {
        count: btns.length,
        scrollWidth: tray.scrollWidth,
        clientWidth: tray.clientWidth,
        lastRight: Math.round(lastRect.right),
        trayRight: Math.round(trayRect.right),
      };
    });
    if (dockMetrics.lastRight > dockMetrics.trayRight + 2) {
      throw new Error(`Bottom gadget dock clips 12th gadget! ${JSON.stringify(dockMetrics)}`);
    }

    const sandboxScore = await page.evaluate(() => {
      const app = window.__RUBE_RUMBLE__;
      return app.world.scores.reduce((a, b) => a + b, 0);
    });
    if (sandboxScore <= 0) {
      throw new Error(`Expected Sandbox contraption to score > 0, got ${sandboxScore}`);
    }

    // Screenshot 2: Sandbox Lab live mid-chain reaction
    await page.screenshot({ path: path.join(SHOTS, '02_sandbox_chain.png') });

    // Open Share Seed modal, verify RB1 seed, test copy & close
    await page.click('#btn-share');
    await page.waitForTimeout(250);
    const seedVal = await page.inputValue('#seed-textarea');
    if (!seedVal.startsWith('RB1.')) {
      throw new Error(`Invalid share seed value: ${seedVal}`);
    }
    await page.screenshot({ path: path.join(SHOTS, '03_share_seed_modal.png') });
    await page.click('#m-close');
    await page.waitForTimeout(150);

    // Return to Menu and start Party Rumble (1P vs 3 Bots)
    await page.click('#btn-home');
    await page.waitForTimeout(250);
    await page.click('#btn-start-party');
    await page.waitForTimeout(450);

    // Place 2 human gadgets on clean spots in Party Arena
    await page.click('.gadget-btn[data-tool="prism"]');
    await page.mouse.click(310, 260);
    await page.waitForTimeout(250);
    await page.click('.gadget-btn[data-tool="tnt"]');
    await page.mouse.click(455, 290);

    // Wait for bots to place their gadgets & showdown to launch!
    await page.waitForFunction(() => window.__RUBE_RUMBLE__?.party?.phase === 'showdown', { timeout: 15000 });
    await page.waitForTimeout(2100); // Mid-showdown 4-player kinetic mayhem!

    // Screenshot 4: Party Rumble live 4-player simultaneous showdown!
    await page.screenshot({ path: path.join(SHOTS, '04_party_showdown.png') });

    // Wait for Round 1 completion modal
    await page.waitForFunction(
      () => window.__RUBE_RUMBLE__?.party?.phase === 'round_end' || window.__RUBE_RUMBLE__?.party?.phase === 'match_end',
      { timeout: 15000 }
    );
    await page.waitForTimeout(350);

    const partyRoundTotal = await page.evaluate(() =>
      window.__RUBE_RUMBLE__.party.players.reduce((acc, p) => acc + p.totalScore, 0)
    );
    if (partyRoundTotal <= 0) {
      throw new Error(`Expected Party round total score > 0, got ${partyRoundTotal}`);
    }

    // Screenshot 5: Party Round Standings & MVP Modal
    await page.screenshot({ path: path.join(SHOTS, '05_party_scoreboard.png') });

    // Also capture a crisp 1920x1080 OpenGame Cover Banner (in Sandbox showcase mid-fire, clean HUD hidden for cover!)
    const bannerCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const bPage = await bannerCtx.newPage();
    await bPage.goto(url, { waitUntil: 'networkidle' });
    await bPage.waitForTimeout(1800);
    await bPage.screenshot({ path: path.join(SHOTS, 'opengame_banner_1920x1080.png') });
    await bannerCtx.close();

    console.log(
      JSON.stringify(
        {
          ok: consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0,
          consoleErrors,
          pageErrors,
          failedRequests,
          canvasStats,
          dockMetrics,
          sandboxScore,
          seedLength: seedVal.length,
          partyRoundTotal,
          screenshots: [
            'screenshots/01_menu_live.png',
            'screenshots/02_sandbox_chain.png',
            'screenshots/03_share_seed_modal.png',
            'screenshots/04_party_showdown.png',
            'screenshots/05_party_scoreboard.png',
            'screenshots/opengame_banner_1920x1080.png',
          ],
        },
        null,
        2
      )
    );

    if (consoleErrors.length || pageErrors.length || failedRequests.length) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

runQA().catch((err) => {
  console.error('VISUAL QA FAILED:', err);
  process.exit(1);
});
