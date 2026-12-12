# Sculta WASM CAD & Hybrid Blender Baking Pipeline (Tier 2A)

[`wrong-nebula/sculta`](https://github.com/wrong-nebula/sculta) (`sculta-3d`, ~1.3 MB pure-Rust WASM, zero GPU) evaluates a compact declarative pipe language (`Sculta-Pipe`) into strict watertight manifold solids in **~170 ms**, with automatic pairwise collision linting (`--critique`), LSCM UV unwrapping (`unwrap()`), and instant 4-view studio PNG previews (`--render`).

Use Sculta as **Tier 2A** whenever you need:
- Precision **industrial / mechanical / architectural hardware** (speakers, cameras, watches, enclosures, brackets, dials, gears, monoliths, spacecraft block-outs) without writing 800 lines of fragile `bmesh` Python.
- **Zero-Blender environments** (only Node.js required via `npx -y sculta-3d`).
- **Rapid 200ms visual geometry iteration** + automated `PART_INTERSECTION` collision checking before handing a clean `.glb` to Blender Cycles for 2K PBR baking or to Three.js with triplanar micro-detail shaders.

> **Honest Scope & License Guardrails:**
> - **No image textures / no `TANGENT`s:** Sculta exports flat scalar PBR (`baseColorFactor`, `metallicFactor`, `roughnessFactor`, `emissive`, `transmission`, `ior`) with `images: 0` and no `TANGENT` attributes. **NEVER ship a raw flat-colored Sculta `.glb` as a final photoreal hero** — always finish it via **Path A (Three.js Triplanar PBR)** or **Path B (Hybrid Sculta → Blender Cycles 2K Bake)** below.
> - **Multi-segment bevel limit:** `bevel(edges, w, segs=3)` only produces multi-segment fillets on simple prism/rim edges (`top_rim`, `vertical`); on complex edges it falls back to a 1-segment chamfer. Use `subsurf(levels=2)` or Blender `BEVEL` when smooth organic curvature is required.
> - **GPL-3.0 engine license:** Safe to invoke as a CLI/MCP authoring tool to generate `.glb` assets; do **not** bundle `sculta.wasm` inside MIT/proprietary browser apps.

---

## 1. CLI & MCP Invocation

```bash
# Single-shot build + strict watertight check + collision lint + GLB + 4-view PNG + SVG blueprint
npx -y sculta-3d eval --strict --critique --scene --size 1024 \
  --out public/assets/hero_cad.glb \
  --render qa-cad/hero_quad.png \
  --draw qa-cad/hero_blueprint.svg \
  scripts/hero.sculta

# Load built-in topic specs when using advanced curves/deforms/UVs
npx -y sculta-3d spec --topic curves
npx -y sculta-3d spec --topic uv
npx -y sculta-3d spec --topic deform
```

> **ALWAYS pass `--scene`** for multi-part assemblies (without `--scene`, Sculta exports only the last-modified part).

---

## 2. Verified `Sculta-Pipe` Syntax & Pitfalls (Empirically Tested)

1. **Comments use `#`, NOT `//`** (`//` causes an immediate parse error).
2. **Prefix temporary cutters/helpers with `_`** (`_cut = ...`) so they never pollute `--scene` exports.
3. **Hollow `revolve()` pitfall:** `revolve()` auto-closes profiles at `r = 0`. Passing an open ring like `[(16,0), (16,6), (5,13), (5,0)]` triggers a `--strict` self-intersection! Instead, revolve a **solid** starting and ending at `r = 0` and cut the bore with `cut(cyl(...))` or `cut(cone(...))`:
   ```sculta
   # Safe hollow chamfered nozzle (passes --strict with WT=ok NM=0)
   _outer = revolve([(0, 0.0), (0.44, 0.0), (0.62, 0.18), (0.56, 0.95), (0.68, 1.55), (0, 1.55)], segs=36)
   _bore  = cone(0.28, 0.54, 1.40, segs=36) | move(0, 0, 1.05)
   nozzle = _outer | cut(_bore) | smooth(angle=35, weighted=true) | unwrap(angle=45, margin=0.01)
   ```
4. **Never boolean-`add` disconnected shells into one part** (triggers `lint[WARN|FLOATING_SHELL]`): keep separate left/right/arrayed parts as named parts (`nozzle_l`, `nozzle_r`) and export with `--scene` so Three.js receives clean named nodes (`getObjectByName`).
5. **Run `clearance(part_a, part_b)` and fix `--critique` `PART_INTERSECTION` warnings** before moving to look-dev.
6. **Always chain `| smooth(angle=35, weighted=true) | unwrap(angle=45, margin=0.01)`** on hero parts and pass `double_sided=false` inside `mat(...)`.

---

## 3. Two Mandatory Look-Dev Finishing Paths

### Path A — Fast Zero-Blender WebGL Finish (Sculta `.glb` + Three.js Triplanar PBR)
Ideal for industrial hardware, enclosures, architectural monoliths, or environments without Blender:
1. Build, lint (`--critique`), visually verify via `--render quad.png`, and export `hero_cad.glb` with `smooth(weighted=true)` + `unwrap()` + calibrated scalar `mat(...)` properties (`metallic`, `roughness`, `transmission`, `ior`, `emissive`).
2. In `realtime-3d-webgl`, load `hero_cad.glb` with `GLTFLoader` and inject **object-space triplanar micro-roughness & normal breakup** (`injectTriplanarMicroDetail` in `realtime-3d-webgl/references/cinematic-shaders.md`) onto metallic/ceramic materials so closeups show brushed grain and milled micro-detail instead of flat CAD shading.

### Path B — Hybrid Sculta → Blender Cycles 2K PBR Bake (Studio Best-of-Both-Worlds)
Eliminates 500–800 lines of brittle `bmesh` modeling Python while preserving Cycles-baked 2K AO, curvature edge-wear, tangent normals, hull decals, and MikkTSpace tangents:

```python
# scripts/bake_sculta_glb.py — Run via:
# blender --background --python scripts/bake_sculta_glb.py -- --in hero_cad.glb --out public/assets/hero_baked.glb
import argparse
import os
import sys
import bpy

# Import baking helpers from hard-surface-and-baking.md (bake_pbr_2k_atlas, build_baked_export_material, etc.)
def import_sculta_glb(filepath):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(filepath))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for obj in meshes:
        bpy.context.view_layer.objects.active = obj
        # Optional: refine hard chamfers or add weighted normals if needed
        bpy.ops.object.shade_smooth()
        for mat in obj.data.materials:
            if mat:
                mat.use_backface_culling = True  # ensures doubleSided: false in glTF
    return meshes
```

1. **Iterate geometry in Sculta** (`~170 ms` per edit) until `--strict`, `--critique`, and `--render quad.png` show zero intersections and crisp proportions.
2. **Import `hero_cad.glb` into headless Blender 4.2–4.5** using `bpy.ops.import_scene.gltf(...)` (Sculta already gave you clean watertight geometry + LSCM UVs!).
3. **Bake 2K lossless PNG PBR atlases** (Cycles `AO`, `Pointiness` edge-wear, procedural hull stencils/decals, `NORMAL` tangent map) and export final `.glb` with `export_tangents=True` and `export_image_format='PNG'` per [hard-surface-and-baking.md](./hard-surface-and-baking.md).
