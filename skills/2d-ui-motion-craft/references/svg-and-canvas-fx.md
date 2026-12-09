# SVG Filter & High-FPS Canvas 2D Patterns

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
