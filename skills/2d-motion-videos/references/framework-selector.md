# 2D Video Engine Selector & Starters

| Criterion | Remotion | Motion Canvas | Manim (Community) |
| :--- | :--- | :--- | :--- |
| **Language** | React + TypeScript + CSS/Tailwind | TypeScript (imperative generators) | Python |
| **Best Visual Genre** | SaaS launch trailers, Bento UI animations, Vox/Johnny Harris explainers, data charts, captioned shorts | System architecture explainers, animated code diffs, procedural vector/node diagrams | Mathematical equations (`LaTeX`), geometry transforms, physics/algorithm proofs (3Blue1Brown) |
| **3D Support** | Excellent (`@remotion/three`) | Limited (2D Canvas focus) | Good (`ThreeDScene`, slower renders) |
| **Audio Sync** | Native (`<Audio>`, `useAudioData`, `@remotion/captions`) | Native visual audio markers in editor | Manual / voiceover plugin (`manim-voiceover`) |
| **Agent Skill Ecosystem** | Official `npx skills add remotion-dev/skills` | Clean TS generator API | Well-known Python API |

## Quick Project Bootstrap Commands

### Remotion (Recommended Default)
```bash
npx create-video@latest --yes --blank my-motion-video
cd my-motion-video
# Optional: add official Remotion skills for coding agents
npx skills add remotion-dev/skills
# Interactive preview
npx remotion studio
# Production 60fps MP4 render
npx remotion render Main out/video.mp4 --codec=h264 --crf=16
```

### Motion Canvas
```bash
npm init @motion-canvas@latest
cd my-animation
npm install
npm start
```

### Manim (Python via `uv`)
```bash
uv venv && uv pip install manim
# Fast low-res preview
manim -pql scene.py HeroScene
# Final 1080p 60fps render
manim -pqh scene.py HeroScene
```
