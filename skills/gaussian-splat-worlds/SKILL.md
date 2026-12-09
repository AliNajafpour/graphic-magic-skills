---
name: gaussian-splat-worlds
description: >-
  Builds photorealistic 3D spatial walkthroughs, single-image-to-world builds,
  and AR-style motion-graphic flythroughs using 3D Gaussian Splats (.ply/.spz),
  World Labs Marble, and SparkJS in Three.js. Use whenever working with
  Gaussian Splats, real-world 3D scans, or spatial walkthrough videos with
  anchored 3D callouts and weather/lighting transitions.
---

# Gaussian Splat Worlds & Spatial Walkthroughs

Combine real-world photorealism from 3D Gaussian Splats (`.ply` / `.spz`) with code-driven camera physics, weather shaders, and spatially anchored motion graphics.

## 1. Core Spatial Pipeline

1. **Source or Generate the Splat World:**
   - **From a Single Photo:** Generate an explorable `.spz`/`.ply` Gaussian Splat + collider mesh via **World Labs Marble** (optionally extracting interactive foreground `.glb` objects with Hunyuan-3D / Tripo3D and ambient audio with ElevenLabs).
   - **From a Real Scan:** Import a `.ply` / `.spz` capture (Luma, Polycam, Nerfstudio, PostShot).
2. **Render in Three.js with SparkJS (`@sparkjsdev/spark`):**
   - Load splats with streaming Level-of-Detail (LoD) so camera flythroughs maintain 60fps in the browser.
   - Align the world up-vector (`rotation.x = Math.PI` if inverted from COLMAP/OpenCV coordinates) and verify floor elevation before authoring camera splines.
3. **Choreograph Human-Feeling Camera Motion:**
   - Smooth robotic floating cameras instantly betray CG walkthroughs. Apply the handheld physics model from [splat-camera-fx.md](./references/splat-camera-fx.md):
     - `CatmullRomCurve3` rail through unobstructed navigable space (stay inside the scanned/generated camera frustum to avoid edge floaters).
     - Subtle vertical footstep cadence + micro-handheld rotational jitter + smooth velocity-coupled look-ahead target.
4. **Anchor Spatial Motion Graphics & Atmospheric Passes:**
   - Place 3D typography, floating leader lines, and glass UI pins at exact `[x, y, z]` world coordinates inside the splat so parallax feels physically locked to real objects.
   - Layer atmospheric shaders (drifting snow/rain particles, volumetric dust, subtle day-to-night color-grading LUT/exposure shift, or radial wipe dissolves) over the splat canvas.
5. **Deterministic Export & Visual QA:**
   - Expose `window.renderAt(progress)` (`0..1`) and run `visual-qa-loop` at 5 checkpoints along the spline to confirm the camera never clips into splat floaters or wall geometry.
