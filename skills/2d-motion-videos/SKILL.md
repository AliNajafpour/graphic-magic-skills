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

## Step 2: Enforce the 7 Rules of Studio 2D Motion

Never build PowerPoint-style slide decks where text simply fades in on a flat background. Apply these seven techniques (copy-paste patterns in [motion-recipes.md](./references/motion-recipes.md)):

1. **Continuous Camera Space + Optical Motion Blur (`@remotion/motion-blur`):**
   - Wrap scenes in a master 2D camera rig (`translateX`, `translateY`, `scale`, slight `rotate`) so beats glide continuously instead of hard-cutting.
   - Add subtle low-amplitude handheld drift (`sin`/`cos` layered at irrational frequencies) during sustained holds so the frame never feels frozen.
   - Wrap fast whip transitions, zoom punches, and hero entrances in `@remotion/motion-blur`'s `<CameraMotionBlur shutterAngle={180} samples={8}>` (scoped to high-velocity beats to keep render times lean) so rapid movement has real cinema shutter streak instead of choppy digital stepping.
2. **Spring Physics + Anticipation/Overshoot:**
   - Drive entrances and pops with physics springs (`spring({ frame, fps, config })`), never linear interpolation.
   - For high-impact reveals (stat callouts, zoom punches, map pins), include a 3–5 frame anticipation wind-up or slight overshoot (`easeOutBack` / underdamped spring).
3. **Choreographed Typography & Verified Local/Bundled Font Loading:**
   - **Never declare a `font-family` that is not actually loaded into headless Chromium.** In Remotion, load fonts deterministically via `@remotion/google-fonts` (`loadFont()`) or bundled local `.woff2` files via `staticFile('fonts/...')` + `FontFace` gated by `delayRender()` / `continueRender()`. Verify `document.fonts` in QA so renders never silently fall back to Arial or Times New Roman.
   - Never fade entire paragraphs in at once. Use **overflow-hidden baseline slide-ups** (masked clip reveals), **word-by-word kinetic highlighting** synced to transcript timestamps (`@remotion/captions` / Whisper JSON), or **printer/typewriter reveals** synced to tick clicks.
   - Pair high-contrast editorial typography (bold grotesque display + tabular mono or serif archival callouts; always apply `font-variant-numeric: tabular-nums` to animated counters).
4. **3–6 Frame Staggered Layering & Editorial Data-Viz Choreography:**
   - Offset sibling elements (badge → headline → subtext → visual card) by 3–6 frames (`@ 30fps`) or 6–10 frames (`@ 60fps`), and animate exits slightly faster than entrances.
   - For data storytelling (bar charts, line trends, callout maps), choreograph **axis draw → staggered bar/path reveal → spring value counters (`tabular-nums`) → peak annotation callout**, never popping a finished chart onto screen as a static graphic.
5. **Tactile Print & Film Finishing Layer:**
   - Raw digital vectors look cheap. Always mount a global top-most overlay stack:
     - Subtle animated film grain / fractal SVG noise (`opacity: 0.03–0.06`, `mix-blend-mode: overlay`)
     - Soft radial vignette (`rgba(0,0,0,0.35)` at corners)
     - Optional documentary halftone dot grid, subtle paper texture, or chromatic-split punch on beat transitions.
6. **Real Synthesized Sound Design & Beat Synchronization (`synth-sfx.mjs`):**
   - **Never leave `sfx-cue-sheet.json` as dead metadata.** Every motion video MUST ship with real synthesized audio cues baked into the timeline.
   - Generate crisp 48kHz 16-bit stereo WAV micro-SFX (`whoosh`, `mechanical-click`, `sub-hit`, `riser`, `tick`) with the bundled zero-dependency synthesizer [synth-sfx.mjs](./scripts/synth-sfx.mjs):
     ```bash
     # Generate individual cues + a frame-synced master SFX stem from your cue sheet
     node skills/2d-motion-videos/scripts/synth-sfx.mjs \
       --cue-sheet sfx-cue-sheet.json \
       --out-dir public/sfx \
       --fps 60 \
       --render-stem public/sfx/sfx-stem.wav
     ```
   - Mount either the frame-synced master stem (`<Audio src={staticFile('sfx/sfx-stem.wav')} />`) or individual `<Sequence from={cue.frame}><Audio src={staticFile(...)} /></Sequence>` clips in Remotion.
   - When syncing to music or voiceover, drive visual pulses and cuts directly from audio amplitude/beat data (`useAudioData` in Remotion or parsed beat timestamps).
7. **Frame-Accurate Composition Hygiene:**
   - Every visual value MUST derive deterministically from `frame` / `fps` (never `Date.now()`, `Math.random()`, or CSS `transition`/`animation` timers, which break multi-threaded headless rendering).

## Step 3: Workflow & Approval Gate

1. **Storyboard & Cue Sheet First:** Output a concise beat-by-beat timeline table (`Scene | Timecode | Visual Action | Camera Move | SFX Cue`) and write `sfx-cue-sheet.json` before building render components.
2. **Synthesize Audio & Bundle Fonts:** Run `synth-sfx.mjs` to produce real WAV clips/stem under `public/sfx/` and verify font loading (`@remotion/google-fonts` or `public/fonts/*.woff2` + `delayRender`).
3. **Modular Scene Components:** Build each beat as an isolated, props-driven component (`<HookScene />`, `<DataRevealScene />`, `<UiShowcaseScene />`) sequenced with `<TransitionSeries>` (Remotion) or generator steps (Motion Canvas), applying `<CameraMotionBlur>` on high-speed camera moves.
4. **Preview & Frame Audit:** Start the local studio (`npx remotion studio` or Motion Canvas preview) and run `visual-qa-loop` on representative frames (opening hook frame, mid-transition, data-viz climax, outro) to verify loaded webfonts, crisp contrast, margins, and zero clipping.
5. **Export Clean MP4:** Render frame-accurately at 60fps (`1920x1080` for YouTube/X landscape or `1080x1920` for Shorts/Reels) with `yuv420p` H.264 compatibility and AAC audio.
