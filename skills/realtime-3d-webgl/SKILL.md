---
name: realtime-3d-webgl
description: >-
  Builds studio-grade real-time 3D web scenes, interactive shaders, GPU
  particle simulations, stylized worlds, and .glb showcases using Three.js
  (WebGPURenderer/TSL or WebGL2/GLSL) and React Three Fiber. Use whenever
  creating interactive browser 3D scenes to avoid generic plastic defaults by
  enforcing filmic tone mapping, HDRI IBL lighting, physical materials,
  post-processing, camera splines, and deterministic frame capture.
---

# Real-Time 3D WebGL / WebGPU (Three.js, TSL & R3F)

Override every default that makes AI-generated Three.js look like a 2010 plastic browser game.

## 1. The Asset Rule (Code Math, Load Meshes)

- **Write pure procedural code for:** GPU particles, fluids/water, noise terrains, raymarched SDFs, abstract architectural monoliths, volumetric fog, and GLSL/TSL surface shaders.
- **Load real `.glb`/`.gltf` assets for:** Vehicles, hardware products, characters, weapons, and detailed props (generated via Tripo3D, Meshy, Hunyuan-3D, or sourced from Sketchfab/Poly Haven with Draco/Meshopt compression). Animate their child mesh nodes, explode parts along radial vectors, or sample their surface vertices for particle assembly.

## 2. The Photorealism Holy Trinity (Non-Negotiable)

Apply the exact setup in [photorealism-stack.md](./references/photorealism-stack.md):

1. **Filmic Color Pipeline:**
   - `renderer.outputColorSpace = THREE.SRGBColorSpace`
   - `renderer.toneMapping = THREE.ACESFilmicToneMapping` (or `THREE.AgXToneMapping`)
   - `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`
2. **Image-Based Lighting (HDRI) + Sculpted Rig:**
   - Never rely on a single naked white `DirectionalLight`.
   - Load a 1K/2K `.hdr` environment map via `RGBELoader` (Poly Haven) into `scene.environment`—or synthesize a softbox studio environment using `PMREMGenerator` + `RoomEnvironment` when offline.
   - Pair with one soft shadow-casting key light matching the HDRI highlight plus one colored rim light to separate silhouettes from the dark backdrop.
3. **Physical Materials & Micro-Imperfection:**
   - Prefer `MeshPhysicalMaterial` (`clearcoat`, `transmission`/`ior` for glass, `iridescence`, `sheen` for fabric) or custom TSL/GLSL shaders.
   - Break up uniform plastic sheen using procedural canvas/shader `roughnessMap` and `normalMap`. Never use pure `#000000` or `#FFFFFF` base colors.
4. **Restrained Post-Processing Stack:**
   - **Ambient Occlusion (SSAO / N8AO)** to ground contact seams.
   - **Selective Bloom (`UnrealBloomPass`)** with **high threshold (`>= 0.85`)** and **subtle strength (`0.25–0.45`)** so only emissive accents and hot reflections glow.
   - **Subtle Film Grain + Vignette** pass to eliminate 8-bit gradient banding.
   - **Atmospheric Depth:** `THREE.FogExp2` matching backdrop color + sparse soft-alpha depth particles.

## 3. Camera, Motion & Determinism

- **Spline Rails:** Move cameras along `THREE.CatmullRomCurve3` driven by scroll (`Lenis` + `GSAP ScrollTrigger`) or time.
- **Frame-Rate-Independent Inertia:** Smooth mouse parallax and camera targets using exponential damping:
  ```js
  const damp = 1 - Math.exp(-5 * delta);
  camera.position.lerp(targetPos, damp);
  ```
- **Seamless X Loops:** For looping showcase scenes, drive cyclical shaders and orbits from `t = (elapsed % duration) / duration` using `Math.sin(t * Math.PI * 2)` and `Math.cos(t * Math.PI * 2)`.
- **Deterministic Capture Hook:** Always expose `window.renderAt(progress)` (`0..1`) that sets animation time/scroll deterministically and forces a single render pass. See [deterministic-export.md](./references/deterministic-export.md) to export crisp 60fps MP4s via Playwright + FFmpeg.

## 4. Verification Step

After building, run `visual-qa-loop` across 5 camera/progress checkpoints (`0.0, 0.25, 0.5, 0.75, 1.0`). Check for WebGL shader compilation errors, black canvases, clipping meshes, blown-out bloom, or FPS drops.
