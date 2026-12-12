# Aphelion  /  Interstellar flight

## Pipeline and deliverable
Real-time Three.js WebGL2 flight experience, opening directly from index.html. A Blender-built interceptor in a cinematic orbital photograph, with restrained aircraft instrument graphics and a race-car throttle.

## Palette and type
Blue-black #070B13, ice #F1F6FC, muted steel #A3B4CB. Safety orange #FF682D marks active propulsion, hull paint and the flight mark. Orbitron for the wordmark and figures, IBM Plex Mono for instrument labels.

## Look and atmosphere
An angular, porcelain and graphite swept-wing vessel beneath an open aiming mark. Cold side light, warm rim, reflected softboxes, recessed seams, occlusion and selective glow on the plasma jets. ACES filmic output. A crescent planet left of the sightline and a fine diagonal blue nebula behind parallax stars. Grain and edge shading keep the instruments clear.

## Motion beats
1. Cruise at 0.1c. Slightly elevated chase camera, gentle banking, short moving stars.
2. Engage warp. Smoothly ramp to 0.8c, extend the jets and widen the view along a spline.
3. Approach 1.0c. The field contracts into long Doppler-shifted light trails, with a bright forward focus.
4. Hold the fictional limit until the pilot throttles back. Allow interruption at any point, with a cockpit switch and reduced-motion mode.

## Verification
Target 60 fps with adaptive resolution capped at 2x. Inspect window.renderAt(p) at 0, .25, .5, .75, 1 on 1440 × 900 and 390 × 844. Verify offline operation, reversals, keyboard, touch, gamma values, cockpit and reduced motion.

## Running and inspecting the scene
Open index.html in a WebGL 2 browser. Keep the files together. No server, install or network connection is required.

Drag the throttle or select a speed mark to set a target. Press Space to jump, abort or return to cruise. C switches cameras, M toggles engine audio and F toggles fullscreen. Move the pointer across the flight scene to shift the chase camera. Reduced motion uses static speed states.

In the browser console, window.renderAt(0.5) holds the 0.8c checkpoint. Select another speed to resume. The readable rendering code and shaders are in flight.js. The sky and Blender GLB are embedded in assets.js for offline use. The star colors and trails are cinematic approximations. The Lorentz readout uses γ = 1/√(1 − β²) below light speed and shows its divergent limit at 1.0c.
