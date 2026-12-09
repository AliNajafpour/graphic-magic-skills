# Studio 2D Motion Recipes (Remotion / Motion Canvas / Canvas)

Drop-in mathematical and production recipes that eliminate robotic code-generated motion.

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

## 7. Verified Local & Bundled Font Loading (Zero Fallback Guarantee)

Declaring `fontFamily: 'Space Grotesk'` in CSS without loading the font file causes headless Chromium to silently fall back to system Arial/DejaVu. Always block the first render frame until fonts are verified in `document.fonts`:

```ts
// Option A: Zero-network-flake @remotion/google-fonts (recommended for Google Fonts)
import { loadFont as loadDisplay } from '@remotion/google-fonts/Syne';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';

export const { fontFamily: DISPLAY_FONT } = loadDisplay('normal', { weights: ['700', '800'] });
export const { fontFamily: MONO_FONT } = loadMono('normal', { weights: ['400', '600'] });
```

```ts
// Option B: Self-hosted local .woff2 fonts under public/fonts/ with delayRender guard
import { continueRender, delayRender, staticFile } from 'remotion';

export function registerBundledFonts() {
  const handle = delayRender('Loading bundled studio fonts');
  const faces = [
    new FontFace('StudioDisplay', `url(${staticFile('fonts/StudioDisplay-Bold.woff2')}) format('woff2')`, {
      weight: '700',
      style: 'normal',
    }),
    new FontFace('StudioMono', `url(${staticFile('fonts/StudioMono-Regular.woff2')}) format('woff2')`, {
      weight: '400',
      style: 'normal',
    }),
  ];

  Promise.all(faces.map((f) => f.load()))
    .then((loaded) => {
      loaded.forEach((f) => document.fonts.add(f));
      return document.fonts.ready;
    })
    .then(() => continueRender(handle))
    .catch((err) => {
      throw new Error(`Font loading failed: ${err instanceof Error ? err.message : String(err)}`);
    });
}
```

## 8. Optical Shutter Motion Blur (`@remotion/motion-blur`)

Install `@remotion/motion-blur` and wrap **only high-velocity camera moves or whip transitions** (so static text holds stay razor-sharp and render times stay fast):

```tsx
import { CameraMotionBlur } from '@remotion/motion-blur';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SPRINGS } from './springs';

export const WhipZoomBeat: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const punch = spring({ frame, fps, config: SPRINGS.whip });
  const scale = interpolate(punch, [0, 1], [1.45, 1]);
  const tx = interpolate(punch, [0, 1], [280, 0]);
  const isMoving = frame < 22; // Engage multi-sample shutter only during rapid motion

  const content = (
    <AbsoluteFill style={{ transform: `translate3d(${tx}px, 0, 0) scale(${scale})` }}>
      {children}
    </AbsoluteFill>
  );

  return isMoving ? (
    <CameraMotionBlur shutterAngle={180} samples={8}>
      {content}
    </CameraMotionBlur>
  ) : (
    content
  );
};
```

## 9. Animated Editorial Data-Viz & Chart Choreography

Never pop a finished chart onto screen. Sequence **1. Baseline axis draw → 2. Staggered spring bars/line → 3. Tabular numeric counters → 4. Peak callout pin**, emitting a `tick` SFX on each bar start:

