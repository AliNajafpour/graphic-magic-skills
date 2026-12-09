---
name: gaussian-splat-worlds
description: >-
  Builds photorealistic 3D spatial walkthroughs, single-image-to-world builds,
  and AR-style motion-graphic flythroughs using 3D Gaussian Splats (.ply/.spz),
  World Labs Marble, and SparkJS (@sparkjsdev/spark) in Three.js. Use whenever
  working with Gaussian Splats, real-world 3D scans, or spatial walkthrough
  videos with anchored 3D callouts, navigable bounds, and weather/lighting
  transitions.
---

# Gaussian Splat Worlds & Spatial Walkthroughs

Combine real-world photorealism from 3D Gaussian Splats (`.spz` / `.ply`) with code-driven camera physics, navigable-bounds floater protection, splat-matched atmospheric fog/color grading, and spatially anchored motion graphics.

## 1. Core Spatial Pipeline

1. **Source or Generate the Splat World:**
   - **From a Single Photo:** Generate an explorable `.spz`/`.ply` Gaussian Splat + low-poly collider `.glb` via **World Labs Marble** (optionally extracting interactive foreground `.glb` objects with Hunyuan-3D / Tripo3D and ambient audio with ElevenLabs).
   - **From a Real Scan:** Import a `.spz` (preferred—10x smaller than raw `.ply`) or `.ply` capture from Luma, Polycam, Nerfstudio, or PostShot.
2. **Render in Three.js with SparkJS (`@sparkjsdev/spark`):**
   - Use the runnable `SparkRenderer` + `SplatMesh` bootstrap in [splat-camera-fx.md](./references/splat-camera-fx.md), awaiting `splat.initialized` before revealing the scene.
   - Configure `THREE.ACESFilmicToneMapping` + `THREE.SRGBColorSpace` and cap `devicePixelRatio` at `2` (`1.5` on mobile). Leave `antialias: false` on pure-splat scenes (Gaussians are analytically antialiased per pixel, saving GPU bandwidth); enable MSAA only when sharp foreground `.glb` meshes dominate the frame.
   - **Verify Coordinate Convention:** Many COLMAP/OpenCV `.ply` captures are `+Y down` (`splat.rotation.x = Math.PI`). Confirm upright floor alignment in Frame 0 before placing camera splines or anchors.
3. **Choreograph Human-Feeling Camera Motion + Navigable-Bounds Floater Clamping:**
   - Smooth robotic floating cameras instantly betray CG walkthroughs. Apply the handheld physics rig (`CatmullRomCurve3` + footstep cadence + velocity-coupled look-ahead + micro-roll) from [splat-camera-fx.md](./references/splat-camera-fx.md).
   - **Enforce Navigable-Bounds & Frustum Floater Clamping:** Splat reconstructions degrade into smeared "floaters" and empty voids near capture edges. Always clamp both rail waypoints and interactive user look/orbit offsets inside an explicit safe `THREE.Box3` / capsule inset ≥ `0.5m` from walls, enforce a minimum near-plane clearance against the collider mesh, and clamp camera pitch (`±35°`) so viewers never see un-reconstructed ceilings or floor holes.
4. **Splat-Matched Exponential Fog & ACES Color Grading Harmony:**
   - Unmatched black/white clear colors or harsh directional lights make foreground `.glb` props and atmospheric particles look pasted over the splat.
   - Sample the splat's horizon/ambient tone to drive `scene.background`, `new THREE.FogExp2(horizonHex, density)`, and a subtle hemisphere/PMREM ambient bounce for any hybrid foreground `.glb` meshes.
   - Drive smooth weather/time-of-day transitions (golden hour → dusk, mist roll-in) by coupling `renderer.toneMappingExposure`, `fog.color` / `fog.density`, and drifting atmospheric particle shaders together.
5. **Anchor Crisp HTML Spatial Callouts with Occlusion & Depth Scaling:**
   - Project exact `[x, y, z]` world coordinates into GPU-accelerated HTML overlays (`transform: translate3d(...) scale(...)`) rather than blurry low-res 3D canvas textures.
   - Apply **distance-attenuated depth scaling & opacity falloff**, behind-camera/frustum culling, viewport safe-edge clamping, and **collider-mesh `Raycaster` occlusion** (with hysteresis so pins behind pillars hide smoothly without 1-frame flicker). Never use React `setState` in the per-frame projection loop—write directly to DOM refs.
6. **Deterministic Export & Visual QA:**
   - Expose `window.renderAt(progress)` (`0..1`) and run `visual-qa-loop` at 5 checkpoints (`0%, 25%, 50%, 75%, 100%`) along the spline to confirm zero floater clipping, upright horizon alignment, clean fog/grade harmony, and sharp non-overlapping spatial anchors.
