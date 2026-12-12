#!/usr/bin/env node
/**
 * Autonomous multi-frame Art Director visual QA capture script (v2.0).
 * Zero external dependencies besides Playwright (resolved portably from project,
 * NODE_PATH, PLAYWRIGHT_MODULE, or global install).
 *
 * Captures:
 *   - Desktop (1440x900) sweep across scroll or window.renderAt(0..1)
 *   - Interactive --actions JSON (click, slider/fill, toggle/check, press, drag, renderAt, scroll, wait)
 *   - Mobile (390x844) snapshot
 *   - Automatic document.fonts loaded audit (flags unloaded CSS custom fonts)
 *   - Real PNG pixel luminance check per capture (flags blank canvases & bloom white-out)
 *   - WebGL warning, console/page error, and HTTP 4xx/5xx (e.g. 404 favicon) capture
 *   - p95 requestAnimationFrame frame-time telemetry
 *
 * Usage:
 *   node capture-frames.mjs <url> [outDir]
 *     [--mode scroll|renderAt] [--steps 5] [--wait 450]
 *     [--actions '<json>' | path/to/actions.json]
 *     [--skip-sweep] [--perf-frames 60]
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';

function parseArgs(argv) {
  const args = {
    mode: 'scroll',
    steps: 5,
    wait: 450,
    actions: null,
    skipSweep: false,
    perfFrames: 60,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--mode') args.mode = argv[++i];
    else if (token === '--steps') args.steps = Math.max(1, Number(argv[++i]) || 5);
    else if (token === '--wait') args.wait = Math.max(0, Number(argv[++i]) || 450);
    else if (token === '--actions') args.actions = argv[++i];
    else if (token === '--skip-sweep') args.skipSweep = true;
    else if (token === '--perf-frames') args.perfFrames = Math.max(10, Number(argv[++i]) || 60);
    else if (token === '--help' || token === '-h') args.help = true;
    else positional.push(token);
  }
  args.url = positional[0];
  args.outDir = positional[1] || 'qa-captures';
  return args;
}

function loadActions(actionsArg) {
  if (!actionsArg) return [];
  let raw = actionsArg.trim();
  if (!raw.startsWith('[') && !raw.startsWith('{') && fs.existsSync(raw)) {
    raw = fs.readFileSync(raw, 'utf8');
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('--actions must be a JSON array of action objects.');
  }
  return parsed;
}

/**
 * Portable Playwright discovery without fragile hardcoded cache paths.
 * Resolution order:
 *   1. PLAYWRIGHT_MODULE env override
 *   2. Direct ESM import ('playwright', 'playwright-core')
 *   3. Project CWD node_modules via createRequire(cwd)
 *   4. NODE_PATH entries
 *   5. Global npm root (`npm root -g`)
 */
async function resolvePlaywright() {
  const candidates = [];

  if (process.env.PLAYWRIGHT_MODULE) {
    candidates.push(process.env.PLAYWRIGHT_MODULE);
  }

  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(pkg);
      return mod.default || mod;
    } catch {
      // continue to fallback resolution
    }
  }

  const searchBases = [process.cwd()];
  if (process.env.NODE_PATH) {
    for (const entry of process.env.NODE_PATH.split(path.delimiter).filter(Boolean)) {
      searchBases.push(entry);
    }
  }

  for (const base of searchBases) {
    for (const pkg of ['playwright', 'playwright-core']) {
      try {
        const req = createRequire(path.join(base, 'package.json'));
        const resolved = req.resolve(pkg);
        candidates.push(resolved);
      } catch {
        const directPkg = path.join(base, pkg, 'index.js');
        if (fs.existsSync(directPkg)) candidates.push(directPkg);
      }
    }
  }

  try {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (globalRoot) {
      for (const pkg of ['playwright', 'playwright-core']) {
        const idx = path.join(globalRoot, pkg, 'index.js');
        if (fs.existsSync(idx)) candidates.push(idx);
      }
    }
  } catch {
    // ignore if npm is unavailable
  }

  for (const candidate of candidates) {
    try {
      const target = path.isAbsolute(candidate) ? pathToFileURL(candidate).href : candidate;
      const mod = await import(target);
      if (mod?.chromium || mod?.default?.chromium) {
        return mod.default || mod;
      }
    } catch {
      // try next candidate
    }
  }

  return null;
}

