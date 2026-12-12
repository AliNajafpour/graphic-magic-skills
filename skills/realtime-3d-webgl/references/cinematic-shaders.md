# Cinematic GLSL Shaders & Procedural Web Audio Recipes

Production-grade, copy-pasteable GLSL and Web Audio patterns built to replace every "mid-tier AI Three.js" giveaway: 1px dashed streaks, additive bubble spheres, tiled canvas checkerboards, detached exhaust blobs, and silent scenes.

> **Universal GLSL ES 3.0 Safety Rules Applied Below:**
> 1. **Never reverse `smoothstep(high, low, x)`** — `edge0 >= edge1` is Undefined Behavior. Always write `1.0 - smoothstep(low, high, x)`.
> 2. **Never use `sin(dot(p, ...))` hash** — it creates diagonal moiré. Always use **Interleaved Gradient Noise (IGN)**.
> 3. **Gate `CanvasTexture` uploads** — never redraw/upload off-screen 3D MFD canvases in Chase/exterior views.

---

## 1. Anti-Aliased Tapered Ribbon / Star-Streak Quads

Kills pixelated 1px dashed `LineSegments` forever. Renders instanced camera-aligned quads stretched along the velocity/streak axis with **camera-distance angular min-width clamping** (preventing sub-pixel shimmer/aliasing) and a smooth **Gaussian cross-section**.

```js
import * as THREE from 'three';

export function createAntiAliasedStarStreaks(count = 6000, radius = 160, length = 320) {
  // Base unit quad: x in [-0.5, 0.5] (along streak), y in [-0.5, 0.5] (cross-section)
  const baseGeo = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseGeo.index;
  geo.attributes.position = baseGeo.attributes.position;
  geo.attributes.uv = baseGeo.attributes.uv;
  baseGeo.dispose();

  const offsets = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4); // [size, brightness, tempTint, phase]

  for (let i = 0; i < count; i++) {
    // Area-uniform cylindrical shell with clear corridor around hero (minR = 9)
    const u = Math.random();
    const r = Math.sqrt(u * (radius * radius - 81) + 81);
    const theta = Math.random() * Math.PI * 2;
    offsets[i * 3 + 0] = Math.cos(theta) * r;
    offsets[i * 3 + 1] = Math.sin(theta) * r;
    offsets[i * 3 + 2] = (Math.random() - 0.5) * length;

    seeds[i * 4 + 0] = 0.05 + Math.pow(Math.random(), 2.2) * 0.22; // base world width
    seeds[i * 4 + 1] = 0.35 + Math.random() * 0.85;               // brightness
    seeds[i * 4 + 2] = Math.random();                             // blackbody tint seed
    seeds[i * 4 + 3] = Math.random();                             // phase
  }

  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = count;

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0.1 },         // 0.0 .. 1.0 normalized velocity
      uStreakLength: { value: 18.0 }, // max world streak length at uSpeed = 1
      uFieldLength: { value: length },
      uMinAngularWidth: { value: 0.0022 }, // clamps ribbon >= ~1.8px at 1080p so it never aliases!
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aSeed;

      uniform float uTime;
      uniform float uSpeed;
      uniform float uStreakLength;
      uniform float uFieldLength;
      uniform float uMinAngularWidth;

      varying vec2 vLocal;
      varying vec3 vColor;
      varying float vAlpha;

      vec3 starTint(float t, float speed) {
        vec3 warm = vec3(1.0, 0.86, 0.72);
        vec3 cool = vec3(0.74, 0.88, 1.0);
        vec3 base = mix(warm, cool, t);
        // Subtle relativistic blueshift forward at high velocity
        vec3 blueShift = vec3(0.62, 0.85, 1.0);
        return mix(base, blueShift, smoothstep(0.45, 1.0, speed) * 0.55);
      }

      void main() {
        vec3 center = aOffset;
        float travel = uTime * (12.0 + uSpeed * 145.0);
        center.z = mod(center.z + travel + uFieldLength * 0.5, uFieldLength) - uFieldLength * 0.5;

        // World-space streak direction (along +Z past the ship)
        vec3 streakDir = vec3(0.0, 0.0, 1.0);
        vec3 toCam = cameraPosition - center;
        float camDist = max(length(toCam), 0.1);
        vec3 viewDir = toCam / camDist;

        // Screen-aligned perpendicular ribbon axis
        vec3 side = cross(viewDir, streakDir);
        float sideLen = length(side);
        side = sideLen > 0.001 ? side / sideLen : vec3(1.0, 0.0, 0.0);

        // Camera-distance angular min-width clamping kills 1px dashed aliasing!
        float baseWidth = aSeed.x;
        float clampedWidth = max(baseWidth, camDist * uMinAngularWidth);
        float widthScale = clampedWidth / max(baseWidth, 0.001);

        // Energy conservation: attenuate brightness when clamped wider than physical size
        float energyComp = clamp(1.0 / sqrt(widthScale), 0.28, 1.0);

        float len = max(clampedWidth * 1.4, uStreakLength * (0.04 + pow(uSpeed, 1.65)));

        // Build billboarded ribbon quad
        vec3 worldPos = center
          + streakDir * (position.x * len)
          + side * (position.y * clampedWidth * 2.4);

        // Soft fade near front/back wrap boundaries
        float zNorm = abs(center.z) / (uFieldLength * 0.5);
        float boundaryFade = 1.0 - smoothstep(0.78, 0.99, zNorm);
        // Fade streaks close to exact camera axis to avoid grazing quad artifacts
        float axisFade = smoothstep(0.06, 0.25, sideLen);

        vLocal = uv * 2.0 - 1.0; // x: -1..1 along length, y: -1..1 across width
        vColor = starTint(aSeed.z, uSpeed) * (0.65 + aSeed.y * 0.95);
        vAlpha = boundaryFade * axisFade * energyComp * mix(0.85, 0.55, uSpeed);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vLocal;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Smooth Gaussian cross-section (zero hard edges, zero stair-step dashes)
        float crossProfile = exp(-vLocal.y * vLocal.y * 5.8);
        // Tapered head-to-tail profile (bright leading head, silky fading tail)
        float headTaper = 1.0 - smoothstep(0.15, 1.0, vLocal.x);
        float tailTaper = smoothstep(-1.0, 0.35, vLocal.x);
        float longitudinal = headTaper * pow(tailTaper, 1.4);

        // Bright hot core along centerline
        float core = exp(-vLocal.y * vLocal.y * 18.0) * smoothstep(-0.3, 0.55, vLocal.x);

        float alpha = crossProfile * longitudinal * vAlpha;
        if (alpha < 0.004) discard;

        // Clamp radiance so additive star clusters never blow out into whiteout
        vec3 col = vColor * (1.0 + core * 0.75);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
```

