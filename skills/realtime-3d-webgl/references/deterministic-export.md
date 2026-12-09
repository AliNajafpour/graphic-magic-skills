# Deterministic 60fps MP4 Export & State Hooks from WebGL / Three.js

Real-time screen recorders drop frames on heavy shaders and AO passes. Studio-grade exports render frame-by-frame deterministically and stitch with FFmpeg, while exposing clean state hooks for automated visual QA.

## 1. Expose `window.renderAt(progress)` and `window.__setSceneState(opts)`

Make every shader uniform, particle step, post-processing `uTime`, and camera spline a pure function of normalized progress `p` (`0..1`) or time `t` (`0..duration`). Pause the `requestAnimationFrame` loop while deterministic capture is active so live frames never race the capture hook.

```js
const LOOP_DURATION = 8.0; // seconds
let deterministicMode = false;

/**
 * Deterministic frame render hook for Playwright export & QA sweeps.
 * @param {number} progress - Normalized loop progress in [0, 1].
 */
window.renderAt = (progress) => {
  deterministicMode = true;
  const p = Math.max(0, Math.min(1, progress));
  const t = p * LOOP_DURATION;
  const angle = p * Math.PI * 2; // guarantees seamless loop!

  // Update camera spline, shaders, particles, and post-processing from t / angle
  camera.position.copy(cameraSpline.getPointAt(p));
  camera.lookAt(0, 0, 0);
  heroMaterial.uniforms.uTime.value = t;
  pipeline.update(t); // updates IGN grain uTime, lensing, radial blur, etc.

  // Render full post-processing pipeline (N8AO/GTAO + Bloom + OutputPass + IGN Grade)
  pipeline.composer.render();
};

/**
 * Optional deterministic scene-state hook for multi-camera / multi-mode QA captures
 * (e.g., sublight chase, 1.0c warp chase, cockpit 0.1c, cockpit 1.0c, 360° orbit angle).
 */
window.__setSceneState = ({ speed, cameraMode, orbitYaw, orbitPitch, progress } = {}) => {
  deterministicMode = true;
  if (typeof speed === 'number') setVelocityImmediate(speed);
  if (cameraMode) setCameraModeImmediate(cameraMode); // 'chase' | 'cockpit' | 'orbit'
  if (typeof orbitYaw === 'number') setOrbitAngles(orbitYaw, orbitPitch ?? 0.18);
  if (typeof progress === 'number') {
    window.renderAt(progress);
  } else {
    pipeline.composer.render();
  }
};
```

In your animation loop, skip auto-rendering once `deterministicMode` is active (or re-enable on pointer input):

```js
function animate(now) {
  requestAnimationFrame(animate);
  if (deterministicMode) return;
  const delta = Math.min(clock.getDelta(), 0.05);
  stepSimulation(delta);
  pipeline.update(clock.elapsedTime);
  pipeline.composer.render();
}
```

## 2. Capture Lossless Frames & Stitch via FFmpeg

Use `visual-qa-loop/scripts/capture-frames.mjs` with `--mode renderAt --steps 480` (for 8s @ 60fps) or a dedicated Playwright capture loop, then encode an X / Safari / iOS-optimized H.264 MP4:

```bash
ffmpeg -y -framerate 60 -i frames/frame_%04d.png \
  -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart out/viral-loop.mp4
```

- Always use `-pix_fmt yuv420p` and `-movflags +faststart` so X, Safari, iOS, and Discord play the video cleanly without black frames or stalls.
- If pairing with a procedurally rendered audio track (`audio.wav`), mux cleanly:
  ```bash
  ffmpeg -y -framerate 60 -i frames/frame_%04d.png -i out/audio.wav \
    -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow \
    -c:a aac -b:a 192k -shortest -movflags +faststart out/viral-loop-audio.mp4
  ```
