# Three.js Photorealism Stack (r170+ / WebGL2 & WebGPU)

Drop-in reference architecture that kills flat, plastic WebGL visuals.

## 1. Renderer, Tone Mapping & Procedural Studio IBL (Offline-Safe)

When no external `.hdr` URL is provided, synthesize a crisp studio softbox environment with `PMREMGenerator`:

```js
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090A0D');
scene.fog = new THREE.FogExp2('#090A0D', 0.045);

// Instant zero-dependency Studio IBL (swap for RGBELoader + Poly Haven .hdr when available)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

// Sculpted Key + Colored Rim Light
const keyLight = new THREE.DirectionalLight('#FFF6E8', 2.4);
keyLight.position.set(6, 9, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#5B8CFF', 1.4);
rimLight.position.set(-6, 3, -5);
scene.add(rimLight);
```

## 2. Physical Material with Procedural Micro-Roughness

```js
function createNoiseRoughnessTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    // Subtle micro-variation between 0.25 and 0.45 roughness
    const v = 64 + Math.floor(Math.random() * 52);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

const heroMaterial = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color('#1B1E26'),
  metalness: 0.85,
  roughness: 0.35,
  roughnessMap: createNoiseRoughnessTexture(),
  clearcoat: 0.8,
  clearcoatRoughness: 0.12,
});
```

## 3. Selective Bloom + Film Grain + Vignette Post-Processing

```js
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.32, // subtle strength
  0.55, // radius
  0.88  // high threshold: only emissives & hot speculars bloom
);
composer.addPass(bloomPass);

const FilmVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.032 },
    uVignette: { value: 0.38 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float n = (hash(vUv * 1000.0 + fract(uTime)) - 0.5) * uGrain;
      float d = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.9, 0.25, d * (1.0 + uVignette));
      col.rgb = (col.rgb + n) * mix(1.0, vig, uVignette);
      gl_FragColor = col;
    }
  `,
};

const filmPass = new ShaderPass(FilmVignetteShader);
composer.addPass(filmPass);
```
