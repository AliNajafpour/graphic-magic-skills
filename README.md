# Graphic Magic Skills (v2.0)

**Turn AI coding agents (Antigravity, Claude Code, Codex, Cursor) into a studio-grade 2D & 3D motion, shader, and interactive graphics team.**

Naive prompts produce plastic 3D primitives, white indoor reflections in deep space, aliased 1px streaks, silently missing web fonts, and cookie-cutter 4-corner glass HUD cards. **Graphic Magic Skills v2.0** encodes the exact 2-tier 3D asset & Cycles PBR baking standards, scene-matched IBL + Linear-HDR/sRGB post-processing pipelines, bespoke optical shaders, motion physics, anti-slop guardrails, and a ruthless **10-Point Art Director Scorecard (`>= 8.5 / 10`)** behind Awwwards SOTD and viral X/YouTube visual builds.

---

## What's New in v2.0

- **2-Tier 3D Asset Gate & Cycles 2K PBR Baking:** Closes the "Blender Python primitive kitbash" loophole and bans runtime `BoxGeometry` interior/cockpit swaps. Every 3D hero must use either **Tier 1** (real CC0/sourced/AI `.glb` + `gltf-transform`) or **Tier 2** (boolean hard-surface `bpy` modeling + Smart UV + Cycles-baked 2K AO/Normal/Roughness-Curvature atlases + MikkTSpace tangents).
- **Scene-Matched IBL & Strict Linear-HDR vs sRGB Pipeline:** Kills the `RoomEnvironment`-in-outer-space trap, removes deprecated `THREE.PCFSoftShadowMap`, adds drop-in `pmndrs/postprocessing` + `N8AO` / `GTAO` + `HalfFloatType` MSAA (`samples: 4`), enforces Linear-HDR optical passes *before* `OutputPass` and moiré-free IGN film grain *after* `OutputPass`, and ships production GLSL recipes (`cinematic-shaders.md`) for screen-space refractive lensing, anti-aliased tapered ribbon streaks, Mach-diamond plasma exhaust, triplanar micro-detail, and Web Audio synthesis.
- **Ruthless Art Director Scorecard Gate (`visual-qa-loop`):** Replaces passive bug-checking with a **10-Point Studio Scorecard** requiring **`>= 8.5 / 10`** overall (`>= 7.5` floor, zero automatic disqualifiers) plus a **mandatory Look-Dev Escalation Pass** even when runtime console/WebGL errors are already zero.
- **Upgraded Zero-Dep QA & Audio Tooling:**
  - `capture-frames.mjs` v2: Portable Playwright discovery (no hardcoded `_npx` paths), interactive `--actions` JSON (clicks, sliders, toggles, view switches, drag-orbit), automatic `document.fonts` audit, zero-dep PNG pixel luminance & bloom-blowout detection, WebGL warning & HTTP 4xx/5xx capture, and `p95` frame-time telemetry.
  - `synth-sfx.mjs`: Zero-dependency 48kHz 16-bit WAV micro-SFX synthesizer for motion video cue sheets (`whoosh`, `mechanical-click`, `sub-hit`, `riser`, `tick`).
- **Project-Specific Briefs & Hardened Anti-Slop Banlist:** Strips hardcoded obsidian+amber template bias from `BRIEF.md`, adds a mandatory **Signature Technical Showpiece**, enforces verified font loading, and bans 4-corner dark glass HUD cards, 1px dashed streaks, additive `SphereGeometry` bubbles, and orphaned files.
- **Scoped `rules/AGENTS.md` (Zero Workflow Hijacking):** Scopes heavy `graphic-magic` orchestration to `/graphic-magic` invocations and dedicated 2D/3D showcase/motion builds instead of hijacking small edits or baseline runs.

---

## Included Skills (8 Modular Skills)