/**
 * Zero-dependency 8-bit RGB/RGBA PNG pixel luminance analyzer using node:zlib.
 * Works identically for WebGL2 (even preserveDrawingBuffer: false), WebGPU, Canvas 2D, and DOM.
 */
function analyzePngLuminance(pngBuffer) {
  try {
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (pngBuffer.length < 33 || !pngBuffer.subarray(0, 8).equals(sig)) {
      return { ok: false, reason: 'Invalid PNG signature' };
    }

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    let interlace = 0;
    const idatChunks = [];

    while (offset + 8 <= pngBuffer.length) {
      const length = pngBuffer.readUInt32BE(offset);
      const type = pngBuffer.toString('ascii', offset + 4, offset + 8);
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;
      if (dataEnd > pngBuffer.length) break;

      if (type === 'IHDR' && length >= 13) {
        width = pngBuffer.readUInt32BE(dataStart);
        height = pngBuffer.readUInt32BE(dataStart + 4);
        bitDepth = pngBuffer[dataStart + 8];
        colorType = pngBuffer[dataStart + 9];
        interlace = pngBuffer[dataStart + 12];
      } else if (type === 'IDAT') {
        idatChunks.push(pngBuffer.subarray(dataStart, dataEnd));
      } else if (type === 'IEND') {
        break;
      }
      offset = dataEnd + 4; // skip CRC
    }

    if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
      return { ok: false, reason: `Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace})` };
    }

    const bpp = colorType === 6 ? 4 : 3;
    const stride = width * bpp;
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    if (raw.length < height * (stride + 1)) {
      return { ok: false, reason: 'Truncated PNG pixel stream' };
    }

    let prevRow = new Uint8Array(stride);
    let currRow = new Uint8Array(stride);
    const stepX = Math.max(1, Math.floor(width / 180));
    const stepY = Math.max(1, Math.floor(height / 120));

    let count = 0;
    let sum = 0;
    let sumSq = 0;
    let minLuma = 1;
    let maxLuma = 0;
    let clippedWhite = 0;
    let nearBlack = 0;
    // Center 60% viewport ROI catches 3D canvas NaN/bloom blackouts even when perimeter HUD is bright!
    const cx0 = Math.floor(width * 0.2);
    const cx1 = Math.floor(width * 0.8);
    const cy0 = Math.floor(height * 0.2);
    const cy1 = Math.floor(height * 0.8);
    let cCount = 0;
    let cSum = 0;
    let cSumSq = 0;
    let cNearBlack = 0;

    for (let y = 0; y < height; y++) {
      const rowOffset = y * (stride + 1);
      const filter = raw[rowOffset];
      for (let i = 0; i < stride; i++) {
        const xVal = raw[rowOffset + 1 + i];
        const a = i >= bpp ? currRow[i - bpp] : 0;
        const b = prevRow[i];
        const c = i >= bpp ? prevRow[i - bpp] : 0;
        let recon = xVal;
        if (filter === 1) recon = (xVal + a) & 0xff;
        else if (filter === 2) recon = (xVal + b) & 0xff;
        else if (filter === 3) recon = (xVal + ((a + b) >> 1)) & 0xff;
        else if (filter === 4) {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          recon = (xVal + pr) & 0xff;
        }
        currRow[i] = recon;
      }

      if (y % stepY === 0) {
        const inCy = y >= cy0 && y <= cy1;
        for (let x = 0; x < width; x += stepX) {
          const idx = x * bpp;
          const r = currRow[idx] / 255;
          const g = currRow[idx + 1] / 255;
          const b = currRow[idx + 2] / 255;
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sum += luma;
          sumSq += luma * luma;
          if (luma < minLuma) minLuma = luma;
          if (luma > maxLuma) maxLuma = luma;
          if (luma >= 0.96) clippedWhite++;
          if (luma <= 0.02) nearBlack++;
          count++;
          if (inCy && x >= cx0 && x <= cx1) {
            cSum += luma;
            cSumSq += luma * luma;
            if (luma <= 0.02) cNearBlack++;
            cCount++;
          }
        }
      }

      const tmp = prevRow;
      prevRow = currRow;
      currRow = tmp;
    }

    const meanLuma = count ? sum / count : 0;
    const variance = count ? Math.max(0, sumSq / count - meanLuma * meanLuma) : 0;
    const stdDevLuma = Math.sqrt(variance);
    const clippedWhitePct = count ? (clippedWhite / count) * 100 : 0;
    const nearBlackPct = count ? (nearBlack / count) * 100 : 0;
    const centerMeanLuma = cCount ? cSum / cCount : 0;
    const centerVar = cCount ? Math.max(0, cSumSq / cCount - centerMeanLuma * centerMeanLuma) : 0;
    const centerStdDevLuma = Math.sqrt(centerVar);
    const centerNearBlackPct = cCount ? (cNearBlack / cCount) * 100 : 0;
    const isBlank = stdDevLuma < 0.005 || maxLuma < 0.015;
    const isCenterBlackout = centerNearBlackPct > 95.5 && centerStdDevLuma < 0.012;
    const isBlownOut = clippedWhitePct > 28;

    return {
      ok: true,
      width,
      height,
      meanLuma: Number(meanLuma.toFixed(4)),
      stdDevLuma: Number(stdDevLuma.toFixed(4)),
      minLuma: Number(minLuma.toFixed(4)),
      maxLuma: Number(maxLuma.toFixed(4)),
      clippedWhitePct: Number(clippedWhitePct.toFixed(2)),
      nearBlackPct: Number(nearBlackPct.toFixed(2)),
      centerMeanLuma: Number(centerMeanLuma.toFixed(4)),
      centerStdDevLuma: Number(centerStdDevLuma.toFixed(4)),
      centerNearBlackPct: Number(centerNearBlackPct.toFixed(2)),
      isBlank,
      isCenterBlackout,
      isBlownOut,
    };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

async function auditFonts(page) {
  return page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const genericFamilies = new Set([
      'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
      'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong',
      '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'roboto', 'helvetica neue', 'helvetica',
      'arial', 'consolas', 'menlo', 'monaco', 'courier new', 'bahnschrift', 'liberation sans',
      'dejavu sans', 'noto sans', 'times new roman',
    ]);

    const cleanName = (f) => f.trim().replace(/^["']|["']$/g, '');

    const declaredCustom = new Set();
    const selectors = ['body', 'h1', 'h2', 'h3', 'p', 'button', 'a', 'code', 'pre', 'header', 'nav', 'svg text', '[class*="hud"]', '[class*="title"]'];
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        const ff = getComputedStyle(el).fontFamily || '';
        const primary = ff.split(',').map(cleanName).filter(Boolean)[0];
        if (primary && !genericFamilies.has(primary.toLowerCase())) {
          declaredCustom.add(primary);
        }
      }
    }

    const fontFaces = Array.from(document.fonts || []).map((f) => ({
      family: cleanName(f.family),
      weight: f.weight,
      style: f.style,
      status: f.status,
    }));

    const loadedFamilies = new Set(
      fontFaces.filter((f) => f.status === 'loaded').map((f) => f.family.toLowerCase()),
    );
    const failedFaces = fontFaces.filter((f) => f.status === 'error');
    const unloadedDeclaredFonts = Array.from(declaredCustom).filter(
      (name) => !loadedFamilies.has(name.toLowerCase()),
    );

    return {
      declaredCustomFonts: Array.from(declaredCustom),
      loadedFonts: Array.from(new Set(fontFaces.filter((f) => f.status === 'loaded').map((f) => f.family))),
      failedFonts: failedFaces,
      unloadedDeclaredFonts,
      totalFontFaceEntries: fontFaces.length,
    };
  });
}

