---
name: 2d-ui-motion-craft
description: >-
  Builds tactile, high-craft 2D web UI animations, design-engineering
  micro-interactions, spring modals/drawers, shared-element layout morphing,
  bespoke SVG vector HUDs, zero-re-render 3D-to-DOM telemetry sync, tactile Web
  Audio micro-SFX, GSAP scroll/timeline choreography, SVG gooey/liquid-glass
  filters, and 60fps Canvas 2D effects. Use whenever creating interactive web
  motion or 2D HUD overlays with Motion (Framer Motion), GSAP, CSS View
  Transitions, SVG filters, Web Audio, or HTML5 Canvas 2D.
---

# 2D UI Motion Craft (Design Engineering)

Apply the motion engineering discipline behind Vercel, Linear, Apple, Teenage Engineering, and top design engineers: restraint, physical responsiveness, interruptible springs, bespoke vector instrumentation, and zero layout jank.

## 1. Non-Negotiable Motion Philosophy

- **Motion Has a Cost:** Never animate decorative elements just to add movement. Every transition must provide spatial continuity, confirm an action, or direct attention.
- **Feedback First, Then Commit:** Interactive gestures (drags, drawers, swipe-to-dismiss, magnetic buttons) must track the pointer immediately from pixel 1 (continuous feedback), and only commit to a state change once velocity or distance crosses a threshold.
- **Always Interruptible:** Never lock users out while an animation finishes. Use spring physics (which inherit current velocity seamlessly) instead of fixed-duration keyframes for interactive states.
- **GPU-Only Properties:** Animate exclusively `transform` (`translate3d`, `scale`, `rotate`), `opacity`, and budgeted `clip-path`. Never animate `width`, `height`, `top`, `left`, `margin`, or `padding`.
- **Zero-Re-Render 60fps Telemetry:** Never push per-frame `requestAnimationFrame` / Three.js telemetry (`velocity`, `heading`, `altitude`, projected `[x, y]` markers) through React `useState`. Mutate cached DOM/SVG refs directly (`el.style.transform`, `el.textContent`, `path.style.strokeDashoffset`) inside the animation loop.

## 2. Choose the Right 2D Web Stack

| Technique | Tooling | Best For |
| :--- | :--- | :--- |
| **Shared-Element & Spring UI** | **Motion (`motion/react`)** (`layoutId`, `AnimatePresence`, `useSpring`, `useMotionValue`) | Dynamic islands, tab pills, expanding cards, drawers, interruptible gestures |
| **Choreographed Timelines & Scroll** | **GSAP (`useGSAP`, `Flip`, `ScrollTrigger`, `quickTo`) + Lenis** | Landing page reveals, pinned storytelling, staggered Bento grids, ultra-low-latency cursor followers |
| **Bespoke Vector HUD & Instrumentation** | **Inline SVG (`pathLength`, hairline ticks, collimated reticles) + Direct Ref Bridge** | Spatial 3D HUDs, aerospace/automotive telemetry, precision gauges, optical sights |
| **Organic Distortion & Optical FX** | **SVG Filters** (`feGaussianBlur` + `feColorMatrix`, `feTurbulence` + `feDisplacementMap`) | Gooey morphing menus, liquid-glass refractions, halftone/CRT/risograph UI surfaces |
| **Dense Interactive Particles / Trails** | **HTML5 Canvas 2D** (HiDPI `devicePixelRatio` capped at 2, offscreen buffer / spatial hash) | Magnetic dot grids, fluid ribbon cursors, spring-mesh fields, interactive backgrounds |
| **Tactile Micro-SFX** | **Zero-Dependency Web Audio API** (`AudioContext` + filtered transients + damped sines) | Crisp button detents, slider ticks, subtle hover confirmations, mode toggles |
| **Zero-JS Route & State Transitions** | **CSS View Transitions API** + `@starting-style` + CSS Scroll-Driven Animations | Lightweight page transitions and progressive enhancement |

## 3. Bespoke Vector HUD & Safe-Zone Discipline (For 3D & Interactive Viewports)

When overlaying 2D controls or telemetry on a 3D canvas or showcase viewport (recipes in [svg-and-canvas-fx.md](./references/svg-and-canvas-fx.md) and [physics-and-curves.md](./references/physics-and-curves.md)):

1. **BANNED — Cookie-Cutter 4-Corner Translucent Dark Glass Cards:**
   - **Never** stamp four generic `rgba(8,10,16,0.6)` + `backdrop-filter: blur(12px)` + `1px solid rgba(255,255,255,0.1)` rounded boxes into all four viewport corners. That immediately reads as AI-generated template UI.
   - Instead, craft **bespoke SVG vector instrumentation**: hairline 0.75px–1px technical ticks, collimated center reticles with velocity-driven brackets, graduated dial arcs (`pathLength="1"`), open typographic anchors without heavy boxes, and `font-variant-numeric: tabular-nums` readouts.
2. **HUD-vs-3D-Viewport Safe-Zone Collision Discipline:**
   - Reserve **≥ 82–88% of the viewport center** unobstructed so the 3D hero or scene breathes.
   - **Never let 2D HTML HUD panels cover interactive 3D instruments (e.g., cockpit MFDs, diegetic screens, focal product details).** Project critical 3D subject/console `Box3` bounds into screen space (`projectBox3ToScreenRect`) and enforce non-overlapping HUD rails—or automatically collapse/retract peripheral HUD drawers when switching into tight camera modes (such as Chase → Cockpit) and narrow viewports.
   - Prevent orphan line wraps on footer hints or pill toolbars (`white-space: nowrap` + concise 1–3 word labels).
3. **Zero-Re-Render 3D-to-DOM HUD Sync:**
   - Bridge Three.js / WebGL telemetry to DOM/SVG via a direct ref-based updater (`createHudBridge`) that writes `transform: translate3d(...)`, SVG `strokeDashoffset`, and dirty-checked `textContent` at 60fps with zero React state updates or GC pressure.
4. **Tactile Web Audio Micro-SFX:**
   - Wire subtle, user-gesture-unlocked Web Audio micro-SFX (`click`, `hoverTick`, `detent`, `toggle`) at conservative headroom (`-18dB` to `-12dB`), with an accessible mute toggle and automatic silence when `prefers-reduced-motion` is active or audio is muted.

## 4. Production Craft Checklist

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
   - For magnetic buttons or cursor spotlights, bypass React re-renders completely: use GSAP `gsap.quickTo()`, Motion `useMotionValue` + `useSpring`, or frame-rate-independent `damp(cur, target, lambda, dt)`.
5. **Cleanup & Accessibility:**
   - Always wrap GSAP code in `useGSAP()` (React) or `gsap.context()` with `.revert()` cleanup.
   - Always implement `prefers-reduced-motion` (swap spatial transforms/parallax for subtle opacity dissolves or instant states).

## 5. Verification Step

After implementing interactive motion or 3D HUD overlays, run `visual-qa-loop` across every camera/view mode and desktop + mobile viewports to verify zero HUD-on-3D-subject collisions, loaded webfonts, crisp tabular alignment, zero console warnings, and locked 60fps without layout shifts.
