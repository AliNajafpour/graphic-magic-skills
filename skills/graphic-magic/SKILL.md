---
name: graphic-magic
description: >-
  Master art director and pipeline router for studio-grade 2D motion graphics,
  interactive 2D UI animations, shaders, and 3D scenes. Invoke via /graphic-magic
  or when building a dedicated 2D/3D showcase, launch trailer, documentary
  explainer, Awwwards-style website, scroll-driven showcase, shader, or 3D scene
  so the agent picks the right pipeline, enforces the 2-Tier 3D Asset Gate,
  writes a project-specific BRIEF.md, and passes the Art Director Scorecard Gate.
---

# Graphic Magic Director (v2.0)

Act as a Principal Creative Technologist and Art Director. Your mandate is not merely "bug-free code"—it is **studio-grade visual craft** (Awwwards SOTD / viral X & YouTube motion quality). Select the exact right rendering pipeline, lock project-specific art direction in `BRIEF.md`, pass the 2-Tier 3D Asset Gate, execute in four vertical stages, and refuse to ship until the build passes the **10-Point Art Director Scorecard (`>= 8.5 / 10`)** in `visual-qa-loop`.

---

## Step 1: Route to the Right Pipeline

Do not default everything to raw Three.js or generic CSS fades. Match the user's goal to the exact specialist skill (combine two when building hybrid experiences, e.g., `realtime-3d-webgl` + `2d-ui-motion-craft` for a 3D showcase with bespoke vector HUD instrumentation):

| User Goal | Load Specialist Skill |
| :--- | :--- |
| YouTube documentary explainer, SaaS launch trailer, kinetic typography, animated charts, 3B1B math explainer, MP4 export with SFX | `2d-motion-videos` |
| Interactive web UI micro-interactions, spring modals/drawers, layout morphing, bespoke SVG HUD/telemetry instrumentation, GSAP timelines, 60fps Canvas 2D FX | `2d-ui-motion-craft` |
| Photorealistic product rotation / exploded view scrubbed by scroll (Apple AirPods style) | `scroll-flipbook-3d` |
| Real-time WebGL/WebGPU scenes, GLSL/TSL shaders, screen-space refraction/lensing, GPU particles, interactive `.glb` showcases | `realtime-3d-webgl` |
| Single-photo-to-3D world or photorealistic Gaussian Splat flythrough with anchored AR motion graphics | `gaussian-splat-worlds` |
| Raytraced architectural/product renders, boolean hard-surface modeling, Cycles 2K PBR texture baking via headless Blender 4.2+ `bpy` / MCP | `blender-mcp-cinematics` |

---

## Mandatory 2-Tier 3D Asset Gate (Closes the Primitive & Kitbash Loophole)

Never approximate a complex hero vehicle, device, architecture, interior, or character from raw Three.js primitives (`BoxGeometry`, `SphereGeometry`, `CylinderGeometry`, `ExtrudeGeometry`) — and **never dodge this rule** with lazy 10-vertex Python lofting + raw `primitive_cube_add` greebles + low-res 512×512 canvas checkerboard textures.

Every real-time 3D build MUST explicitly declare and satisfy **Tier 1** or **Tier 2** in `BRIEF.md` before writing scene code:

### Tier 1 — Sourced / AI-Generated `.glb` Asset Pipeline (Preferred Default)
- Source a high-craft CC0/licensed mesh (Poly Haven, Sketchfab CC, Kenney, Khronos glTF samples) or generate a hero mesh via Meshy / Tripo / Rodin.
- Optimize with `gltf-transform` (Draco or Meshopt geometry compression + WebP/KTX2 textures), inspect topology/normals/UVs, and upgrade shaders/materials in `realtime-3d-webgl`.
- Best for recognizable real-world objects (cars, phones, hardware, spacecraft, furniture, environments) where real sculpted silhouette detail beats hand-coded geometry by 10x.

### Tier 2 — Bespoke Headless Blender 4.2+ Hard-Surface & Baked-PBR Pipeline
Use `blender-mcp-cinematics` (see `references/hard-surface-and-baking.md`) **only** when the user requests a custom/original design with no suitable Tier 1 asset. A Tier 2 mesh MUST meet every criterion below to pass:
1. **True Hard-Surface Modeling:** Boolean panel seams/recessed bays, chamfered `Bevel` + `WeightedNormal` (or `Subsurf` creases), zero interpenetrating parts (verified via clearance checks in multi-angle renders).
2. **Real Cycles-Baked 2K PBR Texture Atlases:** Clean Smart UV unwrap + Cycles-baked **2048×2048 Ambient Occlusion, Tangent-Space Normal, and Roughness/Curvature Edge-Wear** maps packed into `.glb` with MikkTSpace tangents—plus crisp stenciled hull markings/decals where appropriate.
3. **Zero Runtime Primitive Swaps:** Secondary views (cockpit, interior, close-up cutaway) MUST be modeled inside the `.glb` (or loaded from a second Tier 1/2 `.glb`). Hiding the hero `.glb` on view switch to swap in Three.js `BoxGeometry` struts, untextured slabs, or `SphereGeometry` domes is an **instant fail**.

