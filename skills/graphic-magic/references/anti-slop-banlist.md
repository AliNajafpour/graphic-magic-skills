# Anti-Slop Ban List (2D & 3D — v2.1)

Treat **every item** on this list as a **hard visual/engineering defect** (and automatic QA disqualifier where marked) during generation, code review, and `visual-qa-loop` critique.

---

## Global Aesthetic & Typography Bans
- **No Unloaded Font CSS or Multi-Locale Font Bloat [AUTO-FAIL on Unloaded]:** Never declare `'Space Grotesk'`, `'JetBrains Mono'`, `'Syne'`, or any custom font in CSS or `BRIEF.md` without actually bundling (Latin-only `@fontsource/*/latin-*.css` or 2–4 compact local `.woff2` files — never 50+ unused Cyrillic/Vietnamese/Thai locale bundles!) and confirming `document.fonts` reports `loaded`. Never apply `text-transform: uppercase` to mathematical/Greek unit symbols (`γ` → `Γ`, `μ` → `Μ`). Silent fallback to OS `Segoe UI`, `Bahnschrift`, `Arial`, or `Consolas` fails QA immediately.
- **No Cookie-Cutter 4-Corner Dark Glass HUD Cards [AUTO-FAIL]:** Never slap four identical `rgba(10,12,18,0.65)` blurred dark rectangles into all four screen corners filled with boilerplate status pills. Craft sparse, domain-authentic bespoke SVG/typographic instrumentation (collimated reticles, dial arcs, hairline ticks, architectural grids) that leaves >= 85% of the canvas unobstructed and never collides with 3D cockpit displays or hero silhouettes.
- **No Recycled Default Palette Slop:** Never blindly copy obsidian `#06080D` + burnt orange `#FF5A1F` (or generic AI purple-to-cyan `#7C3AED -> #06B6D4` on `#0F172A`) across unrelated projects. Earn a fresh, subject-authentic palette per brief.
- **No Unstyled Default `Inter` / `Arial` Everywhere** with uniform font weights, orphaned trailing word wraps, and centered-everything copy blocks.
- **No Random Glowing Background Orbs ("Aurora Blobs")** slapped behind static cards to fake depth.
- **No Pure `#000000` or `#FFFFFF` Fills** in moody compositions—use rich tonal darks and calibrated highlights.

---

## 2D Motion & UI Bans
- **No `linear` or Sluggish Default `ease` Curves** on UI entrances, camera moves, or motion graphics.
- **No Simultaneous Pop-In** where headline, subhead, buttons, and panels animate on the exact same frame—always stagger (3–6 frames or 40–80ms).
- **No Layout-Thrashing Animations** (`width`, `height`, `top`, `left`, `margin`, `padding`). Animate only `transform`, `opacity`, and budgeted `clip-path`.
- **No Uninterruptible Transitions or Broken State Jumps** (e.g., clicking an "Engage" button mid-ramp and dipping backward in velocity before accelerating).
- **No Per-Frame React Re-Renders for 60fps 3D Telemetry**—sync high-frequency DOM readouts via direct refs (`textContent` / `style.transform`) outside React state.
- **No Flat Sterile Video Frames** in YouTube/X motion videos—always add subtle camera drift, layered depth, film grain/halftone texture, and synthesized micro-SFX audio cues.

---

## 3D Geometry, Material & Asset Bans
- **No Primitive-Sculpted Hero Objects [AUTO-FAIL]:** Never build a vehicle, spacecraft, product, building, or character out of glued Three.js `SphereGeometry` / `BoxGeometry` / `CylinderGeometry` shapes.
- **No Runtime `BoxGeometry` / Primitive Interior or Cockpit Swaps [AUTO-FAIL]:** Never hide a hero `.glb` when switching to Cockpit/Interior view and substitute raw Three.js `BoxGeometry` struts, `ExtrudeGeometry` slabs, or `SphereGeometry` domes. Model interiors inside the `.glb` (or a real Tier 1/2 interior mesh).
- **No "Blender Python Primitive Kitbash" Loophole:** Hand-coding 10-vertex lofted tubes + raw `primitive_cube_add` greebles without boolean panel seams, bevels, clearance checks, or Cycles-baked 2K PBR maps fails the Tier 2 Asset Gate.
- **No Low-Res Procedural Canvas Checkerboard Tiles:** Never generate simplistic 512×512 2D canvas `4×4`/`8×8` grid rectangles tiled over box-projected UVs as a fake PBR hull/surface texture. Use Cycles-baked 2K AO/Normal/Roughness-Curvature atlases, real PBR texture sets, or seamless triplanar micro-detail shaders.

---

