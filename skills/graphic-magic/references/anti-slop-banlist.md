# Anti-Slop Ban List (2D & 3D)

Treat every item on this list as a hard visual defect during generation and QA critique.

## Global Aesthetic Bans
- **No generic AI purple-to-cyan gradients** (`#7C3AED -> #06B6D4`) on dark `#0F172A` cards.
- **No unstyled default `Inter` / `Arial` everywhere** with uniform font weights and centered-everything copy blocks.
- **No random glowing background orbs** ("aurora blobs") slapped behind static cards to fake depth.
- **No pure `#000000` or `#FFFFFF` fills** in moody 3D/2D compositions—use rich off-blacks (`#090A0D`, `#111216`) and warm off-whites (`#F3F1EB`, `#E8E6DF`).

## 2D Motion & UI Bans
- **No `linear` or sluggish default `ease` curves** on UI entrances or motion graphics.
- **No simultaneous pop-in** where headline, subhead, buttons, and cards animate at the exact same millisecond—always stagger (3–6 frames or 40–80ms).
- **No layout-thrashing animations** (`width`, `height`, `top`, `left`, `margin`, `padding`). Animate only `transform`, `opacity`, and budgeted `clip-path`.
- **No uninterruptible transitions** on interactive UI components (hovering out or tapping mid-flight must reverse smoothly).
- **No flat sterile vector frames** in YouTube/X motion videos—always add subtle camera drift, layered depth, film grain/halftone texture, and micro-SFX markers.

## 3D & Shader Bans
- **No primitive-sculpted hero products** (never build a car, phone, jet, or person out of glued Three.js spheres/cylinders).
- **No raw un-tonemapped WebGL** (`NoToneMapping` + harsh single white `DirectionalLight` + zero environment reflections).
- **No over-bloomed neon soup** (`UnrealBloomPass` with `threshold < 0.7` smearing the entire scene).
- **No ungrounded floating objects**—always provide contact shadows, SSAO/N8AO, or an intentional floating shadow plane.
- **No linear camera snapping**—always route cameras through splines (`CatmullRomCurve3`) and frame-rate-independent `lerp` damping.
