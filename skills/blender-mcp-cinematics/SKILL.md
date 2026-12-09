---
name: blender-mcp-cinematics
description: >-
  Orchestrates Blender 4.2+ via Blender MCP or headless Python (bpy) scripts to
  build raytraced 3D scenes, studio product turntables, architectural shots,
  and clay-render pre-visualization passes for AI video pipelines. Use whenever
  the user wants photorealistic Cycles/EEVEE 3D renders, clean non-destructive
  modifiers, or automated Blender asset optimization/GLB export.
---

# Blender MCP & Headless `bpy` Cinematics

Drive Blender programmatically as a deterministic raytracing studio instead of fighting manual UI clicks or messy generative mesh topology.

## 1. Execution Modes

- **Live Blender MCP Mode** (e.g., `ahujasid/blender-mcp`): Send structured `bpy` operations to an active Blender session, pull Poly Haven HDRIs/PBR textures, and capture live viewport renders for immediate visual critique.
- **Headless CLI Mode:** Execute clean, reproducible Python build scripts via:
  ```bash
  blender --background --python build_scene.py
  ```

## 2. Five-Stage Production Pipeline

Consult [bpy-lighting-patterns.md](./references/bpy-lighting-patterns.md) for reusable `bpy` configurations:

1. **Clean Scene & Real-World Scale:**
   - Clear default cube/light/camera; work in meters (`1 Blender Unit = 1m`) so depth-of-field, lighting falloff, and volumetric scatter behave physically.
   - Set color management immediately: `view_transform = 'AgX'` and `look = 'AgX - Medium High Contrast'` (Blender 4.2+).
2. **Gray-Box & Asset Ingestion:**
   - Block out architecture/stage with clean procedural meshes + non-destructive **Bevel** modifiers (real-world objects never have razor-sharp 90° edges; even a `0.003m` bevel catches specular highlights dramatically).
   - Import detailed hero assets (`.glb`, `.fbx`, `.obj`, CAD) rather than hand-coding complex organic geometry; apply smooth shading + auto-normal weighting.
3. **PBR Materials & Sculpted Lighting:**
   - Load an HDRI into the World shader (Poly Haven) + directional/area studio softboxes (warm key + cool rim) + subtle bounded volumetric fog cube for atmospheric depth.
   - Use Principled BSDF with roughness maps, subtle bump/normal detail, and coat/transmission where appropriate.
4. **Cinematic Camera & Keyframe Choreography:**
   - Set realistic cinema focal lengths (`35mm` environment wide, `50mm` natural, `85mm` hero product compression).
   - Enable physical **Depth of Field** focused on an Empty target tracking the hero subject.
   - Keyframe smooth Bezier interpolation curves (`handle_left_type = 'AUTO_CLAMPED'`).
5. **Viewport Critique Loop & Output:**
   - Render a fast low-sample preview (`640x360`, 16 samples or EEVEE) first and inspect the image directly to verify composition, grounding, and exposure before committing to a full-resolution Cycles render.
   - **Bonus Hybrid Track:** Export a clean fast clay/depth pass from Blender and feed it into AI video generators (Kling / Veo / Seedance) for stylized renders with 100% locked camera geometry, or export an optimized `.glb` directly into `realtime-3d-webgl` / `scroll-flipbook-3d`.
