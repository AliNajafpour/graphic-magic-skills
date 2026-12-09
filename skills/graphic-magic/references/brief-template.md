# Visual & Motion `BRIEF.md` Template (v2.0)

Write this concise specification at the project root before coding any dedicated 2D or 3D build.

> **Anti-Boilerplate Rule:** Replace EVERY `<...>` placeholder with concrete, project-specific decisions derived from the subject matter, lighting physics, or user references. **Never** copy-paste a recycled obsidian + amber/orange palette or generic template copy across unrelated projects.

```markdown
# Project Visual Brief: <Title>

## 1. Pipeline, Deliverable & Signature Technical Showpiece
- **Track:** [2d-motion-videos | 2d-ui-motion-craft | scroll-flipbook-3d | realtime-3d-webgl | gaussian-splat-worlds | blender-mcp-cinematics]
- **Target Output:** [Live interactive web app | 1920x1080 60fps MP4 | 1080x1920 vertical reel | Single-file HTML demo]
- **Reference Mood:** <2–3 specific visual/cinematic anchors tied to this exact subject, e.g., "Braun Atelier hardware photography + Swiss technical drafting" or "Interstellar IMAX optical lensing + Apollo Lunar Module avionics">
- **Signature Technical Showpiece (MANDATORY):** <Name the 1–2 genuine visual/engineering centerpieces that make this build unmistakable studio craft — e.g., "Screen-space refractive gravitational lensing pass + Mach-diamond turbulent plasma exhaust + 360° inspectable Cycles-baked 2K weathered ceramic spacecraft with collimated SVG avionics" — NOT generic bloom or particle clouds>

## 2. Asset Tier & Geometry Plan (Mandatory for 3D)
- **Declared Asset Tier:** [Tier 1: Sourced/AI .glb + gltf-transform | Tier 2: Bespoke Blender 4.2+ bpy Hard-Surface + Cycles 2K Baked PBR | N/A (2D / Flipbook / Splat)]
- **Asset Source / Baking Spec:**
  - *If Tier 1:* <Exact model source/license + Draco/Meshopt + KTX2/WebP optimization plan>
  - *If Tier 2:* <Boolean panel cuts, Bevel + WeightedNormal workflow, clearance checks, Smart UV + Cycles-baked 2048×2048 AO / Normal / Roughness-Curvature maps packed with MikkTSpace tangents + hull markings/decals>
- **Secondary / Interior View Geometry Contract:** <Confirm how cockpit, interior, or close-up views reuse real Tier 1/2 geometry — ZERO runtime Three.js BoxGeometry/primitive swaps>

## 3. Project-Specific Color & Verified Font System
*(Derive directly from the subject — avoid pure `#000000`/`#FFFFFF`, avoid generic AI purple-cyan, and do NOT default to obsidian + burnt orange unless the subject specifically calls for it.)*
- **Canvas / Environment Base:** `<PROJECT_SPECIFIC_HEX>` — <why this fits the subject>
- **Primary Surface / Ink:** `<PROJECT_SPECIFIC_HEX>`
- **Secondary / Technical Hairline:** `<PROJECT_SPECIFIC_HEX>`
- **Hero Focal Accent:** `<PROJECT_SPECIFIC_HEX>` — <where used sparingly>
- **Display Font:** `<Exact Font Name>` — **Delivery:** `[@fontsource/<pkg> | local /fonts/<file>.woff2 via @font-face | verified <link>]`
- **Body / Telemetry Mono Font:** `<Exact Font Name>` — **Delivery:** `[@fontsource/<pkg> | local /fonts/<file>.woff2 via @font-face | verified <link>]`
- **Font Verification:** Confirm `document.fonts` reports `status === "loaded"` with zero silent OS font fallbacks.

## 4. Look-Dev, Optical Pipeline & Audio
- **Scene-Matched IBL (if 3D):** <Studio product shot -> `RoomEnvironment` OR matched studio HDRI | Space / outdoor world -> `PMREMGenerator.fromScene` of the actual sky/nebula dome OR real outdoor HDRI — NEVER `RoomEnvironment` in space/outdoors>
- **Lighting & AO (if 3D):** <Motivated key + rim + fill light colors/angles; `ACESFilmicToneMapping` or `AgXToneMapping`; `PCFShadowMap`; `N8AO` / `GTAO` pass; `HalfFloatType` + `samples: 4` MSAA>
- **Linear-HDR vs sRGB Post Stack (if 3D):**
  - *Linear HDR (before `OutputPass`):* <Selective Mipmap Bloom (threshold >= 0.85 + clamped emissive radiance so climax never blows out hero silhouette) + Screen-Space Refraction/Lensing / CA / Radial Blur>
  - *Post-`OutputPass` sRGB:* <Interleaved Gradient Noise (IGN) film grain + subtle vignette — NEVER linear-space grain before `OutputPass`>
- **2D Surface & Depth (if 2D):** <Paper/halftone/archival texture, layered parallax depth, animated grain, motion blur>
- **HUD / Overlay Safe-Zone Architecture:** <Describe bespoke SVG/typographic instrumentation — explicitly NO cookie-cutter 4-corner translucent dark glass cards; specify safe zones so HUD never collides with 3D hero or cockpit instruments across all FOVs>
- **Audio / SFX Plan:** <Procedural Web Audio synth (engine/warp/tactile UI micro-clicks) OR `skills/2d-motion-videos/scripts/synth-sfx.mjs` WAV cue sheet; muted by default or gated cleanly on user gesture>

## 5. Motion & Choreography Beat Sheet
- **Physics Profile:** <Exact spring stiffness/damping or critically-damped camera lerp constants>
- **Camera Ergonomics:** <Interactive 360° orbit bounds, spline rail, and FOV-sweep anchor verification across all views>
- **Beat 0 (0% / Opening):** <Immediate scroll-stopping hero composition>
- **Beat 1 (25% / Reveal):** <Primary motion/camera transition or state shift>
- **Beat 2 (60–80% / Escalation):** <Mid-climax optical shift, telemetry ramp, or exploded reveal>
- **Beat 3 (100% / Peak & Resolve):** <Peak showpiece state with clean silhouette preservation + smooth loop/return>

## 6. Performance, Hygiene & Art Director QA Gates
- **FPS / Budget:** Locked 60fps (`p95 <= 20ms`), `Math.min(devicePixelRatio, 2)`, GPU-only UI transforms, zero per-frame offscreen `CanvasTexture` uploads, `prefers-reduced-motion` respected.
- **Deterministic & Interactive QA Contract:** Expose `window.renderAt(progress)` (`0..1`) AND define the `--actions` test matrix (view switches, peak sliders, toggles, pointer drag-orbit).
- **Repo Hygiene:** Zero unused vendor directories, dead servers, unused shaders/textures, or hardcoded OS paths.
- **Studio Scorecard Gate:** Must pass `visual-qa-loop` with **>= 8.5 / 10** overall, **no axis < 7.5**, zero automatic disqualifiers, and at least one **Look-Dev Escalation Pass**.
```
