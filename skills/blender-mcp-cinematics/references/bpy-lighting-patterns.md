# Blender 4.2–4.5 `bpy` Cinematics, EEVEE Next & AgX Lighting Patterns

Clean, copy-paste Python (`bpy`) utilities compatible with Blender 4.2–4.5 for Blender MCP or `blender --background --python`.

---

## 1. AgX Color Management + GPU Cycles (with Safe CPU Fallback)

Headless containers and machines without CUDA/OptiX will throw or silently hang if GPU setup is assumed blindly. Always detect available Cycles devices cleanly:

```python
import bpy


def configure_cycles_studio(res_x=1920, res_y=1080, samples=64, preview=False):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'

    # Auto-detect GPU backend; fall back safely to CPU in headless environments
    prefs = bpy.context.preferences.addons['cycles'].preferences
    device_selected = False
    for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpu_devices = [d for d in prefs.devices if d.type == backend]
            if gpu_devices:
                for d in prefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = 'GPU'
                device_selected = True
                break
        except Exception:
            continue

    if not device_selected:
        scene.cycles.device = 'CPU'

    scene.cycles.samples = 16 if preview else samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640 if preview else res_x
    scene.render.resolution_y = 360 if preview else res_y
    scene.render.resolution_percentage = 100

    # AgX prevents clipped, plastic highlights
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.0
```

---

## 2. Blender 4.2–4.5 EEVEE Next (`BLENDER_EEVEE_NEXT`) Fast Preview Setup

Blender 4.2 replaced `'BLENDER_EEVEE'` with `'BLENDER_EEVEE_NEXT'`. Use this version-safe helper for rapid look-dev previews:

```python
def configure_eevee_next_preview(res_x=1280, res_y=720, samples=32):
    scene = bpy.context.scene
    engine_items = {
        item.identifier
        for item in scene.render.bl_rna.properties['engine'].enum_items
    }
    scene.render.engine = (
        'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in engine_items else 'BLENDER_EEVEE'
    )
    scene.eevee.taa_render_samples = samples
    if hasattr(scene.eevee, 'use_raytracing'):
        scene.eevee.use_raytracing = True
    if hasattr(scene.eevee, 'use_shadows'):
        scene.eevee.use_shadows = True

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
```

---

## 3. Poly Haven HDRI World Shader (Rich Reflections + Controlled Dark Backdrop)

Uses a `Light Path -> Is Camera Ray` switch so metallic heroes reflect the full dynamic-range HDRI while the camera sees a clean, art-directed dark backdrop (no ugly cropped studio room behind a floating product or spacecraft):

```python
import math
import os
import urllib.request
import bpy


def fetch_polyhaven_hdri(asset_id="studio_small_09", resolution="2k", out_dir="./hdri"):
    """Downloads a CC0 Poly Haven .exr/.hdr environment map if not already cached."""
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{asset_id}_{resolution}.hdr")
    if not os.path.exists(out_path):
        url = f"https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{resolution}/{asset_id}_{resolution}.hdr"
        urllib.request.urlretrieve(url, out_path)
    return os.path.abspath(out_path)


def setup_hdri_world(hdr_path, strength=1.1, rotation_z_deg=0.0, backdrop_rgb=(0.012, 0.014, 0.020)):
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value[2] = math.radians(rotation_z_deg)

    env_tex = nt.nodes.new('ShaderNodeTexEnvironment')
    env_tex.image = bpy.data.images.load(hdr_path, check_existing=True)

    bg_hdri = nt.nodes.new('ShaderNodeBackground')
    bg_hdri.inputs['Strength'].default_value = strength

    bg_cam = nt.nodes.new('ShaderNodeBackground')
    bg_cam.inputs['Color'].default_value = (*backdrop_rgb, 1.0)
    bg_cam.inputs['Strength'].default_value = 1.0

    light_path = nt.nodes.new('ShaderNodeLightPath')
    mix_shader = nt.nodes.new('ShaderNodeMixShader')
    out = nt.nodes.new('ShaderNodeOutputWorld')

    nt.links.new(tex_coord.outputs['Generated'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], env_tex.inputs['Vector'])
    nt.links.new(env_tex.outputs['Color'], bg_hdri.inputs['Color'])
    nt.links.new(light_path.outputs['Is Camera Ray'], mix_shader.inputs['Fac'])
    nt.links.new(bg_hdri.outputs['Background'], mix_shader.inputs[1])
    nt.links.new(bg_cam.outputs['Background'], mix_shader.inputs[2])
    nt.links.new(mix_shader.outputs['Shader'], out.inputs['Surface'])
```

