# Studio 2D Motion Recipes (Remotion / Motion Canvas / Canvas)

Drop-in mathematical recipes that eliminate robotic code-generated motion.

## 1. Spring Config Presets (Remotion `spring()`)

```ts
export const SPRINGS = {
  // Snappy UI cards, badges, word pops (minimal overshoot)
  snappy: { damping: 20, stiffness: 260, mass: 0.8 },
  // Documentary punchy callouts & pins (noticeable lively bounce)
  punchy: { damping: 12, stiffness: 220, mass: 0.9 },
  // Heavy cinematic camera moves & hero titles (smooth, zero bounce)
  cinematic: { damping: 28, stiffness: 110, mass: 1.4 },
  // Whip transitions & rapid exits
  whip: { damping: 24, stiffness: 380, mass: 0.6 },
};
```

## 2. Masked Baseline Line Reveal (Editorial Typography)

Never fade plain text from `opacity: 0 -> 1`. Mask it rising out of an invisible baseline:

```tsx
const progress = spring({ frame: frame - delay, fps, config: SPRINGS.snappy });
const translateY = interpolate(progress, [0, 1], [110, 0]);
const opacity = interpolate(progress, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' });

return (
  <div style={{ overflow: 'hidden', display: 'inline-block' }}>
    <span style={{ display: 'inline-block', transform: `translateY(${translateY}%)`, opacity }}>
      {word}
    </span>
  </div>
);
```

## 3. Continuous 2D Camera Rig + Subtle Handheld Drift

Wrap an entire multi-beat world inside a single camera transform so scenes glide continuously instead of hard-cutting:

```ts
export function getCameraDrift(frame: number, fps: number, intensity = 1) {
  const t = frame / fps;
  // Layered irrational frequencies prevent obvious repetitive sine loops
  const dx = (Math.sin(t * 1.13) * 3.5 + Math.cos(t * 2.71) * 1.5) * intensity;
  const dy = (Math.cos(t * 0.97) * 3.0 + Math.sin(t * 2.19) * 1.2) * intensity;
  const rot = Math.sin(t * 0.73) * 0.18 * intensity; // degrees
  return { dx, dy, rot };
}
```

## 4. Documentary Highlighter Sweep

Animates a tilted marker highlight behind key phrases:

```tsx
const sweep = spring({ frame: frame - startFrame, fps, config: SPRINGS.snappy });
<span style={{ position: 'relative', display: 'inline-block', padding: '0 8px' }}>
  <span
    style={{
      position: 'absolute',
      inset: '4% -2%',
      background: '#FFE14D',
      transformOrigin: 'left center',
      transform: `scaleX(${sweep}) skewX(-6deg)`,
      zIndex: -1,
    }}
  />
  <span style={{ color: '#0B0C10', fontWeight: 800 }}>{text}</span>
</span>
```

## 5. Animated SVG Path Drawing (Arrows, Charts, Map Routes)

Use normalized `pathLength="1"` so you don't have to calculate pixel lengths manually:

```tsx
const draw = interpolate(frame, [start, end], [1, 0], {
  extrapolateLeft: 'clamp',
  extrapolateRight: 'clamp',
  easing: Easing.bezier(0.22, 1, 0.36, 1),
});

<path
  d="M 40 260 C 180 80, 340 320, 520 120"
  pathLength={1}
  stroke="#FF4D00"
  strokeWidth={4}
  fill="none"
  strokeDasharray={1}
  strokeDashoffset={draw}
  strokeLinecap="round"
/>
```

## 6. Global Film Grain + Halftone + Vignette Finish Pass

Mount above all scene layers (`pointerEvents: 'none'`):

```tsx
export const FilmFinishOverlay: React.FC<{ frame: number }> = ({ frame }) => {
  // Shift grain seed every 2 frames for organic 15/30fps film cadence
  const seed = Math.floor(frame / 2) % 97;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 999 }}>
      <svg style={{ width: '100%', height: '100%', opacity: 0.045, mixBlendMode: 'overlay' }}>
        <filter id="gm-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed={seed} />
        </filter>
        <rect width="100%" height="100%" filter="url(#gm-grain)" />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at center, transparent 58%, rgba(0,0,0,0.42) 100%)',
        }}
      />
    </div>
  );
};
```
