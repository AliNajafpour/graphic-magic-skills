# Gaussian Splat Camera Physics & Spatial Anchors

## 1. Handheld "Phone Walkthrough" Camera Rig

Blend a clean `CatmullRomCurve3` path with subtle organic walking cadence and micro-shake so flythroughs feel filmed in real life:

```js
import * as THREE from 'three';

export function updateHandheldCamera(camera, spline, progress, elapsedSeconds, opts = {}) {
  const {
    walkFreq = 1.85,     // steps per second
    bobAmp = 0.035,      // subtle vertical step bounce (meters)
    swayAmp = 0.018,     // gentle horizontal sway
    rollAmp = 0.008,     // radians of micro-roll
    lookAhead = 0.04,    // normalized spline look-ahead
  } = opts;

  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const pos = spline.getPointAt(p);
  const target = spline.getPointAt(Math.min(1, p + lookAhead));

  // Layered organic step bob + handheld micro-jitter
  const phase = elapsedSeconds * Math.PI * 2 * walkFreq;
  const bobY = Math.abs(Math.sin(phase)) * bobAmp;
  const swayX = Math.sin(phase * 0.5) * swayAmp;
  const microX = Math.sin(elapsedSeconds * 5.3) * 0.004;
  const microY = Math.cos(elapsedSeconds * 4.7) * 0.004;

  camera.position.set(pos.x + swayX + microX, pos.y + bobY + microY, pos.z);
  camera.lookAt(target);
  camera.rotation.z += Math.sin(phase * 0.5) * rollAmp;
}
```

## 2. Projecting World `[x, y, z]` Anchors to Crisp HTML Motion Overlays

Keep AR labels razor-sharp by projecting 3D coordinates to 2D screen space (`transform: translate3d`) instead of blurry low-res canvas text:

```js
const _v = new THREE.Vector3();

export function syncSpatialLabel(el, worldPos, camera, width, height) {
  _v.copy(worldPos).project(camera);
  const visible = _v.z >= -1 && _v.z <= 1;
  el.style.opacity = visible ? '1' : '0';
  if (!visible) return;
  const x = (_v.x * 0.5 + 0.5) * width;
  const y = (-_v.y * 0.5 + 0.5) * height;
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
}
```

## 3. Splat-Safety Checklist
- **Avoid Boundary Floaters:** Keep spline waypoints at least 0.5m inside the well-reconstructed interior volume.
- **Coordinate Flip:** Many `.ply` splats use OpenCV `+Y down`; verify upright orientation in Frame 0 before authoring labels.
- **Depth-Consistent Occlusion:** If mixing `.glb` foreground props with splats, verify depth buffer sorting and match ambient tint/exposure to the splat lighting.
