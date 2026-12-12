---
name: realtime-3d-webgl
description: >-
  Builds studio-grade real-time 3D web scenes, optical shaders, GPU particle
  simulations, stylized worlds, and .glb showcases using Three.js (r180+
  WebGL2/GLSL or WebGPURenderer/TSL) and React Three Fiber. Use whenever
  creating interactive browser 3D scenes to eliminate flat plastic defaults via
  Scene-Matched IBL, physical PBR + triplanar micro-detail, N8AO/GTAO, Mipmap
  Bloom with luminance budgeting, strict Linear HDR vs sRGB post-processing,
  cockpit/orbit camera ergonomics, and deterministic frame capture.
---

# Real-Time 3D WebGL / WebGPU (Three.js r180+, GLSL/TSL & R3F)

Override every default that makes AI-generated Three.js look like a mid-tier procedural demo instead of an Awwwards SOTD / studio-grade 3D production.

## 1. The Two-Tier Asset Rule & Primitive Ban

- **Write pure procedural code for:** GPU curl-noise particles, anti-aliased tapered ribbon streaks, fluids/water, noise terrains, raymarched SDFs, volumetric fog/nebulae, nozzle-anchored plasma exhaust, and custom GLSL/TSL optical shaders.
- **Load real `.glb`/`.gltf` assets for:** Vehicles, spacecraft, hardware products, characters, weapons, architectural heroes, and detailed props. Follow the Two-Tier standard in `blender-mcp-cinematics`:
  - **Tier 1 (Preferred):** Sourced CC0 / licensed / AI-generated `.glb` (Sketchfab CC0, Poly Haven, Tripo3D, Meshy, Hunyuan-3D) optimized with `gltf-transform` (Meshopt/Draco + lossless Normal/ORM PNG/KTX2).
  - **Tier 2A (Fast CAD via Sculta):** `npx -y sculta-3d` (~170ms watertight Booleans, `--critique` collision lint, LSCM UVs) finished with Three.js triplanar micro-detail or piped into Blender Cycles for 2K PBR baking (`blender-mcp-cinematics/references/sculta-cad-pipeline.md`).
  - **Tier 2B (Bespoke `bpy`):** Headless Blender 4.2–4.5 hard-surface model with boolean panel cuts, `BEVEL` + `WEIGHTED_NORMAL`, collision checks, `doubleSided: false`, Smart UVs, lossless PNG Cycles-baked 2K AO/Normal/Roughness + visible hull decals, and MikkTSpace tangents.
- **ZERO Runtime Primitive Swaps (Strict Cockpit Rule):** NEVER hide a `.glb` hero on camera switch and swap in a runtime interior built from `BoxGeometry` struts, `CylinderGeometry` pipes, `ExtrudeGeometry` slabs, or `SphereGeometry` domes. If a scene has a Cockpit or Interior View, model the canopy frame, recessed glareshield, and MFD display bezels **directly inside the `.glb` asset** with dedicated material slots and UVs.

## 2. The Photorealism & Color Pipeline (Non-Negotiable)

Apply the drop-in stacks in [photorealism-stack.md](./references/photorealism-stack.md):

1. **Filmic Color & r187+ Safe Shadows:**
   - `renderer.outputColorSpace = THREE.SRGBColorSpace`
   - `renderer.toneMapping = THREE.ACESFilmicToneMapping` (or `THREE.AgXToneMapping`) — set to `THREE.NoToneMapping` only when `pmndrs/postprocessing`'s `ToneMappingEffect` performs tone mapping inside the composer.
   - `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`
   - `renderer.shadowMap.type = THREE.PCFShadowMap` — **NEVER use `THREE.PCFSoftShadowMap`** (deprecated and removed in Three.js r187).
2. **Scene-Matched IBL (Kill the `RoomEnvironment`-Everywhere Trap):**
   - **Use `RoomEnvironment` ONLY for indoor studio product turntables and hardware showcases.**
   - **NEVER put `RoomEnvironment` in outer space, sci-fi worlds, or outdoor landscapes** — it reflects bright white architectural softbox walls onto dark metallic hulls!
   - For space, sci-fi, and outdoor worlds, synthesize a **Scene-Matched PMREM** with `pmrem.fromScene(envDomeScene, 0.04)` using the actual sky/nebula dome shader and key emissive energy discs (or load a matching Poly Haven `.hdr` via `RGBELoader`). **Pro-Tip (Photographic Sky Plates):** For deep-space nebulae, planets, or cinematic vistas, compositing a crisp high-res photographic/painted sky plate + separate parallax planet layer behind real 3D volumetric star-ribbons and hero lighting often beats procedural fBm noise by 5× in both photorealism and GPU speed. Pair with one shadow-casting key light matching the dominant light source plus one colored rim light for silhouette separation.
