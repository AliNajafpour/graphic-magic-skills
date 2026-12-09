---
name: scroll-flipbook-3d
description: >-
  Builds photorealistic Apple-style scroll-driven 3D product showcases and
  exploded-view landing pages by slicing high-end video renders (AI-generated
  or offline 3D) into optimized WebP image sequences scrubbed onto a HiDPI
  HTML5 canvas with Lenis and GSAP ScrollTrigger. Use whenever the user wants a
  photorealistic product rotation, mechanical explosion, or cinematic 3D scroll
  page with locked 60fps mobile performance.
---

# Apple-Style Scroll Flipbook 3D (Hybrid Video-to-Canvas Pipeline)

Most viral "3D product websites" on X are **not** real-time WebGL—they are high-craft scroll-scrubbed WebP image sequences. This achieves studio raytraced photorealism and locked 60fps on phones without shader complexity or heavy `.glb` download stalls.

## Pipeline Overview

1. **Keyframes & Motion Video (Asset Prep):**
   - If the user has not yet supplied a video, instruct them to lock a **Start Keyframe** (assembled/hero shot) and **End Keyframe** (exploded/rotated shot) on an identical solid studio background (using Midjourney, Nano Banana Pro, or Whisk), then interpolate a smooth 5–8s transition video using **Kling, Google Veo, or Higgsfield Seedance** (or an offline Blender render).
   - **Critical Edge Rule:** Sample the exact outer background hex color of the video frames so the webpage `<body>` matches seamlessly with zero visible canvas box edges.
2. **Slice Video into Optimized WebP Frames:**
   - Never bind scroll directly to `<video>.currentTime` (decoders lag and stutter on reverse scroll).
   - Run the bundled slicer script [slice-frames.mjs](./scripts/slice-frames.mjs):
     ```bash
     node skills/scroll-flipbook-3d/scripts/slice-frames.mjs <input.mp4> <output-dir> --fps 24 --width 1920 --quality 82
     ```
   - Target **90 to 180 frames** total (balance smoothness vs. payload; keep total sequence under ~8–15 MB via WebP quality `78–84`).
3. **Build the HiDPI Canvas Scrubber:**
   - Follow [canvas-scrubber-pattern.md](./references/canvas-scrubber-pattern.md) for:
     - Progressive preloading with a minimalist `00% -> 100%` preloader and curtain-wipe reveal (render Frame 0 immediately so LCP is fast).
     - Retina-sharp `<canvas>` drawing (`devicePixelRatio` capped at 2) with exact `object-fit: cover` / `contain` math on resize.
     - **Lenis** smooth scroll synced to **GSAP `ScrollTrigger`** (`pin: true`, `scrub: 0.5`, `end: "+=4000"`) with damped frame interpolation so fast scroll wheels never jump harshly.
4. **Synchronize Editorial Copy Beats:**
   - Map 3–5 concise typographic callouts to explicit scroll progress windows (e.g., `0.00–0.18`, `0.25–0.45`, `0.55–0.75`, `0.82–1.00`).
   - Keep text off the focal center of the product; place copy in clean asymmetric margins with `prefers-reduced-motion` fallback showing static keyframe states.
5. **Run Visual QA:**
   - Execute `visual-qa-loop` across scroll `0%, 25%, 50%, 75%, 100%` on desktop and mobile. Verify there is **no visible color seam** between the canvas frame background and the page background.
