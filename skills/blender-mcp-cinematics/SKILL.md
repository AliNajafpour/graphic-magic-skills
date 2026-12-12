---
name: blender-mcp-cinematics
description: >-
  Orchestrates Sculta WASM CAD (npx -y sculta-3d) and Blender 4.2-4.5 via
  Blender MCP or headless Python (bpy) scripts to engineer hard-surface hero
  assets, bake lossless Cycles 2K PBR texture atlases (AO, Normal,
  Roughness/Curvature, hull decals), build raytraced studio scenes, and export
  MikkTSpace-tangent .glb assets. Use whenever building photorealistic
  Cycles/EEVEE Next renders or producing hero 3D web assets without falling
  into the primitive-kitbash loophole.
---

# Sculta CAD & Blender 4.2–4.5 MCP / Headless `bpy` Cinematics

Combine **Sculta WASM** (~170ms watertight CAD + collision lint + LSCM UVs) with **Blender 4.2–4.5** (hard-surface sculpting, AgX raytracing, and lossless Cycles 2K PBR texture baking) — never fall back to raw primitives or fragile untextured kitbashes.

## 1. Execution Modes

- **Live Blender MCP Mode** (e.g., `ahujasid/blender-mcp`): Send structured `bpy` operations to an active Blender session, pull Poly Haven HDRIs/PBR textures, and inspect live viewport renders.
- **Headless CLI Mode:** Execute reproducible Python build & baking scripts via:
  ```bash
  blender --background --python scripts/build_and_bake_hero.py
  ```

## 2. Close the "Blender Primitive Kitbash Loophole" (Two-Tier Asset Standard)

Replacing Three.js `BoxGeometry` with hand-typed 10-vertex Python loft tubes + raw `primitive_cube_add` / `primitive_torus_add` greebles **still looks like a low-poly N64/Lego kitbash**. Enforce this strict Two-Tier standard (full implementation in [hard-surface-and-baking.md](./references/hard-surface-and-baking.md)):

### Tier 1 — Sourced / AI-Generated Hero `.glb` (Preferred for Complex Heroes)
- Source real CC0 / licensed / AI-generated `.glb` meshes (Sketchfab CC0, Poly Haven, Tripo3D, Meshy, Hunyuan-3D).
- Inspect topology, recenter pivot origin at real-world scale (`1 BU = 1m`), re-shade with calibrated Principled BSDF v4 materials, and optimize with `gltf-transform` (Meshopt/Draco + WebP/KTX2).

### Tier 2A — Fast Hard-Surface CAD via Sculta (`npx -y sculta-3d`, ~1.3 MB WASM)
For industrial products (speakers, cameras, enclosures, dials, mechanical assemblies), architectural monoliths, zero-Blender machines, or fast zero-clipping hero block-outs, consult [sculta-cad-pipeline.md](./references/sculta-cad-pipeline.md):
- Evaluates declarative `Sculta-Pipe` in **~170 ms** with `--strict` watertight Booleans, automatic `--critique` pairwise `PART_INTERSECTION` linting, pure-Rust LSCM `unwrap()`, and instant 4-view PNG previews (`--render quad.png`).
- **Look-Dev Finishing Required:** Never ship flat untextured Sculta materials as a final photoreal hero — either apply Three.js triplanar micro-detail shaders (`realtime-3d-webgl`) or import Sculta's clean `.glb` into Blender Cycles strictly for lossless 2K AO/Normal/Roughness/Decal baking (**Hybrid Sculta → Blender Bake**).

