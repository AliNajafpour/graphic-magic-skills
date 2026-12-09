#!/usr/bin/env node
/**
 * Autonomous multi-frame visual QA capture script using Playwright.
 * Captures desktop (1440x900) frames across scroll or window.renderAt(0..1),
 * plus a mobile (390x844) snapshot and a JSON report of console/page errors.
 *
 * Prerequisites: playwright installed in project or globally (`npm i -D playwright`).
 *
 * Usage:
 *   node capture-frames.mjs <url> [outDir] [--mode scroll|renderAt] [--steps 5] [--wait 500]
 */

import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { mode: 'scroll', steps: 5, wait: 450 };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--mode') args.mode = argv[++i];
    else if (token === '--steps') args.steps = Math.max(2, Number(argv[++i]));
    else if (token === '--wait') args.wait = Number(argv[++i]);
    else positional.push(token);
  }
  args.url = positional[0];
  args.outDir = positional[1] || 'qa-captures';
  return args;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.url) {
  console.error('Usage: node capture-frames.mjs <url> [outDir] [--mode scroll|renderAt] [--steps 5] [--wait 450]');
  process.exit(1);
}

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.error('Playwright is not installed. Run `npm install -D playwright && npx playwright install chromium` first.');
  process.exit(1);
}

fs.mkdirSync(opts.outDir, { recursive: true });

const report = {
  url: opts.url,
  mode: opts.mode,
  steps: opts.steps,
  capturedAt: new Date().toISOString(),
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  captures: [],
};

const browser = await playwright.chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
});

try {
  // 1. Desktop Capture Pass (1440x900)
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await desktopContext.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') report.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => report.pageErrors.push(String(err)));
  page.on('requestfailed', (req) => report.failedRequests.push({ url: req.url(), reason: req.failure()?.errorText }));

  await page.goto(opts.url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(opts.wait);

  for (let i = 0; i < opts.steps; i++) {
    const progress = opts.steps === 1 ? 0 : i / (opts.steps - 1);
    const pct = Math.round(progress * 100);

    if (opts.mode === 'renderAt') {
      const invoked = await page.evaluate((p) => {
        if (typeof window.renderAt === 'function') {
          window.renderAt(p);
          return true;
        }
        return false;
      }, progress);
      if (!invoked && i === 0) {
        report.consoleErrors.push('Mode was renderAt, but window.renderAt(progress) is not defined on page.');
      }
    } else {
      await page.evaluate((p) => {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: Math.round(maxScroll * p), behavior: 'instant' });
      }, progress);
    }

    await page.waitForTimeout(opts.wait);
    const filename = `desktop_${String(i).padStart(2, '0')}_${pct}pct.png`;
    const filePath = path.join(opts.outDir, filename);
    await page.screenshot({ path: filePath });
    report.captures.push({ viewport: 'desktop', progress, file: filename });
  }

  await desktopContext.close();

  // 2. Mobile Viewport Check (390x844)
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto(opts.url, { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(opts.wait);

  const mobileFile = 'mobile_00_0pct.png';
  await mobilePage.screenshot({ path: path.join(opts.outDir, mobileFile) });
  report.captures.push({ viewport: 'mobile', progress: 0, file: mobileFile });

  await mobileContext.close();
} finally {
  await browser.close();
}

const reportPath = path.join(opts.outDir, 'qa-report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(`Captured ${report.captures.length} screenshots to ${opts.outDir}`);
console.log(`Console errors: ${report.consoleErrors.length} | Page errors: ${report.pageErrors.length} | Failed requests: ${report.failedRequests.length}`);
console.log(`Report saved: ${reportPath}`);
