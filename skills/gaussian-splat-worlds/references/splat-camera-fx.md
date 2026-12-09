# Gaussian Splat Setup, Bounds Clamping, Fog Grading & Spatial Anchors

Production-ready patterns for `@sparkjsdev/spark` + Three.js spatial worlds.

## 1. Runnable `@sparkjsdev/spark` + Three.js Scene Bootstrap

Install dependencies (`npm install three @sparkjsdev/spark`) and mount a tone-mapped, DPR-capped splat stage with clean teardown:

```ts
import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

export interface SplatStageOptions {
  container: HTMLElement;
  splatUrl: string;           // Prefer .spz (compressed) or .ply
  horizonHex?: number;        // Sampled from splat horizon for seamless fog/clear color
  fogDensity?: number;        // Subtle atmospheric depth (e.g. 0.012–0.035)
  exposure?: number;          // ACESFilmic exposure (typically 0.95–1.15)
  flipOpenCV?: boolean;       // Set true if capture is COLMAP/OpenCV +Y down
  hasForegroundGlb?: boolean; // Enable MSAA only when hard-edge GLBs share the frame
}

export async function createSplatStage(opts: SplatStageOptions) {
  const {
    container,
    splatUrl,
    horizonHex = 0x11151c,
    fogDensity = 0.018,
    exposure = 1.02,
    flipOpenCV = false,
    hasForegroundGlb = false,
  } = opts;

  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const renderer = new THREE.WebGLRenderer({
    antialias: hasForegroundGlb, // Pure splats are analytically antialiased; skip MSAA to save VRAM
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(horizonHex);
  scene.fog = new THREE.FogExp2(horizonHex, fogDensity);

  const camera = new THREE.PerspectiveCamera(
    52,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.08,
    180
  );
  camera.position.set(0, 1.55, 3.5);

  // Explicit SparkRenderer enables predictable sorting & LoD budget management
  const spark = new SparkRenderer({ renderer });
  scene.add(spark);

  const splat = new SplatMesh({ url: splatUrl });
  if (flipOpenCV) {
    splat.rotation.x = Math.PI;
  }
  scene.add(splat);

  // Wait until splat headers & initial Gaussians are ready before lifting the curtain
  await splat.initialized;

  const onResize = () => {
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  function dispose() {
    window.removeEventListener('resize', onResize);
    splat.dispose();
    scene.remove(splat);
    scene.remove(spark);
    renderer.dispose();
    renderer.domElement.remove();
  }

  return { renderer, scene, camera, spark, splat, dispose };
}
```

## 2. Handheld "Phone Walkthrough" Camera Rig

Blend a clean `CatmullRomCurve3` path with subtle organic walking cadence and micro-shake so flythroughs feel filmed in real life:

```ts
import * as THREE from 'three';

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();

export function updateHandheldCamera(
  camera: THREE.PerspectiveCamera,
  spline: THREE.CatmullRomCurve3,
  progress: number,
  elapsedSeconds: number,
  opts: {
    walkFreq?: number;
    bobAmp?: number;
    swayAmp?: number;
    rollAmp?: number;
    lookAhead?: number;
    bounds?: THREE.Box3;
    collider?: THREE.Object3D;
  } = {}
) {
  const {
    walkFreq = 1.85,  // steps per second
    bobAmp = 0.032,   // subtle vertical step bounce (meters)
    swayAmp = 0.016,  // gentle horizontal sway
    rollAmp = 0.007,  // radians of micro-roll
    lookAhead = 0.04, // normalized spline look-ahead
  } = opts;

  const p = THREE.MathUtils.clamp(progress, 0, 1);
  spline.getPointAt(p, _pos);
  spline.getPointAt(Math.min(1, p + lookAhead), _target);

  // Layered organic step bob + handheld micro-jitter
  const phase = elapsedSeconds * Math.PI * 2 * walkFreq;
  const bobY = Math.abs(Math.sin(phase)) * bobAmp;
  const swayX = Math.sin(phase * 0.5) * swayAmp;
  const microX = Math.sin(elapsedSeconds * 5.3) * 0.0035;
  const microY = Math.cos(elapsedSeconds * 4.7) * 0.0035;

  _pos.set(_pos.x + swayX + microX, _pos.y + bobY + microY, _pos.z);

  if (opts.bounds) {
    clampToNavigableBounds(_pos, opts.bounds, { wallInset: 0.55, collider: opts.collider, fallbackTarget: _target });
  }

  camera.position.copy(_pos);
  camera.lookAt(_target);
  camera.rotation.z += Math.sin(phase * 0.5) * rollAmp;
}
```

## 3. Navigable-Bounds & Frustum Floater Clamping Math

Never allow camera rails, handheld sway, or interactive drag-orbit offsets to enter boundary floaters or clip through reconstructed walls. Use soft-margin AABB clamping + optional collider raycast pushback + pitch limits:

