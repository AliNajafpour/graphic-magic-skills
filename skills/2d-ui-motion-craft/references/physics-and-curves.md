# Physics Presets, Curves & Performance Rules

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
