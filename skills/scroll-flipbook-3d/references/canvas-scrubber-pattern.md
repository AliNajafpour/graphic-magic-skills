# Production HiDPI Canvas Frame Scrubber Pattern

Use this pattern with **Lenis** + **GSAP ScrollTrigger** for silky-smooth, zero-flicker Apple-style product scrubbing.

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
  onLoadProgress?: (ratio: number) => void;
  onProgress?: (progress: number) => void;
}

export async function mountScrollFlipbook(opts: ScrubberOptions) {
  const ctx = opts.canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D context unavailable');

  const images: HTMLImageElement[] = new Array(opts.frameCount);
  let loaded = 0;
  let currentFrame = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function drawFrame(index: number) {
    const img = images[Math.max(0, Math.min(opts.frameCount - 1, Math.round(index)))];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = opts.canvas.clientWidth;
    const ch = opts.canvas.clientHeight;
    if (opts.canvas.width !== Math.floor(cw * dpr) || opts.canvas.height !== Math.floor(ch * dpr)) {
      opts.canvas.width = Math.floor(cw * dpr);
      opts.canvas.height = Math.floor(ch * dpr);
    }
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    const imgRatio = img.naturalWidth / img.naturalHeight;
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
    ctx!.drawImage(img, dx, dy, dw, dh);
  }

  // Preload all frames; draw Frame 0 immediately as soon as it arrives
  await Promise.all(
    Array.from({ length: opts.frameCount }, (_, i) => {
      return new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = opts.frameUrl(i + 1);
        img.onload = () => {
          images[i] = img;
          loaded++;
          if (i === 0) drawFrame(0);
          opts.onLoadProgress?.(loaded / opts.frameCount);
          resolve();
        };
        img.onerror = () => resolve();
      });
    })
  );

  // Reduced-motion fallback: keep frame 0 static without scroll pinning
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    drawFrame(0);
    return () => {};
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
      }
    },
  });

  // Expose deterministic QA hook for visual-qa-loop
  (window as any).renderAt = (progress: number) => {
    const p = Math.max(0, Math.min(1, progress));
    currentFrame = Math.round(p * (opts.frameCount - 1));
    drawFrame(currentFrame);
    opts.onProgress?.(p);
  };

  const onResize = () => drawFrame(currentFrame);
  window.addEventListener('resize', onResize);

  return () => {
    window.removeEventListener('resize', onResize);
    tween.scrollTrigger?.kill();
    tween.kill();
    gsap.ticker.remove(raf);
    lenis.destroy();
  };
}
```
