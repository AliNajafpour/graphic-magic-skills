# Visual & Motion `BRIEF.md` Template

Write this concise specification at the project root before coding any complex 2D or 3D build.

```markdown
# Project Visual Brief: <Title>

## 1. Pipeline & Deliverable
- **Track:** [2d-motion-videos | 2d-ui-motion-craft | scroll-flipbook-3d | realtime-3d-webgl | gaussian-splat-worlds | blender-mcp-cinematics]
- **Target Output:** [Live interactive web app | 1920x1080 60fps MP4 | 1080x1920 vertical reel | Single-file HTML demo]
- **Reference Mood:** [2–3 concrete aesthetic anchors, e.g., "Linear launch film + Braun industrial minimalism" or "Vox documentary archival print"]

## 2. Color & Typography System
- **Surface / Canvas:** `#0B0C10` (avoid pure `#000000` / `#FFFFFF`)
- **Primary Ink:** `#F2F0EA`
- **Muted Ink:** `#8E929B`
- **Single Hero Accent:** `#FF4D00` (use sparingly for focal cues)
- **Display Font:** [e.g., Instrument Serif / Space Grotesk / Neue Haas Grotesk — NO default Inter]
- **Body / Data Font:** [e.g., Geist Mono / IBM Plex Sans]

## 3. Look-Dev & Atmosphere
- **3D Lighting / Post (if 3D):** [Tone mapping: ACESFilmic/AgX; HDRI preset; key + rim colors; SSAO + selective bloom threshold >= 0.85 + subtle film grain]
- **2D Texture & Depth (if 2D):** [Drifting radial mesh or paper/grid texture + 3% animated film grain + subtle vignette]

## 4. Motion & Choreography Beat Sheet
- **Physics Profile:** [Snappy spring `{ stiffness: 420, damping: 32 }` | Heavy cinematic `{ stiffness: 140, damping: 24 }`]
- **Beat 0 (0% / 0–2s):** [Opening frame hook — must stop the scroll immediately]
- **Beat 1 (25% / 2–6s):** [Primary reveal / camera move / UI state morph]
- **Beat 2 (60% / 6–11s):** [Climax / exploded view / data highlight]
- **Beat 3 (100% / 11–15s):** [Clean resolve or seamless modulo loop back to Beat 0]
- **Sound / Audio Cues (if video):** [Whoosh on transition, mechanical click on text reveal, sub-hit on climax]

## 5. Performance & Verification Gates
- **FPS / Budget:** Locked 60fps, pixelRatio capped at `Math.min(devicePixelRatio, 2)`, GPU-only transforms.
- **Deterministic Hook:** Expose `window.renderAt(progress)` (0..1) or Remotion frame timeline.
- **QA Capture States:** `0.0, 0.25, 0.5, 0.75, 1.0` on desktop (`1440x900`) and mobile (`390x844`).
```