```ts
const _clamped = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _ray = new THREE.Raycaster();

export interface BoundsClampOptions {
  wallInset?: number;              // Keep camera >= 0.5m inside scanned volume
  nearClearance?: number;          // Minimum distance to collider surface (prevents near-plane floater pop-in)
  collider?: THREE.Object3D;       // Optional World Labs Marble collider mesh
  fallbackTarget?: THREE.Vector3;  // Safe interior anchor for raycast wall pushback
}

/**
 * Clamps a candidate camera position inside the well-reconstructed interior volume
 * and pushes it back from any collider obstacle so splat floaters never fill the near plane.
 */
export function clampToNavigableBounds(
  position: THREE.Vector3,
  safeBox: THREE.Box3,
  opts: BoundsClampOptions = {}
): THREE.Vector3 {
  const inset = opts.wallInset ?? 0.55;
  const clearance = opts.nearClearance ?? 0.45;

  // 1) Clamp inside inset safe interior volume
  const minX = safeBox.min.x + inset;
  const maxX = Math.max(minX, safeBox.max.x - inset);
  const minY = safeBox.min.y + 0.35; // Keep lens above floor noise
  const maxY = Math.max(minY, safeBox.max.y - inset);
  const minZ = safeBox.min.z + inset;
  const maxZ = Math.max(minZ, safeBox.max.z - inset);

  position.x = THREE.MathUtils.clamp(position.x, minX, maxX);
  position.y = THREE.MathUtils.clamp(position.y, minY, maxY);
  position.z = THREE.MathUtils.clamp(position.z, minZ, maxZ);

  // 2) Optional collider raycast: ensure clear line from safe interior anchor -> camera
  if (opts.collider && opts.fallbackTarget) {
    _dir.subVectors(position, opts.fallbackTarget);
    const dist = _dir.length();
    if (dist > 0.001) {
      _ray.set(opts.fallbackTarget, _dir.divideScalar(dist));
      _ray.near = 0.05;
      _ray.far = dist + clearance;
      const hits = _ray.intersectObject(opts.collider, true);
      if (hits.length > 0 && hits[0].distance - clearance < dist) {
        const safeDist = Math.max(0.2, hits[0].distance - clearance);
        _clamped.copy(opts.fallbackTarget).addScaledVector(_ray.ray.direction, safeDist);
        position.copy(_clamped);
      }
    }
  }
  return position;
}

/** Clamp interactive look/orbit Euler angles so users never stare into un-reconstructed voids. */
export function clampLookAngles(yaw: number, pitch: number, maxYaw = 0.65, maxPitch = 0.48) {
  return {
    yaw: THREE.MathUtils.clamp(yaw, -maxYaw, maxYaw),
    pitch: THREE.MathUtils.clamp(pitch, -maxPitch, maxPitch),
  };
}
```

## 4. Splat-Matched Exponential Fog & ACES Color Grading Harmony

Match `THREE.FogExp2`, scene clear color, ACES tone-mapping exposure, and subtle atmospheric grading so hybrid `.glb` props, dust/snow particles, and distant splat edges blend seamlessly into one unified optical space:

```ts
export interface AtmospherePreset {
  fogHex: number;
  fogDensity: number;
  exposure: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  cssFilter: string; // Subtle unified optical finish on the canvas wrapper
}

export const SPLAT_MOODS: Record<'overcast' | 'goldenHour' | 'blueDusk', AtmospherePreset> = {
  overcast: {
    fogHex: 0x1b2129,
    fogDensity: 0.016,
    exposure: 1.0,
    hemiSkyHex: 0xc8d6e5,
    hemiGroundHex: 0x2f3542,
    hemiIntensity: 0.85,
    cssFilter: 'contrast(1.03) saturate(0.98)',
  },
  goldenHour: {
    fogHex: 0x2a1f19,
    fogDensity: 0.02,
    exposure: 1.08,
    hemiSkyHex: 0xffd2a1,
    hemiGroundHex: 0x3b2c26,
    hemiIntensity: 1.05,
    cssFilter: 'contrast(1.05) saturate(1.08)',
  },
  blueDusk: {
    fogHex: 0x0c1320,
    fogDensity: 0.028,
    exposure: 0.88,
    hemiSkyHex: 0x6ea0d8,
    hemiGroundHex: 0x121824,
    hemiIntensity: 0.65,
    cssFilter: 'contrast(1.06) saturate(0.94)',
  },
};

const _cA = new THREE.Color();
const _cB = new THREE.Color();

/** Smoothly blend fog, ACES exposure, and hybrid-mesh hemisphere light between two moods (t in 0..1). */
export function applySplatAtmosphereBlend(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  hemiLight: THREE.HemisphereLight | null,
  from: AtmospherePreset,
  to: AtmospherePreset,
  t: number
) {
  const k = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(t, 0, 1), 0, 1);
  _cA.setHex(from.fogHex).lerp(_cB.setHex(to.fogHex), k);

  if (scene.background instanceof THREE.Color) scene.background.copy(_cA);
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(_cA);
    scene.fog.density = THREE.MathUtils.lerp(from.fogDensity, to.fogDensity, k);
  }
  renderer.toneMappingExposure = THREE.MathUtils.lerp(from.exposure, to.exposure, k);

  if (hemiLight) {
    hemiLight.color.setHex(from.hemiSkyHex).lerp(_cB.setHex(to.hemiSkyHex), k);
    hemiLight.groundColor.setHex(from.hemiGroundHex).lerp(_cB.setHex(to.hemiGroundHex), k);
    hemiLight.intensity = THREE.MathUtils.lerp(from.hemiIntensity, to.hemiIntensity, k);
  }
}
```

