---
name: visual-qa-loop
description: >-
  Ruthless Art Director visual QA gate and closed self-critique loop for 2D
  motion graphics, interactive web UI, and 3D WebGL/WebGPU builds. Runs
  multi-state and interactive action captures (clicks, toggles, sliders, view
  switches, drag-orbit) via scripts/capture-frames.mjs, audits document.fonts,
  canvas luminance, WebGL warnings, and p95 frame times, scores against the
  10-Point Studio Scorecard (requiring >= 8.5/10), and enforces a mandatory
  Look-Dev Escalation Pass even when runtime errors are zero.
---

# Closed Visual QA & Art Director Gate (v2.0)

Never ship visual or motion code blind—and **never mistake "0 console errors" for studio quality**. Execute this mandatory closed loop (**Capture → Score → Look-Dev Escalate → Re-Capture → Gate Check**) before declaring any dedicated visual build complete.

Read [studio-scorecard.md](./references/studio-scorecard.md) before critiquing any capture.

---

## Step 1: Capture Live Frames, Interactive States & Telemetry

Capture **every meaningful visual state**, not just the resting opening frame. Specifically test:
- **Progression sweep:** `0.0, 0.25, 0.5, 0.75, 1.0` via scroll or `window.renderAt(t)`.
- **Interactive state matrix:** View switches (e.g., Chase ↔ Cockpit), peak intensity/speed toggles, sliders, and a pointer drag (`drag`) to verify interactive orbit/camera response.
- **FOV-sweep extremes:** Verify secondary/cockpit views at BOTH minimum and maximum FOV/speed (e.g., `0.1c` AND `1.0c`) so vanishing struts, unlit nose cones, or HUD-on-MFD collisions are caught immediately.
- **Desktop (`1440x900`) + Mobile (`390x844`)** viewports.

### Option A — Bundled Headless Capture Script (Recommended)
Run [capture-frames.mjs](./scripts/capture-frames.mjs) against the local preview server (portable Playwright resolution automatically finds `playwright` or `playwright-core` from the active project or global install—no hardcoded `_npx` paths):

```bash
# 1. Scroll-driven site (0%..100% + mobile + fonts/luminance/WebGL/p95 telemetry)
node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures --mode scroll --steps 5

# 2. Deterministic animation + interactive actions (view switch, slider, drag-orbit)
node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures \
  --mode renderAt --steps 5 \
  --actions '[{"name":"orbit_drag","type":"drag","from":[720,450],"to":[1020,410],"steps":16,"wait":500},{"name":"cockpit_min","type":"click","selector":"#btn-cockpit","wait":700},{"name":"cockpit_max","type":"slider","selector":"#speed-slider","value":"1.0","wait":700}]'

# 3. Load complex action scripts from a JSON file
node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures --mode renderAt --steps 5 --actions ./qa-actions.json
```

Supported `--actions` entries (`capture` defaults to `true`, set `"capture": false` for intermediate setup steps):
- `click`: `{ "name": "toggle_view", "type": "click", "selector": "#view-btn", "wait": 600 }`
- `slider` / `fill`: `{ "name": "peak_warp", "type": "slider", "selector": "#warp-slider", "value": "1.0", "wait": 600 }`
- `toggle` / `check`: `{ "name": "hud_off", "type": "toggle", "selector": "#hud-toggle", "checked": false, "wait": 400 }`
- `press`: `{ "name": "key_cockpit", "type": "press", "key": "c", "wait": 600 }`
- `drag`: `{ "name": "orbit_side", "type": "drag", "from": [720, 450], "to": [1040, 400], "steps": 16, "wait": 500 }`
- `renderAt`: `{ "name": "climax", "type": "renderAt", "value": 1.0, "wait": 500 }`
- `scroll`: `{ "name": "mid_scroll", "type": "scroll", "value": 0.5, "wait": 500 }`
- `wait`: `{ "type": "wait", "ms": 800, "capture": false }`

