---
name: visual-qa-loop
description: >-
  Runs an autonomous closed visual feedback and Art Director self-critique loop
  for 2D motion graphics, interactive web UI, and 3D WebGL/WebGPU builds. Use
  after every visual build stage to start the local preview, capture multi-frame
  or multi-scroll screenshots across desktop and mobile, inspect console/WebGL
  errors, critique visual defects explicitly, and fix them before finishing.
---

# Closed Visual QA & Self-Critique Loop

Never ship visual or motion code blind. Execute this mandatory closed loop (**Code → Render → Capture → Critique → Fix → Re-Verify**) before claiming a build is complete.

## Step 1: Capture Live Frames & Runtime Telemetry

Choose whichever capture mechanism is available in your agent environment:

- **Option A — Built-in Browser Subagent / Playwright MCP / Chrome DevTools MCP:**
  Open the running local dev server, inspect console errors and FPS/WebGL warnings, scrub scroll or invoke `window.renderAt(progress)` at `0.0, 0.25, 0.5, 0.75, 1.0`, and capture desktop (`1440x900`) + mobile (`390x844`) screenshots.
- **Option B — Bundled Headless Capture Script:**
  Run [capture-frames.mjs](./scripts/capture-frames.mjs) against the local URL:
  ```bash
  # Scroll-driven site (captures 0%, 25%, 50%, 75%, 100% + mobile + console report)
  node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures --mode scroll --steps 5

  # Deterministic animation exposing window.renderAt(t)
  node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures --mode renderAt --steps 5
  ```
- **Option C — Remotion / Blender Still Renders:**
  Render 4–5 representative stills (opening frame, key transition mid-point, climax frame, end frame) directly to PNG and inspect them via image reading.

## Step 2: Brutal Art Director Self-Critique

Inspect **every captured image** and `qa-report.json`. Explicitly check and write down concrete defects across these 6 axes (aim to identify at least 3–5 real improvements on Pass 1):

1. **Runtime & Shader Health:** Zero console errors, zero WebGL shader compile failures, zero 404 assets or broken frames, no blank/black canvas.
2. **Lighting, Contrast & Tone (3D & 2D):** Are highlights clipped to flat white? Are shadows muddy or ungrounded? Does bloom bleed across the whole frame? Is text contrast crisp over moving visuals?
3. **Composition & Framing:** Is the hero clipped by the viewport edge? Are margins cramped on mobile (`390x844`)? Are canvas edges seamlessly blended with the page background?
4. **Typography & Hierarchy:** Any default-looking AI slop, awkward line wraps, overlapping overlays, or illegible small text?
5. **Motion Readability (Mid-Transition Frames):** Do intermediate frames (`0.25`, `0.5`, `0.75`) look balanced and intentional—or do elements collide mid-flight?
6. **Anti-Slop Audit:** Confirm zero banned tropes (generic purple-cyan glow, flat plastic materials, raw linear stiffness, missing `prefers-reduced-motion`).

## Step 3: Fix & Re-Verify (Minimum 1 Full Fix Pass)

- Patch every defect identified in Step 2 directly in code.
- Re-capture the affected states and visually confirm the fixes resolved the problems without introducing regressions.
- Only declare the build complete once **zero critical defects** remain.
