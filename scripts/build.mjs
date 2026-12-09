// Clean static build script for Rube Rumble -> dist/
// Copies zero-dependency HTML/CSS/ES modules + official vendored @opengamehq/sdk/dist/opengame.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const SDK_SRC = path.join(ROOT, 'node_modules', '@opengamehq', 'sdk', 'dist', 'opengame.js');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function walkSize(dir) {
  let bytes = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkSize(p);
      bytes += sub.bytes;
      files += sub.files;
    } else {
      bytes += fs.statSync(p).size;
      files += 1;
    }
  }
  return { bytes, files };
}

fs.rmSync(DIST, { recursive: true, force: true });
copyDir(SRC, DIST);

if (!fs.existsSync(SDK_SRC)) {
  throw new Error(`Missing OpenGame SDK at ${SDK_SRC}. Run npm install first.`);
}
fs.copyFileSync(SDK_SRC, path.join(DIST, 'opengame.js'));
// Also keep src/opengame.js synced for direct dev server convenience
fs.copyFileSync(SDK_SRC, path.join(SRC, 'opengame.js'));

const stats = walkSize(DIST);
console.log(`Built Rube Rumble static bundle to dist/ (${stats.files} files, ${(stats.bytes / 1024).toFixed(1)} KiB total)`);
