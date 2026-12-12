# 10-Point Art Director Studio Scorecard (v2.1)

> **Core Philosophy:** Zero console errors is the **floor**, never the finish line. A build with 0 errors can still look like a 6.5/10 procedural demo. Every visual build MUST be scored brutally against all 10 axes below before completion.

---

## Release Gate Thresholds

- **Required Overall Mean:** **`>= 8.5 / 10.0`**
- **Hard Per-Axis Floor:** **No individual axis below `7.5 / 10.0`**
- **Mandatory Look-Dev Escalation Pass:** Even when Pass 1 has **0 console errors, 0 WebGL warnings, and 0 layout crashes**, you MUST run at least **one full Look-Dev Escalation Pass** targeting the 3 lowest-scoring axes unless every single axis already genuinely clears `>= 8.5 / 10` on first capture.
- **Automatic Disqualifiers (Instant FAIL regardless of average):**
  1. Any declared custom web font failing to load (`unloadedDeclaredFonts.length > 0` in `qa-report.json` — silent OS font fallback).
  2. Indoor `RoomEnvironment` reflections on an outdoor or deep-space 3D hero.
  3. Runtime `BoxGeometry` / primitive interior or cockpit swap (hiding the `.glb` to fake an interior with raw primitives).
  4. Pixelated 1px aliased dashed star/line streaks (`THREE.LineSegments` warp lines).
  5. Additive `SphereGeometry` Fresnel "shield bubble" faking spacetime lensing or shockwaves.
  6. Bloom white-out blowing away hero silhouette detail at peak/climax state.
  7. HTML HUD panels overlapping or occluding 3D cockpit instruments / hero focal points.
  8. Cookie-cutter 4-corner translucent dark glass HUD cards with generic telemetry badges.
  9. Any runtime console error, page error, WebGL warning/deprecation (`PCFSoftShadowMap`, shader error), HTTP 4xx/5xx (including `/favicon.ico`), blank canvas, or **center-viewport `NaN`/bloom blackout** (`hasCenterBlackout: true` — solid black 3D viewport behind an active HUD).
  10. Foreground depth-leak ghosting in screen-space lensing/radial-blur (phantom duplicate wings or canopy arches floating in space) OR sustained fill-rate slideshow (`< 20 FPS` on live continuous rAF).

---

## The 10 Scoring Axes (0.0 – 10.0 Each)

*(For 2D-only builds, evaluate 3D-specific axes [Axes 2–5] against their 2D craft equivalents noted in brackets so all 10 axes remain meaningful.)*

### 1. Silhouette & Geometry *(or 2D Vector / Composition Craft)*
- **<= 5 (Fail):** Raw Three.js primitives, runtime `BoxGeometry` cockpit swap, clipping/interpenetrating parts (e.g., torus rings slicing wings), or blocky 10-vertex lofted tubes with raw `primitive_cube_add` greebles.
- **6–7 (Mid Demo):** Recognizable macro silhouette, but thin/paper edges, sparse mechanical detail, or unmodeled empty secondary/cockpit views.
- **8.5–10 (Studio):** Tier 1 sourced/optimized `.glb` or Tier 2 Cycles-baked boolean hard-surface geometry with chamfered bevels, recessed bays, zero clipping from 360° orbit, and fully modeled interior/cockpit geometry. *[2D: crisp editorial grid, deliberate negative space, custom SVG/vector craftsmanship.]*

### 2. Baked AO & Micro-Surface *(or 2D Surface Texture & Depth)*
- **<= 5 (Fail):** Flat plastic untextured materials, pure `#000`/`#fff` albedos, or glaring low-res 512×512 2D canvas checkerboard grids tiled across box-projected UVs.
- **6–7 (Mid Demo):** Basic bump/roughness variation, but zero crevice darkening (no N8AO/GTAO) and zero weathering/decals.
- **8.5–10 (Studio):** Cycles-baked 2K AO/Normal/Roughness-Curvature maps (or seamless triplanar micro-detail), real screen-space AO (`N8AO`/`GTAO`) grounding recesses and contacts, calibrated `MeshPhysicalMaterial` anisotropy/iridescence, and crisp stenciled markings/decals. *[2D: tactile paper/halftone/grain texture and multi-plane depth parallax.]*

