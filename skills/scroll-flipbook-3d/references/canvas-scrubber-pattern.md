# Production Progressive HiDPI Canvas Frame Scrubber Pattern

Use this pattern with **Lenis** + **GSAP ScrollTrigger** for instant-interactive, zero-flicker, mobile-safe Apple-style product scrubbing.

### Why Naive `Promise.all` Fails in Production
1. **Network Stall:** Blocking on `await Promise.all(180 frames)` freezes the hero behind a preloader for seconds even though the user only needs Frame 0 + a sparse skeleton to start scrolling.
2. **Main-Thread Decode Jank:** Synchronous `HTMLImageElement` decoding spikes main-thread frame times during scroll.
3. **Mobile Safari OOM Crash:** `180` uncompressed `1920×1080` RGBA bitmaps consume `~1.49 GB` of GPU/RAM (`1920 × 1080 × 4 × 180`). Always cap decode width to the actual DPR-scaled viewport and enforce a decoded-frame RAM budget with `bitmap.close()`.

## Drop-In Progressive Scrubber (`mountScrollFlipbook`)

```ts
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export interface ScrubberOptions {
  canvas: HTMLCanvasElement;
  trigger: HTMLElement;
  frameCount: number;
  frameUrl: (index: number) => string; // 1-based index -> `/frames/frame_0001.webp`
  fit?: 'cover' | 'contain';
  scrollDistance?: string; // e.g. '+=4200'
  initialBurstCount?: number; // default 15 (frames 0..14)
  keyframeStep?: number; // default auto (~16 sparse keyframes spanning 0..100%)
  concurrency?: number; // default 4
  memoryBudgetMB?: number; // default 160 MB mobile / 480 MB desktop
  onReadyProgress?: (ratio: number) => void; // Tier-1 interactive readiness (0..1)
  onFullLoadProgress?: (ratio: number) => void; // All frames streamed (0..1)
  onProgress?: (progress: number) => void;
}

type DecodedFrame = ImageBitmap | HTMLImageElement;

function isImageBitmap(f: DecodedFrame): f is ImageBitmap {
  return typeof ImageBitmap !== 'undefined' && f instanceof ImageBitmap;
}

function frameDimensions(f: DecodedFrame): { w: number; h: number } {
  return isImageBitmap(f)
    ? { w: f.width, h: f.height }
    : { w: f.naturalWidth, h: f.naturalHeight };
}

function scheduleIdle(cb: () => void): number {
  const ric = (window as unknown as { requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  return ric ? ric(cb, { timeout: 120 }) : window.setTimeout(cb, 16);
}

function cancelIdle(id: number) {
  const cic = (window as unknown as { cancelIdleCallback?: (handle: number) => void }).cancelIdleCallback;
  if (cic) cic(id);
  else clearTimeout(id);
}

export async function mountScrollFlipbook(opts: ScrubberOptions) {
  const ctx = opts.canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D context unavailable');

  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  const initialBurst = Math.min(opts.frameCount, opts.initialBurstCount ?? 15);
  const keyframeStep = Math.max(2, opts.keyframeStep ?? Math.max(4, Math.round(opts.frameCount / 16)));
  const concurrency = Math.max(2, opts.concurrency ?? (isMobile ? 4 : 6));

  // DPR-aware decode width cap: never decode 1920px frames for a 390px phone canvas
  const decodeTargetWidth = Math.min(
    1920,
    Math.max(480, Math.ceil(Math.max(opts.canvas.clientWidth || window.innerWidth, 360) * dpr))
  );

  // Estimate per-frame RGBA memory (16:9 worst-case) and cap resident decoded bitmaps
  const deviceMemGB = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? (isMobile ? 4 : 8);
  const budgetMB = opts.memoryBudgetMB ?? (isMobile || deviceMemGB <= 4 ? 160 : 480);
  const estBytesPerFrame = decodeTargetWidth * Math.round(decodeTargetWidth * 0.6) * 4;
  const maxResidentFrames = Math.max(
    initialBurst + Math.ceil(opts.frameCount / keyframeStep) + 12,
    Math.floor((budgetMB * 1024 * 1024) / estBytesPerFrame)
  );

  const frames: Array<DecodedFrame | undefined> = new Array(opts.frameCount);
  const inflight = new Map<number, Promise<DecodedFrame | null>>();
  const pinned = new Set<number>(); // Tier-1 sparse keyframes stay resident for instant scrubbing
  const controller = new AbortController();

  let residentCount = 0;
  let totalDecodedEver = 0;
  let currentFrame = 0;
  let destroyed = false;
  let idleHandle = 0;

  // Build Tier-1 priority list: Frame 0, first 15 frames, and decimated keyframes across 0..100%
  const tier1Set = new Set<number>();
  for (let i = 0; i < initialBurst; i++) tier1Set.add(i);
  for (let i = 0; i < opts.frameCount; i += keyframeStep) {
    tier1Set.add(i);
    pinned.add(i);
  }
  tier1Set.add(opts.frameCount - 1);
  pinned.add(0);
  pinned.add(opts.frameCount - 1);

  const tier1Order = Array.from(tier1Set).sort((a, b) => a - b);
  const backgroundQueue: number[] = [];
  for (let i = 0; i < opts.frameCount; i++) {
    if (!tier1Set.has(i)) backgroundQueue.push(i);
  }

  /** Find nearest already-decoded frame so rapid scrubs never flash blank. */
  function findNearestLoaded(target: number): number {
    if (frames[target]) return target;
    for (let offset = 1; offset < opts.frameCount; offset++) {
      if (target - offset >= 0 && frames[target - offset]) return target - offset;
      if (target + offset < opts.frameCount && frames[target + offset]) return target + offset;
    }
    return -1;
  }

  /** Evict farthest non-pinned ImageBitmaps when exceeding RAM budget. */
  function enforceMemoryBudget() {
    while (residentCount > maxResidentFrames) {
      let victim = -1;
      let maxDist = -1;
      for (let i = 0; i < opts.frameCount; i++) {
        if (!frames[i] || pinned.has(i)) continue;
        const dist = Math.abs(i - currentFrame);
        if (dist > maxDist) {
          maxDist = dist;
          victim = i;
        }
      }
      if (victim === -1) break;
      const old = frames[victim];
      if (old && isImageBitmap(old)) old.close();
      frames[victim] = undefined;
      residentCount--;
    }
  }

  /** Off-thread createImageBitmap decode with graceful HTMLImageElement fallback. */
  async function decodeFrame(index: number): Promise<DecodedFrame | null> {
    if (destroyed) return null;
    if (frames[index]) return frames[index]!;
    if (inflight.has(index)) return inflight.get(index)!;

    const url = opts.frameUrl(index + 1);
    const task = (async (): Promise<DecodedFrame | null> => {
      try {
        if (typeof createImageBitmap === 'function') {
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) return null;
          const blob = await res.blob();
          if (destroyed) return null;
          try {
            // Downscale off-thread when viewport needs fewer pixels than source WebP
            const bmp = await createImageBitmap(blob, {
              resizeWidth: decodeTargetWidth,
              resizeQuality: 'high',
            });
            return bmp;
          } catch {
            // Some browsers reject resizeWidth options on certain codecs; retry raw decode
            return await createImageBitmap(blob);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || destroyed) return null;
        // Fall through to HTMLImageElement fallback
      }

      // Graceful HTMLImageElement fallback
      return await new Promise<DecodedFrame | null>((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        const done = () => resolve(img.naturalWidth > 0 ? img : null);
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(done).catch(done);
          } else {
            done();
          }
        };
        img.onerror = () => resolve(null);
      });
    })().then((decoded) => {
      inflight.delete(index);
      if (!decoded || destroyed) {
        if (decoded && isImageBitmap(decoded)) decoded.close();
        return null;
      }
      if (!frames[index]) {
        frames[index] = decoded;
        residentCount++;
        totalDecodedEver = Math.min(opts.frameCount, totalDecodedEver + 1);
        enforceMemoryBudget();
      } else if (isImageBitmap(decoded)) {
        decoded.close();
      }
      if (index === 0 || index === currentFrame) drawFrame(currentFrame);
      opts.onFullLoadProgress?.(totalDecodedEver / opts.frameCount);
      return frames[index] ?? null;
    });

    inflight.set(index, task);
    return task;
  }

  function drawFrame(requestedIndex: number) {
    const clamped = Math.max(0, Math.min(opts.frameCount - 1, Math.round(requestedIndex)));
    const resolvedIdx = findNearestLoaded(clamped);
    if (resolvedIdx === -1) return;
    const frame = frames[resolvedIdx]!;
    const { w: natW, h: natH } = frameDimensions(frame);
    if (natW === 0 || natH === 0) return;

    const cw = opts.canvas.clientWidth;
    const ch = opts.canvas.clientHeight;
    if (cw === 0 || ch === 0) return;

    const targetW = Math.floor(cw * dpr);
    const targetH = Math.floor(ch * dpr);
    if (opts.canvas.width !== targetW || opts.canvas.height !== targetH) {
      opts.canvas.width = targetW;
      opts.canvas.height = targetH;
    }
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    const imgRatio = natW / natH;
    const canvasRatio = cw / ch;
    const fit = opts.fit ?? 'cover';

    let dw = cw, dh = ch;
    if ((fit === 'cover' && canvasRatio > imgRatio) || (fit === 'contain' && canvasRatio < imgRatio)) {
      dw = cw;
      dh = cw / imgRatio;
    } else {
      dh = ch;
      dw = ch * imgRatio;
    }
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx!.clearRect(0, 0, cw, ch);
    ctx!.drawImage(frame, dx, dy, dw, dh);
  }

  /** Promote frames near the active playhead to the front of the background queue. */
  function prioritizeAround(center: number) {
    const hot: number[] = [];
    for (let offset = 0; offset <= 5; offset++) {
      if (center + offset < opts.frameCount && !frames[center + offset]) hot.push(center + offset);
      if (offset > 0 && center - offset >= 0 && !frames[center - offset]) hot.push(center - offset);
    }
    if (hot.length === 0) return;
    const hotSet = new Set(hot);
    for (let i = backgroundQueue.length - 1; i >= 0; i--) {
      if (hotSet.has(backgroundQueue[i])) backgroundQueue.splice(i, 1);
    }
    backgroundQueue.unshift(...hot);
  }

  // ---- TIER 1: Paint Frame 0 immediately, then load burst + decimated keyframes ----
  await decodeFrame(0);
  let tier1Done = 1;
  opts.onReadyProgress?.(tier1Done / tier1Order.length);

  const tier1Rest = tier1Order.filter((i) => i !== 0);
  let cursor = 0;
  async function runTier1Worker() {
    while (!destroyed && cursor < tier1Rest.length) {
      const idx = tier1Rest[cursor++];
      await decodeFrame(idx);
      tier1Done++;
      opts.onReadyProgress?.(tier1Done / tier1Order.length);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => runTier1Worker()));

  // ---- TIER 3: Cooperative idle background fill (non-blocking) ----
  let activeBg = 0;
  function pumpBackground() {
    if (destroyed || backgroundQueue.length === 0) return;
    idleHandle = scheduleIdle(() => {
      while (!destroyed && activeBg < concurrency && backgroundQueue.length > 0) {
        const nextIdx = backgroundQueue.shift()!;
        if (frames[nextIdx] || inflight.has(nextIdx)) continue;
        activeBg++;
        decodeFrame(nextIdx).finally(() => {
          activeBg--;
          if (!destroyed && backgroundQueue.length > 0) pumpBackground();
        });
      }
    });
  }
  pumpBackground();

  // Reduced-motion fallback: keep frame 0 static without scroll pinning
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    drawFrame(0);
    return () => {
      destroyed = true;
      cancelIdle(idleHandle);
      controller.abort();
      for (const f of frames) if (f && isImageBitmap(f)) f.close();
    };
  }

  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);

  const state = { frame: 0 };
  const tween = gsap.to(state, {
    frame: opts.frameCount - 1,
    ease: 'none',
    scrollTrigger: {
      trigger: opts.trigger,
      start: 'top top',
      end: opts.scrollDistance ?? '+=4200',
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      onUpdate: (self) => opts.onProgress?.(self.progress),
    },
    onUpdate: () => {
      const next = Math.round(state.frame);
      if (next !== currentFrame) {
        currentFrame = next;
        drawFrame(currentFrame);
        if (!frames[currentFrame]) {
          prioritizeAround(currentFrame);
          pumpBackground();
        }
      }
    },
  });

  // Deterministic QA hook for visual-qa-loop (awaits exact target frame)
  (window as unknown as { renderAt: (p: number) => Promise<void> }).renderAt = async (progress: number) => {
    const p = Math.max(0, Math.min(1, progress));
    currentFrame = Math.round(p * (opts.frameCount - 1));
    if (!frames[currentFrame]) await decodeFrame(currentFrame);
    drawFrame(currentFrame);
    opts.onProgress?.(p);
  };

  const onResize = () => drawFrame(currentFrame);
  window.addEventListener('resize', onResize);

  return () => {
    destroyed = true;
    cancelIdle(idleHandle);
    controller.abort();
    window.removeEventListener('resize', onResize);
    tween.scrollTrigger?.kill();
    tween.kill();
    gsap.ticker.remove(raf);
    lenis.destroy();
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f && isImageBitmap(f)) f.close();
      frames[i] = undefined;
    }
  };
}
```