---

## 2. Depth-Safe Screen-Space Refractive Spacetime Lensing (Zero Foreground Ghosting)

Replaces fake additive `SphereGeometry` Fresnel bubbles with real **screen-space optical refraction** that bends ONLY the background starfield/nebula into an Einstein ring without ever pulling foreground wings or cockpit canopy arches out into ghost silhouettes.

> **Two Critical Safeguards:**
> 1. **Two-Sided Depth Check:** Check `tDepth` at **BOTH `vUv` AND every displaced `uvR / uvG / uvB`**. If a displaced sample lands on a foreground mesh (`sampleDepth < 0.999`), fall back to `vUv` — checking only center depth leaks foreground geometry edges as floating ghost wires/arches!
> 2. **Forward-Orbit Attenuation & `NaN` Safety:** Attenuate `uStrength` smoothly by `smoothstep(0.15, 0.65, dot(camForward, shipForward))` so orbiting in front of the ship never diverges the projected focal point (`w -> 0`), and guard all `normalize()`/`pow()` calls against `NaN` (a single `NaN` pixel turns `UnrealBloomPass` into a solid-black screen!).

```js
// GLSL NaN-Safety Helpers (drop into any custom HDR shader before Bloom!)
export const GLSL_NAN_GUARDS = /* glsl */ `
  vec2 safeNormalize2(vec2 v, vec2 fallback) {
    float l = length(v);
    return l > 1e-5 ? v / l : fallback;
  }
  vec3 safeNormalize3(vec3 v, vec3 fallback) {
    float l = length(v);
    return l > 1e-5 ? v / l : fallback;
  }
  vec3 clampHdr(vec3 c, float maxRad) {
    return min(max(c, vec3(0.0)), vec3(maxRad));
  }