async function auditCanvases(page) {
  return page.evaluate(() => {
    const canvases = Array.from(document.querySelectorAll('canvas'));
    return canvases.map((c, idx) => {
      const rect = c.getBoundingClientRect();
      return {
        index: idx,
        id: c.id || null,
        width: c.width,
        height: c.height,
        cssWidth: Math.round(rect.width),
        cssHeight: Math.round(rect.height),
        visible: rect.width > 0 && rect.height > 0 && getComputedStyle(c).visibility !== 'hidden',
      };
    });
  });
}

async function measureFrameTiming(page, targetFrames) {
  return page.evaluate((maxFrames) => new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    const startWall = last;
    let rafId = 0;

    const finish = () => {
      cancelAnimationFrame(rafId);
      if (deltas.length === 0) {
        resolve({ sampleCount: 0, avgMs: null, p50Ms: null, p95Ms: null, maxMs: null, estimatedFps: null, jankFramesOver33ms: 0 });
        return;
      }
      const sorted = [...deltas].sort((a, b) => a - b);
      const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
      const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))];
      const p50 = pct(0.5);
      const p95 = pct(0.95);
      const max = sorted[sorted.length - 1];
      const jank = deltas.filter((d) => d > 33.34).length;
      resolve({
        sampleCount: deltas.length,
        avgMs: Number(avg.toFixed(2)),
        p50Ms: Number(p50.toFixed(2)),
        p95Ms: Number(p95.toFixed(2)),
        maxMs: Number(max.toFixed(2)),
        estimatedFps: avg > 0 ? Number((1000 / avg).toFixed(1)) : null,
        jankFramesOver33ms: jank,
      });
    };

    let warmup = 4;
    const tick = (now) => {
      const dt = now - last;
      last = now;
      if (warmup > 0) {
        warmup--;
      } else if (dt > 0 && dt < 2000) {
        deltas.push(dt);
      }
      if (deltas.length >= maxFrames || now - startWall > 5000) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame((t) => {
      last = t;
      rafId = requestAnimationFrame(tick);
    });
    setTimeout(finish, 5200);
  }), targetFrames);
}

