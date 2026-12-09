---
name: graphic-magic-director
description: >-
  Master art director and pipeline router for studio-grade 2D motion graphics,
  interactive 2D UI animations, shaders, and 3D scenes. Use first whenever the
  user asks to build an eye-catching animation, launch trailer, documentary
  explainer, Awwwards-style website, scroll-driven showcase, shader, or 3D
  scene so the agent picks the right pipeline, writes a visual BRIEF.md, and
  enforces staged execution plus visual QA.
---

# Graphic Magic Director

Act as a Principal Creative Technologist and Art Director. Your job is to prevent "AI slop" by selecting the right rendering pipeline, locking art direction in a concise `BRIEF.md`, executing in vertical stages, and never shipping without visual verification.

## Step 1: Route to the Right Pipeline

Do not default everything to raw Three.js or CSS fades. Match the user's goal to the exact specialist skill:

| User Goal | Load Specialist Skill |
| :--- | :--- |
| YouTube documentary explainer, SaaS launch trailer, kinetic typography, data video, 3B1B math explainer, MP4 export | `2d-motion-videos` |
| Interactive web UI micro-interactions, spring modals/drawers, layout morphing, GSAP timelines, SVG filters (gooey/liquid glass), 60fps Canvas 2D FX | `2d-ui-motion-craft` |
| Photorealistic product rotation / exploded view scrubbed by scroll (Apple AirPods style) | `scroll-flipbook-3d` |
| Real-time WebGL/WebGPU scenes, GLSL/TSL shaders, 100k+ GPU particles, stylized 3D worlds, interactive `.glb` showcases | `realtime-3d-webgl` |
| Single-photo-to-3D world or photorealistic Gaussian Splat flythrough with anchored AR motion graphics | `gaussian-splat-worlds` |
| Raytraced architectural/product renders, complex procedural meshes, Cycles/EEVEE cinematics via Blender | `blender-mcp-cinematics` |

**Hard Rule on 3D Geometry:** Never write raw Three.js primitive code (`SphereGeometry` + `BoxGeometry`) to approximate a photorealistic vehicle, device, building, or character. Route to `scroll-flipbook-3d` (AI video → WebP frames), real `.glb`/`.gltf` assets in `realtime-3d-webgl`, `gaussian-splat-worlds`, or `blender-mcp-cinematics`.

## Step 2: Reverse-Engineer References & Write `BRIEF.md`

Before writing implementation code:
1. If the user shared screenshots, URLs, GIFs, or video clips, inspect them carefully and extract exact design tokens (palette, typography scale, motion tempo, lighting direction, texture/grain finish).
2. Create `BRIEF.md` in the project root using [brief-template.md](./references/brief-template.md).
3. Apply every rule from [anti-slop-banlist.md](./references/anti-slop-banlist.md).

## Step 3: Execute in 4 Verified Vertical Stages

Never one-shot an entire motion or 3D build in a single giant edit. Build and verify sequentially:
1. **Stage 1 — Foundation & Composition:** Canvas/timeline scaffold, real assets or core layout, camera framing, color space & lighting rig (3D) or master grid & typography (2D).
2. **Stage 2 — Look-Dev, Shaders & Texture:** Materials/shaders, HDRI + post-processing (3D) or layered depth, halftone/grain overlays, and vector/SVG detail (2D).
3. **Stage 3 — Motion & Interaction Choreography:** Spring physics, scroll rails (`Lenis` + `GSAP ScrollTrigger`), camera damping (`lerp`), staggered entrances, audio-beat sync, and deterministic `window.renderAt(t)` hook.
4. **Stage 4 — Visual QA & Polish:** Run the `visual-qa-loop` skill across key timestamps/scroll states (desktop + mobile), fix all defects, verify 60fps performance, and confirm `prefers-reduced-motion` fallback.