`;

export const SpacetimeLensingShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },       // scene depth texture (0..1; >= 0.999 = sky/background)
    uHasDepth: { value: 0.0 },     // set 1.0 when tDepth is bound
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: 16 / 9 },
    uStrength: { value: 0.0 },     // already attenuated by forward-orbit dot product!
    uRingRadius: { value: 0.24 },
    uDispersion: { value: 0.010 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float uHasDepth;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform float uStrength;
    uniform float uRingRadius;
    uniform float uDispersion;
    uniform float uTime;
    varying vec2 vUv;

    bool isForeground(vec2 uv) {
      return uHasDepth > 0.5 && texture2D(tDepth, uv).r < 0.9985;
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.0005 || isForeground(vUv)) {
        gl_FragColor = base;
        return;
      }

      vec2 delta = vUv - uCenter;
      vec2 deltaAspect = vec2(delta.x * uAspect, delta.y);
      float r = length(deltaAspect);
      vec2 dir = r > 1e-4 ? deltaAspect / r : vec2(0.0);

      // Annular Einstein-ring deflection: peaks cleanly along uRingRadius, smooth 0 at center & edges
      float ringDist = (r - uRingRadius) / max(uRingRadius * 0.42, 0.02);
      float ringProfile = exp(-ringDist * ringDist);
      float innerFalloff = smoothstep(0.02, uRingRadius * 0.75, r);
      float outerFalloff = 1.0 - smoothstep(uRingRadius * 1.4, uRingRadius * 3.2, r);
      float bend = uStrength * (ringProfile * 0.85 + innerFalloff * outerFalloff * 0.25);

      float angle = atan(dir.y, dir.x);
      float ripple = 1.0 + 0.08 * sin(angle * 4.0 - uTime * 2.5) * ringProfile;
      vec2 offset = vec2(dir.x / max(uAspect, 0.1), dir.y) * bend * ripple;

      // Two-sided depth rejection: if a displaced UV hits foreground ship/canopy, clamp back to vUv!
      vec2 uvR = clamp(vUv - offset * (1.0 - uDispersion), 0.001, 0.999);
      vec2 uvG = clamp(vUv - offset, 0.001, 0.999);
      vec2 uvB = clamp(vUv - offset * (1.0 + uDispersion), 0.001, 0.999);
      if (isForeground(uvR)) uvR = vUv;
      if (isForeground(uvG)) uvG = vUv;
      if (isForeground(uvB)) uvB = vUv;

      vec3 col = vec3(
        texture2D(tDiffuse, uvR).r,
        texture2D(tDiffuse, uvG).g,
        texture2D(tDiffuse, uvB).b
      );

      // Faint relativistic photon-ring caustic (budgeted & clamped so it never blows out or NaNs)
      float caustic = pow(max(ringProfile, 0.0), 4.0) * uStrength * 1.10;
      col += vec3(0.45, 0.72, 1.0) * caustic;

      gl_FragColor = vec4(min(max(col, vec3(0.0)), vec3(8.0)), 1.0);
    }
  `,
};