## 5. Crisp HTML Spatial-Anchor Occlusion & Depth Scaling

Keep AR callouts razor-sharp by projecting world `[x, y, z]` anchors directly onto cached HTML refs at 60fps (zero React re-renders), with **distance scaling**, **edge margin fade**, and **optional collider-mesh raycast occlusion with anti-flicker hysteresis**:

```ts
export interface SpatialAnchor {
  id: string;
  el: HTMLElement;
  worldPos: THREE.Vector3;
  minDist?: number;      // Closer than this starts gently fading (default 1.0m)
  maxDist?: number;      // Farther than this fades out completely (default 18m)
  refDist?: number;      // Distance at which scale === 1.0 (default 5.5m)
  _visSmooth?: number;   // Internal damped visibility [0..1] to prevent raycast flicker
}

const _proj = new THREE.Vector3();
const _toAnchor = new THREE.Vector3();
const _occRay = new THREE.Raycaster();

export function syncSpatialAnchors(
  anchors: SpatialAnchor[],
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  dt: number,
  collider?: THREE.Object3D
) {
  const edgePad = 36;
  const smoothFactor = 1 - Math.exp(-14 * Math.min(dt, 0.05));

  for (const a of anchors) {
    const minDist = a.minDist ?? 1.0;
    const maxDist = a.maxDist ?? 18.0;
    const refDist = a.refDist ?? 5.5;

    _proj.copy(a.worldPos).project(camera);
    const inFrustum = _proj.z >= -1 && _proj.z <= 1 && Math.abs(_proj.x) <= 1.05 && Math.abs(_proj.y) <= 1.05;

    let targetOpacity = 0;
    const dist = camera.position.distanceTo(a.worldPos);

    if (inFrustum && dist > minDist * 0.6 && dist < maxDist) {
      // Distance fade near clipping & far horizon
      const nearFade = THREE.MathUtils.smoothstep(dist, minDist * 0.6, minDist * 1.25);
      const farFade = 1 - THREE.MathUtils.smoothstep(dist, maxDist * 0.72, maxDist);
      let occluded = false;

      // Optional raycast occlusion against low-poly collider mesh
      if (collider) {
        _toAnchor.subVectors(a.worldPos, camera.position).divideScalar(Math.max(0.0001, dist));
        _occRay.set(camera.position, _toAnchor);
        _occRay.near = 0.1;
        _occRay.far = Math.max(0.15, dist - 0.12); // Small bias so surface-mounted pins don't self-occlude
        occluded = _occRay.intersectObject(collider, true).length > 0;
      }

      targetOpacity = occluded ? 0 : nearFade * farFade;
    }

    // Hysteresis damping removes 1-frame pop/flicker on grazing edges
    a._visSmooth = (a._visSmooth ?? 0) + (targetOpacity - (a._visSmooth ?? 0)) * smoothFactor;
    const vis = a._visSmooth;

    if (vis < 0.015) {
      a.el.style.opacity = '0';
      a.el.style.pointerEvents = 'none';
      continue;
    }

    const sx = THREE.MathUtils.clamp((_proj.x * 0.5 + 0.5) * width, edgePad, width - edgePad);
    const sy = THREE.MathUtils.clamp((-_proj.y * 0.5 + 0.5) * height, edgePad, height - edgePad);

    // Subtle perceptual perspective scaling clamped so text stays legible at all depths
    const depthScale = THREE.MathUtils.clamp(refDist / Math.max(1.5, dist), 0.76, 1.18);

    a.el.style.opacity = vis.toFixed(3);
    a.el.style.pointerEvents = vis > 0.65 ? 'auto' : 'none';
    a.el.style.zIndex = String(Math.max(1, Math.round(1000 - dist * 10)));
    a.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${depthScale.toFixed(3)})`;
  }
}
```

## 6. Splat-Safety & Deterministic QA Checklist

- **Deterministic QA Hook:** Always expose `window.renderAt = (progress) => { updateHandheldCamera(camera, spline, progress, progress * durationSec, { bounds, collider }); syncSpatialAnchors(anchors, camera, w, h, 0.1, collider); renderer.render(scene, camera); };` so `visual-qa-loop` can scrub exact checkpoints (`0, 0.25, 0.5, 0.75, 1.0`).
- **Avoid Boundary Floaters:** Keep spline waypoints and `safeBox` at least `0.5m` inside the well-reconstructed interior volume.
- **Coordinate Flip:** Verify upright orientation (`flipOpenCV`) in Frame 0 before placing labels or colliders.
- **Format Budget:** Convert raw `.ply` captures to `.spz` whenever possible (`~10x` smaller download, faster browser startup) and dispose `SplatMesh` + `WebGLRenderer` on route unmount.