async function executeAction(page, action, defaultWait) {
  const type = String(action.type || '').toLowerCase();
  const waitMs = typeof action.wait === 'number' ? action.wait : defaultWait;

  if (type === 'click') {
    await page.locator(action.selector).first().click({ timeout: 10000 });
  } else if (type === 'slider' || type === 'range') {
    await page.locator(action.selector).first().evaluate((el, val) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      if (setter) setter.call(el, String(val));
      else el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, action.value);
  } else if (type === 'fill' || type === 'input') {
    await page.locator(action.selector).first().fill(String(action.value ?? ''));
  } else if (type === 'toggle' || type === 'check') {
    const loc = page.locator(action.selector).first();
    if (typeof action.checked === 'boolean') {
      await loc.setChecked(action.checked, { timeout: 10000 });
    } else {
      await loc.click({ timeout: 10000 });
    }
  } else if (type === 'select') {
    await page.locator(action.selector).first().selectOption(String(action.value));
  } else if (type === 'press' || type === 'key') {
    await page.keyboard.press(String(action.key));
  } else if (type === 'drag') {
    const [x1, y1] = action.from || [720, 450];
    const [x2, y2] = action.to || [1020, 410];
    const steps = Math.max(2, Number(action.steps) || 14);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    await page.mouse.move(x2, y2, { steps });
    await page.mouse.up();
  } else if (type === 'renderat') {
    const progress = Number(action.value ?? 0);
    await page.evaluate(async (p) => {
      if (typeof window.renderAt === 'function') await window.renderAt(p);
    }, progress);
  } else if (type === 'scroll') {
    const progress = Number(action.value ?? 0);
    await page.evaluate((p) => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: Math.round(maxScroll * p), behavior: 'instant' });
    }, progress);
  } else if (type === 'wait') {
    await page.waitForTimeout(Number(action.ms ?? waitMs));
    return;
  } else {
    throw new Error(`Unsupported action type: "${action.type}"`);
  }

  if (waitMs > 0) await page.waitForTimeout(waitMs);
}

function attachPageListeners(page, report, viewportLabel) {
  const webglPattern = /(webgl|three\.|shader|glsl|pcfsoftshadowmap|deprecated|framebuffer|texture|contextlost|angle|gpu)/i;

  page.on('console', (msg) => {
    const text = msg.text();
    const type = msg.type();
    if (type === 'error') {
      report.consoleErrors.push({ viewport: viewportLabel, text });
    } else if (type === 'warning') {
      report.consoleWarnings.push({ viewport: viewportLabel, text });
      if (webglPattern.test(text)) {
        report.webglWarnings.push({ viewport: viewportLabel, text });
      }
    }
  });

  page.on('pageerror', (err) => {
    report.pageErrors.push({ viewport: viewportLabel, error: String(err) });
  });

  page.on('requestfailed', (req) => {
    report.failedRequests.push({
      viewport: viewportLabel,
      url: req.url(),
      reason: req.failure()?.errorText || 'unknown',
    });
  });

  page.on('response', (res) => {
    if (res.status() >= 400) {
      report.httpErrors.push({
        viewport: viewportLabel,
        status: res.status(),
        url: res.url(),
      });
    }
  });
}