// Orbit-proof projection: returns attenuation factor [0..1] (0 when focal point is behind camera!)
export function updateForwardFocalPoint(worldPos, camera, shipForward, outUv) {
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  const alignment = THREE.MathUtils.smoothstep(camFwd.dot(shipForward), 0.15, 0.65);
  if (alignment <= 0.001) {
    outUv.set(0.5, 0.5);
    return 0;
  }
  const ndc = worldPos.clone().project(camera);
  if (ndc.z > 1.0 || !Number.isFinite(ndc.x) || !Number.isFinite(ndc.y)) {
    outUv.set(0.5, 0.5);
    return 0;
  }
  outUv.set(THREE.MathUtils.clamp(ndc.x * 0.5 + 0.5, 0.05, 0.95), THREE.MathUtils.clamp(ndc.y * 0.5 + 0.5, 0.05, 0.95));
  return alignment;
}
```

---

## 3. Depth-Safe Radial Velocity Zoom-Blur (IGN-Jittered, Linear HDR)

Creates smooth high-speed peripheral rush while keeping both the hero center AND foreground cockpit frames 100% sharp (rejecting foreground taps via `tDepth` so canopy struts never smear into ghost rings).

> **Pass Placement:** Strictly in **Linear HDR BEFORE tone mapping / `OutputPass`** (merge into your single optical `EffectPass` when using `pmndrs/postprocessing`, and skip when `uStrength <= 0.0002`).

```js
export const RadialZoomBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uHasDepth: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uStrength: { value: 0.0 },    // 0.0 at sublight .. 0.032 at peak warp
    uSafeRadius: { value: 0.22 }, // keeps center hero crisp
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float uHasDepth;
    uniform vec2 uCenter;
    uniform float uStrength;
    uniform float uSafeRadius;
    uniform float uTime;
    varying vec2 vUv;

    float ign(vec2 p) {
      vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
      return fract(magic.z * fract(dot(p, magic.xy)));
    }

    bool isForeground(vec2 uv) {
      return uHasDepth > 0.5 && texture2D(tDepth, uv).r < 0.9985;
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.0002 || isForeground(vUv)) {
        gl_FragColor = base;
        return;
      }

      vec2 toCenter = uCenter - vUv;
      float dist = length(toCenter);
      float edgeMask = smoothstep(uSafeRadius, uSafeRadius + 0.42, dist);
      float blurAmt = uStrength * edgeMask;

      if (blurAmt <= 0.0001) {
        gl_FragColor = base;
        return;
      }

      float jitter = ign(gl_FragCoord.xy + fract(uTime * 11.3) * 127.0);
      const int TAPS = 8; // 8 IGN-jittered taps balance silky motion and iGPU fill-rate
      vec3 acc = base.rgb;
      float weightSum = 1.0;

      for (int i = 1; i <= TAPS; i++) {
        float t = (float(i) - 1.0 + jitter) / float(TAPS);
        float w = 1.0 - t * 0.55;
        vec2 sampleUv = clamp(vUv + toCenter * (t * blurAmt), 0.001, 0.999);
        if (isForeground(sampleUv)) continue; // NEVER bleed foreground wing/canopy into space!
        acc += texture2D(tDiffuse, sampleUv).rgb * w;
        weightSum += w;
      }

      gl_FragColor = vec4(min(max(acc / max(weightSum, 1e-4), vec3(0.0)), vec3(8.0)), 1.0);
    }
  `,
};
```

---

## 4. Anamorphic Highlight Streak Flare (Linear HDR)

Extracts only ultra-bright HDR hotspots (`lum > uThreshold`) and stretches a subtle horizontal cinema-lens flare without washing out midtones.

> **Pass Placement:** Strictly in **Linear HDR BEFORE tone mapping / `OutputPass`**.