3. **Physical Materials & Micro-Surface Breakup:**
   - Prefer `MeshPhysicalMaterial` (`aoMap`, `normalMap`, `roughnessMap`, `clearcoat`, `iridescence`, `transmission`/`ior`) fed by Cycles-baked 2K maps from the `.glb`.
   - **BAN low-res tiled 2D canvas checkerboard grids** (`fillRect` 4×4 / 8×8 grids repeated over box-projected UVs) — they look blatantly pixelated on closeups and winglets. Inject **triplanar world/object-space micro-detail normal & roughness breakup** (see [cinematic-shaders.md](./references/cinematic-shaders.md)) so macro baked panels stay sharp down to millimeter inspection.
   - Keep dielectric albedo luminance within `0.04–0.85` (never pure `#000000` or `#FFFFFF`).
4. **iGPU-Safe Post-Processing & Strict Linear HDR vs Display sRGB Ordering:**
   - **Vite / Bundled Builds (Preferred):** Use `pmndrs/postprocessing` + `n8ao` (`N8AOPostPass` with **`halfRes = true`** — full-res N8AO + 4× MSAA collapses laptop iGPUs to 4–8 FPS!) + `BloomEffect({ mipmapBlur: true })` + `HalfFloatType` with `multisampling: 4`. Keep total `EffectPass`es **`<= 2`** by merging compatible effects, and gate zero-intensity passes (`if (strength < 0.01)` skip).
   - **Zero-Extra-Deps Builds (Three.js r180+):** Use `EffectComposer` backed by `new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })` + half-res `GTAOPass` + `UnrealBloomPass` + `OutputPass`. Never instantiate `new EffectComposer(renderer)` with default `samples: 0`.
   - **Adaptive Resolution Scaler (Mandatory for Heavy Post Stacks):** Monitor a rolling 45-frame average; if sustained frame time exceeds `23ms`, step internal pixel ratio down smoothly (down to `0.60×` with a max pixel-area cap) so real laptop GPUs stay smooth (`>= 30–60 FPS`) instead of stuttering.
   - **Strict Pass Order & `pmndrs` Linear-Grain Trap:**
     1. **Linear HDR (BEFORE tone mapping / `OutputPass`):** Scene render → Half-Res Ambient Occlusion (`N8AO` / `GTAO`) → Depth-Safe Screen-Space Refractive Lensing → Depth-Safe Radial Velocity Zoom-Blur → Anamorphic Highlight Flare → Mipmap/Selective Bloom → Chromatic Aberration.
     2. **Tone Mapping + Display sRGB Grain:** In Three.js `EffectComposer`, run `OutputPass` first, then IGN Film Grain + Vignette strictly *after* `OutputPass`. **CRITICAL `pmndrs/postprocessing` TRAP:** On a `HalfFloatType` composer, a separate `EffectPass(DisplayFinishEffect)` after `ToneMappingEffect` *still* executes **before** `<colorspace_fragment>` in linear space (lifting dark blacks via the `12.92×` sRGB toe!). Merge `ToneMapping + DisplayFinish` into **one final pass** that applies sRGB OETF internally (with `encodeOutput = false`) — saving a full-res pass AND keeping blacks pitch-clean!
5. **Bloom Luminance Budgeting:**
   - Budget emissive intensities deliberately: subtle telemetry accents (`1.1–1.4`), hot thruster throats (`1.6–2.4`), peak warp cores (`<= 3.2`).
   - Keep bloom threshold high (`>= 0.95`–`1.0`) with restrained strength (`0.25–0.45`) and mipmap scatter so peak-intensity states (1.0c warp, engine ignitions) **never blow out hero silhouettes into featureless white blobs**.

## 3. Cinematic Optical Shaders & Procedural Audio

Never settle for flat additive spheres, 1px dashed line streaks, or rigid cones. Copy production recipes from [cinematic-shaders.md](./references/cinematic-shaders.md):