## 3D Lighting, Shader & Post-Processing Bans
- **No Indoor `RoomEnvironment` Reflections in Outdoor or Space Scenes [AUTO-FAIL]:** Never pass `RoomEnvironment` to `PMREMGenerator` for deep space, open sky, ocean, or exterior landscapes—reflecting white architectural studio boxes onto a spacecraft or outdoor hero destroys realism. Bake IBL from the actual scene sky/nebula (`PMREMGenerator.fromScene`) or a matched HDRI.
- **No Pixelated 1px Aliased Dashed Star / Line Streaks [AUTO-FAIL]:** Never draw high-speed stars, lasers, rain, or warp streaks using 1px WebGL `LineSegments` (which alias into dashed stair-stepped pixels). Render smooth anti-aliased tapered ribbon quads with camera-distance angular min-width clamping and Gaussian cross-section falloff.
- **No Additive `SphereGeometry` Shield / Warp Bubbles [AUTO-FAIL]:** Never wrap a hero mesh in an additive translucent Fresnel `SphereGeometry` to fake relativistic spacetime lensing, shockwaves, or forcefields. Use a real screen-space refractive lensing/distortion shader pass or depth-aware volumetric shader.
- **No Uncontrolled Bloom Blowout or `NaN` Black-Screen Poison [AUTO-FAIL]:** Never allow `UnrealBloomPass` / Mipmap Bloom to nuke a hero silhouette into a white-out blob at climax states (`threshold < 0.8` or unclamped emissive radiance), and NEVER leave unguarded `normalize(v)` or `pow(negative, y)` in HDR shaders—a single `NaN` pixel gets blurred by Bloom into a **100% solid-black screen**!
- **No Foreground Depth-Leak Ghosting in Refraction/Zoom-Blur [AUTO-FAIL]:** Never run screen-space spacetime lensing or radial zoom-blur checking only the center pixel's depth; check depth at **both** `uv` and every displaced `sampleUv` (rejecting foreground samples) so wings or canopy arches never bleed ghost duplicates into space.
- **No Linear-Space Film Grain Washout (Including `pmndrs` Separate Passes):** Never inject film grain *before* sRGB gamma encoding (tiny linear noise lifts dark blacks into gray static—note that in `pmndrs/postprocessing` on `HalfFloatType`, a separate `EffectPass` after `ToneMappingEffect` *still* executes pre-`<colorspace_fragment>` in linear space unless merged with explicit sRGB OETF!). Apply moiré-free IGN film grain strictly in display sRGB space.
- **No iGPU Fill-Rate Collapse (Unbudgeted Full-Res Post Stacks):** Never stack `4× MSAA HalfFloatType` + full-res `N8AOPostPass` (`halfRes: false`) + 5–6 separate full-res `EffectPass`es that tank real laptop GPUs to 4–8 FPS. Use `n8aoPass.configuration.halfRes = true`, merge effects into `<= 2` `EffectPass`es, gate zero-intensity effects, and include an adaptive resolution scaler.
- **No Missing Ambient Occlusion, Zero-MSAA Composers, or Lossy Normal/ORM Baking:** Never ship `EffectComposer` with `samples: 0`, omit `N8AO`/`GTAO`, export Normal/ORM maps with lossy WebP `VP8 ` (use lossless PNG/KTX2), or leave `doubleSided: true` on closed solid meshes.
- **No Per-Frame `getBoundingClientRect()` Layout Thrash or Premature Floating Plumes:** Cache HUD panel bounds on resize (never query layout at 60 Hz in `requestAnimationFrame`), and keep attached engine plumes/VFX hidden until the hero `.glb` resolves.
- **No Detached Cigar/Tadpole Exhaust Plumes or Asymmetric Lighting Glitches:** Always anchor thruster plumes continuously to nozzle apertures with turbulent volumetric Mach-diamond falloff and symmetrical shader lighting.
- **No Deprecated Three.js APIs or Wasted GPU Uploads:** Never use removed `THREE.PCFSoftShadowMap` (use `THREE.PCFShadowMap`), never rely on undefined GLSL `smoothstep(high, low, x)` with reversed edges, and never re-upload hidden/offscreen `CanvasTexture`s every frame.
- **No Linear Camera Snapping or Locked Uninspectable Hero Views:** Use `CatmullRomCurve3` rails + frame-rate-independent damping, support smooth 360° orbit inspection where natural, and verify secondary/cockpit framing across the full FOV sweep so struts never vanish off-screen or reveal blinding unlit nose geometry.

---

## Repo & Delivery Hygiene Bans
- **No Dead / Unused Files or Orphaned Assets:** Never leave unused `vendor/` copies, orphaned local dev servers (`serve.mjs`), dead texture/helper functions, or stray temporary artifacts in the finished project.
- **No Non-Portable Hardcoded Tool Paths:** Never hardcode machine-specific `_npx` cache paths or absolute user-home paths in QA or build scripts.
- **No Broken Assets or Missing Favicon 404s:** Always include an inline SVG `<link rel="icon" href="data:image/svg+xml,...">` (or real icon) so DevTools reports literally **0** HTTP 4xx/5xx responses.
