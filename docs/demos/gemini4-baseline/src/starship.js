/* Procedural 3D Interstellar Starship (ISV MERIDIAN), Engine Plumes, Warp Shell & Cockpit Mesh */
(function (global) {
  'use strict';

  /* Interleaved vertex builder: pos(3), normal(3), uv(2), matId(1) => 9 floats per vertex */
  class MeshBuilder {
    constructor() {
      this.verts = [];
      this.indices = [];
      this.vCount = 0;
    }

    pushVertex(px, py, pz, nx, ny, nz, u, v, matId) {
      const idx = this.vCount++;
      this.verts.push(px, py, pz, nx, ny, nz, u, v, matId);
      return idx;
    }

    addTri(a, b, c, uA, uB, uC, matId) {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-8) return;
      nx /= len; ny /= len; nz /= len;

      const i0 = this.pushVertex(a[0], a[1], a[2], nx, ny, nz, uA[0], uA[1], matId);
      const i1 = this.pushVertex(b[0], b[1], b[2], nx, ny, nz, uB[0], uB[1], matId);
      const i2 = this.pushVertex(c[0], c[1], c[2], nx, ny, nz, uC[0], uC[1], matId);
      this.indices.push(i0, i1, i2);
    }

    /* Flat-shaded crisp aerospace quad (a, b, c, d in CCW order when viewed from outside) */
    addQuad(a, b, c, d, uvScale = 0.5, matId = 0) {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-8) return;
      nx /= len; ny /= len; nz /= len;

      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * uvScale;
      const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) * uvScale;

      const i0 = this.pushVertex(a[0], a[1], a[2], nx, ny, nz, 0, 0, matId);
      const i1 = this.pushVertex(b[0], b[1], b[2], nx, ny, nz, w, 0, matId);
      const i2 = this.pushVertex(c[0], c[1], c[2], nx, ny, nz, w, h, matId);
      const i3 = this.pushVertex(d[0], d[1], d[2], nx, ny, nz, 0, h, matId);
      this.indices.push(i0, i1, i2, i0, i2, i3);
    }

    /* Oriented box with optional taper on +Z/-Z or +Y/-Y */
    addBox(cx, cy, cz, sx, sy, sz, matId = 0, uvScale = 0.45) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const p000 = [cx - hx, cy - hy, cz - hz];
      const p100 = [cx + hx, cy - hy, cz - hz];
      const p110 = [cx + hx, cy + hy, cz - hz];
      const p010 = [cx - hx, cy + hy, cz - hz];
      const p001 = [cx - hx, cy - hy, cz + hz];
      const p101 = [cx + hx, cy - hy, cz + hz];
      const p111 = [cx + hx, cy + hy, cz + hz];
      const p011 = [cx - hx, cy + hy, cz + hz];

      // +Z back, -Z front, +Y top, -Y bottom, +X right, -X left (all CCW outward)
      this.addQuad(p001, p101, p111, p011, uvScale, matId);
      this.addQuad(p100, p000, p010, p110, uvScale, matId);
      this.addQuad(p011, p111, p110, p010, uvScale, matId);
      this.addQuad(p000, p100, p101, p001, uvScale, matId);
      this.addQuad(p101, p100, p110, p111, uvScale, matId);
      this.addQuad(p000, p001, p011, p010, uvScale, matId);
    }

    /* Loft closed cross-section rings along Z (stations ordered from -Z nose to +Z tail).
       Each ring's points should be ordered CCW when looking from +Z toward -Z (i.e. angle increasing from +X toward +Y). */
    addLoft(rings, matBySegment, uvScale = 0.35, capStart = true, capEnd = true) {
      const segs = rings[0].length;
      for (let r = 0; r < rings.length - 1; r++) {
        const ringA = rings[r];
        const ringB = rings[r + 1];
        for (let s = 0; s < segs; s++) {
          const sNext = (s + 1) % segs;
          const a = ringA[s];
          const b = ringA[sNext];
          const c = ringB[sNext];
          const d = ringB[s];
          const matId = typeof matBySegment === 'function' ? matBySegment(r, s) : matBySegment;
          // Outward CCW check: ringA is smaller Z (more negative), ringB is larger Z.
          // Going a -> d -> c -> b gives outward normal for CCW rings around +Z.
          this.addQuad(a, d, c, b, uvScale, matId);
        }
      }

      if (capStart) {
        const first = rings[0];
        const cx = first.reduce((acc, p) => acc + p[0], 0) / segs;
        const cy = first.reduce((acc, p) => acc + p[1], 0) / segs;
        const cz = first.reduce((acc, p) => acc + p[2], 0) / segs;
        const center = [cx, cy, cz];
        const matId = typeof matBySegment === 'function' ? matBySegment(0, 0) : matBySegment;
        for (let s = 0; s < segs; s++) {
          const sNext = (s + 1) % segs;
          // Facing -Z
          this.addTri(center, first[sNext], first[s], [0.5, 0.5], [1, 0], [0, 0], matId);
        }
      }

      if (capEnd) {
        const last = rings[rings.length - 1];
        const cx = last.reduce((acc, p) => acc + p[0], 0) / segs;
        const cy = last.reduce((acc, p) => acc + p[1], 0) / segs;
        const cz = last.reduce((acc, p) => acc + p[2], 0) / segs;
        const center = [cx, cy, cz];
        const matId = typeof matBySegment === 'function' ? matBySegment(rings.length - 1, 0) : matBySegment;
        for (let s = 0; s < segs; s++) {
          const sNext = (s + 1) % segs;
          // Facing +Z
          this.addTri(center, last[s], last[sNext], [0.5, 0.5], [0, 0], [1, 0], matId);
        }
      }
    }

    /* Smooth lathed cylinder/nozzle centered at (cx, cy) along Z */
    addLatheZ(cx, cy, profile, radialSegs, matByRing, uvScale = 0.4) {
      const rings = [];
      for (let i = 0; i < profile.length; i++) {
        const [z, rad] = profile[i];
        const ring = [];
        for (let s = 0; s < radialSegs; s++) {
          const ang = (s / radialSegs) * Math.PI * 2;
          ring.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, z]);
        }
        rings.push(ring);
      }

      // Smooth normals along circular segments
      for (let r = 0; r < rings.length - 1; r++) {
        const z0 = profile[r][0], rad0 = profile[r][1];
        const z1 = profile[r + 1][0], rad1 = profile[r + 1][1];
        const dz = z1 - z0;
        const dr = rad1 - rad0;
        const matId = typeof matByRing === 'function' ? matByRing(r) : matByRing;

        for (let s = 0; s < radialSegs; s++) {
          const sNext = (s + 1) % radialSegs;
          const a0 = (s / radialSegs) * Math.PI * 2;
          const a1 = ((s + 1) / radialSegs) * Math.PI * 2;

          // Tangent along profile = (cos*dr, sin*dr, dz), tangent around = (-sin, cos, 0)
          // Outward normal ~ (cos*dz, sin*dz, -dr)
          const nl = Math.hypot(dz, dr) || 1;
          const nr = dz / nl;
          const nz = -dr / nl;

          const c0 = Math.cos(a0), si0 = Math.sin(a0);
          const c1 = Math.cos(a1), si1 = Math.sin(a1);

          const p00 = rings[r][s];
          const p01 = rings[r][sNext];
          const p11 = rings[r + 1][sNext];
          const p10 = rings[r + 1][s];

          const u0 = (s / radialSegs) * 2.0;
          const u1 = ((s + 1) / radialSegs) * 2.0;
          const v0 = z0 * uvScale;
          const v1 = z1 * uvScale;

          const i0 = this.pushVertex(p00[0], p00[1], p00[2], c0 * nr, si0 * nr, nz, u0, v0, matId);
          const i1 = this.pushVertex(p10[0], p10[1], p10[2], c0 * nr, si0 * nr, nz, u0, v1, matId);
          const i2 = this.pushVertex(p11[0], p11[1], p11[2], c1 * nr, si1 * nr, nz, u1, v1, matId);
          const i3 = this.pushVertex(p01[0], p01[1], p01[2], c1 * nr, si1 * nr, nz, u1, v0, matId);
          this.indices.push(i0, i1, i2, i0, i2, i3);
        }
      }
    }

    /* Elliptical toroidal warp field ring around Z axis with beveled rectangular cross-section */
    addEllipticalRing(zCenter, rx, ry, thicknessR, thicknessZ, segs, startAng, endAng, outerMat, innerEmissiveMat) {
      const closed = Math.abs(endAng - startAng - Math.PI * 2) < 1e-4;
      const count = closed ? segs : segs + 1;
      const pts = [];

      for (let i = 0; i < count; i++) {
        const t = i / segs;
        const a = startAng + (endAng - startAng) * t;
        const ca = Math.cos(a), sa = Math.sin(a);
        const cx = ca * rx;
        const cy = sa * ry;

        // Outward radial normal of ellipse
        let nx = ca / rx;
        let ny = sa / ry;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;

        const outX = cx + nx * thicknessR * 0.5;
        const outY = cy + ny * thicknessR * 0.5;
        const inX = cx - nx * thicknessR * 0.5;
        const inY = cy - ny * thicknessR * 0.5;
        const zF = zCenter - thicknessZ * 0.5;
        const zB = zCenter + thicknessZ * 0.5;

        pts.push([
          [outX, outY, zF], // 0: outer front
          [outX, outY, zB], // 1: outer back
          [inX, inY, zB],   // 2: inner back
          [inX, inY, zF]    // 3: inner front
        ]);
      }

      const stepCount = closed ? segs : segs;
      for (let i = 0; i < stepCount; i++) {
        const j = closed ? (i + 1) % segs : i + 1;
        const A = pts[i];
        const B = pts[j];
        // Outer rim
        this.addQuad(A[0], A[1], B[1], B[0], 0.5, outerMat);
        // Aft rim (+Z)
        this.addQuad(A[1], A[2], B[2], B[1], 0.5, outerMat);
        // Inner glowing plasma field channel!
        this.addQuad(A[2], A[3], B[3], B[2], 0.5, innerEmissiveMat);
        // Fore rim (-Z)
        this.addQuad(A[3], A[0], B[0], B[3], 0.5, outerMat);
      }
    }

    /* Swept faceted delta wing / stabilizer airfoil */
    addSweptFoil(rootLE, rootTE, tipLE, tipTE, rootThick, tipThick, sideSign, mainMat, leadingEdgeMat) {
      const rMid = [
        (rootLE[0] * 0.65 + rootTE[0] * 0.35),
        (rootLE[1] * 0.65 + rootTE[1] * 0.35),
        (rootLE[2] * 0.65 + rootTE[2] * 0.35)
      ];
      const tMid = [
        (tipLE[0] * 0.65 + tipTE[0] * 0.35),
        (tipLE[1] * 0.65 + tipTE[1] * 0.35),
        (tipLE[2] * 0.65 + tipTE[2] * 0.35)
      ];

      const rTop = [rMid[0], rMid[1] + rootThick * 0.58, rMid[2]];
      const rBot = [rMid[0], rMid[1] - rootThick * 0.42, rMid[2]];
      const tTop = [tMid[0], tMid[1] + tipThick * 0.58, tMid[2]];
      const tBot = [tMid[0], tMid[1] - tipThick * 0.42, tMid[2]];

      const q = (a, b, c, d, m) => {
        if (sideSign > 0) this.addQuad(a, b, c, d, 0.35, m);
        else this.addQuad(d, c, b, a, 0.35, m);
      };

      // Upper leading bevel (dark thermal edge) & upper aft wing surface
      q(rootLE, rTop, tTop, tipLE, leadingEdgeMat);
      q(rTop, rootTE, tipTE, tTop, mainMat);
      // Lower leading bevel & lower aft surface
      q(tipLE, tBot, rBot, rootLE, leadingEdgeMat);
      q(tBot, tipTE, rootTE, rBot, 1);

      // Tip cap
      if (sideSign > 0) {
        this.addTri(tipLE, tTop, tBot, [0, 0], [0.5, 1], [0.5, 0], leadingEdgeMat);
        this.addTri(tTop, tipTE, tBot, [0.5, 1], [1, 0], [0.5, 0], mainMat);
      } else {
        this.addTri(tipLE, tBot, tTop, [0, 0], [0.5, 0], [0.5, 1], leadingEdgeMat);
        this.addTri(tTop, tBot, tipTE, [0.5, 1], [0.5, 0], [1, 0], mainMat);
      }
    }

    build() {
      return {
        vertices: new Float32Array(this.verts),
        indices: new Uint32Array(this.indices),
        indexCount: this.indices.length
      };
    }
  }

  /* Helper: chined 8-vertex fuselage cross-section CCW around +Z */
  function makeHullRing(z, halfW, topH, botH, chineY, deckW, keelW) {
    return [
      [halfW, chineY, z],        // 0: starboard chine
      [deckW, topH, z],          // 1: starboard dorsal shoulder
      [-deckW, topH, z],         // 2: port dorsal shoulder
      [-halfW, chineY, z],       // 3: port chine
      [-halfW * 0.86, chineY - 0.14, z], // 4: port lower chine
      [-keelW, -botH, z],        // 5: port ventral keel
      [keelW, -botH, z],         // 6: starboard ventral keel
      [halfW * 0.86, chineY - 0.14, z]   // 7: starboard lower chine
    ];
  }

  function buildStarshipMesh() {
    const mb = new MeshBuilder();

    // 1. Primary Sculpted Chined Needle-Delta Fuselage (-7.8 nose to +4.55 aft bulkhead)
    const hullStations = [
      // z,     halfW, topH,  botH,  chineY, deckW, keelW
      [-7.80,   0.04,  0.02,  0.03, -0.01,  0.02,  0.02],
      [-6.85,   0.26,  0.14,  0.14, -0.02,  0.13,  0.11],
      [-5.40,   0.62,  0.30,  0.26, -0.04,  0.34,  0.26],
      [-3.95,   0.98,  0.47,  0.36, -0.05,  0.54,  0.42],
      [-2.35,   1.28,  0.56,  0.44, -0.05,  0.66,  0.56],
      [-0.45,   1.48,  0.64,  0.48, -0.04,  0.76,  0.68],
      [ 1.55,   1.58,  0.68,  0.50, -0.04,  0.80,  0.72],
      [ 3.25,   1.44,  0.62,  0.46, -0.04,  0.72,  0.64],
      [ 4.55,   1.12,  0.52,  0.40, -0.03,  0.56,  0.48]
    ];

    const hullRings = hullStations.map(st => makeHullRing(st[0], st[1], st[2], st[3], st[4], st[5], st[6]));
    mb.addLoft(hullRings, (r, s) => {
      // Bottom keel & lower flanks get dark carbon-titanium thermal shielding (mat=1)
      if (s === 4 || s === 5 || s === 6) return 1;
      // Nose tip thermal cap
      if (r === 0) return 1;
      // Brushed alloy trim along aft bulkhead collar
      if (r === hullRings.length - 2) return 2;
      return 0; // Satin ceramic-titanium primary hull plating
    }, 0.34, true, true);

    // 2. Forward Nose Sensor Lance
    mb.addLatheZ(0, -0.01, [
      [-8.75, 0.004],
      [-8.25, 0.024],
      [-7.75, 0.055]
    ], 8, 2, 1.0);

    // 3. Flush Armored Cockpit Canopy (sits cleanly on forward fuselage -3.9 to -1.55)
    const canopyRings = [
      makeHullRing(-4.15, 0.42, 0.46, -0.34, 0.39, 0.24, 0.34),
      makeHullRing(-3.35, 0.56, 0.72, -0.44, 0.50, 0.32, 0.46),
      makeHullRing(-2.40, 0.62, 0.80, -0.48, 0.54, 0.38, 0.52),
      makeHullRing(-1.45, 0.56, 0.74, -0.50, 0.52, 0.34, 0.48),
      makeHullRing(-0.55, 0.42, 0.62, -0.50, 0.50, 0.26, 0.36)
    ];
    mb.addLoft(canopyRings, (r, s) => {
      // Forward & side glazed windscreen panels = sapphire reflective glass (mat=3)
      if ((r === 0 || r === 1 || r === 2) && (s === 0 || s === 1 || s === 2)) return 3;
      return 1; // Dark titanium canopy frame & rear fairing
    }, 0.5, true, true);

    // Subtle cockpit brow frame dividers
    mb.addBox(0, 0.78, -2.55, 0.06, 0.08, 1.85, 1, 0.5);

    // 4. Dorsal Avionics Spine & Aft Radiator Fairing
    const spineRings = [
      makeHullRing(-0.65, 0.36, 0.78, -0.56, 0.64, 0.20, 0.30),
      makeHullRing( 1.25, 0.44, 0.88, -0.60, 0.70, 0.22, 0.36),
      makeHullRing( 3.15, 0.38, 0.84, -0.56, 0.66, 0.18, 0.32),
      makeHullRing( 4.35, 0.26, 0.64, -0.48, 0.54, 0.12, 0.22)
    ];
    mb.addLoft(spineRings, (r, s) => (s === 1 ? 2 : 1), 0.4, true, true);

    // Dorsal emissive telemetry / plasma conduit strip running down spine
    mb.addBox(0, 0.885, 1.35, 0.09, 0.035, 3.2, 4, 0.5);

    // Swept Dorsal Tail Stabilizer Fin (angled crisply aft)
    const finRootLE = [0.0, 0.82, 1.45];
    const finRootTE = [0.0, 0.68, 4.35];
    const finTipLE  = [0.0, 1.92, 3.35];
    const finTipTE  = [0.0, 1.86, 4.68];
    const finMidR   = [0.0, 0.78, 2.35];
    const finMidT   = [0.0, 1.90, 3.85];
    const rLeft = [-0.14, finMidR[1], finMidR[2]];
    const rRight = [0.14, finMidR[1], finMidR[2]];
    const tLeft = [-0.045, finMidT[1], finMidT[2]];
    const tRight = [0.045, finMidT[1], finMidT[2]];
    mb.addQuad(finRootLE, finTipLE, tRight, rRight, 0.4, 1);
    mb.addQuad(rRight, tRight, finTipTE, finRootTE, 0.4, 0);
    mb.addQuad(finTipLE, finRootLE, rLeft, tLeft, 0.4, 1);
    mb.addQuad(tLeft, rLeft, finRootTE, finTipTE, 0.4, 0);
    mb.addTri(finTipLE, tLeft, tRight, [0, 0], [0.5, 1], [0.5, 0], 1);
    mb.addTri(tLeft, finTipTE, tRight, [0.5, 1], [1, 0], [0.5, 0], 2);

    // Dorsal white aviation strobe beacon on fin tip (mat=8)
    mb.addBox(0, 1.92, 4.65, 0.09, 0.08, 0.14, 8, 1.0);

    // 5. Swept Delta Main Wings + Canted Wingtip Stabilizers (Left & Right)
    for (const side of [-1, 1]) {
      // Inner wing from fuselage to outboard nacelle pylon
      mb.addSweptFoil(
        [side * 1.15, -0.02, -1.65],
        [side * 1.25, -0.04,  3.75],
        [side * 2.85,  0.00,  0.45],
        [side * 2.85,  0.00,  4.05],
        0.34, 0.24, side, 0, 1
      );

      // Outer swept delta wing beyond nacelle
      mb.addSweptFoil(
        [side * 3.05,  0.00,  0.95],
        [side * 3.05,  0.00,  3.85],
        [side * 5.25,  0.18,  2.95],
        [side * 5.25,  0.16,  4.35],
        0.22, 0.09, side, 0, 1
      );

      // Canted wingtip vertical winglets
      mb.addSweptFoil(
        [side * 5.22, 0.17, 2.98],
        [side * 5.22, 0.16, 4.32],
        [side * 5.62, 0.88, 3.85],
        [side * 5.62, 0.86, 4.62],
        0.08, 0.04, side, 2, 1
      );

      // Wingtip navigation lights: Port (-X) = crimson (mat=6), Starboard (+X) = emerald (mat=7)
      mb.addBox(side * 5.64, 0.87, 4.22, 0.09, 0.08, 0.24, side < 0 ? 6 : 7, 1.0);

      // Ventral canted strake fins under aft hull
      mb.addSweptFoil(
        [side * 0.78, -0.44, 1.35],
        [side * 0.72, -0.40, 4.15],
        [side * 1.35, -1.04, 3.15],
        [side * 1.35, -1.00, 4.45],
        0.12, 0.05, side, 1, 2
      );

      // 6. Outboard Alcubierre Warp Drive Nacelles (x = ±2.90)
      const nx = side * 2.90;
      const nacelleProfile = [
        [0.05, 0.06],
        [0.35, 0.26],
        [0.85, 0.39],
        [1.95, 0.43],
        [3.65, 0.41],
        [4.55, 0.35],
        [4.88, 0.39],
        [5.22, 0.33],
        [5.18, 0.25],
        [4.75, 0.18]
      ];
      mb.addLatheZ(nx, 0.02, nacelleProfile, 14, (r) => {
        if (r === 0) return 4; // Forward magnetic scoop glow ring
        if (r === 5 || r === 6) return 2; // Brushed titanium nozzle collar
        if (r === 7) return 1; // Dark engine bell lip
        if (r >= 8) return 5;  // Glowing inner plasma thruster throat!
        return r % 2 === 0 ? 0 : 1;
      }, 0.5);

      // Recessed longitudinal glowing warp plasma rails on top, bottom, and outer face of each nacelle
      mb.addBox(nx, 0.435, 2.35, 0.11, 0.04, 2.85, 4, 0.5);
      mb.addBox(nx, -0.395, 2.35, 0.11, 0.04, 2.85, 4, 0.5);
      mb.addBox(nx + side * 0.435, 0.02, 2.35, 0.04, 0.12, 2.85, 4, 0.5);

      // Subtle glowing plasma core disc inside outboard nozzle
      mb.addLatheZ(nx, 0.02, [
        [4.74, 0.001],
        [4.76, 0.19]
      ], 12, 5, 1.0);
    }

    // 7. Twin Elliptical Relativistic Warp Field Rings encircling the aft section!
    // Connects smoothly across the twin nacelles (rx = 2.94, ry = 1.44)
    mb.addEllipticalRing(2.15, 2.94, 1.44, 0.16, 0.34, 48, 0, Math.PI * 2, 1, 4);
    mb.addEllipticalRing(3.15, 2.94, 1.44, 0.13, 0.24, 48, 0, Math.PI * 2, 2, 4);

    // Structural mounting pylons linking dorsal & ventral fuselage to the warp field rings
    mb.addBox(0, 1.08, 2.65, 0.22, 0.62, 1.35, 1, 0.4);
    mb.addBox(0, -0.94, 2.65, 0.22, 0.92, 1.35, 1, 0.4);

    // 8. Central Primary Toroidal Plasma Drive Nozzle (x = 0, y = -0.02, z = 4.55 .. 5.55)
    mb.addLatheZ(0, -0.02, [
      [4.50, 0.72],
      [4.80, 0.62],
      [5.08, 0.70],
      [5.48, 0.58],
      [5.44, 0.48],
      [4.92, 0.36],
      [4.82, 0.01]
    ], 24, (r) => {
      if (r === 0 || r === 2) return 2; // Brushed metallic confinement rings
      if (r === 1 || r === 3) return 1; // Dark carbon-titanium bell
      return 5; // Incandescent central plasma core chamber!
    }, 0.45);

    // Outer magnetic stabilizer petals around central nozzle
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(ang) * 0.73;
      const py = -0.02 + Math.sin(ang) * 0.73;
      mb.addBox(px, py, 5.02, 0.12, 0.12, 0.66, 2, 0.5);
    }

    return mb.build();
  }

  /* Volumetric Multi-Layer Plasma Plume Geometry for the 3 Engine Nozzles */
  function buildPlumeMesh() {
    // Each vertex: pos(3), uv(2), plumeParams(3) => [layer(0=core,1=mid,2=halo), engineIdx(0=center,1=L,2=R), axialT(0..1)]
    const verts = [];
    const indices = [];
    let vCount = 0;

    const engines = [
      { x: 0.0,   y: -0.02, z: 5.38, r0: 0.46, len: 6.2, idx: 0 },
      { x: -2.90, y:  0.02, z: 5.18, r0: 0.24, len: 4.5, idx: 1 },
      { x:  2.90, y:  0.02, z: 5.18, r0: 0.24, len: 4.5, idx: 2 }
    ];

    const layers = [
      { scaleR: 0.68, scaleL: 0.75, id: 0.0 }, // White-hot inner Mach core
      { scaleR: 1.05, scaleL: 1.05, id: 1.0 }, // Electric plasma jet
      { scaleR: 1.55, scaleL: 1.38, id: 2.0 }  // Soft ionized outer bloom halo
    ];

    const radialSegs = 20;
    const axialSegs = 12;

    for (const eng of engines) {
      for (const layer of layers) {
        const baseV = vCount;
        for (let a = 0; a <= axialSegs; a++) {
          const t = a / axialSegs; // 0 at nozzle exit, 1 at plume tip
          // Slight expansion then smooth aerodynamic taper to a point
          const envelope = Math.pow(1.0 - t, 0.72) * (1.0 + 0.18 * Math.sin(t * Math.PI));
          const rad = eng.r0 * layer.scaleR * Math.max(0.015, envelope);
          const z = eng.z + t * eng.len * layer.scaleL;

          for (let s = 0; s <= radialSegs; s++) {
            const u = s / radialSegs;
            const ang = u * Math.PI * 2;
            const px = eng.x + Math.cos(ang) * rad;
            const py = eng.y + Math.sin(ang) * rad;
            verts.push(px, py, z, u, t, layer.id, eng.idx, t);
            vCount++;
          }
        }

        const stride = radialSegs + 1;
        for (let a = 0; a < axialSegs; a++) {
          for (let s = 0; s < radialSegs; s++) {
            const i0 = baseV + a * stride + s;
            const i1 = i0 + stride;
            const i2 = i1 + 1;
            const i3 = i0 + 1;
            indices.push(i0, i1, i2, i0, i2, i3);
          }
        }
      }
    }

    return {
      vertices: new Float32Array(verts),
      indices: new Uint32Array(indices),
      indexCount: indices.length
    };
  }

  /* Open Parabolic Warp Slipstream / Cherenkov Shock Envelope around the Ship */
  function buildWarpShellMesh() {
    // Vertex: pos(3), uv(2) where u = around [0..1], v = nose-to-aft [0..1]
    const verts = [];
    const indices = [];
    const radialSegs = 48;
    const axialSegs = 28;

    for (let a = 0; a <= axialSegs; a++) {
      const v = a / axialSegs;
      // Extends from ahead of the nose (-18) past the aft wake (+22)
      const z = -18.0 + v * 40.0;
      // Smooth aerodynamic warp-bubble profile tapering toward forward apex
      const rx = 1.6 + Math.pow(v, 0.62) * 8.2;
      const ry = 1.2 + Math.pow(v, 0.62) * 5.6;

      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const ang = u * Math.PI * 2;
        verts.push(Math.cos(ang) * rx, Math.sin(ang) * ry, z, u, v);
      }
    }

    const stride = radialSegs + 1;
    for (let a = 0; a < axialSegs; a++) {
      for (let s = 0; s < radialSegs; s++) {
        const i0 = a * stride + s;
        const i1 = i0 + stride;
        const i2 = i1 + 1;
        const i3 = i0 + 1;
        indices.push(i0, i1, i2, i0, i2, i3);
      }
    }

    return {
      vertices: new Float32Array(verts),
      indices: new Uint32Array(indices),
      indexCount: indices.length
    };
  }

  /* Bespoke 3D Cockpit Flight Deck Frame (rendered in ship-space around pilot eye at [0, 0.56, -2.55]) */
  function buildCockpitMesh() {
    const mb = new MeshBuilder();
    const eyeY = 0.56;
    const eyeZ = -2.55;

    // 1. Wide sealed lower anti-glare instrument console + cockpit floor skirt (zero star leakage below dash)
    const cowlSegs = 20;
    const cowlPts = [];
    for (let i = 0; i <= cowlSegs; i++) {
      const t = i / cowlSegs;
      const ang = -Math.PI * 0.72 + t * Math.PI * 1.44;
      const rDeck = 0.62;
      const rFar = 1.48;
      const sx = Math.sin(ang);
      const cz = -Math.cos(ang);
      const centerDip = Math.cos(ang) * 0.035;
      const yDeck = eyeY - 0.36 - centerDip;
      cowlPts.push({
        // Sealed back edge tucked underneath pilot seat so wide 110-deg FOV never sees past bottom of dash
        seatLip: [sx * 0.14, eyeY - 0.85, eyeZ + 0.12],
        nearBot: [sx * 0.46, eyeY - 0.62, eyeZ + cz * 0.46],
        nearTop: [sx * rDeck, yDeck,       eyeZ + cz * rDeck],
        farTop:  [sx * rFar,  yDeck - 0.10, eyeZ + cz * rFar]
      });
    }

    for (let i = 0; i < cowlSegs; i++) {
      const A = cowlPts[i];
      const B = cowlPts[i + 1];
      // Sealed lower floor skirt under console
      mb.addQuad(A.seatLip, B.seatLip, B.nearBot, A.nearBot, 0.6, 1);
      // Angled instrument console face
      mb.addQuad(A.nearBot, B.nearBot, B.nearTop, A.nearTop, 0.7, 1);
      // Matte dark anti-glare upper dash deck
      mb.addQuad(A.nearTop, B.nearTop, B.farTop, A.farTop, 0.7, 1);
    }

    // Crisp thin recessed cyan instrument accent line nestled cleanly along the glare-shield lip
    for (let i = 6; i < cowlSegs - 6; i++) {
      const A = cowlPts[i];
      const B = cowlPts[i + 1];
      const a0 = [A.nearTop[0] * 0.965, A.nearTop[1] - 0.012, A.nearTop[2] + 0.022];
      const b0 = [B.nearTop[0] * 0.965, B.nearTop[1] - 0.012, B.nearTop[2] + 0.022];
      const a1 = [A.nearTop[0] * 0.955, A.nearTop[1] - 0.026, A.nearTop[2] + 0.028];
      const b1 = [B.nearTop[0] * 0.955, B.nearTop[1] - 0.026, B.nearTop[2] + 0.028];
      mb.addQuad(a1, b1, b0, a0, 1.0, 4);
    }

    // 2. High panoramic upper canopy brow & sealed overhead roof bulkhead (zero star leakage above brow)
    const browSegs = 20;
    const browPts = [];
    for (let i = 0; i <= browSegs; i++) {
      const t = i / browSegs;
      const ang = -Math.PI * 0.70 + t * Math.PI * 1.40;
      const rIn = 0.68;
      const rOut = 1.18;
      const sx = Math.sin(ang);
      const cz = -Math.cos(ang);
      const archLift = Math.cos(ang) * 0.075;
      const yBrow = eyeY + 0.44 + archLift;
      browPts.push({
        roofBack: [sx * 0.14, eyeY + 0.86, eyeZ + 0.18],
        inBot:    [sx * rIn,  yBrow,       eyeZ + cz * rIn],
        outBot:   [sx * rOut, yBrow - 0.07, eyeZ + cz * rOut]
      });
    }
    for (let i = 0; i < browSegs; i++) {
      const A = browPts[i];
      const B = browPts[i + 1];
      // Sealed overhead ceiling behind pilot brow
      mb.addQuad(A.inBot, B.inBot, B.roofBack, A.roofBack, 0.6, 1);
      // Underside visor rim of canopy brow
      mb.addQuad(A.outBot, B.outBot, B.inBot, A.inBot, 0.7, 1);
    }

    // 3. Sleek angled Left & Right Armored Canopy A-Pillars tucked cleanly behind brow & dash rim
    for (const side of [-1, 1]) {
      const angBot = side * 0.82;
      const angTop = side * 0.74;
      const rBot = 0.92;
      const rTop = 0.92;

      const yBot = eyeY - 0.42 - Math.cos(angBot) * 0.035;
      const yTop = eyeY + 0.41 + Math.cos(angTop) * 0.075;

      const botC = [Math.sin(angBot) * rBot, yBot, eyeZ - Math.cos(angBot) * rBot];
      const topC = [Math.sin(angTop) * rTop, yTop, eyeZ - Math.cos(angTop) * rTop];

      const txB = Math.cos(angBot) * 0.024;
      const tzB = Math.sin(angBot) * 0.024;
      const txT = Math.cos(angTop) * 0.022;
      const tzT = Math.sin(angTop) * 0.022;

      const depthB = [Math.sin(angBot) * 0.08, 0, -Math.cos(angBot) * 0.08];
      const depthT = [Math.sin(angTop) * 0.08, 0, -Math.cos(angTop) * 0.08];

      const bL = [botC[0] - txB, botC[1], botC[2] - tzB];
      const bR = [botC[0] + txB, botC[1], botC[2] + tzB];
      const tL = [topC[0] - txT, topC[1], topC[2] - tzT];
      const tR = [topC[0] + txT, topC[1], topC[2] + tzT];

      const bLo = [bL[0] + depthB[0], bL[1], bL[2] + depthB[2]];
      const bRo = [bR[0] + depthB[0], bR[1], bR[2] + depthB[2]];
      const tLo = [tL[0] + depthT[0], tL[1], tL[2] + depthT[2]];
      const tRo = [tR[0] + depthT[0], tR[1], tR[2] + depthT[2]];

      mb.addQuad(bL, bR, tR, tL, 1.0, 1);
      mb.addQuad(bLo, bL, tL, tLo, 1.0, 2);
      mb.addQuad(bR, bRo, tRo, tR, 1.0, 2);
    }

    // 4. Subtle sculpted forward nose spire visible low through the panoramic windscreen
    const noseStub = [
      makeHullRing(-7.80, 0.04, -0.26, 0.34, -0.30, 0.02, 0.02),
      makeHullRing(-6.50, 0.28, -0.14, 0.36, -0.24, 0.14, 0.12),
      makeHullRing(-4.85, 0.64, -0.02, 0.38, -0.18, 0.32, 0.26)
    ];
    mb.addLoft(noseStub, (r, s) => (r === 0 ? 1 : 0), 0.35, true, false);

    return mb.build();
  }

  global.FTL = global.FTL || {};
  global.FTL.Starship = {
    buildStarshipMesh,
    buildPlumeMesh,
    buildWarpShellMesh,
    buildCockpitMesh
  };
})(window);