```tsx
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SPRINGS } from './springs';

interface Datum {
  label: string;
  value: number;
  highlight?: boolean;
}

export const EditorialBarChart: React.FC<{ data: Datum[]; maxVal: number; startFrame?: number }> = ({
  data,
  maxVal,
  startFrame = 10,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: Hairline baseline rule sweeps left -> right over 14 frames
  const axisDraw = interpolate(frame, [startFrame - 8, startFrame + 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <div style={{ width: 960, padding: '32px 0' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 28, height: 340 }}>
        {data.map((item, i) => {
          const barDelay = startFrame + i * 5; // 5-frame stagger (~83ms @ 60fps)
          const p = spring({ frame: frame - barDelay, fps, config: SPRINGS.snappy });
          const heightPct = (item.value / maxVal) * 100 * p;
          const displayNum = Math.round(item.value * Math.min(1, p));

          return (
            <div key={item.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
              <span
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: 22,
                  fontWeight: 700,
                  marginBottom: 10,
                  opacity: interpolate(p, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
                  color: item.highlight ? '#FF5A1F' : '#EDEAE2',
                }}
              >
                {displayNum.toLocaleString()}
              </span>
              <div
                style={{
                  width: '100%',
                  height: `${Math.max(0, heightPct)}%`,
                  background: item.highlight ? '#FF5A1F' : 'rgba(237, 234, 226, 0.24)',
                  borderTop: item.highlight ? '3px solid #FFB38A' : '2px solid rgba(237, 234, 226, 0.6)',
                  borderRadius: '4px 4px 0 0',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Sweeping axis rule */}
      <div
        style={{
          height: 2,
          background: 'rgba(237, 234, 226, 0.4)',
          transformOrigin: 'left center',
          transform: `scaleX(${axisDraw})`,
          marginTop: 2,
        }}
      />

      {/* Staggered labels */}
      <div style={{ display: 'flex', gap: 28, marginTop: 14 }}>
        {data.map((item, i) => {
          const labelOpacity = interpolate(frame, [startFrame + i * 5, startFrame + i * 5 + 10], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <div key={item.label} style={{ flex: 1, textAlign: 'center', fontSize: 16, opacity: labelOpacity, color: '#9DA5B4' }}>
              {item.label}
            </div>
          );
        })}
      </div>
    </div>
  );
};
```

For animated **line / trend charts**, combine recipe #5 (`pathLength={1}`) with a synchronized tracking dot computed along the polyline/Bezier curve so the viewer's eye follows the tip of the ink stroke.

## 10. Procedural Studio SFX Pipeline (`synth-sfx.mjs` + Remotion `<Audio>`)

Write an explicit `sfx-cue-sheet.json` alongside your composition:

```json
{
  "fps": 60,
  "durationSec": 8.0,
  "cues": [
    { "id": "01-hook-riser", "type": "riser", "frame": 0, "duration": 0.9, "gain": 0.72 },
    { "id": "02-title-impact", "type": "sub-hit", "frame": 54, "duration": 0.75, "gain": 0.92 },
    { "id": "03-cam-whip", "type": "whoosh", "frame": 148, "duration": 0.36, "pitch": 1.08, "gain": 0.8 },
    { "id": "04-bar-1", "type": "tick", "frame": 170, "pitch": 0.95, "gain": 0.65 },
    { "id": "05-bar-2", "type": "tick", "frame": 175, "pitch": 1.02, "gain": 0.65 },
    { "id": "06-bar-3", "type": "tick", "frame": 180, "pitch": 1.1, "gain": 0.7 },
    { "id": "07-cta-pop", "type": "mechanical-click", "frame": 340, "pitch": 1.0, "gain": 0.78 }
  ]
}
```

Synthesize all individual WAVs **plus** a soft-limited, frame-accurate stereo `sfx-stem.wav`:

```bash
node skills/2d-motion-videos/scripts/synth-sfx.mjs \
  --cue-sheet sfx-cue-sheet.json \
  --out-dir public/sfx \
  --render-stem public/sfx/sfx-stem.wav
```

Mount the synthesized stem directly in your root Remotion composition (or sequence individual clips for per-beat volume ducks):

```tsx
import { Audio, Sequence, staticFile } from 'remotion';

// Cleanest option: single soft-limited master stem synced to exact frames
<Audio src={staticFile('sfx/sfx-stem.wav')} volume={0.85} />

// Or per-cue sequencing when reusing a single synthesized clip across beats
<Sequence from={148}>
  <Audio src={staticFile('sfx/03-cam-whip.wav')} volume={0.8} />
</Sequence>
```