### Tier 2B — Bespoke Headless `bpy` Hard-Surface Engineering (Strict Minimum Bar)
Only use bespoke `bpy` geometry when designing custom organic/aerodynamic vehicles, spacecraft, hardware, or architecture — and **NEVER** ship bare lofted tubes + un-beveled primitive greebles. Every Tier 2B hero asset MUST satisfy all five gates:
1. **Boolean Panel Cuts & Recessed Bays:** Carve real panel grooves, recessed engine intakes, inset hatches, and sunken cockpit tubs using `BOOLEAN` (`EXACT` solver) — not flat boxes slapped onto an uncut hull.
2. **Edge Catchlights, Shading & Backface Discipline:** Apply angle-limited `BEVEL` (`clamp_overlap=True`, `segments=2–3`) + `WEIGHTED_NORMAL` (`keep_sharp=True`) and `SUBSURF` with Blender 4.2+ `crease_edge` attributes so metallic highlights bend cleanly across chamfered seams. Set `mat.use_backface_culling = True` on all closed solids so `.glb` exports `doubleSided: false`.
3. **Automated Collision & Clearance Audit:** Run a world-space `BVHTree` overlap check between major sub-assemblies (or build base assemblies in Sculta with `--critique`) before export so parts **never clip through each other**.
4. **Cockpit / Interior Continuity:** If the WebGL app supports an interior/cockpit camera, model AND texture/bake the canopy rails, recessed glareshield, and angled MFD bezels **inside the `.glb`** with dedicated material slots and UVs (preventing runtime `BoxGeometry` cockpit swaps).
5. **Smart UV + Lossless Cycles 2K PBR Baking + Verified Hull Decals:** Unwrap cleanly with `uv.smart_project` (or keep Sculta's LSCM UVs), composite procedural curvature edge-wear + cavity grime + visible hull stencil decals/markings (never claim decals in `BRIEF.md` that aren't drawn!), bake **2K BaseColor, AO, Tangent-Space Normal, Metallic, and Roughness** maps in headless Cycles, wire `glTF Material Output` -> `Occlusion`, and export `.glb` with `export_tangents=True` (MikkTSpace) and **`export_image_format='PNG'`** (lossless — NEVER lossy WebP `VP8 ` on tangent normals or ORM scalar maps!).

## 3. Five-Stage Production Pipeline

Consult [bpy-lighting-patterns.md](./references/bpy-lighting-patterns.md) and [hard-surface-and-baking.md](./references/hard-surface-and-baking.md):

1. **Clean Scene, Real-World Scale & AgX Color:**
   - Clear default objects; model in meters (`1 Blender Unit = 1m`).
   - Set `scene.view_settings.view_transform = 'AgX'` and `look = 'AgX - Medium High Contrast'` immediately.
2. **Tier 1 Ingestion or Tier 2 Hard-Surface Engineering:**
   - Build or import hero geometry, run the `BVHTree` collision check, and verify clean smooth shading + weighted normals.
3. **Cycles 2K Texture Baking (for WebGL `.glb` Delivery):**
   - Bake 2K Albedo (via `EMIT` pass so metals never bake black), `AO`, `NORMAL` (`TANGENT`, `+X +Y +Z`), `Metallic`, and `Roughness`, pack into `.glb` with `export_tangents=True`.
4. **Sculpted Lighting & World HDRI (for Raytraced Renders):**
   - Load a Poly Haven `.hdr`/`.exr` into the World shader (with a light-path background switch so dark backdrops keep rich HDR reflections) + warm key / cool rim studio softboxes.
5. **Cinema Camera, Fast Preview & Critique Loop:**
   - Use realistic cinema lenses (`35mm` wide, `50mm` natural, `85mm` hero compression) with physical DOF tracked to an Empty target and `AUTO_CLAMPED` Bezier keyframes.
   - Render a fast preview (`640×360`, 16 samples Cycles or `BLENDER_EEVEE_NEXT`) and visually inspect before committing to full-res renders or WebGL integration.

## 4. Blender 4.2–4.5 API Compatibility Quick Guardrails

- **EEVEE Engine Enum:** Use `'BLENDER_EEVEE_NEXT'` (Blender 4.2+ removed `'BLENDER_EEVEE'`).
- **Principled BSDF v4 Sockets:** Use `'Coat Weight'`, `'Specular IOR Level'`, `'Transmission Weight'`, `'Subsurface Weight'`, `'Emission Color'`, `'Emission Strength'` (legacy 3.x names throw `KeyError`).
- **Auto-Smooth Removed (4.1+):** Never access `mesh.use_auto_smooth` — use `bpy.ops.object.shade_smooth()` + `WEIGHTED_NORMAL` (`keep_sharp=True`) or mark sharp edges explicitly.
- **Edge Creases (4.0+):** Never access `bmesh.edges.layers.crease` — write to `mesh.attributes['crease_edge']`.