async function captureAndAnalyze(page, outDir, filename, meta) {
  const filePath = path.join(outDir, filename);
  const buffer = await page.screenshot({ path: filePath });
  const luminance = analyzePngLuminance(buffer);
  return {
    ...meta,
    file: filename,
    luminance,
  };
}

function sanitizeSlug(str) {
  return String(str || 'action').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'action';
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help || !opts.url) {
  console.error(
    'Usage: node capture-frames.mjs <url> [outDir] [--mode scroll|renderAt] [--steps 5] [--wait 450] [--actions <json|file>] [--skip-sweep] [--perf-frames 60]',
  );
  process.exit(opts.help ? 0 : 1);
}

let actions = [];
try {
  actions = loadActions(opts.actions);
} catch (err) {
  console.error(`Failed to parse --actions: ${err.message}`);
  process.exit(1);
}

const playwright = await resolvePlaywright();
if (!playwright) {
  console.error(
    'Playwright could not be resolved from this project, NODE_PATH, or global npm root.\n' +
    'Install it with: npm install -D playwright && npx playwright install chromium\n' +
    '(Or set PLAYWRIGHT_MODULE=/path/to/playwright/index.js)',
  );
  process.exit(1);
}

fs.mkdirSync(opts.outDir, { recursive: true });

const report = {
  version: '2.1.0',
  url: opts.url,
  mode: opts.mode,
  steps: opts.steps,
  capturedAt: new Date().toISOString(),
  consoleErrors: [],
  consoleWarnings: [],
  webglWarnings: [],
  pageErrors: [],
  httpErrors: [],
  failedRequests: [],
  fonts: null,
  canvases: [],
  frameTiming: null,
  captures: [],
  actionResults: [],
  flags: {
    hasBlankCapture: false,
    hasCenterBlackout: false,
    hasBlownOutCapture: false,
    hasUnloadedFonts: false,
    hasLowFps: false,
    hasRuntimeDefects: false,
  },
};

const browser = await playwright.chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
});

