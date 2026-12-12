# Three.js Photorealism Stack (r180+ / WebGL2 & WebGPU)

Drop-in reference architecture that eliminates flat plastic WebGL visuals, studio-box reflections in outer space, aliased composer silhouettes, blown-out bloom, and grey lifted blacks.

---

## 1. Renderer, Filmic Color & r187+ Safe Shadows

> **Three.js r187 Breaking Change:** `THREE.PCFSoftShadowMap` has been **removed** and emits a runtime warning. Always use `THREE.PCFShadowMap`.

```js
import * as THREE from 'three';

// Set antialias: false when pmndrs/postprocessing handles MSAA (multisampling: 4)
// Set antialias: true only when rendering directly without a multisampled composer
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

// Stack A (pmndrs/postprocessing ToneMappingEffect): set NoToneMapping here to avoid double tone-mapping
// Stack B (Three.js EffectComposer + OutputPass): set ACESFilmicToneMapping or AgXToneMapping here
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // r187+ safe (NEVER PCFSoftShadowMap)
```

---

## 2. Scene-Matched IBL (Kill the `RoomEnvironment`-Everywhere Trap)

Choose IBL to match the actual world the hero occupies:

| Scene Type | Correct IBL Source | Forbidden Mistake |
| :--- | :--- | :--- |
| Indoor studio product / hardware shot | `RoomEnvironment` or Poly Haven studio `.hdr` | Unlit ambient light only |
| Deep space / spacecraft / sci-fi nebula | `PMREMGenerator.fromScene(envDomeScene)` built from your actual nebula sky dome + directional energy accents | `RoomEnvironment` (reflects bright white studio walls onto a spaceship!) |
| Outdoor daylight / sunset / landscape | `PMREMGenerator.fromScene(skyScene)` using procedural atmosphere/sky dome or Poly Haven outdoor `.hdr` | `RoomEnvironment` |

### 2A. Deep Space / Outdoor World: Scene-Matched PMREM from Actual Environment Dome

```js
/**
 * Builds a physically matched environment cubemap from the scene's own sky/nebula
 * dome shader plus emissive accent cards (e.g., sun disk, forward blueshift core,
 * warm nebula bounce) so metallic surfaces reflect the real world around them.
 */
export function buildSceneMatchedPMREM(renderer, skyDomeMaterial, accentLights = []) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // 1. Render the actual procedural sky or nebula dome onto an inverted sphere
  const envDome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 24),
    skyDomeMaterial.clone()
  );
  envDome.material.side = THREE.BackSide;
  envDome.material.depthWrite = false;
  envScene.add(envDome);

  // 2. Add small emissive HDR bounce cards matching key cosmic/solar light directions
  // Example accentLights: [{ pos: [0, 8, -30], scale: [14, 14], color: '#78B8FF', intensity: 4.5 }]
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  for (const card of accentLights) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(card.color).multiplyScalar(card.intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(...card.pos);
    mesh.scale.set(card.scale[0], card.scale[1], 1);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.04, 0.1, 100);

  // Clean up temporary geometry/materials (keep rt.texture for scene.environment)
  envDome.geometry.dispose();
  envDome.material.dispose();
  cardGeo.dispose();
  envScene.traverse((o) => {
    if (o.isMesh && o !== envDome) o.material.dispose();
  });
  pmrem.dispose();

  return rt; // Assign scene.environment = rt.texture; dispose rt on teardown
}
```

### 2B. Indoor Studio Product Shot ONLY: `RoomEnvironment` or Poly Haven `.hdr`

```js
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export async function applyStudioIBL(renderer, scene, hdrUrl = null) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  let rt;
  if (hdrUrl) {
    const hdr = await new RGBELoader().loadAsync(hdrUrl);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    rt = pmrem.fromEquirectangular(hdr);
    hdr.dispose();
  } else {
    // ONLY use RoomEnvironment for indoor studio product / hardware showcases
    const env = new RoomEnvironment();
    rt = pmrem.fromScene(env, 0.04);
    env.dispose();
  }
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
  return rt;
}
```

### 2C. Sculpted Key + Colored Rim Light Rig

Pair your Scene-Matched IBL with one shadow-casting key light matching the primary HDR highlight and one colored rim light to carve silhouettes cleanly out of dark backdrops:

```js
const keyLight = new THREE.DirectionalLight('#FFF3E2', 2.6);
keyLight.position.set(12, 16, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#5C9BFF', 1.5);
rimLight.position.set(-14, 6, -12);
scene.add(rimLight);
```

---

## 3. Bloom Luminance Budgeting & Physical Materials

