# SVG Filter, Vector HUD, Safe-Zone & Canvas 2D Patterns

## 1. SVG Gooey Metaball Filter (Organic Merging Shapes)

Apply `filter: url(#gm-gooey)` to a wrapper containing moving circles/pills so shapes stretch and fuse like liquid when close:

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="gm-gooey">
      <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
      <feColorMatrix
        in="blur"
        mode="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
        result="goo"
      />
      <feComposite in="SourceGraphic" in2="goo" operator="atop" />
    </filter>
  </defs>
</svg>
```

## 2. SVG Liquid Refraction / Heat Shimmer Filter

Animate `baseFrequency` subtly (`0.01 -> 0.025`) or `scale` on hover for optical glass/water warping:

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="gm-liquid">
      <feTurbulence type="fractalNoise" baseFrequency="0.015 0.03" numOctaves="2" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
</svg>
```

*Note:* Keep SVG displacement filters on small/medium elements rather than full-viewport 4K layers to preserve 60fps on Safari and mobile GPUs.

## 3. HiDPI 60fps Canvas 2D Boilerplate (Magnetic Dot Grid)

Always cap DPR at `2`, decouple physics with `dt`, and cancel `requestAnimationFrame` cleanly:

```ts
export function mountMagneticDots(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0, height = 0, rafId = 0;
  const pointer = { x: -9999, y: -9999 };
  const dots: Array<{ ox: number; oy: number; x: number; y: number; vx: number; vy: number }> = [];

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    dots.length = 0;
    const gap = 32;
    for (let y = gap / 2; y < height; y += gap) {
      for (let x = gap / 2; x < width; x += gap) {
        dots.push({ ox: x, oy: y, x, y, vx: 0, vy: 0 });
      }
    }
  }

  function tick() {
    ctx!.clearRect(0, 0, width, height);
    ctx!.fillStyle = 'rgba(242, 240, 234, 0.35)';

    for (const d of dots) {
      const dx = pointer.x - d.x;
      const dy = pointer.y - d.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < 180 * 180) {
        const dist = Math.sqrt(distSq) || 1;
        const force = (1 - dist / 180) * 1.4;
        d.vx -= (dx / dist) * force;
        d.vy -= (dy / dist) * force;
      }
      // Spring back to origin + damping
      d.vx = (d.vx + (d.ox - d.x) * 0.08) * 0.82;
      d.vy = (d.vy + (d.oy - d.y) * 0.08) * 0.82;
      d.x += d.vx;
      d.y += d.vy;

      ctx!.beginPath();
      ctx!.arc(d.x, d.y, 1.5, 0, Math.PI * 2);
      ctx!.fill();
    }
    rafId = requestAnimationFrame(tick);
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
  };
  const onLeave = () => { pointer.x = -9999; pointer.y = -9999; };

  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
  };
}
```

## 4. Bespoke SVG Vector HUD & Telemetry Instrumentation

**Anti-Slop Rule:** Never default to 4-corner translucent dark glass cards (`rgba(10,12,18,0.6)` + `backdrop-filter: blur(12px)` + `border-radius: 12px`) over a 3D scene. Build **open, optical vector instrumentation** using crisp SVG hairlines (`vector-effect="non-scaling-stroke"`), collimated reticles, graduated dial arcs, and `tabular-nums` typography.

### A. Collimated Reticle + Graduated Dial Arc (Zero-Re-Render SVG)

Mutate only the exposed SVG refs (`arcPath`, `leftBracket`, `rightBracket`, `needleGroup`) from your 60fps `requestAnimationFrame` loop (see `createHudBridge` in `physics-and-curves.md`):