try {
  // 1. Desktop Capture Pass (1440x900)
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await desktopContext.newPage();

  await page.addInitScript(() => {
    window.__gmWebglEvents = [];
    window.addEventListener('webglcontextlost', (e) => {
      window.__gmWebglEvents.push(`webglcontextlost: ${e.statusMessage || 'context lost'}`);
    }, true);
  });

  attachPageListeners(page, report, 'desktop');

  await page.goto(opts.url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(opts.wait);

  // Fonts, Canvas, and p95 Frame-Time Telemetry
  report.fonts = await auditFonts(page);
  report.canvases = await auditCanvases(page);
  report.frameTiming = await measureFrameTiming(page, opts.perfFrames);

  // Progression Sweep (scroll or window.renderAt)
  if (!opts.skipSweep) {
    for (let i = 0; i < opts.steps; i++) {
      const progress = opts.steps === 1 ? 0 : i / (opts.steps - 1);
      const pct = Math.round(progress * 100);

      if (opts.mode === 'renderAt') {
        const invoked = await page.evaluate(async (p) => {
          if (typeof window.renderAt === 'function') {
            await window.renderAt(p);
            return true;
          }
          return false;
        }, progress);
        if (!invoked && i === 0) {
          report.consoleErrors.push({
            viewport: 'desktop',
            text: 'Mode was renderAt, but window.renderAt(progress) is not defined on page.',
          });
        }
      } else {
        await page.evaluate((p) => {
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          window.scrollTo({ top: Math.round(maxScroll * p), behavior: 'instant' });
        }, progress);
      }

      await page.waitForTimeout(opts.wait);
      const filename = `desktop_${String(i).padStart(2, '0')}_${pct}pct.png`;
      const entry = await captureAndAnalyze(page, opts.outDir, filename, {
        viewport: 'desktop',
        kind: 'sweep',
        progress: Number(progress.toFixed(4)),
      });
      report.captures.push(entry);
    }
  }

  // Interactive Actions Pass (--actions)
  for (let idx = 0; idx < actions.length; idx++) {
    const action = actions[idx];
    const label = sanitizeSlug(action.name || `${action.type || 'step'}_${idx}`);
    try {
      await executeAction(page, action, opts.wait);
      const shouldCapture = action.capture !== false;
      let captureEntry = null;
      if (shouldCapture) {
        const filename = `action_${String(idx).padStart(2, '0')}_${label}.png`;
        captureEntry = await captureAndAnalyze(page, opts.outDir, filename, {
          viewport: 'desktop',
          kind: 'action',
          actionName: label,
          actionType: action.type,
        });
        report.captures.push(captureEntry);
      }
      report.actionResults.push({ index: idx, name: label, type: action.type, ok: true, file: captureEntry?.file || null });
    } catch (err) {
      report.actionResults.push({ index: idx, name: label, type: action.type, ok: false, error: String(err) });
      report.consoleErrors.push({ viewport: 'desktop', text: `Action "${label}" (${action.type}) failed: ${err.message}` });
    }
  }

  // Collect any captured WebGL context-lost events
  const webglEvents = await page.evaluate(() => window.__gmWebglEvents || []);
  for (const evt of webglEvents) {
    report.webglWarnings.push({ viewport: 'desktop', text: evt });
  }

  await desktopContext.close();

  // 2. Mobile Viewport Check (390x844)
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mobilePage = await mobileContext.newPage();
  attachPageListeners(mobilePage, report, 'mobile');

  await mobilePage.goto(opts.url, { waitUntil: 'networkidle', timeout: 30000 });
  await mobilePage.waitForTimeout(opts.wait);

  const mobileEntry = await captureAndAnalyze(mobilePage, opts.outDir, 'mobile_00_0pct.png', {
    viewport: 'mobile',
    kind: 'mobile',
    progress: 0,
  });
  report.captures.push(mobileEntry);

  await mobileContext.close();
} finally {
  await browser.close();
}

// Compute Summary Flags
report.flags.hasBlankCapture = report.captures.some((c) => c.luminance?.ok && c.luminance.isBlank);
report.flags.hasCenterBlackout = report.captures.some((c) => c.luminance?.ok && c.luminance.isCenterBlackout);
report.flags.hasBlownOutCapture = report.captures.some((c) => c.luminance?.ok && c.luminance.isBlownOut);
report.flags.hasUnloadedFonts = (report.fonts?.unloadedDeclaredFonts?.length || 0) > 0 || (report.fonts?.failedFonts?.length || 0) > 0;
report.flags.hasLowFps = typeof report.frameTiming?.estimatedFps === 'number' && report.frameTiming.estimatedFps < 20;
report.flags.hasRuntimeDefects =
  report.consoleErrors.length > 0 ||
  report.pageErrors.length > 0 ||
  report.webglWarnings.length > 0 ||
  report.httpErrors.length > 0 ||
  report.failedRequests.length > 0 ||
  report.flags.hasBlankCapture ||
  report.flags.hasCenterBlackout ||
  report.flags.hasUnloadedFonts;

const reportPath = path.join(opts.outDir, 'qa-report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(`Captured ${report.captures.length} screenshots to ${opts.outDir}`);
console.log(
  `Errors: console=${report.consoleErrors.length} | page=${report.pageErrors.length} | http4xx/5xx=${report.httpErrors.length} | failedReq=${report.failedRequests.length} | webglWarn=${report.webglWarnings.length}`,
);
console.log(
  `Fonts: loaded=[${(report.fonts?.loadedFonts || []).join(', ')}] | unloadedDeclared=[${(report.fonts?.unloadedDeclaredFonts || []).join(', ')}]`,
);
console.log(
  `Frame Timing: avg=${report.frameTiming?.avgMs ?? 'n/a'}ms | p95=${report.frameTiming?.p95Ms ?? 'n/a'}ms | estFps=${report.frameTiming?.estimatedFps ?? 'n/a'} | jank>33ms=${report.frameTiming?.jankFramesOver33ms ?? 0}`,
);
console.log(
  `Flags: blankCanvas=${report.flags.hasBlankCapture} | centerBlackout=${report.flags.hasCenterBlackout} | bloomBlowout=${report.flags.hasBlownOutCapture} | unloadedFonts=${report.flags.hasUnloadedFonts} | lowFps=${report.flags.hasLowFps}`,
);
console.log(`Report saved: ${reportPath}`);