### 3. Scene-Matched IBL & Lighting Contrast
- **<= 5 (Fail):** `NoToneMapping`, raw white `DirectionalLight`, or indoor `RoomEnvironment` softbox reflections on a spacecraft/outdoor hero.
- **6–7 (Mid Demo):** Filmic tone mapping present, but muddy low-contrast backdrop, stray circular bokeh artifacts, or asymmetric/broken thruster lighting.
- **8.5–10 (Studio):** True scene-matched IBL (`PMREMGenerator.fromScene` of the live sky/nebula or matched HDRI; `RoomEnvironment` strictly for studio product shots), motivated key/rim/bounce separation, rich tonal darks, and crisp specular edge catchlights.

### 4. Optical Shader Depth & FX Craft
- **<= 5 (Fail):** 1px aliased dashed `LineSegments` star streaks, additive `SphereGeometry` shield bubbles, or detached floating cigar/tadpole exhaust blobs.
- **6–7 (Mid Demo):** Continuous rigid cone beams and basic fBm backdrop, but lacking optical refraction, turbulence, or smooth anti-aliased streak falloff.
- **8.5–10 (Studio):** True screen-space refractive lensing/distortion, smooth anti-aliased tapered ribbon quads with camera-distance angular min-width clamping + Gaussian cross-section, turbulent Mach-diamond plasma exhaust, and layered atmospheric/anamorphic optical depth. *[2D: real motion blur, custom SVG/Canvas shaders, organic particle/light interplay.]*

### 5. Zero Bloom Blowout & Color Pipeline Integrity
- **<= 5 (Fail):** Bloom smears the hero silhouette into a featureless white-out blob at peak/climax (`clippedWhitePct` spikes), zero MSAA (`samples: 0`) causing jagged edges, or linear-space film grain before `OutputPass` turning dark blacks into noisy gray static.
- **6–7 (Mid Demo):** Clean at rest/sublight, but highlight roll-off breaks down at climax or uses diagonal-moiré `sin(dot(...))` grain hash.
- **8.5–10 (Studio):** `HalfFloatType` + `samples: 4` MSAA; selective high-threshold Mipmap Bloom with clamped emissive radiance preserving full silhouette readability even at 100% climax; Linear-HDR optical passes strictly *before* `OutputPass`; moiré-free IGN film grain strictly *after* `OutputPass` in sRGB.

### 6. Framing, Camera Ergonomics & FOV-Sweep Safety
- **<= 5 (Fail):** Hero clipped off-screen, broken mobile (`390x844`) layout, locked camera where orbit inspection is expected, or cockpit canopy struts vanishing off-screen / revealing blinding unlit nose lumps at low FOV.
- **6–7 (Mid Demo):** Main desktop view looks okay, but secondary views or mid-transition frames break composition or lose interactive drag-orbit.
- **8.5–10 (Studio):** Intentional cinematic framing on desktop (`1440x900`) and mobile (`390x844`), smooth damped 360° orbit inspection, balanced mid-transition frames (`0.25`, `0.5`, `0.75`), and FOV-safe secondary/cockpit framing verified at both min and max FOV.

### 7. HUD-vs-3D Non-Collision & Bespoke Instrumentation
- **<= 5 (Fail):** Cookie-cutter 4-corner translucent dark glass cards, HTML HUD panels overlapping/occluding 3D cockpit MFDs or hero geometry, or orphaned trailing-word footer wraps.
- **6–7 (Mid Demo):** Minimal corner anchors with no overlap, but still feels like generic template cards rather than bespoke instrument craft.
- **8.5–10 (Studio):** Domain-authentic, restrained bespoke SVG/typographic instrumentation (collimated reticles, dial arcs, hairline ticks) leaving `>= 85%` of the viewport unobstructed, zero overlap with 3D displays across every camera view, and crisp alignment with zero orphan wraps.

