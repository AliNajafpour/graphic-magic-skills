# Deterministic 60fps MP4 Export from WebGL / Three.js

Real-time screen recorders drop frames on heavy shaders. Top X creators export frame-by-frame deterministically and stitch with FFmpeg:

## 1. Expose `window.renderAt(progress)` in Your Scene

Make every shader uniform, particle step, and camera spline a pure function of normalized progress `p` (`0..1`) or time `t` (`0..duration`):

```js
const LOOP_DURATION = 8.0; // seconds

window.renderAt = (progress) => {
  const p = Math.max(0, Math.min(1, progress));
  const t = p * LOOP_DURATION;
  const angle = p * Math.PI * 2; // guarantees seamless loop!

  // Update camera, shaders, animations deterministically from t / angle
  camera.position.copy(cameraSpline.getPointAt(p));
  camera.lookAt(0, 0, 0);
  heroMaterial.uniforms.uTime.value = t;
  filmPass.uniforms.uTime.value = t;

  composer.render();
};
```

## 2. Capture Lossless Frames & Stitch via FFmpeg

Use `visual-qa-loop/scripts/capture-frames.mjs` with `--mode renderAt --steps 480` (for 8s @ 60fps) or custom Playwright loop, then encode an X-optimized H.264 MP4:

```bash
ffmpeg -y -framerate 60 -i frames/frame_%04d.png \
  -c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart out/viral-loop.mp4
```

- Always use `-pix_fmt yuv420p` and `-movflags +faststart` so X, Safari, iOS, and Discord play the video cleanly without black frames.