Aggressive threshold bloom smears entire hulls into featureless grey/white blobs at peak effect states. Enforce a strict **emissive luminance budget**:

- **Diffuse/Albedo Ceiling:** Keep non-emissive base colors within linear luminance `0.04–0.85` (never `#FFFFFF` or `#000000`).
- **Bloom Threshold:** Set bloom threshold to `>= 0.95–1.0` in Linear HDR so lit diffuse hull plates **never** trigger bloom.
- **Tiered Emissive Radiance Budget:**
  - Cockpit displays / hull navigation strips: `emissiveIntensity: 1.05–1.35` (crisp glow, zero halo wash).
  - Heated louvers / warp coils / accent vents: `emissiveIntensity: 1.5–2.2` (sculpted aura).
  - Engine throat cores / forward singularity: clamp peak linear radiance to `<= 3.2` — **never** scale emissives to `8.0–20.0` at 1.0c or bloom will erase the hero silhouette!
- **Never Fake Detail with Checkerboard Canvases:** Do not tile a 512×512 `fillRect` grid texture over a hero mesh. Use Cycles-baked 2K `aoMap` + `normalMap` + `roughnessMap` from your `.glb` (see `blender-mcp-cinematics/references/hard-surface-and-baking.md`) and inject **triplanar micro-detail normal/roughness breakup** (see [cinematic-shaders.md](./cinematic-shaders.md#5-triplanar-micro-detail-normal--roughness-breakup)) for razor-sharp closeups.

```js
// Calibrating a loaded .glb PBR material for filmic depth & controlled speculars
mesh.material.envMapIntensity = 1.0;
if (mesh.material.aoMap) mesh.material.aoMapIntensity = 1.15;
if (mesh.material.normalMap) mesh.material.normalScale.set(0.85, 0.85);
// Optional subtle titanium/ceramic iridescence on heat-cycled nozzles & canopy glass
if (mesh.name.includes('Nozzle') || mesh.name.includes('Canopy')) {
  mesh.material.iridescence = 0.45;
  mesh.material.iridescenceIOR = 1.35;
  mesh.material.iridescenceThicknessRange = [180, 420];
}
```

---

## 4. Strict Linear HDR vs sRGB Pass Ordering

| Stage | Color Space | Passes That MUST Run Here | Why |
| :--- | :--- | :--- | :--- |
| **1. Geometry & AO** | Linear HDR (`HalfFloatType`, `samples: 4`) | `RenderPass`, `N8AOPostPass` / `GTAOPass` | Accurate depth/normal contact shadows before optical scatter. |
| **2. Optical HDR** | Linear HDR (BEFORE Tone Mapping) | Mipmap/Selective Bloom, Screen-Space Refractive Lensing, Radial Velocity Zoom-Blur, Anamorphic Flare, Chromatic Aberration | Physical energy conservation (`> 1.0` highlights bloom/blur naturally before ACES roll-off). |
| **3. Tone Mapping & Encode** | Linear HDR → Display sRGB | Merged `ToneMapping + DisplayFinish` (Stack A, internal sRGB OETF) or `OutputPass` (Stack B) | Compresses HDR highlights with filmic roll-off and converts cleanly to sRGB. |
| **4. Display Finishing** | Display sRGB (STRICTLY AFTER sRGB Encode) | **Interleaved Gradient Noise (IGN)** Film Grain + Subtle Vignette | Adding `±0.008` grain in linear space gamma-encodes to `0.008^(1/2.4) ≈ 0.13` grey static in deep blacks! In `pmndrs/postprocessing` on `HalfFloatType`, a *separate* `EffectPass` after `ToneMappingEffect` **still executes in linear space before `<colorspace_fragment>`** — merge grain into the final pass with explicit sRGB OETF (`encodeOutput = false`) so dark space blacks stay pitch-clean and you save a full-res pass! |

---

## 5. Drop-In Post-Processing Stack A (Preferred for Vite / Bundled Builds)

Uses **`postprocessing` (pmndrs)** + **`n8ao`** for superior mipmap bloom (zero blocky box-blur halos), fast contact AO, merged fragment passes, and `HalfFloatType` 4× MSAA.

```bash
npm install postprocessing n8ao
```

```js
import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  ChromaticAberrationEffect,
  Effect,
  BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

// IMPORTANT: Let ToneMappingEffect handle tone mapping inside the composer
renderer.toneMapping = THREE.NoToneMapping;

// Custom Display-Space sRGB Finishing Effect (ACES Filmic + sRGB OETF + IGN Film Grain + Safe Vignette)
// IMPORTANT: In pmndrs/postprocessing on HalfFloatType, separate EffectPasses still run in LINEAR space
// before `<colorspace_fragment>`. Performing sRGB encoding + IGN grain in ONE final pass with
// `finalPass.encodeOutput = false` keeps dark space blacks 100% clean AND saves a full-res pass!
const displayFinishSrgbFragment = /* glsl */ `
  uniform float uTime;
  uniform float uGrain;
  uniform float uVignette;

  // Moiré-free Interleaved Gradient Noise (Jimenez 2014) — NEVER use sin(dot(...))
  float ign(vec2 pixelCoord) {
    vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
    return fract(magic.z * fract(dot(pixelCoord, magic.xy)));
  }

  vec3 linearToSrgbSafe(vec3 lin) {
    vec3 c = max(lin, vec3(0.0));
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    // Convert post-ToneMapping linear [0..1] into true Display sRGB BEFORE adding grain
    vec3 srgb = linearToSrgbSafe(clamp(inputColor.rgb, 0.0, 1.0));

    vec2 px = gl_FragCoord.xy + vec2(fract(uTime * 17.13) * 193.0, fract(uTime * 29.71) * 137.0);
    float grain = (ign(px) - 0.5) * uGrain;

    // Mask grain gently in deep blacks so dark space stays velvety yet band-free
    float lum = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
    float grainMask = mix(0.28, 1.0, smoothstep(0.04, 0.30, lum));

    // Safe non-reversed smoothstep (NEVER smoothstep(high, low, x)!)
    float dist = distance(uv, vec2(0.5));
    float vig = 1.0 - smoothstep(0.34, 0.94, dist * (1.0 + uVignette * 0.42));

    vec3 col = srgb * mix(1.0, vig, uVignette) + grain * grainMask;
    outputColor = vec4(clamp(col, 0.0, 1.0), inputColor.a);
  }
`;

class DisplayFinishSrgbEffect extends Effect {
  constructor({ grain = 0.018, vignette = 0.30 } = {}) {
    super('DisplayFinishSrgbEffect', displayFinishSrgbFragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['uTime', new THREE.Uniform(0)],
        ['uGrain', new THREE.Uniform(grain)],
        ['uVignette', new THREE.Uniform(vignette)],
      ]),
    });
  }
}

export function createPmndrsPipeline(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 4,
  });

  // 1. Scene Render (Linear HDR)
  composer.addPass(new RenderPass(scene, camera));

  // 2. Contact Ambient Occlusion (N8AO in Linear HDR — ALWAYS halfRes: true for laptop iGPU 60fps!)
  const n8aoPass = new N8AOPostPass(scene, camera, width, height);
  n8aoPass.configuration.aoRadius = 1.6;
  n8aoPass.configuration.distanceFalloff = 1.2;
  n8aoPass.configuration.intensity = 1.85;
  n8aoPass.configuration.halfRes = true; // CRITICAL: prevents 4-8 FPS fill-rate collapse on iGPUs
  n8aoPass.setQualityMode('Medium');
  // Patch upstream N8AO Poisson denoise loop so ANGLE/D3D11 emits 0 X3595 gradient-in-loop warnings
  if (n8aoPass.poissonBlurQuad?.material?.fragmentShader) {
    n8aoPass.poissonBlurQuad.material.fragmentShader =
      n8aoPass.poissonBlurQuad.material.fragmentShader
        .replace('texture2D(tDiffuse, uv + offset)', 'textureLod(tDiffuse, uv + offset, 0.0)')
        .replace('texture2D(sceneDepth, uv + offset)', 'textureLod(sceneDepth, uv + offset, 0.0)');
    n8aoPass.poissonBlurQuad.material.needsUpdate = true;
  }
  composer.addPass(n8aoPass);

  // 3. Pass A (Linear HDR): Merge optical effects (Bloom + CA + depth-safe Lensing/RadialBlur) into 1 pass
  const bloomEffect = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 1.0,
    luminanceSmoothing: 0.22,
    intensity: 0.42,
    radius: 0.62,
  });

  const caEffect = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0.0005, 0.00025),
    radialModulation: true,
    modulationOffset: 0.28,
  });

  composer.addPass(new EffectPass(camera, bloomEffect, caEffect));

  // 4. Pass B (Final Merged Pass): ACES Tone Mapping -> Internal sRGB OETF -> IGN Grain + Vignette
  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC,
  });
  const displayFinish = new DisplayFinishSrgbEffect({ grain: 0.018, vignette: 0.30 });
  const finalPass = new EffectPass(camera, toneMappingEffect, displayFinish);
  finalPass.encodeOutput = false; // DisplayFinishSrgbEffect already emitted Display sRGB!
  composer.addPass(finalPass);

  // Adaptive Resolution Scaler (keeps laptop iGPUs >= 30-60 FPS instead of stalling!)
  let quality = 1.0;
  let frameCount = 0;
  let accumDt = 0;
  function applyScale(w, h) {
    const areaCap = Math.sqrt(2_200_000 / Math.max(1, w * h));
    const pr = Math.min(window.devicePixelRatio || 1, 2, areaCap) * quality;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
  }
  applyScale(width, height);

  return {
    composer,
    n8aoPass,
    bloomEffect,
    caEffect,
    displayFinish,
    resize(w, h) {
      applyScale(w, h);
    },
    update(timeSec, dtSec = 0) {
      displayFinish.uniforms.get('uTime').value = timeSec;
      if (dtSec > 0 && dtSec < 0.25) {
        accumDt += dtSec;
        if (++frameCount >= 45) {
          if (accumDt / frameCount > 0.024 && quality > 0.60) {
            quality = Math.max(0.60, quality * 0.82);
            applyScale(window.innerWidth, window.innerHeight);
          }
          frameCount = 0;
          accumDt = 0;
        }
      }
    },
  };
}
```

---

## 6. Drop-In Post-Processing Stack B (Zero-Extra-Deps / Three.js r180+ `EffectComposer`)

Use this when bundling only `three` (e.g., zero-build ES modules or import-mapped setups). Note the explicit `HalfFloatType` + `samples: 4` render target, `GTAOPass`, `UnrealBloomPass`, `OutputPass`, and post-`OutputPass` sRGB IGN grain pass.

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Post-OutputPass Display sRGB Finishing Shader (IGN grain + safe vignette)
const DisplayGradeIGNShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.022 },
    uVignette: { value: 0.34 },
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
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;

    // Moiré-free Interleaved Gradient Noise (NEVER sin(dot(...)))
    float ign(vec2 p) {
      vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
      return fract(magic.z * fract(dot(p, magic.xy)));
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 px = gl_FragCoord.xy + vec2(fract(uTime * 17.13) * 193.0, fract(uTime * 29.71) * 137.0);
      float grain = (ign(px) - 0.5) * uGrain;

      float lum = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
      float grainMask = mix(0.35, 1.0, smoothstep(0.02, 0.25, lum));

      // Safe non-reversed smoothstep (edge0 < edge1)
      float d = distance(vUv, vec2(0.5));
      float vig = 1.0 - smoothstep(0.32, 0.92, d * (1.0 + uVignette * 0.45));

      vec3 col = tex.rgb * mix(1.0, vig, uVignette) + grain * grainMask;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export function createThreeComposerPipeline(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = renderer.getPixelRatio();

  // Keep renderer.toneMapping = THREE.ACESFilmicToneMapping (or AgXToneMapping)
  // OutputPass reads renderer.toneMapping and encodes Linear -> sRGB.

  // CRITICAL: HalfFloatType preserves HDR (>1.0) values; samples: 4 enables WebGL2 MSAA!
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.floor(width * dpr),
    Math.floor(height * dpr),
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  // 1. Scene Render (Linear HDR)
  composer.addPass(new RenderPass(scene, camera));

  // 2. Ground-Truth Ambient Occlusion (Linear HDR)
  const gtaoPass = new GTAOPass(scene, camera, width, height);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.updateGtaoMaterial({
    radius: 0.65,
    distanceExponent: 1.8,
    thickness: 1.2,
    scale: 1.0,
    samples: 12,
    distanceFallOff: 1.0,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 4,
    rings: 2,
    samples: 12,
  });
  composer.addPass(gtaoPass);

  // 3. Selective HDR Bloom (Linear HDR — high threshold prevents hull white-out)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.30, // restrained strength
    0.55, // scatter radius
    0.96  // high threshold: only emissives & hot speculars bloom
  );
  composer.addPass(bloomPass);

  // 4. [Insert Linear HDR Optical ShaderPasses here: Screen-Space Lensing, Radial Blur, CA]

  // 5. Filmic Tone Mapping + Linear-to-sRGB Conversion
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // 6. Display sRGB Finishing (IGN Film Grain + Vignette strictly AFTER OutputPass!)
  const displayGradePass = new ShaderPass(DisplayGradeIGNShader);
  composer.addPass(displayGradePass);

  return {
    composer,
    gtaoPass,
    bloomPass,
    displayGradePass,
    resize(w, h) {
      const pr = renderer.getPixelRatio();
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      gtaoPass.setSize(w, h);
      bloomPass.resolution.set(w, h);
    },
    update(timeSec) {
      displayGradePass.uniforms.uTime.value = timeSec;
    },
  };
}
```
