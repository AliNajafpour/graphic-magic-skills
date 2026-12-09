# Graphic Magic Skills

**Turn AI coding agents (Antigravity, Claude Code, Codex, Cursor) into a studio-grade 2D & 3D motion, shader, and interactive graphics team.**

Naive prompts produce 2010 plastic 3D cubes, robotic linear fades, and generic AI slop. **Graphic Magic Skills** encodes the exact hybrid pipelines, rendering checklists, motion physics, anti-slop guardrails, and autonomous visual self-critique loops behind viral 2D & 3D builds on X and YouTube.

---

## Included Skills (8 Modular Skills)

| Skill | Category | What It Teaches Your Agent |
| :--- | :--- | :--- |
| [`graphic-magic-director`](skills/graphic-magic-director/SKILL.md) | **Orchestrator** | Triages any visual/motion request, picks the right 2D or 3D pipeline, builds a reference-grounded `BRIEF.md`, enforces staged execution, and gates delivery on visual QA. |
| [`2d-motion-videos`](skills/2d-motion-videos/SKILL.md) | **2D Video** | Viral YouTube & X 2D motion graphics (**Remotion**, **Motion Canvas**, **Manim**): documentary continuous pan/zoom, kinetic typography, spring physics, micro-SFX/beat sync, halftone & grain finishing passes. |
| [`2d-ui-motion-craft`](skills/2d-ui-motion-craft/SKILL.md) | **2D Web UI** | Design-engineering micro-interactions (**Motion / Framer Motion**, **GSAP**, **SVG Filters**, **Canvas 2D**): interruptible springs, feedback-before-commit, `layoutId` morphing, gooey/liquid-glass filters, 60fps GPU-only discipline. |
| [`scroll-flipbook-3d`](skills/scroll-flipbook-3d/SKILL.md) | **Hybrid 3D** | The Apple-style exploded product scroll trick: AI keyframe/video generation → FFmpeg WebP frame slicing (`scripts/slice-frames.mjs`) → HiDPI `<canvas>` scrubber synced with **Lenis + GSAP ScrollTrigger**. |
| [`realtime-3d-webgl`](skills/realtime-3d-webgl/SKILL.md) | **Real-Time 3D** | Studio-grade **Three.js / WebGPU / TSL / React Three Fiber**: SRGB + ACES/AgX tone mapping, HDRI IBL lighting, `MeshPhysicalMaterial`, SSAO + high-threshold Bloom + grain, `.glb` asset workflow, `CatmullRomCurve3` camera splines, and deterministic `window.renderAt(t)` capture. |
| [`gaussian-splat-worlds`](skills/gaussian-splat-worlds/SKILL.md) | **Spatial 3D** | Single-image-to-world & 3D Gaussian Splat flythroughs (**World Labs Marble** + **SparkJS**): handheld camera physics, spatially anchored AR typography, weather & day-to-night shaders. |
| [`blender-mcp-cinematics`](skills/blender-mcp-cinematics/SKILL.md) | **Offline 3D** | Driving **Blender 4.2+** via Python (`bpy`) & **Blender MCP**: procedural gray-box, Poly Haven PBR/HDRI materials, Cycles/EEVEE lighting & AgX color management, viewport QA loop, and clay-to-AI-video passes. |
| [`visual-qa-loop`](skills/visual-qa-loop/SKILL.md) | **Verification** | Stops agents from coding blind: runs a closed **Code → Render → Multi-Frame Capture → Art Director Critique → Fix** loop using Playwright/Browser tools (`scripts/capture-frames.mjs`). |

---

## Which Pipeline Should Your Agent Pick?

```mermaid
flowchart TD
    Req["Your Visual / Motion Goal"] --> Type2D["2D Motion & UI"]
    Req --> Type3D["3D Scenes & Worlds"]

    Type2D --> M1["YouTube / X Explainer, Documentary, Launch Trailer"] --> S1["2d-motion-videos (Remotion / Motion Canvas / Manim)"]
    Type2D --> M2["Interactive Web UI, Micro-Interactions, SVG/Canvas FX"] --> S2["2d-ui-motion-craft (Motion / GSAP / SVG / Canvas 2D)"]

    Type3D --> D1["Photorealistic Exploded Product Scroll Site"] --> S3["scroll-flipbook-3d (Video -> FFmpeg WebP -> Canvas + GSAP)"]
    Type3D --> D2["Interactive Shaders, Particles, Stylized Web 3D"] --> S4["realtime-3d-webgl (Three.js / WebGPU / TSL / R3F)"]
    Type3D --> D3["Photorealistic Real-World Flythrough + AR Graphics"] --> S5["gaussian-splat-worlds (Marble / .ply / SparkJS)"]
    Type3D --> D4["Raytraced Architectural / Product 3D Render"] --> S6["blender-mcp-cinematics (Blender 4.2+ / bpy / MCP)"]

    S1 & S2 & S3 & S4 & S5 & S6 --> QA["visual-qa-loop (Multi-Frame Capture & Self-Critique)"]
```

---

## Installation

`graphic-magic-skills` follows the open **Agent Skills standard (`skills/<name>/SKILL.md`)** and ships native manifests for **Antigravity** (`plugin.json`) and **Claude Code** (`.claude-plugin/plugin.json`).

### Universal Install (Claude Code, Codex, Cursor, Antigravity)
```bash
npx skills add <your-github-username>/graphic-magic-skills
```

### Antigravity (Plugin Install)
Clone directly into your global plugins folder (or your workspace `.agents/plugins/`):
```bash
git clone https://github.com/<your-github-username>/graphic-magic-skills.git ~/.gemini/config/plugins/graphic-magic-skills
```

### Claude Code (Plugin / Local Skills)
```bash
# Install via skills CLI
npx skills add <your-github-username>/graphic-magic-skills --agent claude-code

# Or clone into ~/.claude/skills/
```

---

## Bundled Helper Scripts

- **`skills/scroll-flipbook-3d/scripts/slice-frames.mjs`** — Slices any MP4/MOV video via FFmpeg into compressed, scroll-ready WebP frames and emits a `frames-manifest.json`.
  ```bash
  node skills/scroll-flipbook-3d/scripts/slice-frames.mjs input.mp4 public/frames --fps 24 --width 1920 --quality 82
  ```
- **`skills/visual-qa-loop/scripts/capture-frames.mjs`** — Launches headless Chromium via Playwright to capture screenshots across scroll percentages (`0%, 25%, 50%, 75%, 100%`) or deterministic timestamps (`window.renderAt(t)`), plus mobile viewport and console/WebGL errors.
  ```bash
  node skills/visual-qa-loop/scripts/capture-frames.mjs http://localhost:5173 ./qa-captures --mode scroll --steps 5
  ```

---

## Core Philosophy

1. **Right pipeline beats brute-force code.** Never ask an LLM to sculpt a photorealistic car out of Three.js spheres when a `.glb` mesh or a scroll-scrubbed WebP flipbook takes 10 minutes and looks 10x better.
2. **Physics over linear easing.** Both 2D and 3D motion feel cheap when driven by linear timing or uniform CSS fades. Springs, damped camera `lerp`, staggered entrances, and anticipation/overshoot create studio craft.
3. **Never ship blind.** Every visual build runs through a multi-frame visual capture & critique loop before completion.

---

## License

MIT
