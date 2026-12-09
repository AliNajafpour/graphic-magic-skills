# Physics Presets, Curves & Zero-Re-Render Sync Rules

## 1. Spring Physics Triad (`motion/react` & Custom Springs)

Hooke's law ($F = -kx - cv$) gives natural momentum and clean mid-flight interruption:

```ts
export const UI_SPRINGS = {
  // Tactile switches, tabs, button presses, Dynamic Island morphs
  tactile: { type: 'spring' as const, stiffness: 520, damping: 36, mass: 0.8 },
  // Modals, drawers, command palettes (zero wobble, crisp settle)
  sheet: { type: 'spring' as const, stiffness: 360, damping: 34, mass: 1.0 },
  // Playful badges, magnetic snap-back (slight organic bounce)
  playful: { type: 'spring' as const, stiffness: 400, damping: 22, mass: 0.9 },
  // Smooth cursor follower / parallax lag
  follow: { type: 'spring' as const, stiffness: 180, damping: 26, mass: 0.6 },
};
```

## 2. Custom Cubic-Bezier Curves (When Using CSS / GSAP)

Never use raw `ease` or `linear` on UI movement:

```css
:root {
  /* Fast start, long silk settle — ideal for entrances & drawers */
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);
  /* Symmetric smooth state swap — ideal for on-screen morphs */
  --ease-in-out-cubic: cubic-bezier(0.65, 0, 0.35, 1);
  /* Snappy exit — exits should feel decisive and quicker than entrances */
  --ease-in-quart: cubic-bezier(0.5, 0, 0.75, 0);
}
```

## 3. Zero-Re-Render Magnetic Cursor (GSAP `quickTo`)

```ts
import gsap from 'gsap';

export function attachMagnetic(el: HTMLElement, strength = 0.32) {
  const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });

  const onMove = (e: PointerEvent) => {
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    xTo(dx * strength);
    yTo(dy * strength);
  };

  const onLeave = () => {
    xTo(0);
    yTo(0);
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
  };
}
```

## 4. Duration & Restraint Table

| Element | Recommended Duration | Scale Range | Y-Offset |
| :--- | :--- | :--- | :--- |
| Button press (`active`) | 80–120ms | `1 -> 0.97` | `0px` |
| Tooltip / Popover | 140–200ms | `0.95 -> 1` | `4px` |
| Modal / Command Palette | 220–320ms | `0.96 -> 1` | `8px` |
| Side Drawer / Bottom Sheet | 320–450ms | `1` | `100%` |
| Hero Editorial Stagger | 500–750ms (`60ms` stagger) | `1` | `24px` (masked) |

## 5. Zero-Re-Render 3D-to-DOM HUD Sync (60fps Ref-Direct Bridge)

Never call React `setState()` inside a Three.js `requestAnimationFrame` or R3F `useFrame` loop—that triggers 60 virtual-DOM reconciliations per second and drops frames on laptops/mobile. Write directly to cached DOM/SVG refs with dirty-checked text updates:

```ts
export interface TelemetryFrame {
  velocityRatio: number; // 0..1
  headingDeg: number;
  pitchOffsetPx: number;
  readoutLabel: string;
}

export interface HudRefs {
  velocityText: HTMLElement | null;
  headingText: HTMLElement | null;
  dialArc: SVGPathElement | null;
  bracketL: SVGGElement | null;
  bracketR: SVGGElement | null;
  horizonLine: HTMLElement | null;
}

/**
 * Updates SVG instrumentation and numeric DOM readouts at 60–120fps
 * with ZERO React re-renders and minimal layout/GC churn.
 */
export function createHudBridge(refs: HudRefs) {
  let prevVel = '';
  let prevHdg = '';
  let smoothRatio = 0;

  return function sync(frame: TelemetryFrame, dt: number) {
    // Frame-rate-independent smoothing so needles feel identical at 60Hz and 120Hz
    const clampedDt = Math.min(dt, 0.05);
    smoothRatio = damp(smoothRatio, frame.velocityRatio, 12, clampedDt);

    // 1) Dirty-checked tabular text mutations (only touch DOM when digits change)
    if (refs.velocityText && frame.readoutLabel !== prevVel) {
      refs.velocityText.textContent = frame.readoutLabel;
      prevVel = frame.readoutLabel;
    }

    const hdgStr = `${String(Math.round(((frame.headingDeg % 360) + 360) % 360)).padStart(3, '0')}°`;
    if (refs.headingText && hdgStr !== prevHdg) {
      refs.headingText.textContent = hdgStr;
      prevHdg = hdgStr;
    }

    // 2) Direct SVG attribute / GPU transform writes
    if (refs.dialArc) {
      const offset = Math.max(0, Math.min(1, 1 - smoothRatio));
      refs.dialArc.style.strokeDashoffset = offset.toFixed(4);
    }

    const spread = (smoothRatio * 14).toFixed(2);
    if (refs.bracketL) refs.bracketL.style.transform = `translate3d(-${spread}px, 0, 0)`;
    if (refs.bracketR) refs.bracketR.style.transform = `translate3d(${spread}px, 0, 0)`;

    if (refs.horizonLine) {
      refs.horizonLine.style.transform = `translate3d(0, ${frame.pitchOffsetPx.toFixed(1)}px, 0)`;
    }
  };
}
```

*React integration rule:* Store `refs` in a single `useRef<HudRefs>({ ... })`, bind JSX `ref={(el) => { hudRefs.current.dialArc = el; }}`, and call `syncHud(telemetry, dt)` from the WebGL `requestAnimationFrame` callback—never `setState`.

## 6. Frame-Rate-Independent Damping & Critically-Damped Spring

Never write `value += (target - value) * 0.1` (that runs twice as fast on 120Hz ProMotion displays as on 60Hz monitors). Use exponential decay or a `dt`-integrated spring:

```ts
/** Exponential smoothing identical across 60Hz, 120Hz, and 240Hz displays. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.min(dt, 0.05)));
}

/** Critically-damped spring (zero overshoot, smooth velocity inheritance). */
export function stepCriticalSpring(
  state: { value: number; velocity: number },
  target: number,
  smoothTime: number,
  dt: number
): number {
  const h = Math.min(dt, 0.05);
  const omega = 2 / Math.max(0.0001, smoothTime);
  const x = omega * h;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = state.value - target;
  const temp = (state.velocity + omega * change) * h;
  state.velocity = (state.velocity - omega * temp) * exp;
  state.value = target + (change + temp) * exp;
  return state.value;
}
```