| Skill | Category | What It Teaches Your Agent |
| :--- | :--- | :--- |
| [`graphic-magic`](skills/graphic-magic/SKILL.md) | **Orchestrator** | Triages visual/motion requests, enforces the **2-Tier 3D Asset Gate**, writes a project-specific `BRIEF.md` with a Signature Technical Showpiece, executes 4 vertical stages, and gates delivery on the `>= 8.5/10` Art Director Scorecard. |
| [`2d-motion-videos`](skills/2d-motion-videos/SKILL.md) | **2D Video** | Viral YouTube & X 2D motion graphics (**Remotion**, **Motion Canvas**, **Manim**): continuous pan/zoom, `@remotion/motion-blur`, animated editorial charts, kinetic typography, spring physics, verified local fonts, and real WAV micro-SFX via `scripts/synth-sfx.mjs`. |
| [`2d-ui-motion-craft`](skills/2d-ui-motion-craft/SKILL.md) | **2D Web UI** | Design-engineering micro-interactions (**Motion / Framer Motion**, **GSAP**, **SVG Filters**, **Canvas 2D**): interruptible springs, bespoke SVG vector HUD/telemetry instrumentation, zero-re-render 3D-to-DOM HUD sync, tactile Web Audio micro-SFX, and GPU-only 60fps discipline. |
| [`scroll-flipbook-3d`](skills/scroll-flipbook-3d/SKILL.md) | **Hybrid 3D** | Apple-style exploded product scroll trick: AI keyframe/video → FFmpeg WebP frame slicing (`scripts/slice-frames.mjs`) → progressive priority-loaded HiDPI `<canvas>` scrubber (`createImageBitmap` off-thread decode) synced with **Lenis + GSAP ScrollTrigger**. |
| [`realtime-3d-webgl`](skills/realtime-3d-webgl/SKILL.md) | **Real-Time 3D** | Studio-grade **Three.js / WebGPU / TSL / R3F**: Scene-matched IBL, `N8AO`/`GTAO` + `HalfFloatType` MSAA, Linear-HDR optical passes vs post-`OutputPass` sRGB IGN grain, bloom luminance budgeting, `cinematic-shaders.md` (refractive lensing, tapered streaks, Mach-diamond plumes, triplanar detail), and `window.renderAt(t)`. |
| [`gaussian-splat-worlds`](skills/gaussian-splat-worlds/SKILL.md) | **Spatial 3D** | Single-image-to-world & 3D Gaussian Splat flythroughs (**World Labs Marble** + runnable `@sparkjsdev/spark` setup): navigable-bounds floater clamping, splat-matched fog & ACES grading, handheld camera physics, and depth-scaled spatial AR typography. |
| [`blender-mcp-cinematics`](skills/blender-mcp-cinematics/SKILL.md) | **Offline 3D** | Driving **Blender 4.2–4.5** via Python (`bpy`) & **Blender MCP**: Tier 1 vs Tier 2 hard-surface boolean paneling, `Bevel` + `WeightedNormal`, clearance checks, headless Cycles 2K PBR texture baking (`AO`/`Normal`/`Roughness` + MikkTSpace tangents), `BLENDER_EEVEE_NEXT` compatibility, and AgX color management. |
| [`visual-qa-loop`](skills/visual-qa-loop/SKILL.md) | **Art Director Gate** | Closed **Capture → 10-Point Studio Scorecard (`>= 8.5/10`) → Mandatory Look-Dev Escalation Pass → Re-Verify** loop powered by `scripts/capture-frames.mjs` with `--actions`, font/luminance/WebGL audits, and `p95` frame-time telemetry. |

---

## Which Pipeline Should Your Agent Pick?

```mermaid
flowchart TD
    Req["Your Visual / Motion Goal"] --> Type2D["2D Motion & UI"]
    Req --> Type3D["3D Scenes & Worlds"]

    Type2D --> M1["YouTube / X Explainer, Documentary, Launch Trailer"] --> S1["2d-motion-videos (Remotion / Motion Canvas / Manim)"]
    Type2D --> M2["Interactive Web UI, Micro-Interactions, Bespoke SVG HUD"] --> S2["2d-ui-motion-craft (Motion / GSAP / SVG / Canvas 2D)"]

    Type3D --> D1["Photorealistic Exploded Product Scroll Site"] --> S3["scroll-flipbook-3d (Video -> FFmpeg WebP -> Progressive Canvas)"]
    Type3D --> D2["Interactive Shaders, Lensing, Real-Time Web 3D"] --> S4["realtime-3d-webgl (Three.js / WebGPU / TSL / R3F)"]
    Type3D --> D3["Photorealistic Real-World Flythrough + AR Graphics"] --> S5["gaussian-splat-worlds (Marble / .ply / SparkJS)"]
    Type3D --> D4["Cycles 2K PBR Baked Hero / Raytraced Cinematic"] --> S6["blender-mcp-cinematics (Blender 4.2+ / bpy / MCP)"]

    S1 & S2 & S3 & S4 & S5 & S6 --> QA["visual-qa-loop (10-Point Studio Scorecard >= 8.5/10 + Look-Dev Escalation)"]
```

---

## Installation

`graphic-magic-skills` follows the open **Agent Skills standard (`skills/<name>/SKILL.md`)** and ships native manifests for **Antigravity** (`plugin.json`) and **Claude Code** (`.claude-plugin/plugin.json`).

