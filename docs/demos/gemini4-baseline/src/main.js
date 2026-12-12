/* ISV MERIDIAN WebGL2 Relativistic Flight Experience Controller */
(function (global) {
  'use strict';

  const { clamp, lerp, smoothstep, damp, Vec3, Mat4, Relativity } = global.FTL.Math;
  const { generateHullTextures } = global.FTL.Textures;
  const { buildStarshipMesh, buildPlumeMesh, buildWarpShellMesh, buildCockpitMesh } = global.FTL.Starship;
  const Shaders = global.FTL.Shaders;
  const DriveAudio = global.FTL.DriveAudio;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function compileShader(gl, type, source, label) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile error (${label}): ${log}`);
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc, label) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, `${label}:VS`);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, `${label}:FS`);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link error (${label}): ${log}`);
    }
    return prog;
  }

  function getUniforms(gl, program, names) {
    const map = {};
    for (const n of names) {
      map[n] = gl.getUniformLocation(program, n);
    }
    return map;
  }

  function createColorTarget(gl, width, height, useFloat, withDepth) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const internalFmt = useFloat ? gl.RGBA16F : gl.RGBA8;
    const type = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, width, height, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    let depthRb = null;
    if (withDepth) {
      depthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    }

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
    }
    return { fbo, tex, depthRb, width, height };
  }

  function destroyTarget(gl, target) {
    if (!target) return;
    if (target.tex) gl.deleteTexture(target.tex);
    if (target.depthRb) gl.deleteRenderbuffer(target.depthRb);
    if (target.fbo) gl.deleteFramebuffer(target.fbo);
  }

  class RelativisticFlightApp {
    constructor() {
      this.canvas = document.getElementById('gl-canvas');
      this.shell = document.getElementById('app');
      this.hudLayer = document.getElementById('hud-layer');
      this.loadingOverlay = document.getElementById('loading-overlay');
      this.errorOverlay = document.getElementById('error-overlay');
      this.errorTitle = document.getElementById('error-title');
      this.errorMessage = document.getElementById('error-message');

      // HUD DOM references
      this.ui = {
        regimeLabel: document.getElementById('regime-label'),
        cameraHint: document.getElementById('camera-hint'),
        betaOut: document.getElementById('readout-beta'),
        kmsOut: document.getElementById('readout-kms'),
        gammaOut: document.getElementById('readout-gamma'),
        dilationOut: document.getElementById('readout-dilation'),
        dopplerOut: document.getElementById('readout-doppler'),
        fovOut: document.getElementById('readout-fov'),
        driveOut: document.getElementById('readout-drive'),
        targetReadout: document.getElementById('target-readout'),
        slider: document.getElementById('throttle-slider'),
        presetBtns: Array.from(document.querySelectorAll('.detent-btn')),
        jumpBtn: document.getElementById('jump-btn'),
        chaseBtn: document.getElementById('view-chase-btn'),
        cockpitBtn: document.getElementById('view-cockpit-btn'),
        audioBtn: document.getElementById('audio-toggle-btn'),
        pauseBtn: document.getElementById('pause-toggle-btn'),
        hudToggleBtn: document.getElementById('hud-toggle-btn'),
        restoreHudBtn: document.getElementById('restore-hud-btn'),
        retryBtn: document.getElementById('retry-init-btn')
      };

      // Flight & camera simulation state
      this.state = {
        beta: 0.10,
        targetBeta: 0.10,
        thrust: 0.0,
        jumpSurge: 0.0,
        jumpEngaged: false,
        crossedRelativistic: false,
        viewMode: 'chase',   // 'chase' | 'cockpit'
        viewBlend: 0.0,      // 0 = chase, 1 = cockpit
        paused: false,
        cleanView: false,
        reducedMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        time: 0,
        travelDist: 0,
        fovDeg: 49.0,

        // External chase orbit state (hero rear-port 3/4 view by default)
        orbitYaw: -0.36,
        orbitPitch: 0.19,
        targetOrbitYaw: -0.36,
        targetOrbitPitch: 0.19,
        orbitDist: 12.6,
        targetOrbitDist: 12.6,

        // Cockpit subtle glance state
        cockpitYaw: 0,
        cockpitPitch: 0,
        targetCockpitYaw: 0,
        targetCockpitPitch: 0,

        // Pointer drag tracking
        dragging: false,
        lastPointerX: 0,
        lastPointerY: 0
      };

      this.audio = new DriveAudio();
      this.gl = null;
      this.useFloatHDR = false;
      this.rafId = null;
      this.lastFrameTs = 0;

      // Reusable matrices
      this.matProj = Mat4.create();
      this.matView = Mat4.create();
      this.matViewProj = Mat4.create();
      this.matInvViewProj = Mat4.create();
      this.matShipModel = Mat4.create();
      this.camPos = Vec3.create();
      this.camTarget = Vec3.create();
      this.camUp = Vec3.create(0, 1, 0);

      this.bindUI();
      this.initRenderer();
    }

    showError(title, message) {
      this.loadingOverlay.classList.add('is-hidden');
      this.errorTitle.textContent = title;
      this.errorMessage.textContent = message;
      this.errorOverlay.classList.remove('is-hidden');
    }

    initRenderer() {
      this.errorOverlay.classList.add('is-hidden');
      this.loadingOverlay.classList.remove('is-hidden', 'is-fading');

      const gl = this.canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: true,
        powerPreference: 'high-performance'
      });

      if (!gl) {
        this.showError(
          'WebGL2 is required for 3D rendering',
          'Your browser or GPU driver did not expose a WebGL2 context. Try enabling hardware acceleration or opening in Chrome, Edge, or Firefox.'
        );
        return;
      }

      this.gl = gl;

      // Enable floating-point HDR framebuffer if available (graceful fallback to RGBA8)
      const extFloat = gl.getExtension('EXT_color_buffer_float');
      const extFloatLinear = gl.getExtension('OES_texture_float_linear');
      this.useFloatHDR = Boolean(extFloat && extFloatLinear);

      try {
        this.setupPrograms(gl);
        this.setupGeometry(gl);
        this.textures = generateHullTextures(gl);
        this.resize();
      } catch (err) {
        console.error(err);
        this.showError('Shader or GPU initialization failed', err.message || 'Unknown WebGL2 error.');
        return;
      }

      // Context loss & restoration resilience
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.showError('WebGL2 context was lost', 'The graphics driver reset the context. Click retry to restore the viewport.');
      });

      // Dismiss loading veil cleanly
      this.loadingOverlay.classList.add('is-fading');
      setTimeout(() => this.loadingOverlay.classList.add('is-hidden'), 380);

      this.syncControlsUI();
      this.lastFrameTs = performance.now();
      this.loop(this.lastFrameTs);
    }

    setupPrograms(gl) {
      this.programs = {
        sky: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.SKY_FS, 'Sky'),
        ship: createProgram(gl, Shaders.SHIP_VS, Shaders.SHIP_FS, 'Ship'),
        star: createProgram(gl, Shaders.STAR_VS, Shaders.STAR_FS, 'Stars'),
        plume: createProgram(gl, Shaders.PLUME_VS, Shaders.PLUME_FS, 'Plume'),
        warp: createProgram(gl, Shaders.WARP_VS, Shaders.WARP_FS, 'WarpShell'),
        bright: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.BRIGHT_FS, 'BloomBright'),
        blur: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.BLUR_FS, 'BloomBlur'),
        composite: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.COMPOSITE_FS, 'Composite')
      };

      this.uniforms = {
        sky: getUniforms(gl, this.programs.sky, ['uInvViewProj', 'uCamPos', 'uTime', 'uBeta', 'uJumpSurge']),
        ship: getUniforms(gl, this.programs.ship, [
          'uModel', 'uViewProj', 'uAlbedoMap', 'uNormalMap', 'uPbrMap',
          'uCamPos', 'uTime', 'uBeta', 'uThrust', 'uJumpSurge', 'uIsCockpit'
        ]),
        star: getUniforms(gl, this.programs.star, [
          'uViewProj', 'uCamPos', 'uResolution', 'uTravelDist', 'uBeta', 'uJumpSurge'
        ]),
        plume: getUniforms(gl, this.programs.plume, [
          'uModel', 'uViewProj', 'uCamPos', 'uTime', 'uBeta', 'uThrust', 'uJumpSurge'
        ]),
        warp: getUniforms(gl, this.programs.warp, [
          'uModel', 'uViewProj', 'uCamPos', 'uTime', 'uBeta', 'uJumpSurge'
        ]),
        bright: getUniforms(gl, this.programs.bright, ['uSceneTex']),
        blur: getUniforms(gl, this.programs.blur, ['uTex', 'uDirection']),
        composite: getUniforms(gl, this.programs.composite, [
          'uSceneTex', 'uBloomTex', 'uBeta', 'uJumpSurge', 'uViewBlend'
        ])
      };
    }

    createStandardMeshVAO(gl, meshData) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, meshData.vertices, gl.STATIC_DRAW);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshData.indices, gl.STATIC_DRAW);

      const stride = 9 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8 * 4);

      gl.bindVertexArray(null);
      return { vao, indexCount: meshData.indexCount };
    }

    setupGeometry(gl) {
      // Empty VAO for procedural fullscreen triangle passes
      this.emptyVao = gl.createVertexArray();

      // 1. Starship hull & 3D cockpit interior
      this.shipMesh = this.createStandardMeshVAO(gl, buildStarshipMesh());
      this.cockpitMesh = this.createStandardMeshVAO(gl, buildCockpitMesh());

      // 2. Volumetric Plasma Engine Plumes (8 floats/vert: pos3, uv2, params3)
      const plumeData = buildPlumeMesh();
      const plumeVao = gl.createVertexArray();
      gl.bindVertexArray(plumeVao);
      const pVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pVbo);
      gl.bufferData(gl.ARRAY_BUFFER, plumeData.vertices, gl.STATIC_DRAW);
      const pIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, plumeData.indices, gl.STATIC_DRAW);
      const pStride = 8 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, pStride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, pStride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, pStride, 5 * 4);
      gl.bindVertexArray(null);
      this.plumeMesh = { vao: plumeVao, indexCount: plumeData.indexCount };

      // 3. Relativistic Slipstream / Warp Shell (5 floats/vert: pos3, uv2)
      const warpData = buildWarpShellMesh();
      const warpVao = gl.createVertexArray();
      gl.bindVertexArray(warpVao);
      const wVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, wVbo);
      gl.bufferData(gl.ARRAY_BUFFER, warpData.vertices, gl.STATIC_DRAW);
      const wIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, warpData.indices, gl.STATIC_DRAW);
      const wStride = 5 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, wStride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, wStride, 3 * 4);
      gl.bindVertexArray(null);
      this.warpMesh = { vao: warpVao, indexCount: warpData.indexCount };

      // 4. Instanced 4,200-Star 3D Volumetric Starfield
      this.setupStarfield(gl, 4200);
    }

    setupStarfield(gl, count) {
      const rng = mulberry32(847291);
      const quadVerts = new Float32Array([
        -1, 0,
         1, 0,
         1, 1,
        -1, 0,
         1, 1,
        -1, 1
      ]);

      // Per-instance: pos(3), color(3), meta(2) = 8 floats
      const instData = new Float32Array(count * 8);
      const spectralTemps = [26000, 14500, 9600, 7200, 5800, 4400, 3400];

      for (let i = 0; i < count; i++) {
        // Cylindrical shell distribution: denser mid-range for rich parallax, sweeping out to 150 units
        const ang = rng() * Math.PI * 2;
        const rNorm = Math.pow(rng(), 0.58);
        const radius = 7.5 + rNorm * 145.0;
        const x = Math.cos(ang) * radius;
        const y = Math.sin(ang) * radius;
        const z = -210.0 + rng() * 300.0;

        // Weighted astronomical spectral distribution
        const pick = rng();
        let tempIdx = 3;
        if (pick < 0.12) tempIdx = 0;
        else if (pick < 0.28) tempIdx = 1;
        else if (pick < 0.48) tempIdx = 2;
        else if (pick < 0.70) tempIdx = 3;
        else if (pick < 0.85) tempIdx = 4;
        else if (pick < 0.94) tempIdx = 5;
        else tempIdx = 6;

        const rgb = Relativity.kelvinToRGB(spectralTemps[tempIdx] * (0.9 + rng() * 0.2));
        const size = 0.75 + Math.pow(rng(), 2.8) * 2.1;
        const brightness = 0.35 + Math.pow(rng(), 1.9) * 1.35;

        const o = i * 8;
        instData[o]     = x;
        instData[o + 1] = y;
        instData[o + 2] = z;
        instData[o + 3] = rgb[0];
        instData[o + 4] = rgb[1];
        instData[o + 5] = rgb[2];
        instData[o + 6] = size;
        instData[o + 7] = brightness;
      }

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const qVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qVbo);
      gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const iVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, iVbo);
      gl.bufferData(gl.ARRAY_BUFFER, instData, gl.STATIC_DRAW);
      const stride = 8 * 4;

      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);
      gl.vertexAttribDivisor(1, 1);

      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.vertexAttribDivisor(2, 1);

      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 6 * 4);
      gl.vertexAttribDivisor(3, 1);

      gl.bindVertexArray(null);
      this.starfield = { vao, count };
    }

    resize() {
      if (!this.gl) return;
      const gl = this.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(2, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(2, Math.floor(this.canvas.clientHeight * dpr));

      if (this.canvas.width === w && this.canvas.height === h && this.sceneFbo) return;
      this.canvas.width = w;
      this.canvas.height = h;

      destroyTarget(gl, this.sceneFbo);
      destroyTarget(gl, this.bloomA);
      destroyTarget(gl, this.bloomB);

      const bw = Math.max(2, Math.floor(w * 0.5));
      const bh = Math.max(2, Math.floor(h * 0.5));

      this.sceneFbo = createColorTarget(gl, w, h, this.useFloatHDR, true);
      this.bloomA = createColorTarget(gl, bw, bh, this.useFloatHDR, false);
      this.bloomB = createColorTarget(gl, bw, bh, this.useFloatHDR, false);
    }

    /* Interactive Controls & Keyboard Shortcuts */
    setTargetBeta(value, triggeredByJump = false) {
      const next = clamp(value, 0.05, 1.0);
      const prev = this.state.targetBeta;
      this.state.targetBeta = next;
      this.state.jumpEngaged = next >= 0.995;

      if (next >= 0.98 && prev < 0.95) {
        this.state.jumpSurge = Math.max(this.state.jumpSurge, triggeredByJump ? 1.0 : 0.72);
        this.audio.triggerJumpPulse();
      }
      this.syncControlsUI();
    }

    toggleLightSpeedJump() {
      if (this.state.targetBeta >= 0.99) {
        this.setTargetBeta(0.10, false);
      } else {
        this.setTargetBeta(1.00, true);
      }
    }

    setViewMode(mode) {
      this.state.viewMode = mode === 'cockpit' ? 'cockpit' : 'chase';
      this.shell.dataset.view = this.state.viewMode;
      this.ui.chaseBtn.classList.toggle('is-active', this.state.viewMode === 'chase');
      this.ui.chaseBtn.setAttribute('aria-pressed', String(this.state.viewMode === 'chase'));
      this.ui.cockpitBtn.classList.toggle('is-active', this.state.viewMode === 'cockpit');
      this.ui.cockpitBtn.setAttribute('aria-pressed', String(this.state.viewMode === 'cockpit'));
      this.ui.cameraHint.textContent = this.state.viewMode === 'chase'
        ? 'DRAG TO ORBIT / SCROLL ZOOM'
        : 'DRAG TO GLANCE / V TO SWITCH';
    }

    togglePause() {
      this.state.paused = !this.state.paused;
      this.ui.pauseBtn.setAttribute('aria-pressed', String(this.state.paused));
      this.ui.pauseBtn.textContent = this.state.paused ? 'Resume' : 'Pause';
    }

    toggleCleanView() {
      this.state.cleanView = !this.state.cleanView;
      this.hudLayer.classList.toggle('is-clean', this.state.cleanView);
      this.ui.restoreHudBtn.classList.toggle('is-hidden', !this.state.cleanView);
      this.ui.hudToggleBtn.setAttribute('aria-pressed', String(this.state.cleanView));
    }

    syncControlsUI() {
      const tb = this.state.targetBeta;
      this.ui.slider.value = tb.toFixed(3);
      const pct = ((tb - 0.05) / 0.95) * 100;
      this.ui.slider.style.setProperty('--fill-pct', `${pct.toFixed(1)}%`);
      this.ui.targetReadout.textContent = tb >= 0.999 ? 'TARGET 1.00c (MAX)' : `TARGET ${tb.toFixed(2)}c`;

      for (const btn of this.ui.presetBtns) {
        const p = parseFloat(btn.dataset.preset);
        const active = Math.abs(tb - p) < 0.015;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      const engaged = tb >= 0.995;
      this.ui.jumpBtn.setAttribute('aria-pressed', String(engaged));
      this.ui.jumpBtn.textContent = engaged ? 'Drop to Sublight' : 'Engage Light Speed';
    }

    bindUI() {
      window.addEventListener('resize', () => this.resize());

      this.ui.slider.addEventListener('input', (e) => {
        this.setTargetBeta(parseFloat(e.target.value), false);
      });

      for (const btn of this.ui.presetBtns) {
        btn.addEventListener('click', () => {
          const val = parseFloat(btn.dataset.preset);
          this.setTargetBeta(val, val >= 0.99);
        });
      }

      this.ui.jumpBtn.addEventListener('click', () => this.toggleLightSpeedJump());
      this.ui.chaseBtn.addEventListener('click', () => this.setViewMode('chase'));
      this.ui.cockpitBtn.addEventListener('click', () => this.setViewMode('cockpit'));

      this.ui.audioBtn.addEventListener('click', () => {
        const on = this.audio.toggle();
        this.ui.audioBtn.setAttribute('aria-pressed', String(on));
        this.ui.audioBtn.textContent = on ? 'Audio: On' : 'Audio: Off';
      });

      this.ui.pauseBtn.addEventListener('click', () => this.togglePause());
      this.ui.hudToggleBtn.addEventListener('click', () => this.toggleCleanView());
      this.ui.restoreHudBtn.addEventListener('click', () => this.toggleCleanView());
      this.ui.retryBtn.addEventListener('click', () => this.initRenderer());

      // Pointer drag for Chase Orbit & Cockpit Glance
      this.canvas.addEventListener('pointerdown', (e) => {
        this.state.dragging = true;
        this.state.lastPointerX = e.clientX;
        this.state.lastPointerY = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.state.dragging) return;
        const dx = e.clientX - this.state.lastPointerX;
        const dy = e.clientY - this.state.lastPointerY;
        this.state.lastPointerX = e.clientX;
        this.state.lastPointerY = e.clientY;

        if (this.state.viewMode === 'chase') {
          this.state.targetOrbitYaw -= dx * 0.0062;
          this.state.targetOrbitPitch = clamp(this.state.targetOrbitPitch + dy * 0.0052, -0.82, 1.05);
        } else {
          this.state.targetCockpitYaw = clamp(this.state.targetCockpitYaw - dx * 0.0032, -0.42, 0.42);
          this.state.targetCockpitPitch = clamp(this.state.targetCockpitPitch - dy * 0.0028, -0.24, 0.28);
        }
      });

      const endDrag = () => {
        this.state.dragging = false;
        // Gently recenter cockpit glance after releasing mouse
        if (this.state.viewMode === 'cockpit') {
          this.state.targetCockpitYaw = 0;
          this.state.targetCockpitPitch = 0;
        }
      };
      this.canvas.addEventListener('pointerup', endDrag);
      this.canvas.addEventListener('pointercancel', endDrag);

      this.canvas.addEventListener('dblclick', () => {
        if (this.state.viewMode === 'chase') {
          this.state.targetOrbitYaw = -0.36;
          this.state.targetOrbitPitch = 0.19;
          this.state.targetOrbitDist = 12.6;
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.state.viewMode !== 'chase') return;
        e.preventDefault();
        this.state.targetOrbitDist = clamp(this.state.targetOrbitDist + e.deltaY * 0.0085, 7.6, 21.5);
      }, { passive: false });

      // Keyboard flight shortcuts
      window.addEventListener('keydown', (e) => {
        const tag = document.activeElement ? document.activeElement.tagName : '';
        const isInput = tag === 'INPUT' || tag === 'TEXTAREA';

        if (e.key === 'v' || e.key === 'V' || e.key === 'c' || e.key === 'C') {
          this.setViewMode(this.state.viewMode === 'chase' ? 'cockpit' : 'chase');
        } else if (e.key === 'p' || e.key === 'P') {
          this.togglePause();
        } else if (e.key === 'h' || e.key === 'H') {
          this.toggleCleanView();
        } else if (e.key === 'm' || e.key === 'M') {
          this.ui.audioBtn.click();
        } else if (!isInput && (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp')) {
          e.preventDefault();
          this.setTargetBeta(this.state.targetBeta + 0.05, false);
        } else if (!isInput && (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown')) {
          e.preventDefault();
          this.setTargetBeta(this.state.targetBeta - 0.05, false);
        } else if (!isInput && tag !== 'BUTTON' && e.code === 'Space') {
          e.preventDefault();
          this.toggleLightSpeedJump();
        } else if (e.key === 'Escape' && this.state.cleanView) {
          this.toggleCleanView();
        }
      });
    }

    updateSimulation(dt) {
      const s = this.state;

      // Smooth physics acceleration curve (slightly brisker spool-up for responsive warp jump feel)
      const accelRate = s.targetBeta > s.beta ? 1.55 : 2.15;
      const prevBeta = s.beta;
      s.beta = damp(s.beta, s.targetBeta, accelRate, dt);
      if (Math.abs(s.beta - s.targetBeta) < 0.00025) s.beta = s.targetBeta;

      // Positive thrust impulse feeds plasma plumes & subtle inertial vibration
      const dv = (s.beta - prevBeta) / Math.max(dt, 0.001);
      const targetThrust = clamp(dv * 1.45, 0, 1.3);
      s.thrust = damp(s.thrust, targetThrust, 6.5, dt);

      // Crossing 0.94c triggers a luminous Cherenkov relativistic surge pulse
      if (s.beta >= 0.94 && !s.crossedRelativistic) {
        s.crossedRelativistic = true;
        s.jumpSurge = Math.max(s.jumpSurge, 0.95);
      } else if (s.beta < 0.85) {
        s.crossedRelativistic = false;
      }
      s.jumpSurge = damp(s.jumpSurge, 0.0, 2.2, dt);

      // Advance time & starfield travel distance (non-linear visual speed scaling across 0.1c -> 1.0c)
      if (!s.paused) {
        const motionScale = s.reducedMotion ? 0.35 : 1.0;
        s.time += dt * motionScale;
        const speedUnits = (14.0 + Math.pow(s.beta, 1.9) * 190.0 + smoothstep(0.75, 1.0, s.beta) * 260.0 + s.jumpSurge * 180.0) * motionScale;
        s.travelDist += speedUnits * dt;
      }

      // Camera view blend (0 = Chase, 1 = Cockpit)
      const targetBlend = s.viewMode === 'cockpit' ? 1.0 : 0.0;
      s.viewBlend = damp(s.viewBlend, targetBlend, 8.5, dt);
      if (Math.abs(s.viewBlend - targetBlend) < 0.002) s.viewBlend = targetBlend;

      // Smooth camera orbit / glance damping
      s.orbitYaw = damp(s.orbitYaw, s.targetOrbitYaw, 8.0, dt);
      s.orbitPitch = damp(s.orbitPitch, s.targetOrbitPitch, 8.0, dt);
      s.orbitDist = damp(s.orbitDist, s.targetOrbitDist, 8.0, dt);
      s.cockpitYaw = damp(s.cockpitYaw, s.targetCockpitYaw, 8.0, dt);
      s.cockpitPitch = damp(s.cockpitPitch, s.targetCockpitPitch, 8.0, dt);

      // Dynamic optical FOV expansion: 48 deg at 0.1c -> 72 deg at 0.8c -> 102 deg at 1.0c + jump punch
      const baseFov = s.viewMode === 'cockpit' ? 54.0 : 47.0;
      const targetFov = baseFov
        + Math.pow(s.beta, 1.55) * 48.0
        + smoothstep(0.82, 1.0, s.beta) * 8.0
        + s.jumpSurge * (s.reducedMotion ? 2.0 : 7.5);
      s.fovDeg = damp(s.fovDeg, targetFov, 5.5, dt);

      this.audio.update(s.beta, s.thrust, s.jumpSurge);
      this.updateHUD();
    }

    updateHUD() {
      const s = this.state;
      const b = s.beta;
      const isLightLock = b >= 0.9992;

      // Velocity readouts
      this.ui.betaOut.textContent = isLightLock ? '1.0000' : b.toFixed(4);
      const kms = Math.round(b * Relativity.C_KMS);
      this.ui.kmsOut.textContent = `${kms.toLocaleString('en-US')} km/s`;

      // Lorentz factor gamma & proper time dilation
      if (isLightLock) {
        this.ui.gammaOut.textContent = '\u221E';
        this.ui.dilationOut.textContent = 'Clock rate 0.00% (null)';
        this.ui.dopplerOut.textContent = '> 300x';
      } else {
        const gamma = Relativity.lorentzGamma(b);
        const doppler = Relativity.forwardDoppler(b);
        const clockPct = (100.0 / gamma);

        this.ui.gammaOut.textContent = gamma >= 100 ? gamma.toFixed(1) : gamma >= 10 ? gamma.toFixed(2) : gamma.toFixed(3);
        this.ui.dilationOut.textContent = `Clock rate ${clockPct.toFixed(2)}%`;
        this.ui.dopplerOut.textContent = doppler >= 10 ? `${doppler.toFixed(1)}x` : `${doppler.toFixed(3)}x`;
      }

      this.ui.fovOut.textContent = `${s.fovDeg.toFixed(1)}\u00B0`;
      const drivePct = Math.round(clamp(12 + b * 88 + s.thrust * 18, 12, 118));
      this.ui.driveOut.textContent = `${drivePct}%`;

      // Flight regime classification
      let regimeKey = 'cruise';
      let regimeText = 'SUBLIGHT CRUISE';
      if (isLightLock) {
        regimeKey = 'lightspeed';
        regimeText = 'LIGHT SPEED LOCK';
      } else if (b >= 0.72) {
        regimeKey = 'relativistic';
        regimeText = 'RELATIVISTIC REGIME';
      } else if (b >= 0.35) {
        regimeKey = 'transit';
        regimeText = 'INTERSTELLAR TRANSIT';
      }

      if (this.shell.dataset.regime !== regimeKey) {
        this.shell.dataset.regime = regimeKey;
      }
      if (this.ui.regimeLabel.textContent !== regimeText) {
        this.ui.regimeLabel.textContent = regimeText;
      }
    }

    render() {
      const gl = this.gl;
      const s = this.state;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const aspect = w / Math.max(1, h);

      // Compute subtle organic spacecraft flight attitude (gentle banking & micro-motion)
      const swayAmp = s.reducedMotion ? 0.0 : 1.0;
      const shipRoll = Math.sin(s.time * 0.55) * 0.045 * swayAmp + clamp((s.targetOrbitYaw - s.orbitYaw) * 0.35, -0.18, 0.18);
      const shipPitch = Math.cos(s.time * 0.42) * 0.022 * swayAmp + s.thrust * 0.035;
      const shipBobY = Math.sin(s.time * 0.85) * 0.09 * swayAmp;
      const shipBobX = Math.cos(s.time * 0.62) * 0.06 * swayAmp;

      // Inertial micro-vibration peaking during relativistic acceleration (0.72c..0.97c) and thrust
      const shearEnv = smoothstep(0.55, 0.92, s.beta) * (1.0 - smoothstep(0.96, 1.0, s.beta) * 0.78);
      const vibAmp = (shearEnv * 0.032 + s.thrust * 0.028 + s.jumpSurge * 0.045) * (s.reducedMotion || s.paused ? 0.0 : 1.0);
      const vibX = (Math.sin(s.time * 53.0) + Math.cos(s.time * 89.0)) * 0.5 * vibAmp;
      const vibY = (Math.cos(s.time * 61.0) + Math.sin(s.time * 97.0)) * 0.5 * vibAmp;

      Mat4.fromEulerTranslation(this.matShipModel, shipPitch, 0, shipRoll, shipBobX, shipBobY, 0);

      // Compute Chase Camera position & target
      const distPull = s.orbitDist + s.beta * 1.45 + s.jumpSurge * 1.6;
      const cp = Math.cos(s.orbitPitch);
      const chaseEye = [
        shipBobX + Math.sin(s.orbitYaw) * cp * distPull + vibX,
        shipBobY + Math.sin(s.orbitPitch) * distPull + 0.55 + vibY,
        Math.cos(s.orbitYaw) * cp * distPull + 0.6
      ];
      const chaseTarget = [shipBobX * 0.5, shipBobY * 0.5 + 0.15, -1.6];

      // Compute Cockpit Camera position & forward look target (transformed accurately with ship model)
      const m = this.matShipModel;
      const lx = 0.0, ly = 0.56, lz = -2.55;
      const cockpitEye = [
        m[0] * lx + m[4] * ly + m[8] * lz + m[12] + vibX * 0.25,
        m[1] * lx + m[5] * ly + m[9] * lz + m[13] + vibY * 0.25,
        m[2] * lx + m[6] * ly + m[10] * lz + m[14]
      ];
      const lookDist = 18.0;
      const cockpitTarget = [
        cockpitEye[0] + Math.sin(s.cockpitYaw) * lookDist,
        cockpitEye[1] + Math.sin(s.cockpitPitch) * lookDist - 0.12,
        cockpitEye[2] - Math.cos(s.cockpitYaw) * Math.cos(s.cockpitPitch) * lookDist
      ];

      // Blend seamlessly between External Chase and Cockpit View
      const vb = smoothstep(0.0, 1.0, s.viewBlend);
      this.camPos[0] = lerp(chaseEye[0], cockpitEye[0], vb);
      this.camPos[1] = lerp(chaseEye[1], cockpitEye[1], vb);
      this.camPos[2] = lerp(chaseEye[2], cockpitEye[2], vb);

      this.camTarget[0] = lerp(chaseTarget[0], cockpitTarget[0], vb);
      this.camTarget[1] = lerp(chaseTarget[1], cockpitTarget[1], vb);
      this.camTarget[2] = lerp(chaseTarget[2], cockpitTarget[2], vb);

      // Slight horizon roll in cockpit view coupled to ship roll
      const upRoll = shipRoll * 0.55 * vb;
      this.camUp[0] = Math.sin(upRoll);
      this.camUp[1] = Math.cos(upRoll);
      this.camUp[2] = 0;

      Mat4.perspective(this.matProj, (s.fovDeg * Math.PI) / 180, aspect, 0.08, 600.0);
      Mat4.lookAt(this.matView, this.camPos, this.camTarget, this.camUp);
      Mat4.multiply(this.matViewProj, this.matProj, this.matView);
      Mat4.invert(this.matInvViewProj, this.matViewProj);

      /* ===================== PASS 1: HDR SCENE RENDER ===================== */
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo.fbo);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.006, 0.01, 0.018, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1A. Deep-Space Nebula & Relativistic Sky Dome
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.programs.sky);
      gl.uniformMatrix4fv(this.uniforms.sky.uInvViewProj, false, this.matInvViewProj);
      gl.uniform3fv(this.uniforms.sky.uCamPos, this.camPos);
      gl.uniform1f(this.uniforms.sky.uTime, s.time);
      gl.uniform1f(this.uniforms.sky.uBeta, s.beta);
      gl.uniform1f(this.uniforms.sky.uJumpSurge, s.jumpSurge);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 1B. Instanced 3D Volumetric Relativistic Starfield (additive)
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      gl.useProgram(this.programs.star);
      gl.uniformMatrix4fv(this.uniforms.star.uViewProj, false, this.matViewProj);
      gl.uniform3fv(this.uniforms.star.uCamPos, this.camPos);
      gl.uniform2f(this.uniforms.star.uResolution, w, h);
      gl.uniform1f(this.uniforms.star.uTravelDist, s.travelDist);
      gl.uniform1f(this.uniforms.star.uBeta, s.beta);
      gl.uniform1f(this.uniforms.star.uJumpSurge, s.jumpSurge);
      gl.bindVertexArray(this.starfield.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.starfield.count);

      // 1C. Opaque PBR Starship (Chase View) OR 3D Cockpit Flight Deck (Cockpit View)
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      gl.useProgram(this.programs.ship);
      gl.uniformMatrix4fv(this.uniforms.ship.uModel, false, this.matShipModel);
      gl.uniformMatrix4fv(this.uniforms.ship.uViewProj, false, this.matViewProj);
      gl.uniform3fv(this.uniforms.ship.uCamPos, this.camPos);
      gl.uniform1f(this.uniforms.ship.uTime, s.time);
      gl.uniform1f(this.uniforms.ship.uBeta, s.beta);
      gl.uniform1f(this.uniforms.ship.uThrust, s.thrust);
      gl.uniform1f(this.uniforms.ship.uJumpSurge, s.jumpSurge);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.albedo);
      gl.uniform1i(this.uniforms.ship.uAlbedoMap, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.normal);
      gl.uniform1i(this.uniforms.ship.uNormalMap, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.pbr);
      gl.uniform1i(this.uniforms.ship.uPbrMap, 2);

      const renderCockpit = vb > 0.90;
      gl.uniform1f(this.uniforms.ship.uIsCockpit, renderCockpit ? 1.0 : 0.0);
      if (renderCockpit) {
        // Lock cockpit interior frame directly to ship attitude around pilot seat so it frames viewport cleanly
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(this.cockpitMesh.vao);
        gl.drawElements(gl.TRIANGLES, this.cockpitMesh.indexCount, gl.UNSIGNED_INT, 0);
      } else {
        gl.bindVertexArray(this.shipMesh.vao);
        gl.drawElements(gl.TRIANGLES, this.shipMesh.indexCount, gl.UNSIGNED_INT, 0);
      }

      // 1D. Volumetric Plasma Engine Plumes (Chase View)
      if (!renderCockpit) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);

        gl.useProgram(this.programs.plume);
        gl.uniformMatrix4fv(this.uniforms.plume.uModel, false, this.matShipModel);
        gl.uniformMatrix4fv(this.uniforms.plume.uViewProj, false, this.matViewProj);
        gl.uniform3fv(this.uniforms.plume.uCamPos, this.camPos);
        gl.uniform1f(this.uniforms.plume.uTime, s.time);
        gl.uniform1f(this.uniforms.plume.uBeta, s.beta);
        gl.uniform1f(this.uniforms.plume.uThrust, s.thrust);
        gl.uniform1f(this.uniforms.plume.uJumpSurge, s.jumpSurge);

        gl.bindVertexArray(this.plumeMesh.vao);
        gl.drawElements(gl.TRIANGLES, this.plumeMesh.indexCount, gl.UNSIGNED_INT, 0);
      }

      // 1E. Relativistic Slipstream / Warp Field Envelope (visible above 0.58c)
      if (s.beta > 0.58 || s.jumpSurge > 0.02) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);

        gl.useProgram(this.programs.warp);
        gl.uniformMatrix4fv(this.uniforms.warp.uModel, false, this.matShipModel);
        gl.uniformMatrix4fv(this.uniforms.warp.uViewProj, false, this.matViewProj);
        gl.uniform3fv(this.uniforms.warp.uCamPos, this.camPos);
        gl.uniform1f(this.uniforms.warp.uTime, s.time);
        gl.uniform1f(this.uniforms.warp.uBeta, s.beta);
        gl.uniform1f(this.uniforms.warp.uJumpSurge, s.jumpSurge);

        gl.bindVertexArray(this.warpMesh.vao);
        gl.drawElements(gl.TRIANGLES, this.warpMesh.indexCount, gl.UNSIGNED_INT, 0);
      }

      /* ===================== PASS 2: HDR BLOOM PIPELINE ===================== */
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.depthMask(false);
      gl.bindVertexArray(this.emptyVao);

      // 2A. Bright Pass Extraction -> bloomA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
      gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
      gl.useProgram(this.programs.bright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
      gl.uniform1i(this.uniforms.bright.uSceneTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2B. 2-Iteration Separable Gaussian Blur (bloomA <-> bloomB)
      gl.useProgram(this.programs.blur);
      gl.uniform1i(this.uniforms.blur.uTex, 0);
      const texelX = 1.0 / this.bloomA.width;
      const texelY = 1.0 / this.bloomA.height;

      for (let pass = 0; pass < 2; pass++) {
        const radius = pass === 0 ? 1.25 : 2.35;

        // Horizontal: bloomA -> bloomB
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
        gl.uniform2f(this.uniforms.blur.uDirection, texelX * radius, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Vertical: bloomB -> bloomA
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
        gl.uniform2f(this.uniforms.blur.uDirection, 0.0, texelY * radius);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      /* ===================== PASS 3: ACES FILMIC COMPOSITE ===================== */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.programs.composite);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
      gl.uniform1i(this.uniforms.composite.uSceneTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
      gl.uniform1i(this.uniforms.composite.uBloomTex, 1);

      gl.uniform1f(this.uniforms.composite.uBeta, s.beta);
      gl.uniform1f(this.uniforms.composite.uJumpSurge, s.jumpSurge);
      gl.uniform1f(this.uniforms.composite.uViewBlend, vb);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindVertexArray(null);
      gl.depthMask(true);
    }

    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) * 0.001));
      this.lastFrameTs = now;

      this.resize();
      this.updateSimulation(dt);
      this.render();

      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.FTL.app = new RelativisticFlightApp();
  });
})(window);