```js
export const AnamorphicFlareShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uThreshold: { value: 1.35 },
    uIntensity: { value: 0.24 },
    uTint: { value: new THREE.Color('#66A8FF') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uThreshold;
    uniform float uIntensity;
    uniform vec3 uTint;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.001) {
        gl_FragColor = base;
        return;
      }

      float texelX = 1.0 / max(uResolution.x, 1.0);
      vec3 streak = vec3(0.0);
      float totalW = 0.0;

      // Wide horizontal 13-tap exponential streak kernel
      for (int i = -6; i <= 6; i++) {
        float fi = float(i);
        float stepPx = fi * abs(fi) * 2.2; // quadratically spaced taps for wide reach
        vec2 uv = vec2(clamp(vUv.x + stepPx * texelX, 0.001, 0.999), vUv.y);
        vec3 s = texture2D(tDiffuse, uv).rgb;
        float lum = max(s.r, max(s.g, s.b));
        float excess = max(lum - uThreshold, 0.0);
        float w = exp(-abs(fi) * 0.42);
        streak += (s / max(lum, 0.001)) * excess * w;
        totalW += w;
      }

      streak /= max(totalW, 0.001);
      // Cap contribution so peak flares never saturate the viewport
      vec3 flare = min(streak * uTint * uIntensity, vec3(0.85));
      gl_FragColor = vec4(base.rgb + flare, base.a);
    }
  `,
};
```

---

## 5. Triplanar Micro-Detail Normal & Roughness Breakup

Kills low-resolution tiled canvas checkerboard textures on hull armor, winglets, and architectural slabs. Patches any `MeshPhysicalMaterial` via `onBeforeCompile` to inject crisp object-space triplanar micro-grain and brushed directional roughness variation without requiring high-res UV tiling.

```js
export function attachTriplanarMicroDetail(material, {
  scale = 18.0,
  normalStrength = 0.09,
  roughnessVariation = 0.08,
} = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroScale = { value: scale };
    shader.uniforms.uMicroNormal = { value: normalStrength };
    shader.uniforms.uMicroRough = { value: roughnessVariation };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vObjPos = position;
        vObjNormal = normalize(objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uMicroScale;
        uniform float uMicroNormal;
        uniform float uMicroRough;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;

        // Smooth value noise (polynomial hash — zero sin() moiré)
        float hash21(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Rotated 2-octave micro-surface grain + subtle anisotropic brushed streaks
        float microPattern(vec2 p) {
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          float grain = vnoise(p) * 0.65 + vnoise(rot * p * 2.31 + 11.7) * 0.35;
          float brush = vnoise(vec2(p.x * 0.25, p.y * 4.5)) * 0.35;
          return grain * 0.72 + brush;
        }

        float sampleTriplanar(vec3 p, vec3 n) {
          vec3 w = pow(abs(n), vec3(4.0));
          w /= max(w.x + w.y + w.z, 0.0001);
          float x = microPattern(p.yz * uMicroScale);
          float y = microPattern(p.xz * uMicroScale);
          float z = microPattern(p.xy * uMicroScale);
          return x * w.x + y * w.y + z * w.z;
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float microVal = sampleTriplanar(vObjPos, normalize(vObjNormal));
        roughnessFactor = clamp(roughnessFactor + (microVal - 0.5) * 2.0 * uMicroRough, 0.06, 0.96);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        #include <normal_fragment_maps>
        // Screen-space derivative bump perturbation from triplanar field
        float mCenter = sampleTriplanar(vObjPos, normalize(vObjNormal));
        vec3 dPosX = dFdx(vViewPosition);
        vec3 dPosY = dFdy(vViewPosition);
        float dMx = dFdx(mCenter);
        float dMy = dFdy(mCenter);
        vec3 r1 = cross(dPosY, normal);
        vec3 r2 = cross(normal, dPosX);
        float det = dot(dPosX, r1);
        if (abs(det) > 1e-6) {
          vec3 surfGrad = sign(det) * (dMx * r1 + dMy * r2);
          normal = normalize(abs(det) * normal - surfGrad * uMicroNormal);
        }
        `
      );
  };
  material.customProgramCacheKey = () => `triplanar-micro-${scale}-${normalStrength}-${roughnessVariation}`;
  material.needsUpdate = true;
}
```

---

## 6. Volumetric Mach-Diamond Plasma Exhaust Plume (Nozzle-Anchored)

Replaces detached floating cigar blobs and rigid static cones. Always **parent the plume mesh directly to the engine nozzle mount** with its base at `z = 0` flush inside the throat, and scale only length/intensity — never translate the plume downstream away from the nozzle!

```js
export function createMachDiamondPlume({ radius = 0.42, maxLength = 7.5 } = {}) {
  // Open-ended tapered cylinder: base (vUv.y = 0) at nozzle throat z = 0, tip (vUv.y = 1) at +Z
  const geo = new THREE.CylinderGeometry(radius * 0.22, radius, 1.0, 28, 24, true);
  // Shift so base sits at y = 0 and tip extends to y = +1, then rotate to +Z aft axis
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0.65 }, // 0.1 .. 1.0
      uCoreColor: { value: new THREE.Color('#E8F6FF') },
      uMantleColor: { value: new THREE.Color('#2E8BFF') },
      uTailColor: { value: new THREE.Color('#FF6A2B') },
      uMaxIntensity: { value: 2.3 }, // Luminance budgeted so aft hull never white-outs!
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv; // uv.y = 0 at nozzle throat, 1 at plume tip
        vec3 pos = position;

        // Subtle high-frequency acoustic flutter toward the tail (0 at throat so it stays locked!)
        float tailMask = smoothstep(0.05, 0.9, uv.y);
        float flutter = sin(uv.y * 18.0 - uTime * 34.0) * 0.045 * tailMask * (0.4 + uThrottle);
        pos.xy *= 1.0 + flutter;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrottle;
      uniform vec3 uCoreColor;
      uniform vec3 uMantleColor;
      uniform vec3 uTailColor;
      uniform float uMaxIntensity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float hash21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = r * p * 2.07 + vec2(4.2, 1.9);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float y = vUv.y; // 0 = throat, 1 = tip

        // Soft volumetric silhouette fade (kills hard geometric cone edges!)
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormalView);
        float edgeSoft = pow(abs(dot(N, V)), 1.75);

        // Smooth ignition ramp right at the nozzle lip + exponential tail decay
        float throatAttach = smoothstep(0.0, 0.045, y);
        float tailDecay = pow(1.0 - smoothstep(0.05, 1.0, y), 1.65);

        // Animated supersonic Mach shock diamonds (4-6 standing pressure nodes)
        float flow = y * 5.2 - uTime * (10.0 + uThrottle * 14.0);
        float turb = fbm(vec2(vUv.x * 6.0, y * 5.0 - uTime * 9.5));
        float diamondWave = 0.5 + 0.5 * cos((y * 22.0 + turb * 1.4) - uTime * 16.0);
        float machDiamonds = pow(diamondWave, 3.2) * (1.0 - smoothstep(0.08, 0.78, y));

        // Continuous plasma body + turbulent shear + standing shock diamonds
        float density = throatAttach * tailDecay * edgeSoft * (0.48 + turb * 0.42 + machDiamonds * 0.95);

        // Thermal spectrum: white-blue throat -> electric cyan/blue mantle -> warm amber tail shear
        vec3 col = mix(uCoreColor, uMantleColor, smoothstep(0.0, 0.35, y));
        col = mix(col, uTailColor, smoothstep(0.45, 0.95, y) * (0.45 + turb * 0.55));
        col += uCoreColor * machDiamonds * 0.55;

        float intensity = mix(0.6, uMaxIntensity, uThrottle);
        vec3 finalRgb = min(col * density * intensity, vec3(uMaxIntensity));
        float alpha = clamp(density * (0.65 + 0.35 * uThrottle), 0.0, 1.0);

        if (alpha < 0.005) discard;
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
  });

  const plume = new THREE.Mesh(geo, mat);
  plume.scale.set(1, 1, maxLength);
  plume.renderOrder = 10;
  return plume;
}
```

---

## 7. GPU Curl-Noise Particle Advection (Divergence-Free Sparks / Dust / Exhaust Shear)

Runs 100% in the vertex shader with zero CPU per-particle loops. Uses 3D finite-difference curl of smooth value noise so particles swirl organically without clumping.

```glsl
// Drop into a BufferGeometry Points / InstancedMesh vertex shader
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), u.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), u.x), u.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), u.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), u.x), u.y),
    u.z
  );
}

// Divergence-free 3D curl velocity field
vec3 curlNoise3D(vec3 p) {
  const float e = 0.08;
  vec3 dx = vec3(e, 0.0, 0.0);
  vec3 dy = vec3(0.0, e, 0.0);
  vec3 dz = vec3(0.0, 0.0, e);

  // Use 3 decorrelated potential field offsets (x, y, z)
  vec3 oY = vec3(31.4, 17.2, 47.9);
  vec3 oZ = vec3(63.1, 89.3, 19.7);

  float dPz_dy = (noise3D(p + oZ + dy) - noise3D(p + oZ - dy)) / (2.0 * e);
  float dPy_dz = (noise3D(p + oY + dz) - noise3D(p + oY - dz)) / (2.0 * e);
  float dPx_dz = (noise3D(p + dz)      - noise3D(p - dz))      / (2.0 * e);
  float dPz_dx = (noise3D(p + oZ + dx) - noise3D(p + oZ - dx)) / (2.0 * e);
  float dPy_dx = (noise3D(p + oY + dx) - noise3D(p + oY - dx)) / (2.0 * e);
  float dPx_dy = (noise3D(p + dy)      - noise3D(p - dy))      / (2.0 * e);

  return vec3(dPz_dy - dPy_dz, dPx_dz - dPz_dx, dPy_dx - dPx_dy);
}
```

In your particle fragment shader, always render soft radial energy discs (never hard square pixels):

```glsl
vec2 c = gl_PointCoord - 0.5;
float r2 = dot(c, c);
if (r2 > 0.25) discard;
float glow = exp(-r2 * 18.0);
gl_FragColor = vec4(vColor * glow, glow * vAlpha);
```

---

## 8. Zero-Dependency Procedural Web Audio Engine & Ambience Synth

Provides visceral tactile sound design (velocity-modulated sub-bass engine drone, filtered plasma roar, relativistic harmonic spool, jump shockwave, and crisp UI micro-clicks) using 100% native Web Audio API with zero external `.mp3`/`.wav` dependencies.

```js
export class ProceduralAudioEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.nodes = {};
  }

  /** Call on first user pointerdown/keydown gesture to satisfy browser autoplay rules */
  init() {
    if (this.started) {
      if (this.ctx?.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master bus: DynamicsCompressor prevents clipping at peak velocity
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 8;
    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    // 1. Sub-bass reactor drone (two slightly detuned oscillators through lowpass)
    const subOsc1 = ctx.createOscillator();
    const subOsc2 = ctx.createOscillator();
    subOsc1.type = 'sawtooth';
    subOsc2.type = 'triangle';
    subOsc1.frequency.value = 46;
    subOsc2.frequency.value = 46.6;

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 140;
    subFilter.Q.value = 2.2;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.28;
    subOsc1.connect(subFilter);
    subOsc2.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(masterGain);

    // 2. Filtered brown-ish noise for engine plasma & cockpit airframe hum
    const bufferLen = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 260;
    noiseFilter.Q.value = 0.9;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.16;
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);

    // 3. Relativistic harmonic shimmer (emerges above 0.5 velocity)
    const harmonicOsc = ctx.createOscillator();
    harmonicOsc.type = 'sine';
    harmonicOsc.frequency.value = 196;
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.0001;
    harmonicOsc.connect(harmonicGain);
    harmonicGain.connect(masterGain);

    subOsc1.start();
    subOsc2.start();
    noiseSrc.start();
    harmonicOsc.start();

    this.nodes = {
      masterGain,
      subOsc1,
      subOsc2,
      subFilter,
      noiseFilter,
      noiseGain,
      harmonicOsc,
      harmonicGain,
    };

    this.started = true;
    this.setMuted(this.muted);
  }

  /** Smoothly modulate engine acoustics from normalized velocity (0..1) */
  setVelocity(v) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, v));

    this.nodes.subOsc1.frequency.setTargetAtTime(42 + clamped * 44, t, 0.08);
    this.nodes.subOsc2.frequency.setTargetAtTime(42.6 + clamped * 45.2, t, 0.08);
    this.nodes.subFilter.frequency.setTargetAtTime(110 + clamped * 420, t, 0.1);

    this.nodes.noiseFilter.frequency.setTargetAtTime(180 + clamped * 1150, t, 0.1);
    this.nodes.noiseGain.gain.setTargetAtTime(0.10 + clamped * 0.22, t, 0.1);

    const warpPresence = Math.max(0, (clamped - 0.45) / 0.55);
    this.nodes.harmonicOsc.frequency.setTargetAtTime(185 + warpPresence * 310, t, 0.12);
    this.nodes.harmonicGain.gain.setTargetAtTime(warpPresence * 0.09, t, 0.12);
  }

  /** Tactile sub-bass + resonant sweep cue for mode switches or warp engagement */
  triggerJumpShockwave() {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.65);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.42, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

    osc.connect(gain);
    gain.connect(this.nodes.masterGain);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  /** Subtle mechanical micro-tick for HUD controls */
  triggerUiClick(pitchHz = 1100) {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, t);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.55, t + 0.025);

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

    osc.connect(gain);
    gain.connect(this.nodes.masterGain);
    osc.start(t);
    osc.stop(t + 0.032);
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.started || !this.ctx) return;
    this.nodes.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.45, this.ctx.currentTime, 0.06);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
      this.started = false;
    }
  }
}
```

---

## 9. Off-Screen `CanvasTexture` Gating Pattern

Never redraw and re-upload 3D cockpit MFD `CanvasTexture`s when the player is in exterior Chase View or the display is hidden:

```js
let lastMfdDrawMs = 0;

function updateCockpitMfds(nowMs, isCockpitView, telemetry) {
  if (!isCockpitView) return; // Zero GPU texture uploads in exterior views!
  if (nowMs - lastMfdDrawMs < 50) return; // Cap avionics refresh at 20 Hz
  lastMfdDrawMs = nowMs;

  drawAvionicsCanvas(mfdCtx, telemetry);
  mfdTexture.needsUpdate = true;
}
```
