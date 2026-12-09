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
3. **Build the Progressive, Memory-Budgeted HiDPI Canvas Scrubber:**
   - **NEVER block initial interactivity with `await Promise.all()` over all 180 frames**—that stalls Time-to-Interactive for seconds on mobile networks and can OOM iOS Safari (`180 × 1920×1080×4 ≈ 1.49 GB` of uncompressed RGBA bitmaps!).
   - Follow [canvas-scrubber-pattern.md](./references/canvas-scrubber-pattern.md) for:
     - **3-Tier Progressive Priority Loading:** Render Frame `0` immediately on arrival (fast LCP), load the **first 15 frames + every `N`th decimated keyframe** first so interactive scrubbing unlocks in `< 1s`, promote frames around the active playhead if the user scrubs ahead (drawing the nearest loaded frame with zero blank flashes), and stream remaining frames cooperatively via `requestIdleCallback` with bounded concurrency.
     - **Off-Thread `createImageBitmap` Decoding + Fallback:** Decode WebP blobs off the main thread (`createImageBitmap(blob, { resizeWidth })`) to prevent scroll-jank, falling back gracefully to `HTMLImageElement` + `img.decode()` when unsupported.
     - **DPR-Aware Memory Budgeting:** Cap DPR (`1.5` on mobile, `2.0` on desktop), decode bitmaps no wider than the actual canvas pixel width, and enforce a RAM ceiling (`~160 MB` mobile / `~480 MB` desktop) that pins Tier-1 keyframes + an active sliding window while calling `bitmap.close()` on distant evicted frames.
     - **Lenis** smooth scroll synced to **GSAP `ScrollTrigger`** (`pin: true`, `scrub: 0.5`, `end: "+=4200"`) with `prefers-reduced-motion` static fallback.
4. **Synchronize Editorial Copy Beats:**
   - Map 3–5 concise typographic callouts to explicit scroll progress windows (e.g., `0.00–0.18`, `0.25–0.45`, `0.55–0.75`, `0.82–1.00`).
   - Keep text off the focal center of the product; place copy in clean asymmetric margins with `prefers-reduced-motion` fallback showing static keyframe states.
5. **Run Visual QA:**
   - Expose `window.renderAt(progress)` (loading the exact target frame if not yet in cache) and execute `visual-qa-loop` across scroll `0%, 25%, 50%, 75%, 100%` on desktop and mobile. Verify there is **no visible color seam** between the canvas frame background and the page background, zero blank frames on rapid jumps, and crisp typography at every beat.
