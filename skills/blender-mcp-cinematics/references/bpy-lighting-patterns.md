# Blender 4.2+ `bpy` Cinematics & AgX Lighting Patterns

Clean, copy-paste Python (`bpy`) utilities for Blender MCP or `blender --background --python`.

## 1. AgX Color Management + GPU Cycles Setup

```python
import bpy

def configure_cycles_studio(res_x=1920, res_y=1080, samples=64, preview=False):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = 16 if preview else samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640 if preview else res_x
    scene.render.resolution_y = 360 if preview else res_y
    scene.render.resolution_percentage = 100

    # Filmic / AgX prevents blown-out plastic highlights
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.0
```

## 2. Three-Point Studio Softbox Rig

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

## 3. Cinema Camera with Empty Focus Target & Bevel Polish

```python
import bpy

def add_bevel_polish(obj, width=0.004, segments=3):
    mod = obj.modifiers.new(name="StudioBevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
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
