/* Procedural PBR Hull Texture Generator (Albedo, Normal, Metallic/Roughness/Emissive) */
(function (global) {
  'use strict';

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

  function createTexture(gl, sourceCanvas, isSRGB) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const internalFormat = isSRGB ? gl.SRGB8_ALPHA8 : gl.RGBA8;
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    if (anisoExt) {
      const maxAniso = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
    }
    return tex;
  }

  function generateHullTextures(gl) {
    const size = 512;
    const rng = mulberry32(204901);

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const aCtx = albedoCanvas.getContext('2d');

    const heightCanvas = document.createElement('canvas');
    heightCanvas.width = size;
    heightCanvas.height = size;
    const hCtx = heightCanvas.getContext('2d');

    const pbrCanvas = document.createElement('canvas');
    pbrCanvas.width = size;
    pbrCanvas.height = size;
    const pCtx = pbrCanvas.getContext('2d');

    // Base ceramic-titanium albedo & mid-level height
    aCtx.fillStyle = '#c4ced9';
    aCtx.fillRect(0, 0, size, size);

    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    // R = metallic (~0.45), G = roughness (~0.36), B = emissive (0)
    pCtx.fillStyle = 'rgb(115, 92, 0)';
    pCtx.fillRect(0, 0, size, size);

    // Sub-panels grid with subtle aerospace tonal variation
    const cols = 8;
    const rows = 8;
    const cw = size / cols;
    const ch = size / rows;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * cw;
        const py = y * ch;
        const shade = Math.floor(178 + (rng() - 0.5) * 34);
        const blueTint = Math.min(255, shade + 10);
        const redTint = Math.max(0, shade - 6);
        aCtx.fillStyle = `rgb(${redTint}, ${shade}, ${blueTint})`;
        aCtx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

        const hVal = Math.floor(124 + (rng() - 0.5) * 14);
        hCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
        hCtx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

        const metal = Math.floor(95 + rng() * 85);
        const rough = Math.floor(68 + rng() * 58);
        pCtx.fillStyle = `rgb(${metal}, ${rough}, 0)`;
        pCtx.fillRect(px + 2, py + 2, cw - 4, ch - 4);

        // Occasional darker titanium thermal plate
        if (rng() > 0.78) {
          aCtx.fillStyle = 'rgb(88, 99, 114)';
          aCtx.fillRect(px + 6, py + 6, cw - 12, ch - 12);
          hCtx.fillStyle = 'rgb(144, 144, 144)';
          hCtx.fillRect(px + 6, py + 6, cw - 12, ch - 12);
          pCtx.fillStyle = 'rgb(195, 74, 0)';
          pCtx.fillRect(px + 6, py + 6, cw - 12, ch - 12);
        }

        // Occasional micro maintenance hatch or vent louvres
        if (rng() > 0.62) {
          const lx = px + 10;
          const ly = py + 12;
          const lw = cw - 20;
          hCtx.fillStyle = 'rgb(64, 64, 64)';
          aCtx.fillStyle = 'rgba(42, 52, 66, 0.55)';
          for (let s = 0; s < 4; s++) {
            hCtx.fillRect(lx, ly + s * 6, lw, 2);
            aCtx.fillRect(lx, ly + s * 6, lw, 2);
          }
        }
      }
    }

    // Crisp recessed panel seam grooves
    aCtx.strokeStyle = 'rgba(34, 42, 54, 0.75)';
    aCtx.lineWidth = 2;
    hCtx.strokeStyle = 'rgb(30, 30, 30)';
    hCtx.lineWidth = 2.5;
    pCtx.strokeStyle = 'rgb(40, 185, 0)';
    pCtx.lineWidth = 2;

    for (let i = 0; i <= cols; i++) {
      const x = i * cw;
      aCtx.beginPath(); aCtx.moveTo(x, 0); aCtx.lineTo(x, size); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(x, 0); hCtx.lineTo(x, size); hCtx.stroke();
      pCtx.beginPath(); pCtx.moveTo(x, 0); pCtx.lineTo(x, size); pCtx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      const y = j * ch;
      aCtx.beginPath(); aCtx.moveTo(0, y); aCtx.lineTo(size, y); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, y); hCtx.lineTo(size, y); hCtx.stroke();
      pCtx.beginPath(); pCtx.moveTo(0, y); pCtx.lineTo(size, y); pCtx.stroke();
    }

    // Fine brushed metal longitudinal micro-grain
    for (let i = 0; i < 600; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 14 + rng() * 48;
      const alpha = 0.03 + rng() * 0.04;
      aCtx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(20,30,45,${alpha})`;
      aCtx.fillRect(x, y, 1, len);
    }

    // Subtle recessed glowing cabin/sensor slits on sparse tiles (Blue channel of PBR map)
    pCtx.fillStyle = 'rgb(180, 50, 210)';
    for (let k = 0; k < 10; k++) {
      const gx = Math.floor(rng() * cols) * cw + 14;
      const gy = Math.floor(rng() * rows) * ch + 28;
      pCtx.fillRect(gx, gy, 10, 3);
      pCtx.fillRect(gx + 14, gy, 6, 3);
    }

    // Convert heightfield into tangent-space normal map via Sobel operator
    const hImg = hCtx.getImageData(0, 0, size, size).data;
    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = size;
    normalCanvas.height = size;
    const nCtx = normalCanvas.getContext('2d');
    const nImg = nCtx.createImageData(size, size);
    const nData = nImg.data;
    const strength = 2.6;

    function sampleH(x, y) {
      const wx = ((x % size) + size) % size;
      const wy = ((y % size) + size) % size;
      return hImg[(wy * size + wx) * 4] / 255.0;
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

        let nx = -dx * strength;
        let ny = -dy * strength;
        let nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv;
        ny *= inv;
        nz *= inv;

        const idx = (y * size + x) * 4;
        nData[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        nData[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        nData[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        nData[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);

    return {
      albedo: createTexture(gl, albedoCanvas, true),
      normal: createTexture(gl, normalCanvas, false),
      pbr: createTexture(gl, pbrCanvas, false)
    };
  }

  global.FTL = global.FTL || {};
  global.FTL.Textures = { generateHullTextures };
})(window);