`capture-frames.mjs` automatically records all of the following in `qa-report.json`:
- `consoleErrors`, `pageErrors`, `httpErrors` (catches `404 /favicon.ico` and missing assets), `failedRequests`
- `webglWarnings` (catches `PCFSoftShadowMap` removals, shader warnings, `webglcontextlost`, GL warnings)
- `fonts` (`declaredCustomFonts`, `loadedFonts`, `failedFonts`, `unloadedDeclaredFonts`)
- Per-capture `luminance` (`meanLuma`, `maxLuma`, `stdDevLuma`, `clippedWhitePct`, `isBlank`, `isBlownOut`) + DOM `<canvas>` bounds
- `frameTiming` (`sampleCount`, `avgMs`, `p50Ms`, `p95Ms`, `maxMs`, `estimatedFps`, `jankFramesOver33ms`)

### Option B — Built-in Browser Subagent / Playwright MCP / Chrome DevTools MCP
Inspect the running local server directly across all states, view switches, drag-orbit gestures, desktop + mobile viewports, `document.fonts`, console/WebGL warnings, and frame timing.

### Option C — Remotion / Blender Still Renders
Render 5+ representative stills (opening frame, key transition mid-point, climax frame, close-up detail, end frame) and inspect every PNG via image reading.

---

## Step 2: Brutal 10-Point Art Director Audit

Open and visually inspect **every captured PNG** alongside `qa-report.json`. Fill out the complete **10-Point Studio Scorecard** from [studio-scorecard.md](./references/studio-scorecard.md):
1. **Silhouette & Geometry**
2. **Baked AO & Micro-Surface**
3. **Scene-Matched IBL & Lighting Contrast**
4. **Optical Shader Depth & FX Craft**
5. **Zero Bloom Blowout & Color Pipeline Integrity**
6. **Framing, Camera Ergonomics & FOV-Sweep Safety**
7. **HUD-vs-3D Non-Collision & Bespoke Instrumentation**
8. **Verified WebFont Loading & Typographic Hierarchy**
9. **Motion, Interaction & Audio Craft**
10. **Runtime Zero-Errors, Telemetry & Repo Hygiene**

Be ruthlessly honest. Ask yourself: *"If this screenshot were posted on X or submitted to Awwwards today, would senior creative technologists immediately spot procedural AI slop (low-res checkerboard tiles, white studio reflections in space, 1px dashed streaks, bloom white-out, colliding HUD cards, or OS fallback fonts)?"*

---

## Step 3: Mandatory Look-Dev Escalation Pass (Even at 0 Errors!)

A passive bug-checker stops when console errors hit zero. **An Art Director refuses to stop at a 6.5–7.5/10 demo.**

1. **Fix Every Runtime, Font, Telemetry & Disqualifier Defect First:** Zero console errors, zero WebGL warnings, zero 404s, zero `unloadedDeclaredFonts`, zero blank/blown-out frames, zero HUD-on-3D collisions.
2. **Execute the Look-Dev Escalation Pass:** Pick the **3 lowest-scoring axes** on your Pass 1 Scorecard and make **substantive visual/engineering upgrades** (not superficial tweaks)—for example:
   - Replacing `RoomEnvironment` with live nebula/sky `PMREMGenerator.fromScene` IBL
   - Adding `N8AO` / `GTAO` + `HalfFloatType` MSAA (`samples: 4`) and moving IGN film grain strictly after `OutputPass`
   - Replacing 1px dashed lines with tapered Gaussian ribbon quads, or replacing an additive `SphereGeometry` bubble with true screen-space refractive lensing
   - Upgrading canvas checkerboards to Cycles-baked 2K AO/normal/roughness maps or triplanar micro-detail
   - Replacing generic 4-corner dark glass HUD cards with sparse collimated SVG vector instrumentation + tactile Web Audio synth cues
3. **Repo Hygiene Sweep:** Delete any unused vendor copies, dead helper servers, unreferenced assets, or temporary QA capture folders you created inside the project (unless the user asked to keep them).

---

## Step 4: Re-Capture, Re-Score & Gate Check

- Re-run `capture-frames.mjs` across all states and `--actions`.
- Re-inspect every updated PNG and publish the Pass 2 Scorecard.
- **Only declare the build complete when ALL of the following hold:**
  - **Overall Studio Scorecard Mean `>= 8.5 / 10.0`**
  - **Every individual axis `>= 7.5 / 10.0`**
  - **Zero Automatic Disqualifiers**
  - **Zero console errors, page errors, WebGL warnings, HTTP 4xx/5xx errors, or unloaded declared web fonts**
