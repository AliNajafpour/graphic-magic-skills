---
name: 2d-motion-videos
description: >-
  Builds viral 2D motion graphics videos, YouTube documentary explainers (Vox /
  Johnny Harris style), SaaS product launch trailers (Linear / Apple style),
  kinetic typography reels, and 3Blue1Brown math/code animations using Remotion,
  Motion Canvas, or Manim. Use whenever creating deterministic code-driven 2D
  videos or MP4 motion graphics without After Effects.
---

# 2D Motion Graphics & Programmatic Video

Produce studio-grade 2D motion videos using deterministic code frameworks instead of unreliable diffusion video generators. Code guarantees razor-sharp typography, exact brand colors, mathematical rhythm, and zero per-render fees.

## Step 1: Pick the Right 2D Video Engine

Consult [framework-selector.md](./references/framework-selector.md) for detailed tradeoffs:
- **Remotion (React + TypeScript + Tailwind/SVG):** Default choice for SaaS product launches, UI mockups, data storytelling charts, kinetic typography, social reels, and hybrid 2D+3D (`@remotion/three`).
- **Motion Canvas (TypeScript + HTML5 Canvas 2D):** Best for procedural architectural diagrams, code walkthroughs, tight generator-based choreography (`yield*`), and interactive timeline scrubbing.
- **Manim (Python):** Best for mathematical equations (`MathTex`), geometric proofs, algorithmic visualizers, and 3Blue1Brown-style educational videos.

## Step 2: Enforce the 6 Rules of Studio 2D Motion

Never build PowerPoint-style slide decks where text simply fades in on a flat background. Apply these six techniques (implementation patterns in [motion-recipes.md](./references/motion-recipes.md)):

1. **Continuous Camera Space (The "Vox / Documentary" Effect):**
   - Wrap scenes in a master 2D camera rig (`translateX`, `translateY`, `scale`, slight `rotate`).
   - Glide smoothly between story beats (e.g., zoom out from a highlighted quote into a full timeline or map) instead of harsh static cuts.
   - Add subtle low-amplitude handheld drift (`sin`/`cos` layered at irrational frequencies) during sustained holds so the frame never feels frozen.
2. **Spring Physics + Anticipation/Overshoot:**
   - Drive entrances and pops with physics springs (`spring({ frame, fps, config })`), never linear interpolation.
   - For high-impact reveals (stat callouts, zoom punches, map pins), include a 3–5 frame anticipation wind-up or slight overshoot (`easeOutBack` / underdamped spring).
3. **Choreographed Typography & Masked Reveals:**
   - Never fade entire paragraphs in at once. Use **overflow-hidden baseline slide-ups** (masked clip reveals), **word-by-word kinetic highlighting** synced to transcript timestamps (`@remotion/captions` / Whisper JSON), or **printer/typewriter reveals** with blinking cursor and audio click sync.
   - Pair high-contrast editorial typography (bold grotesque display + mono or serif archival callouts).
4. **3–6 Frame Staggered Layering:**
   - Offset sibling elements (badge → headline → subtext → visual card) by 3–6 frames (`@ 30fps`) or 6–10 frames (`@ 60fps`).
   - Animate exits slightly faster than entrances (snappy 6–10 frame wipes/scales).
5. **Tactile Print & Film Finishing Layer:**
   - Raw digital vectors look cheap. Always mount a global top-most overlay stack:
     - Subtle animated film grain / fractal SVG noise (`opacity: 0.03–0.06`, `mix-blend-mode: overlay`)
     - Soft radial vignette (`rgba(0,0,0,0.35)` at corners)
     - Optional documentary halftone dot grid, subtle paper texture, or chromatic-split punch on beat transitions.
6. **Sound Design & Beat Synchronization:**
   - Motion graphics feel 2x higher budget with micro-SFX. Emit an explicit `sfx-cue-sheet.json` (or wire `<Audio>` clips directly in Remotion) aligning:
     - Fast whooshes on camera zooms / slide transitions
     - Crisp mechanical clicks / paper ticks on word pops and chart bars
     - Low sub-bass hit on title cards and climax reveals
   - When syncing to music or voiceover, drive visual pulses and cuts directly from audio amplitude/beat data (`useAudioData` in Remotion or parsed beat timestamps).

## Step 3: Workflow & Approval Gate

1. **Storyboard First:** Output a concise beat-by-beat timeline table (`Scene | Timecode | Visual Action | Camera Move | SFX Cue`) before writing render components.
2. **Modular Scene Components:** Build each beat as an isolated, props-driven component (`<HookScene />`, `<DataRevealScene />`, `<UiShowcaseScene />`) sequenced with `<TransitionSeries>` (Remotion) or generator steps (Motion Canvas).
3. **Preview & Frame Audit:** Start the local studio (`npx remotion studio` or Motion Canvas preview) and run `visual-qa-loop` on representative frames (opening hook frame, mid-transition, climax, outro) to catch text clipping, contrast issues, or cramped margins.
4. **Export Clean MP4:** Render frame-accurately at 60fps (`1920x1080` for YouTube/X landscape or `1080x1920` for Shorts/Reels) with `yuv420p` H.264 compatibility.
