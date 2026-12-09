---
name: 2d-ui-motion-craft
description: >-
  Builds tactile, high-craft 2D web UI animations, design-engineering
  micro-interactions, spring modals/drawers, shared-element layout morphing,
  GSAP scroll/timeline choreography, SVG gooey/liquid-glass filters, and 60fps
  Canvas 2D effects. Use whenever creating interactive web motion with Motion
  (Framer Motion), GSAP, CSS View Transitions, SVG filters, or HTML5 Canvas 2D.
---

# 2D UI Motion Craft (Design Engineering)

Apply the motion engineering discipline behind Vercel, Linear, Apple, and top X design engineers (restraint, physical responsiveness, interruptible springs, and zero layout jank).

## 1. Non-Negotiable Motion Philosophy

- **Motion Has a Cost:** Never animate decorative elements just to add movement. Every transition must provide spatial continuity, confirm an action, or direct attention.
- **Feedback First, Then Commit:** Interactive gestures (drags, drawers, swipe-to-dismiss, magnetic buttons) must track the pointer immediately from pixel 1 (continuous feedback), and only commit to a state change once velocity or distance crosses a threshold.
- **Always Interruptible:** Never lock users out while an animation finishes. Use spring physics (which inherit current velocity seamlessly) instead of fixed-duration keyframes for interactive states.
- **GPU-Only Properties:** Animate exclusively `transform` (`translate3d`, `scale`, `rotate`), `opacity`, and budgeted `clip-path`. Never animate `width`, `height`, `top`, `left`, `margin`, or `padding`.

## 2. Choose the Right 2D Web Stack

| Technique | Tooling | Best For |
| :--- | :--- | :--- |
| **Shared-Element & Spring UI** | **Motion (`motion/react`)** (`layoutId`, `AnimatePresence`, `useSpring`, `useMotionValue`) | Dynamic islands, tab pills, expanding cards, drawers, interruptible gestures |
| **Choreographed Timelines & Scroll** | **GSAP (`useGSAP`, `Flip`, `ScrollTrigger`, `quickTo`) + Lenis** | Landing page reveals, pinned storytelling, staggered Bento grids, ultra-low-latency cursor followers |
| **Organic Distortion & Optical FX** | **SVG Filters** (`feGaussianBlur` + `feColorMatrix`, `feTurbulence` + `feDisplacementMap`) | Gooey morphing menus, liquid-glass refractions, halftone/CRT/risograph UI surfaces |
| **Dense Interactive Particles / Trails** | **HTML5 Canvas 2D** (HiDPI `devicePixelRatio` capped at 2, offscreen buffer / spatial hash) | Magnetic dot grids, fluid ribbon cursors, spring-mesh fields, interactive backgrounds |
| **Zero-JS Route & State Transitions** | **CSS View Transitions API** + `@starting-style` + CSS Scroll-Driven Animations | Lightweight page transitions and progressive enhancement |

## 3. Production Craft Checklist

Consult [physics-and-curves.md](./references/physics-and-curves.md) and [svg-and-canvas-fx.md](./references/svg-and-canvas-fx.md) when implementing:

1. **Respect Timing Budgets:**
   - Micro-interactions (buttons, switches, tooltips, popovers): **150ms–250ms** (or high-stiffness spring).
   - Spatial transitions (modals, sheets, expanding cards): **300ms–450ms**.
   - Never force users to wait >500ms on routine navigation.
2. **Follow-Through & Overlapping Action:**
   - Stagger child content `35ms–70ms` behind its container entrance so motion feels layered rather than stamped in as a flat bitmap.
   - Start subtle scale transitions from `0.94–0.97` (not `0.0`) paired with small `6px–14px` Y offsets and quick opacity fade—never giant cartoon zooms.
3. **Origin Awareness:**
   - Tooltips, dropdowns, and popovers must scale from their trigger point (`transform-origin` matched to anchor side), not from the center of the viewport.
4. **Low-Latency Pointer Tracking:**
   - For magnetic buttons or cursor spotlights, bypass React re-renders completely: use GSAP `gsap.quickTo()` or Motion `useMotionValue` + `useSpring`.
5. **Cleanup & Accessibility:**
   - Always wrap GSAP code in `useGSAP()` (React) or `gsap.context()` with `.revert()` cleanup.
   - Always implement `prefers-reduced-motion` (swap spatial transforms/parallax for subtle opacity dissolves or instant states).

## 4. Verification Step

After implementing interactive motion, run `visual-qa-loop` to verify hover/open/scroll states on desktop and mobile, ensure zero console warnings, and confirm animations hold 60fps without layout shifts.