---

## 4. Three-Point Studio Softbox Rig

```python
import math
import bpy


def add_area_light(name, location, rotation_deg, energy, size, color=(1.0, 1.0, 1.0)):
    light_data = bpy.data.lights.new(name=name, type='AREA')
    light_data.energy = energy
    light_data.shape = 'RECTANGLE'
    light_data.size = size[0]
    light_data.size_y = size[1]
    light_data.color = color
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.collection.objects.link(light_obj)
    light_obj.location = location
    light_obj.rotation_euler = tuple(math.radians(a) for a in rotation_deg)
    return light_obj


def build_studio_rig():
    # Warm Key Softbox
    add_area_light("Key_Softbox", (3.2, -3.0, 2.8), (58, 0, 42), 260, (2.2, 1.4), (1.0, 0.94, 0.86))
    # Cool Rim Edge Separator
    add_area_light("Rim_Light", (-2.8, 3.2, 2.2), (65, 0, -140), 180, (1.8, 0.8), (0.65, 0.82, 1.0))
    # Low Subtle Fill
    add_area_light("Fill_Softbox", (-3.5, -1.5, 1.2), (75, 0, -65), 45, (3.0, 2.0), (0.88, 0.92, 1.0))
```

---

## 5. Principled BSDF v4 Socket Helper (Blender 4.0–4.5 Safe)

Legacy Blender 3.x socket names (`'Clearcoat'`, `'Specular'`, `'Subsurface'`, `'Transmission'`, `'Emission'`) raise `KeyError` in Blender 4.2–4.5. Always use the v4 names:

```python
def create_pbr_v4_material(
    name,
    base_color=(0.18, 0.20, 0.24, 1.0),
    metallic=0.85,
    roughness=0.32,
    coat_weight=0.0,
    coat_roughness=0.1,
    specular_ior_level=0.5,
    transmission_weight=0.0,
    emission_color=(0.0, 0.0, 0.0, 1.0),
    emission_strength=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs['Base Color'].default_value = base_color
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Specular IOR Level'].default_value = specular_ior_level
    bsdf.inputs['Coat Weight'].default_value = coat_weight
    bsdf.inputs['Coat Roughness'].default_value = coat_roughness
    bsdf.inputs['Transmission Weight'].default_value = transmission_weight
    bsdf.inputs['Emission Color'].default_value = emission_color
    bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat
```

---

## 6. Cinema Camera with Empty Focus Target & Bevel/WeightedNormal Polish

```python
def add_bevel_and_weighted_normal(obj, width=0.004, segments=2, angle_deg=30.0):
    """Blender 4.2-4.5 safe hard-surface shading (no deprecated mesh.use_auto_smooth)."""
    bev = obj.modifiers.new(name="StudioBevel", type='BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(angle_deg)
    bev.clamp_overlap = True

    wn = obj.modifiers.new(name="WeightedNormal", type='WEIGHTED_NORMAL')
    wn.keep_sharp = True

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


def create_cinema_camera(location=(0, -4.5, 1.3), target=(0, 0, 0.7), lens=85.0, fstop=2.8):
    focus_empty = bpy.data.objects.new("CamFocusTarget", None)
    focus_empty.location = target
    bpy.context.collection.objects.link(focus_empty)

    cam_data = bpy.data.cameras.new("CinemaCam")
    cam_data.lens = lens
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = focus_empty
    cam_data.dof.aperture_fstop = fstop

    cam_obj = bpy.data.objects.new("CinemaCam", cam_data)
    cam_obj.location = location
    bpy.context.collection.objects.link(cam_obj)

    track = cam_obj.constraints.new(type='TRACK_TO')
    track.target = focus_empty
    track.track_axis = 'TRACK_NEGATIVE_Z'
    track.up_axis = 'UP_Y'

    bpy.context.scene.camera = cam_obj
    return cam_obj, focus_empty
```
