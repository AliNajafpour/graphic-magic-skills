# Graphic Magic Rules (2D & 3D Visual Craft Constitution)

Whenever building animations, motion graphics, interactive web UI, shaders, or 3D scenes, enforce these non-negotiable standards:

1. **Choose the Right Pipeline First:** Route every visual request through `graphic-magic-director`. Never force an LLM to sculpt complex organic/mechanical hero 3D meshes from primitive shapes in code—use real `.glb`/`.gltf` assets, Gaussian Splats, Blender `bpy`, or a scroll-scrubbed WebP frame sequence.
2. **Zero Linear Motion:** Reject generic linear fades and uniform simultaneous entrances. Use spring physics, asymmetric easing (`power3.out` / `expo.out`), damped camera `lerp`, and intentional 3–6 frame (40–80ms) staggers.
3. **GPU-Only UI Animation:** Animate only `transform` (`translate`, `scale`, `rotate`), `opacity`, and compositor-safe `clip-path`/`filter` where budgeted. Never animate layout properties (`width`, `height`, `top`, `left`). Always respect `prefers-reduced-motion`.
4. **No Plastic 3D Defaults:** Every real-time 3D scene must configure `SRGBColorSpace`, filmic tone mapping (`ACESFilmicToneMapping` or `AgXToneMapping`), Image-Based Lighting (HDRI or procedural PMREM), `MeshPhysicalMaterial` (with surface roughness/normal variation, never pure `#000`/`#fff` albedos), and restrained post-processing (SSAO, high-threshold bloom, subtle grain).
5. **Never Ship Blind:** Before presenting any visual or motion build as finished, run a closed visual QA loop (`visual-qa-loop`) capturing multiple states/frames across desktop and mobile, reading console/WebGL errors, critiquing defects explicitly, and fixing them.