### 8. Verified WebFont Loading & Typographic Hierarchy
- **<= 5 (Fail):** Declared custom fonts (`Space Grotesk`, `JetBrains Mono`, etc.) never actually loaded (`unloadedDeclaredFonts > 0`) — silent OS font fallback, default `Inter`/`Arial` slop, or poor contrast over motion.
- **6–7 (Mid Demo):** Fonts load, but flat hierarchy, non-tabular jittering telemetry numbers, or cramped tracking/leading.
- **8.5–10 (Studio):** 100% of declared display and mono/body fonts confirmed `loaded` via `document.fonts`, tabular numerals (`font-variant-numeric: tabular-nums`) on live telemetry, unmistakable editorial/technical hierarchy, and effortless legibility over bright or dark frames.

### 9. Motion, Interaction & Audio Craft
- **<= 5 (Fail):** Linear easing, simultaneous pop-ins, layout-thrashing animations, broken state transitions (e.g., velocity dipping backward when engaging boost), or missing `prefers-reduced-motion`.
- **6–7 (Mid Demo):** Smooth springs and camera damping, but silent/lifeless interaction or unverified interactive toggles/sliders.
- **8.5–10 (Studio):** Critically-damped springs & `CatmullRomCurve3` camera rails, staggered choreography, interruptible controls tested via `--actions`, zero-re-render 3D-to-DOM HUD updates, optional procedural Web Audio or synthesized WAV micro-SFX enhancing tactile feedback, and full `prefers-reduced-motion` support.

### 10. Runtime Zero-Errors, Telemetry & Repo Hygiene
- **<= 5 (Fail):** Console errors, page errors, WebGL warnings/deprecations (`PCFSoftShadowMap`), 404 requests (including `/favicon.ico`), blank canvas, frame time `p95 > 33ms`, or dead/unused files (`vendor/`, orphaned servers, hardcoded `_npx` paths).
- **6–7 (Mid Demo):** Zero errors, but `p95` jank spikes (`> 22ms`), per-frame offscreen `CanvasTexture` uploads, or messy leftover scratch files.
- **8.5–10 (Studio):** Literally 0 console errors, 0 page errors, 0 WebGL warnings, 0 HTTP 4xx/5xx responses, verified non-blank canvas luminance across all captures, smooth `p95 <= 20ms` frame pacing, and a spotless repo tree with zero dead/unused files.

---

## Mandatory Scorecard Output Format

Write this exact table during Pass 1 and again after the Look-Dev Escalation Pass:

```markdown
### Studio Scorecard — Pass <1 | 2>

| # | Axis | Score (/10) | Concrete Visual / Telemetry Evidence |
| :- | :--- | :---: | :--- |
| 1 | Silhouette & Geometry | X.X | ... |
| 2 | Baked AO & Micro-Surface | X.X | ... |
| 3 | Scene-Matched IBL & Contrast | X.X | ... |
| 4 | Optical Shader Depth & FX | X.X | ... |
| 5 | Zero Bloom Blowout & Color Pipeline | X.X | ... |
| 6 | Framing & FOV-Sweep Safety | X.X | ... |
| 7 | HUD-vs-3D Non-Collision | X.X | ... |
| 8 | Verified WebFont Loading | X.X | ... |
| 9 | Motion, Interaction & Audio Craft | X.X | ... |
| 10 | Runtime Zero-Errors & Hygiene | X.X | ... |
| **—** | **OVERALL MEAN** | **X.XX / 10** | **Gate: >= 8.5, floor >= 7.5, 0 disqualifiers** |

- **Automatic Disqualifiers Triggered:** [None | List exact disqualifiers]
- **Top 3 Look-Dev Escalation Targets:** [Axis A, Axis B, Axis C + exact code upgrades planned]
```