### Universal Install (Claude Code, Codex, Cursor, Antigravity)
```bash
npx skills add AliNajafpour/graphic-magic-skills
```

### Antigravity (Plugin Install)
Clone directly into your global plugins folder (or your workspace `.agents/plugins/`):
```bash
git clone https://github.com/AliNajafpour/graphic-magic-skills.git ~/.gemini/config/plugins/graphic-magic-skills
```

### Claude Code (Plugin / Local Skills)
```bash
# Install via skills CLI
npx skills add AliNajafpour/graphic-magic-skills --agent claude-code

# Or clone into ~/.claude/skills/
```

---

## Bundled Helper Scripts (Zero External Deps)

- **`skills/visual-qa-loop/scripts/capture-frames.mjs`** — Portable Playwright QA runner capturing desktop (`1440x900`) sweeps, mobile (`390x844`), interactive `--actions` JSON (clicks, toggles, sliders, view switches, drag-orbit), `document.fonts` verification, PNG pixel luminance & bloom-blowout stats, WebGL warnings, HTTP 4xx/5xx errors, and `p95` frame-time telemetry.
  ```bash
  node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures \
    --mode renderAt --steps 5 \
    --actions '[{"name":"orbit","type":"drag","from":[720,450],"to":[1020,410]},{"name":"cockpit","type":"click","selector":"#btn-cockpit"}]'
  ```
- **`skills/scroll-flipbook-3d/scripts/slice-frames.mjs`** — Slices any MP4/MOV video via FFmpeg into compressed, scroll-ready WebP frames and emits `frames-manifest.json`.
  ```bash
  node skills/scroll-flipbook-3d/scripts/slice-frames.mjs input.mp4 public/frames --fps 24 --width 1920 --quality 82
  ```
- **`skills/2d-motion-videos/scripts/synth-sfx.mjs`** — Synthesizes crisp 48kHz 16-bit WAV micro-SFX (`whoosh`, `mechanical-click`, `sub-hit`, `riser`, `tick`) from CLI flags or an `sfx-cue-sheet.json`.
  ```bash
  node skills/2d-motion-videos/scripts/synth-sfx.mjs --cue-sheet ./sfx-cue-sheet.json --out-dir ./public/sfx --render-stem ./public/sfx/sfx-stem.wav
  ```

---

## Running a Clean A/B Benchmark

When an Antigravity / Claude Code plugin is **enabled**, its `rules/AGENTS.md` is injected into conversations automatically. Even though v2.0 scopes Rule #1 tightly so it does not hijack small edits, running a strict **Baseline (A) vs. Graphic Magic (B)** benchmark on a dedicated showcase prompt still requires isolating the control run cleanly:

1. **Control Run (Baseline A — Plugin Disabled):**
   - Open your agent's **Plugins Manager** (or temporarily disable `graphic-magic-skills`) and **toggle `graphic-magic-skills` OFF** so neither `rules/AGENTS.md` nor any skill descriptions are loaded.
   - Start a fresh conversation and run your exact visual showcase prompt (without `/graphic-magic`).
2. **Treatment Run (Graphic Magic B — Plugin Enabled):**
   - Toggle `graphic-magic-skills` **ON**.
   - Start a fresh conversation and run the **exact same prompt** prefixed with `/graphic-magic`.
3. **Objective Evaluation:**
   - Run `skills/visual-qa-loop/scripts/capture-frames.mjs` against both preview URLs using the same `--actions` matrix (idle, peak climax, view switches, drag-orbit, mobile).
   - Score both builds side by side using the **10-Point Studio Scorecard** ([`studio-scorecard.md`](skills/visual-qa-loop/references/studio-scorecard.md)) across geometry, baked PBR/AO, scene-matched IBL, optical shaders, bloom/color integrity, framing/FOV safety, HUD craft, font loading, motion/audio, and runtime telemetry.

---

## Core Philosophy

1. **Right pipeline & real assets beat brute-force code.** Never ask an LLM to approximate a hero object with raw primitives or untextured Python kitbashes when Tier 1 `.glb` assets, Tier 2 Cycles-baked PBR meshes, or progressive WebP flipbooks look 10x better.
2. **Optical honesty & physics over cheap tropes.** Scene-matched IBL, real crevice AO, Linear-HDR optical shaders, post-`OutputPass` sRGB IGN grain, damped springs, and verified typography separate studio work from AI slop.
3. **Never stop at "0 console errors."** Every showcase passes through a multi-state capture, `>= 8.5/10` Art Director Scorecard, and mandatory Look-Dev Escalation Pass before delivery.

---

## License

MIT