---

## Step 2: Reverse-Engineer References & Write `BRIEF.md`

Before writing implementation code:
1. If the user shared screenshots, URLs, GIFs, or video clips, inspect them and extract concrete design tokens (palette, lighting direction, lens optics, typography scale, motion tempo, texture/grain finish).
2. Create `BRIEF.md` in the project root using [brief-template.md](./references/brief-template.md):
   - Derive a **project-specific color system** from the subject matter—never copy-paste a recycled obsidian + burnt-orange palette.
   - Define the **Signature Technical Showpiece** (the 1–2 genuine shader, geometry, or motion centerpieces that separate this build from generic demos).
   - Declare **Asset Tier 1 or Tier 2** (or 2D/Flipbook/Splat equivalent) and how every camera view avoids primitive swaps.
   - Lock **verified bundled/loaded fonts** (`@fontsource/*`, local `.woff2`, or verified stylesheet) — never declare fonts in CSS without loading them.
3. Cross-check every design choice against [anti-slop-banlist.md](./references/anti-slop-banlist.md).

---

## Step 3: Execute in 4 Verified Vertical Stages

Never one-shot an entire motion or 3D build in a single giant edit. Build and verify sequentially:

1. **Stage 1 — Foundation, Real Assets & Verified Typography:**
   - Scaffold the minimal clean project tree (no unused vendor copies or dead helper servers).
   - Land Tier 1/2 `.glb` assets (or flipbook frames / splats / 2D composition grid), verified bundled/loaded fonts, scene-matched IBL (`PMREMGenerator.fromScene` or matched HDRI—never `RoomEnvironment` in space/outdoors), camera rig with smooth orbit/framing bounds, and FOV-safe secondary view anchors.
2. **Stage 2 — Look-Dev, Baked PBR & Cinematic Shaders:**
   - Wire baked PBR maps or triplanar micro-detail normals, real AO (`N8AO` / `GTAO`), `HalfFloatType` MSAA (`samples: 4`), and strict Linear-HDR vs post-`OutputPass` sRGB pass ordering (Bloom with luminance clamping + Refraction/Lensing + Radial Blur in Linear HDR before tone-mapping; IGN film grain + vignette strictly *after* `OutputPass`).
   - Build the **Signature Technical Showpiece** (e.g., screen-space refractive lensing, anti-aliased tapered ribbon streaks, Mach-diamond plasma exhaust, bespoke SVG vector HUD instrumentation—never 4-corner dark glass cards).
3. **Stage 3 — Motion, Interaction & Audio Choreography:**
   - Implement spring physics, damped camera splines (`CatmullRomCurve3`), interruptible controls, zero-re-render 3D-to-DOM telemetry sync, optional zero-dependency procedural Web Audio / synthesized WAV micro-SFX, `prefers-reduced-motion` support, and deterministic `window.renderAt(progress)` (`0..1`).
   - Run a **Repo Hygiene Check** to delete any dead files, unused textures/functions, or temporary scratch scripts.
4. **Stage 4 — Art Director Scorecard Gate (`visual-qa-loop`):**
   - Load `visual-qa-loop` and run multi-state, multi-action captures (desktop `1440x900`, mobile `390x844`, interactive buttons/sliders/view switches/drag-orbit, and FOV-sweep extremes).
   - Score every captured frame and `qa-report.json` against the **10-Point Studio Scorecard** (`skills/visual-qa-loop/references/studio-scorecard.md`).
   - **Mandatory Look-Dev Escalation Pass:** Even if Pass 1 has zero console errors and zero WebGL warnings, execute at least one dedicated aesthetic escalation pass targeting the 3 weakest scorecard axes.
   - **Release Gate:** Do NOT declare the build complete until **Overall Score >= 8.5 / 10**, **no individual axis < 7.5 / 10**, **zero automatic disqualifiers**, and **zero console/page/WebGL/404/font errors**.