```html
<svg
  class="hud-reticle"
  viewBox="-120 -120 240 240"
  width="240"
  height="240"
  fill="none"
  aria-hidden="true"
  style="pointer-events:none; overflow:visible"
>
  <!-- Background graduated track (240° sweep) -->
  <path
    d="M -78 45 A 90 90 0 1 1 78 45"
    pathLength="1"
    stroke="rgba(237, 234, 226, 0.16)"
    stroke-width="1"
    stroke-linecap="butt"
  />

  <!-- Live velocity / throttle arc: update stroke-dashoffset = 1 - normalizedValue -->
  <path
    id="hud-dial-arc"
    d="M -78 45 A 90 90 0 1 1 78 45"
    pathLength="1"
    stroke="#FF5A1F"
    stroke-width="2"
    stroke-dasharray="1"
    stroke-dashoffset="0.72"
    stroke-linecap="round"
  />

  <!-- Hairline technical ticks (generated once on mount; 0.75px minor, 1.25px major) -->
  <g id="hud-dial-ticks" stroke="rgba(237, 234, 226, 0.42)"></g>

  <!-- Collimated velocity brackets: translateX(-spread) / translateX(+spread) at 60fps -->
  <g id="hud-bracket-l" stroke="rgba(237, 234, 226, 0.78)" stroke-width="1">
    <path d="M -34 -14 L -42 -14 L -42 14 L -34 14" />
    <line x1="-46" y1="0" x2="-42" y2="0" />
  </g>
  <g id="hud-bracket-r" stroke="rgba(237, 234, 226, 0.78)" stroke-width="1">
    <path d="M 34 -14 L 42 -14 L 42 14 L 34 14" />
    <line x1="42" y1="0" x2="46" y2="0" />
  </g>

  <!-- Center optical pip -->
  <circle cx="0" cy="0" r="1.75" fill="#EDEAE2" />
</svg>
```

```ts
/** Populate crisp hairline radial ticks along the 240° arc once on mount. */
export function populateDialTicks(group: SVGGElement, count = 24, radius = 96) {
  const ns = 'http://www.w3.org/2000/svg';
  const startDeg = 150;
  const sweepDeg = 240;
  group.replaceChildren();

  for (let i = 0; i <= count; i++) {
    const isMajor = i % 4 === 0;
    const rad = ((startDeg + (i / count) * sweepDeg) * Math.PI) / 180;
    const inner = radius - (isMajor ? 6.5 : 3.5);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', (Math.cos(rad) * inner).toFixed(2));
    line.setAttribute('y1', (Math.sin(rad) * inner).toFixed(2));
    line.setAttribute('x2', (Math.cos(rad) * radius).toFixed(2));
    line.setAttribute('y2', (Math.sin(rad) * radius).toFixed(2));
    line.setAttribute('stroke-width', isMajor ? '1.2' : '0.75');
    line.setAttribute('opacity', isMajor ? '0.75' : '0.35');
    group.appendChild(line);
  }
}
```

## 5. HUD-vs-3D-Viewport Safe-Zone Collision Guard

Never allow HTML HUD strips or controls to overlap 3D diegetic instruments (cockpit MFDs, product hotspots, focal hero meshes). Project protected 3D `Box3` volumes into screen coordinates and either retract/collapse colliding HUD slots or constrain HUD anchors outside the safe zone:

```ts
import * as THREE from 'three';

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const _corner = new THREE.Vector3();

/** Project a 3D object's world Box3 into viewport pixel bounds. */
export function projectBox3ToScreenRect(
  box: THREE.Box3,
  camera: THREE.Camera,
  vw: number,
  vh: number
): ScreenRect | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let inFront = false;

  for (let dx = 0; dx <= 1; dx++) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dz = 0; dz <= 1; dz++) {
        _corner.set(
          dx ? box.max.x : box.min.x,
          dy ? box.max.y : box.min.y,
          dz ? box.max.z : box.min.z
        ).project(camera);
        if (_corner.z >= -1 && _corner.z <= 1) inFront = true;
        const sx = (_corner.x * 0.5 + 0.5) * vw;
        const sy = (-_corner.y * 0.5 + 0.5) * vh;
        if (sx < minX) minX = sx;
        if (sy < minY) minY = sy;
        if (sx > maxX) maxX = sx;
        if (sy > maxY) maxY = sy;
      }
    }
  }
  return inFront ? { left: minX, top: minY, right: maxX, bottom: maxY } : null;
}

export function rectsOverlap(a: ScreenRect, b: DOMRect, pad = 12): boolean {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

/**
 * Zero-layout-thrash HUD-vs-3D collision guard.
 * Caches HUD panel rects on mount/resize (NEVER calls getBoundingClientRect() at 60 Hz!)
 * and only mutates `dataset.hudYield` when the boolean state actually changes.
 * Also keep `text-transform: none` on math/Greek unit symbols (`γ`, `μ`, `π`), and
 * hide/dim center aiming reticles in Chase View so they never clutter the hero silhouette.
 */
export function createHudCollisionGuard(hudPanels: HTMLElement[]) {
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let cachedRects = hudPanels.map((p) => p.getBoundingClientRect());
  const prevState = new WeakMap<HTMLElement, boolean>();

  function measure() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    cachedRects = hudPanels.map((p) => p.getBoundingClientRect());
  }

  window.addEventListener('resize', measure, { passive: true });

  return {
    measure,
    update(protectedBoxes: THREE.Box3[], camera: THREE.Camera) {
      const zones = protectedBoxes
        .map((b) => projectBox3ToScreenRect(b, camera, vw, vh))
        .filter((r): r is ScreenRect => r !== null);

      for (let i = 0; i < hudPanels.length; i++) {
        const panel = hudPanels[i];
        const occluded = zones.some((z) => rectsOverlap(z, cachedRects[i], 14));
        if (prevState.get(panel) !== occluded) {
          prevState.set(panel, occluded);
          panel.dataset.hudYield = occluded ? 'true' : 'false';
          // Style `[data-hud-yield="true"]` with subtle slide-away + opacity: 0 + pointer-events: none
        }
      }
    },
    destroy() {
      window.removeEventListener('resize', measure);
    },
  };
}
```

## 6. Tactile Web Audio Micro-SFX Engine (Zero-Dependency)

Add hardware-grade tactile confirmation to switches, sliders, and camera-mode toggles without shipping audio files. Always unlock lazily on the first pointer/key gesture, keep levels subtle (`-16dB` peak), and expose a mute flag:

```ts
export function createUiAudio() {
  let ctx: AudioContext | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let muted = false;

  const prefersReduced = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ensureContext(): AudioContext | null {
    if (muted || prefersReduced() || typeof window === 'undefined') return null;
    if (!ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
      // Pre-bake 40ms of white noise once so clicks allocate zero buffers
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  /** Crisp mechanical tactile click for buttons & primary controls. */
  function click(pitch = 1.0) {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    const t = c.currentTime;

    // 1) Filtered 4ms noise snap
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400 * pitch, t);
    bp.Q.setValueAtTime(2.6, t);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.11, t);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.014);
    src.connect(bp).connect(ng).connect(c.destination);
    src.start(t);
    src.stop(t + 0.018);

    // 2) Tiny damped housing body
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(105 * pitch, t + 0.016);
    const og = c.createGain();
    og.gain.setValueAtTime(0.08, t);
    og.gain.exponentialRampToValueAtTime(0.0008, t + 0.02);
    osc.connect(og).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.022);
  }

  /** Feather-light 8ms detent tick for hovers & slider steps. */
  function hoverTick(stepOffset = 0) {
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'sine';
    const base = 1480 * Math.pow(1.03, Math.max(-8, Math.min(8, stepOffset)));
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, t + 0.008);
    const g = c.createGain();
    g.gain.setValueAtTime(0.032, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.01);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.012);
  }

  /** Ascending / descending two-note confirmation for mode toggles. */
  function toggle(active: boolean) {
    click(active ? 1.12 : 0.88);
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime + 0.012;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(active ? 540 : 660, t);
    osc.frequency.exponentialRampToValueAtTime(active ? 810 : 440, t + 0.045);
    const g = c.createGain();
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.055);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  return {
    click,
    hoverTick,
    toggle,
    setMuted: (m: boolean) => { muted = m; },
    isMuted: () => muted,
    dispose: () => { void ctx?.close(); ctx = null; noiseBuf = null; },
  };
}
```