- **Anti-Aliased Tapered Ribbon Quads:** Camera-facing instanced streak quads with camera-distance angular min-width clamping (`max(baseWidth, camDist * uMinAngularWidth)`) and smooth Gaussian cross-section — eliminates pixelated 1px dashed star/speed streaks.
- **Screen-Space Refractive Lensing:** True post-pass spacetime / gravitational distortion warping the background sky/nebula into an Einstein ring — replaces fake additive `SphereGeometry` Fresnel "shield bubbles".
- **Radial Velocity Zoom-Blur & Anamorphic Flare:** IGN-jittered radial blur with a sharp center mask + thresholded horizontal anamorphic highlight streaks.
- **Volumetric Mach-Diamond Exhaust:** Nozzle-anchored open cones with Fresnel silhouette fade, animated Mach shock diamonds, and turbulent fBm shear — eliminates detached cigar/tadpole blobs and static lightsaber cones.
- **GPU Curl-Noise Particles & Procedural Web Audio:** Divergence-free 3D curl-noise advection + zero-dependency Web Audio synth (velocity-driven sub-bass rumble, filtered plasma noise, warp harmonic sweep, tactile UI/jump cues).

## 4. Camera Ergonomics, Cockpit Framing & GLSL Hygiene

- **360° Interactive Orbit Inspection:** Always support smooth pointer-drag 360° orbit inspection around hero subjects (with critically-damped inertia `1 - Math.exp(-k * delta)`). When pairing with a `THREE.CatmullRomCurve3` showcase rail, blend user orbit offsets smoothly onto the rail rather than locking pointer drag.
- **FOV-Safe Cockpit Framing & HUD Clearance:**
  - When speed/warp changes dynamically widen or narrow world FOV (e.g., `48° → 82°`), **keep cockpit canopy struts, glareshield, and 3D MFDs anchored cleanly in frame** (clamp cockpit camera FOV delta to `±6°`, or scale/compensate the cockpit rig distance with `tan(fov / 2)`). Never let narrow sublight FOV push canopy rails off-screen or expose untextured nose geometry.
  - When entering Cockpit View, collapse or reposition any 2D HTML HUD corner cards that would overlap 3D cockpit MFD displays.
- **GLSL `NaN` Protection & Runtime Performance Discipline:**
  - **NEVER Allow `NaN` into HDR Bloom (Solid-Black Screen Prevention):** A single `NaN`/`Inf` pixel (from `normalize(vec2(0.0))`, `pow(negative, y)`, or `/ 0.0`) gets blurred by `UnrealBloomPass` / Mipmap Bloom across **100% of the viewport**, turning the entire 3D canvas solid black! Always use `safeNormalize(v, fallback)`, `pow(max(x, 0.0), y)`, guarded divisors `max(d, 1e-4)`, and `min(col, vec3(8.0))` in custom HDR shaders.
  - **Two-Sided Depth Rejection on Screen-Space Refraction/Blur:** Check depth at **both** center `vUv` AND every displaced `sampleUv` (rejecting foreground samples) and attenuate lensing when orbiting forward (`dot(camForward, heroForward)`) so foreground wings or canopy frames never bleed ghost duplicates into space.
  - **NEVER reverse `smoothstep(high, low, x)`:** Passing `edge0 >= edge1` is Undefined Behavior in GLSL ES 3.0 and silently breaks across ANGLE/Metal/WebGPU backends. Always write `1.0 - smoothstep(low, high, x)`.
  - **Gate `CanvasTexture` Uploads & Hide VFX Until `.glb` Resolves:** Never redraw or set `texture.needsUpdate = true` on hidden/off-screen MFD canvases (throttle active updates to 15–30 Hz), and keep attached engine plumes/VFX `visible = false` until the hero `.glb` finishes loading.
  - **Production UX Ergonomics:** Handle `webglcontextlost` gracefully with a clean fallback message, blend camera view transitions smoothly (Chase ↔ Cockpit), and consider `H` Clean View + `P` Pause shortcuts for effortless inspection.
  - **Seamless Loops & Deterministic Capture:** Drive cyclical motion from `p = (elapsed % duration) / duration` and expose `window.renderAt(progress)` + `window.__setSceneState(opts)` per [deterministic-export.md](./references/deterministic-export.md).

## 5. Verification Step

Run `visual-qa-loop` across both standard checkpoints (`0.0, 0.25, 0.5, 0.75, 1.0`) and interactive states (360° orbit angle, peak effect intensity, Cockpit/Interior view at both min and max FOV). Verify:
- Zero console errors, zero `PCFSoftShadowMap` or WebGL warnings, zero 404s.
- Hero silhouette stays crisp and readable at peak bloom (no white-out blobs).
- Zero pixelated 1px dashed streaks, zero tiled checkerboard textures, zero HUD-over-MFD collisions, and smooth anti-aliased edges.
