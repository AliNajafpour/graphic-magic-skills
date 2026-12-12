/* Custom WebGL2 GLSL 300 es Shaders: Relativistic Sky/Nebula, Cook-Torrance PBR Starship,
 * Volumetric Star Streaks, Plasma Plumes, Warp Slipstream, and HDR Bloom Post-Processing.
 */
(function (global) {
  'use strict';

  const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.9999, 1.0);
}
`;

  /* 1. Deep-Space Distant Nebula & Relativistic Aberration / Doppler Sky Dome */
  const SKY_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uBeta;
uniform float uJumpSurge;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  mat3 rot = mat3(
     0.00,  0.80,  0.60,
    -0.80,  0.36, -0.48,
    -0.60, -0.48,  0.64
  );
  for (int i = 0; i < 5; i++) {
    v += a * noise3D(p);
    p = rot * p * 2.04 + vec3(1.7, 9.2, 4.1);
    a *= 0.5;
  }
  return v;
}

/* Smooth artistic relativistic Doppler color shift: shift > 0 blueshift, shift < 0 redshift */
vec3 applyDopplerShift(vec3 col, float shift) {
  float blueAmt = clamp(shift, 0.0, 1.0);
  float redAmt = clamp(-shift, 0.0, 1.0);

  vec3 blueshifted = vec3(
    col.r * (1.0 - 0.52 * blueAmt) + col.b * 0.25 * blueAmt,
    col.g * (1.0 - 0.14 * blueAmt) + col.b * 0.35 * blueAmt,
    col.b * (1.0 + 0.55 * blueAmt) + (col.r + col.g) * 0.34 * blueAmt
  );
  vec3 redshifted = vec3(
    col.r * (1.0 + 0.45 * redAmt) + col.g * 0.28 * redAmt,
    col.g * (1.0 - 0.38 * redAmt),
    col.b * (1.0 - 0.72 * redAmt)
  );
  return mix(mix(col, blueshifted, blueAmt), redshifted, redAmt);
}

void main() {
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 worldFar = uInvViewProj * ndc;
  vec3 viewDir = normalize(worldFar.xyz / worldFar.w - uCamPos);

  // Forward velocity vector is -Z
  vec3 fwd = vec3(0.0, 0.0, -1.0);
  float cosT = dot(viewDir, fwd);

  // Relativistic aberration of light (visually capped so forward nebula stays legible at 1.0c)
  float betaAb = clamp(uBeta * 0.84, 0.0, 0.84);
  float cosRest = (cosT - betaAb) / max(0.08, 1.0 - betaAb * cosT);
  vec3 perp = viewDir - fwd * cosT;
  float perpLen = length(perp);
  vec3 perpDir = perpLen > 1e-5 ? perp / perpLen : vec3(1.0, 0.0, 0.0);
  float sinRest = sqrt(max(0.0, 1.0 - cosRest * cosRest));
  vec3 skyDir = normalize(fwd * cosRest + perpDir * sinRest);

  // Tilted galactic plane & domain-warped distant emission/reflection nebula
  vec3 galCoord = vec3(
    skyDir.x * 0.92 - skyDir.y * 0.38,
    skyDir.x * 0.38 + skyDir.y * 0.92,
    skyDir.z
  );
  float galBand = exp(-abs(galCoord.y + 0.08 * sin(galCoord.x * 3.0)) * 4.2);

  vec3 warp = vec3(
    fbm(skyDir * 2.2 + vec3(0.0, 1.4, 2.3)),
    fbm(skyDir * 2.2 + vec3(4.1, 2.8, 0.7)),
    fbm(skyDir * 2.2 + vec3(1.9, 6.3, 3.5))
  );
  float cloudA = fbm(skyDir * 2.6 + warp * 1.15);
  float cloudB = fbm(skyDir * 5.2 - warp * 0.85 + vec3(3.2));
  float dustLane = smoothstep(0.46, 0.74, fbm(skyDir * 4.4 + warp * 0.65 + vec3(7.1)));

  // Authentic deep-space palette: obsidian void, cool reflection dust, warm ionized hydrogen ochre
  vec3 colVoid = vec3(0.008, 0.013, 0.024);
  vec3 colSlateDust = vec3(0.045, 0.115, 0.195);
  vec3 colCeruleanGlow = vec3(0.11, 0.29, 0.46);
  vec3 colOchreEmission = vec3(0.44, 0.19, 0.09);
  vec3 colAmberCore = vec3(0.72, 0.42, 0.22);

  float nebMask = smoothstep(0.32, 0.82, cloudA) * (0.42 + 0.88 * galBand);
  float warmMask = smoothstep(0.50, 0.86, cloudB) * smoothstep(0.36, 0.78, cloudA) * (0.35 + 0.9 * galBand);

  vec3 neb = colVoid;
  neb += colSlateDust * nebMask * 0.92;
  neb += colCeruleanGlow * pow(nebMask, 1.8) * 0.68;
  neb += colOchreEmission * warmMask * 0.78;
  neb += colAmberCore * pow(warmMask, 2.4) * 0.55;

  // Dark cosmic molecular dust absorption lanes for true depth
  neb *= (1.0 - dustLane * 0.62 * galBand);

  // Subtle distant pinpoint background star dust (fades at high aberration to avoid pixel noise)
  vec3 starCell = floor(skyDir * 260.0);
  float sRand = hash31(starCell);
  if (sRand > 0.9925) {
    vec3 cellCenter = normalize(starCell + 0.5);
    float dAng = length(skyDir - cellCenter) * 260.0;
    float spark = exp(-dAng * dAng * 10.5) * smoothstep(0.9925, 0.9995, sRand);
    vec3 sCol = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), fract(sRand * 97.3));
    neb += sCol * spark * (1.25 * (1.0 - uBeta * 0.45));
  }

  // Relativistic Doppler shift & beaming intensity
  float betaEff = clamp(uBeta, 0.0, 0.96);
  float gamma = inversesqrt(1.0 - betaEff * betaEff);
  float doppler = 1.0 / max(0.22, gamma * (1.0 - betaEff * cosT));
  float shiftParam = clamp(log(doppler) * 0.72, -1.0, 1.0);

  neb = applyDopplerShift(neb, shiftParam);

  // Relativistic headlight beaming amplification ahead & dimming astern (controlled HDR range)
  float beaming = mix(1.0, clamp(pow(doppler, 0.55), 0.22, 1.65), smoothstep(0.15, 0.95, uBeta));
  neb *= beaming;

  // Forward velocity apex relativistic blueshift corona + Einstein ring shimmer near 1.0c
  float apexMask = pow(max(0.0, cosT), 12.0);
  float apexTight = pow(max(0.0, cosT), 48.0);
  float ringAngle = acos(clamp(cosT, -1.0, 1.0));
  float einsteinRing = exp(-pow((ringAngle - mix(0.42, 0.22, uBeta)) * 13.0, 2.0));

  float relStrength = smoothstep(0.48, 1.0, uBeta);
  vec3 apexGlow = vec3(0.16, 0.44, 0.88) * apexMask * relStrength * (0.32 + uJumpSurge * 0.35);
  apexGlow += vec3(0.55, 0.78, 1.15) * apexTight * smoothstep(0.78, 1.0, uBeta) * (0.52 + uJumpSurge * 0.55);
  apexGlow += vec3(0.24, 0.62, 1.08) * einsteinRing * smoothstep(0.76, 1.0, uBeta) * (0.26 + 0.28 * uJumpSurge);

  fragColor = vec4(neb + apexGlow, 1.0);
}
`;

  /* 2. Cook-Torrance PBR Starship & Cockpit Interior Shader */
  const SHIP_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aMatId;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUv;
out float vMatId;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUv = aUv;
  vMatId = aMatId;
  gl_Position = uViewProj * wp;
}
`;

  const SHIP_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUv;
in float vMatId;

out vec4 fragColor;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uPbrMap;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uBeta;
uniform float uThrust;
uniform float uJumpSurge;
uniform float uIsCockpit;

const float PI = 3.14159265359;

/* Derivative-based tangent frame so procedural meshes get crisp normal-mapped panel seams */
vec3 perturbNormal(vec3 N, vec3 pos, vec2 uv, float strength) {
  vec3 dp1 = dFdx(pos);
  vec3 dp2 = dFdy(pos);
  vec2 duv1 = dFdx(uv);
  vec2 duv2 = dFdy(uv);

  vec3 dp2perp = cross(dp2, N);
  vec3 dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float invmax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-6);
  mat3 TBN = mat3(T * invmax, B * invmax, N);

  vec3 mapN = texture(uNormalMap, uv).xyz * 2.0 - 1.0;
  mapN.xy *= strength;
  return normalize(TBN * mapN);
}

float distributionGGX(vec3 N, vec3 H, float roughness) {
  float a = roughness * roughness;
  float a2 = a * a;
  float NdotH = max(dot(N, H), 0.0);
  float denom = (NdotH * NdotH * (a2 - 1.0) + 1.0);
  return a2 / max(PI * denom * denom, 1e-5);
}

float geometrySmith(float NdotV, float NdotL, float roughness) {
  float r = roughness + 1.0;
  float k = (r * r) / 8.0;
  float gv = NdotV / (NdotV * (1.0 - k) + k);
  float gl = NdotL / (NdotL * (1.0 - k) + k);
  return gv * gl;
}

vec3 fresnelSchlick(float cosTheta, vec3 F0) {
  return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

vec3 evalLight(vec3 N, vec3 V, vec3 L, vec3 radiance, vec3 albedo, float metallic, float roughness, vec3 F0) {
  vec3 H = normalize(V + L);
  float NdotL = max(dot(N, L), 0.0);
  if (NdotL <= 0.0) return vec3(0.0);
  float NdotV = max(dot(N, V), 0.001);

  float D = distributionGGX(N, H, roughness);
  float G = geometrySmith(NdotV, NdotL, roughness);
  vec3 F = fresnelSchlick(max(dot(H, V), 0.0), F0);

  vec3 spec = (D * G * F) / max(4.0 * NdotV * NdotL, 0.001);
  vec3 kD = (1.0 - F) * (1.0 - metallic);
  return (kD * albedo / PI + spec) * radiance * NdotL;
}

/* Procedural environment reflection matching our nebula + relativistic blueshift */
vec3 sampleEnv(vec3 R) {
  float up = R.y * 0.5 + 0.5;
  vec3 base = mix(vec3(0.03, 0.05, 0.09), vec3(0.14, 0.22, 0.34), up);
  float fwd = max(0.0, -R.z);
  vec3 apex = vec3(0.32, 0.68, 1.15) * pow(fwd, 5.0) * (0.25 + 1.45 * uBeta);
  float warmRim = pow(max(0.0, dot(R, normalize(vec3(0.65, 0.35, -0.45)))), 8.0);
  return base + apex + vec3(0.45, 0.34, 0.24) * warmRim * (1.0 - 0.45 * uBeta);
}

void main() {
  vec3 geomN = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  int matId = int(floor(vMatId + 0.5));

  vec3 texAlb = texture(uAlbedoMap, vUv).rgb;
  vec3 texPbr = texture(uPbrMap, vUv).rgb;

  vec3 albedo = texAlb;
  float metallic = 0.42;
  float roughness = 0.38;
  float normalStr = 0.72;
  vec3 emissive = vec3(0.0);

  // Velocity-coupled spectral plasma color (calm cyan at 0.1c -> incandescent blue-white at 1.0c)
  vec3 plasmaLow = vec3(0.18, 0.76, 1.05);
  vec3 plasmaHigh = vec3(0.72, 0.94, 1.45);
  vec3 plasmaColor = mix(plasmaLow, plasmaHigh, smoothstep(0.25, 1.0, uBeta));

  if (matId == 0) {
    // Primary satin ceramic-titanium aerospace hull (controlled roughness so panels never clip flat white)
    albedo = mix(vec3(0.66, 0.72, 0.79), texAlb * 0.92, 0.80);
    metallic = mix(0.30, 0.62, texPbr.r);
    roughness = mix(0.32, 0.56, texPbr.g);
    normalStr = 0.95;
    // Subtle recessed cabin/sensor slit lights
    emissive = vec3(0.65, 0.86, 1.0) * texPbr.b * (0.22 + 0.28 * (1.0 - uIsCockpit));
  } else if (matId == 1) {
    // Dark carbon-titanium thermal armor & cockpit structural frame
    albedo = mix(vec3(0.065, 0.082, 0.108), texAlb * 0.18, 0.50);
    metallic = 0.64;
    roughness = mix(0.36, 0.56, texPbr.g);
    normalStr = 0.68;
  } else if (matId == 2) {
    // Brushed polished titanium alloy trim & nozzle rings
    albedo = vec3(0.50, 0.57, 0.65);
    metallic = 0.88;
    roughness = 0.28;
    normalStr = 0.35;
  } else if (matId == 3) {
    // Armored sapphire reflective cockpit canopy glass
    albedo = vec3(0.025, 0.055, 0.10);
    metallic = 0.15;
    roughness = 0.07;
    normalStr = 0.0;
    float ndv = max(dot(geomN, V), 0.0);
    emissive = vec3(0.06, 0.13, 0.20) * pow(ndv, 2.0);
  } else if (matId == 4) {
    // Alcubierre warp field coils & nacelle plasma channels
    albedo = vec3(0.08, 0.14, 0.22);
    metallic = 0.2;
    roughness = 0.25;
    normalStr = 0.0;
    float wave = 0.82 + 0.18 * sin(vLocalPos.z * 5.0 - uTime * (4.0 + uBeta * 18.0));
    float intensity = mix(0.65, 3.2, smoothstep(0.08, 1.0, uBeta)) + uJumpSurge * 2.0;
    if (uIsCockpit > 0.5) {
      intensity = 0.72 + 0.35 * uBeta;
    }
    emissive = plasmaColor * intensity * wave;
  } else if (matId == 5) {
    // Inner plasma drive thruster core
    albedo = vec3(0.18, 0.28, 0.38);
    metallic = 0.1;
    roughness = 0.2;
    normalStr = 0.0;
    float flicker = 0.94 + 0.06 * sin(uTime * 34.0 + vLocalPos.x * 8.0);
    float power = mix(2.0, 5.2, smoothstep(0.05, 1.0, uBeta)) + uThrust * 2.2 + uJumpSurge * 2.4;
    emissive = mix(vec3(0.42, 0.86, 1.22), vec3(0.88, 0.95, 1.42), smoothstep(0.35, 1.0, uBeta)) * power * flicker;
  } else if (matId == 6) {
    // Port crimson aerospace navigation strobe
    albedo = vec3(0.2, 0.02, 0.02);
    float pulse = 0.55 + 0.45 * smoothstep(0.6, 0.95, sin(uTime * 3.6));
    emissive = vec3(2.8, 0.22, 0.16) * pulse;
  } else if (matId == 7) {
    // Starboard emerald aerospace navigation strobe
    albedo = vec3(0.02, 0.2, 0.08);
    float pulse = 0.55 + 0.45 * smoothstep(0.6, 0.95, sin(uTime * 3.6 + 0.4));
    emissive = vec3(0.18, 2.4, 0.95) * pulse;
  } else {
    // Dorsal white anti-collision strobe
    albedo = vec3(0.3);
    float strobe = smoothstep(0.92, 0.99, sin(uTime * 4.5));
    emissive = vec3(3.4, 3.6, 4.0) * (0.28 + 1.4 * strobe);
  }

  vec3 N = normalStr > 0.01 ? perturbNormal(geomN, vWorldPos, vUv, normalStr) : geomN;
  vec3 F0 = mix(vec3(0.04), albedo, metallic);

  // 1. Primary distant starlight key light (crisp directional aerospace modeling)
  vec3 keyDir = normalize(vec3(0.66, 0.56, -0.48));
  vec3 keyCol = mix(vec3(1.95, 1.86, 1.72), vec3(1.45, 1.78, 2.35), uBeta * 0.65);
  vec3 color = evalLight(N, V, keyDir, keyCol, albedo, metallic, roughness, F0);

  // 2. Relativistic forward apex headlight illumination
  vec3 fwdDir = normalize(vec3(0.0, 0.14, -1.0));
  vec3 fwdCol = vec3(0.38, 0.72, 1.25) * (0.25 + 1.65 * smoothstep(0.45, 1.0, uBeta) + uJumpSurge * 1.0);
  color += evalLight(N, V, fwdDir, fwdCol, albedo, metallic, roughness, F0);

  // 3. Subtle cool nebula fill from opposite flank
  vec3 fillDir = normalize(vec3(-0.72, -0.35, 0.42));
  vec3 fillCol = vec3(0.24, 0.38, 0.56);
  color += evalLight(N, V, fillDir, fillCol, albedo, metallic, roughness, F0);

  // 4. Real-time aft plasma drive bounce light illuminating warp rings, wings, and tail!
  if (uIsCockpit < 0.5) {
    vec3 engPos = vec3(0.0, 0.0, 6.2);
    vec3 toEng = engPos - vLocalPos;
    float d2 = dot(toEng, toEng) + 1.8;
    vec3 L_eng = normalize(toEng);
    float engPower = (2.2 + 5.8 * uBeta + 3.2 * uThrust + 4.0 * uJumpSurge) / d2;
    color += evalLight(N, V, L_eng, plasmaColor * engPower, albedo, metallic, roughness, F0);
  }

  // 5. Image-based environment reflection + ambient hemisphere
  vec3 R = reflect(-V, N);
  vec3 env = sampleEnv(R);
  float NdotV = max(dot(N, V), 0.0);
  vec3 F_env = fresnelSchlick(NdotV, F0);
  vec3 kD_env = (1.0 - F_env) * (1.0 - metallic);
  vec3 ambient = kD_env * albedo * mix(vec3(0.05, 0.08, 0.13), vec3(0.15, 0.22, 0.30), N.y * 0.5 + 0.5);
  vec3 specEnv = env * F_env * (1.0 - roughness * 0.72);

  // Subtle rim highlight to separate dark titanium edges from deep obsidian space
  float rim = pow(1.0 - NdotV, 3.6);
  vec3 rimCol = mix(vec3(0.24, 0.46, 0.72), vec3(0.55, 0.86, 1.3), uBeta) * rim * (0.28 + 0.35 * uBeta);

  color += ambient + specEnv + rimCol + emissive;
  fragColor = vec4(color, 1.0);
}
`;

  /* 3. Instanced 3D Volumetric Relativistic Starfield with Doppler Shift & Light-Streaking */
  const STAR_VS = `#version 300 es
precision highp float;

// Per-vertex unit quad corners: x in [-1, 1] (width), y in [0, 1] (head to tail)
layout(location = 0) in vec2 aCorner;
// Per-instance star attributes
layout(location = 1) in vec3 aStarPos;     // base x, y, z in wrapping box
layout(location = 2) in vec3 aStarColor;   // intrinsic blackbody RGB
layout(location = 3) in vec2 aStarMeta;    // x = size, y = brightness

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec2 uResolution;
uniform float uTravelDist;
uniform float uBeta;
uniform float uJumpSurge;

out vec2 vLocal;
out vec3 vHeadColor;
out vec3 vTailColor;
out float vIntensity;

vec3 dopplerTint(vec3 baseCol, float shift) {
  float b = clamp(shift, 0.0, 1.0);
  float r = clamp(-shift, 0.0, 1.0);
  vec3 blueCol = mix(baseCol, vec3(0.58, 0.86, 1.38), b * 0.82);
  vec3 redCol = mix(baseCol, vec3(1.18, 0.44, 0.22), r * 0.82);
  return mix(mix(baseCol, blueCol, b), redCol, r);
}

void main() {
  // Seamless Z wrapping inside [-210, +90] box (length 300)
  float boxLen = 300.0;
  float zWrapped = mod(aStarPos.z + uTravelDist + 210.0, boxLen) - 210.0;
  vec3 headWorld = vec3(aStarPos.x, aStarPos.y, zWrapped);

  // Keep a clear corridor around the spacecraft hull & center velocity apex so stars frame cleanly
  float radial = length(headWorld.xy);
  if (radial < 8.5) {
    vec2 pushDir = radial > 1e-4 ? headWorld.xy / radial : vec2(1.0, 0.0);
    headWorld.xy = pushDir * (8.5 + fract(aStarMeta.y * 13.7) * 7.5);
  }

  // Relativistic star streak length along +Z wake
  float betaS = clamp(uBeta, 0.0, 1.0);
  float streakLen = 0.05
    + pow(betaS, 2.2) * 11.5
    + pow(smoothstep(0.68, 1.0, betaS), 1.8) * 28.0
    + uJumpSurge * 16.0;
  streakLen *= (0.58 + 0.62 * aStarMeta.y);

  vec3 tailWorld = headWorld + vec3(0.0, 0.0, streakLen);

  vec4 clipHead = uViewProj * vec4(headWorld, 1.0);
  vec4 clipTail = uViewProj * vec4(tailWorld, 1.0);

  // Cull stars completely behind near plane
  if (clipHead.w <= 0.15 && clipTail.w <= 0.15) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vIntensity = 0.0;
    return;
  }

  // Clamp either end softly if it crosses camera plane
  if (clipHead.w < 0.15) {
    float t = (0.15 - clipHead.w) / max(0.001, clipTail.w - clipHead.w);
    clipHead = mix(clipHead, clipTail, clamp(t, 0.0, 1.0));
  }
  if (clipTail.w < 0.15) {
    float t = (0.15 - clipTail.w) / max(0.001, clipHead.w - clipTail.w);
    clipTail = mix(clipTail, clipHead, clamp(t, 0.0, 1.0));
  }

  vec2 ndcHead = clipHead.xy / clipHead.w;
  vec2 ndcTail = clipTail.xy / clipTail.w;

  vec2 screenHead = ndcHead * uResolution * 0.5;
  vec2 screenTail = ndcTail * uResolution * 0.5;
  vec2 delta = screenTail - screenHead;
  float pixLen = length(delta);

  // Crisp razor-thin streaks at high speed so deep indigo space remains visible between streaks
  float baseRadius = aStarMeta.x * mix(1.25, 0.82, smoothstep(0.4, 1.0, betaS));
  float halfWidth = max(0.85, baseRadius * clamp(34.0 / max(12.0, clipHead.w), 0.65, 1.75));

  vec2 dir = pixLen > 0.25 ? (delta / pixLen) : vec2(0.0, 1.0);
  vec2 perp = vec2(-dir.y, dir.x);

  // Extend quad slightly past endpoints for soft anti-aliased tips
  vec2 pScreen = mix(screenHead - dir * halfWidth, screenTail + dir * halfWidth, aCorner.y)
               + perp * (aCorner.x * halfWidth);

  vec4 clipPos = mix(clipHead, clipTail, aCorner.y);
  vec2 finalNdc = pScreen / (uResolution * 0.5);
  gl_Position = vec4(finalNdc * clipPos.w, clipPos.z, clipPos.w);

  // Relativistic Doppler shift computed from star direction relative to velocity vector (-Z)
  vec3 toStar = normalize(headWorld - uCamPos);
  float cosT = dot(toStar, vec3(0.0, 0.0, -1.0));
  float betaEff = clamp(betaS * 0.94, 0.0, 0.94);
  float gamma = inversesqrt(1.0 - betaEff * betaEff);
  float doppler = 1.0 / max(0.22, gamma * (1.0 - betaEff * cosT));
  float shift = clamp(log(doppler) * 0.92, -1.0, 1.0);

  // Vivid Doppler spectral separation: electric sapphire-cyan ahead, warm amber-crimson trailing
  vHeadColor = dopplerTint(aStarColor, shift + betaS * 0.28);
  vTailColor = dopplerTint(aStarColor, shift - betaS * 0.42);

  // Smooth distance fade and gentle apex attenuation to prevent additive whiteout
  float fadeFar = smoothstep(-210.0, -150.0, zWrapped);
  float fadeNear = 1.0 - smoothstep(55.0, 88.0, zWrapped);
  float apexAtten = 1.0 - smoothstep(0.975, 0.999, cosT) * 0.68 * betaS;
  float streakDensityCompensation = mix(1.0, 0.42, smoothstep(0.35, 1.0, betaS));
  float beaming = mix(1.0, clamp(pow(doppler, 0.45), 0.35, 1.85), smoothstep(0.15, 0.95, betaS));

  vIntensity = aStarMeta.y * fadeFar * fadeNear * apexAtten * streakDensityCompensation * beaming * (0.95 + 0.35 * betaS + 0.32 * uJumpSurge);
  vLocal = vec2(aCorner.x, aCorner.y);
}
`;

  const STAR_FS = `#version 300 es
precision highp float;

in vec2 vLocal;
in vec3 vHeadColor;
in vec3 vTailColor;
in float vIntensity;

out vec4 fragColor;

void main() {
  if (vIntensity <= 0.001) discard;

  float across = abs(vLocal.x);
  float core = exp(-across * across * 9.5);
  float halo = exp(-across * across * 2.4) * 0.24;

  float headCap = smoothstep(0.0, 0.06, vLocal.y);
  float tailFade = pow(1.0 - vLocal.y, 1.55);
  float longitudinal = headCap * (0.20 + 0.80 * tailFade) * (1.0 - smoothstep(0.92, 1.0, vLocal.y));

  vec3 streakCol = mix(vHeadColor, vTailColor, vLocal.y);
  vec3 finalCol = mix(streakCol, vec3(1.05, 1.15, 1.32), core * 0.38);

  float alpha = (core + halo) * longitudinal * vIntensity;
  fragColor = vec4(finalCol * alpha, alpha);
}
`;

  /* 4. Volumetric Additive Plasma Engine Plumes */
  const PLUME_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aParams; // x=layer(0,1,2), y=engineIdx, z=axialT

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uBeta;
uniform float uThrust;
uniform float uJumpSurge;
uniform float uTime;

out vec2 vUv;
out vec3 vParams;
out vec3 vWorldPos;
out vec3 vRadialDir;

void main() {
  vec3 p = aPos;
  float axialT = aParams.z;
  float engIdx = aParams.y;

  // Anchor Z of each nozzle exit so plume scales cleanly outward from the bell
  float zAnchor = (engIdx < 0.5) ? 5.38 : 5.18;
  vec2 engCenter = (engIdx < 0.5) ? vec2(0.0, -0.02) : vec2(engIdx < 1.5 ? -2.90 : 2.90, 0.02);

  float lenScale = mix(0.42, 2.25, smoothstep(0.05, 1.0, uBeta)) + uThrust * 0.95 + uJumpSurge * 1.15;
  float radScale = mix(0.76, 1.28, smoothstep(0.05, 1.0, uBeta)) + uThrust * 0.16;

  // Subtle high-frequency plasma flutter along the plume
  float flutter = 1.0 + 0.045 * sin(uTime * 42.0 - axialT * 14.0 + engIdx * 2.1) * axialT;
  p.xy = engCenter + (p.xy - engCenter) * radScale * flutter;
  p.z = zAnchor + (p.z - zAnchor) * lenScale;

  vec4 wp = uModel * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  vRadialDir = normalize(mat3(uModel) * vec3(p.xy - engCenter, 0.0));
  vUv = aUv;
  vParams = aParams;
  gl_Position = uViewProj * wp;
}
`;

  const PLUME_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vParams;
in vec3 vWorldPos;
in vec3 vRadialDir;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uBeta;
uniform float uThrust;
uniform float uJumpSurge;

void main() {
  float layer = vParams.x;
  float axialT = vParams.z;

  vec3 V = normalize(uCamPos - vWorldPos);
  // Soften grazing cone edges so plume looks truly volumetric from every orbit angle
  float viewAlign = abs(dot(normalize(vRadialDir), V));
  float edgeSoft = pow(clamp(viewAlign, 0.0, 1.0), 1.35);

  // Flowing plasma turbulence & standing Mach shock diamonds
  float flow = sin(vUv.x * 18.8495 + uTime * 9.0) * 0.5 + 0.5;
  float ripples = 0.78 + 0.22 * sin(axialT * 28.0 - uTime * (24.0 + uBeta * 36.0) + flow * 2.4);
  float machDiamonds = pow(max(0.0, cos(axialT * 22.0 - 0.5)), 6.0) * (1.0 - axialT);

  float fadeOut = pow(max(0.0, 1.0 - axialT), 1.65) * smoothstep(0.0, 0.07, axialT);

  vec3 coreCol = mix(vec3(0.65, 0.94, 1.25), vec3(1.15, 1.28, 1.65), smoothstep(0.25, 1.0, uBeta));
  vec3 midCol  = mix(vec3(0.14, 0.62, 1.15), vec3(0.45, 0.85, 1.55), smoothstep(0.20, 1.0, uBeta));
  vec3 haloCol = mix(vec3(0.08, 0.34, 0.85), vec3(0.26, 0.58, 1.35), smoothstep(0.25, 1.0, uBeta));

  float energy = (0.48 + 0.95 * uBeta + 0.65 * uThrust + 0.85 * uJumpSurge);

  vec3 col;
  float alpha;
  if (layer < 0.5) {
    col = coreCol * (1.25 + 0.95 * machDiamonds);
    alpha = fadeOut * edgeSoft * ripples * 0.72 * energy;
  } else if (layer < 1.5) {
    col = midCol * (0.85 + 0.42 * machDiamonds);
    alpha = fadeOut * edgeSoft * ripples * 0.42 * energy;
  } else {
    col = haloCol;
    alpha = fadeOut * edgeSoft * 0.18 * energy;
  }

  fragColor = vec4(col * alpha, alpha);
}
`;

  /* 5. Relativistic Slipstream / Cherenkov Warp Field Envelope */
  const WARP_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vWorldPos;
out vec3 vNormal;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * normalize(vec3(aPos.xy, 0.25)));
  vUv = aUv;
  gl_Position = uViewProj * wp;
}
`;

  const WARP_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vWorldPos;
in vec3 vNormal;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uBeta;
uniform float uJumpSurge;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  float activation = smoothstep(0.58, 0.99, uBeta) + uJumpSurge * 0.65;
  if (activation <= 0.005) discard;

  vec3 V = normalize(uCamPos - vWorldPos);
  float fresnel = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.2);

  // Longitudinal flowing relativistic slipstream filaments
  float angleRepeat = vUv.x * 16.0;
  float flowZ = vUv.y * 6.0 - uTime * (4.5 + uBeta * 12.0);
  float n1 = noise2D(vec2(angleRepeat, flowZ));
  float n2 = noise2D(vec2(angleRepeat * 2.5 + 3.1, flowZ * 1.8));
  float streaks = smoothstep(0.42, 0.92, n1 * 0.65 + n2 * 0.35);

  // Soft longitudinal envelope peaking around the warp rings and forward bow-shock
  float env = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));

  // Expanding spacetime shockwave ring when jumping to 1.0c
  float shockRing = exp(-pow((vUv.y - fract(uTime * 1.4)) * 12.0, 2.0)) * uJumpSurge;

  vec3 col = mix(vec3(0.14, 0.54, 1.18), vec3(0.55, 0.82, 1.40), streaks);
  float alpha = (fresnel * streaks * env * 0.20 + shockRing * 0.28 * env) * activation;

  fragColor = vec4(col * alpha, alpha);
}
`;

  /* 6. HDR Post-Processing: Soft-Knee Bright Pass, Separable Gaussian Blur, ACES Filmic Composite */
  const BRIGHT_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;

void main() {
  vec3 c = texture(uSceneTex, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float threshold = 1.25;
  float knee = 0.55;
  float soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  soft = (soft * soft) / (4.0 * knee + 1e-5);
  float contrib = max(soft, lum - threshold) / max(lum, 1e-4);
  fragColor = vec4(min(c * max(contrib, 0.0), vec3(3.2)), 1.0);
}
`;

  const BLUR_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uDirection;

void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uDirection * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uDirection * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uDirection * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

  const COMPOSITE_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform float uBeta;
uniform float uJumpSurge;
uniform float uViewBlend; // 0 = chase, 1 = cockpit

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 centered = vUv - 0.5;
  float dist = length(centered);

  // Subtle velocity-driven radial chromatic aberration near viewport edges
  float caAmt = (0.0008 + 0.0055 * smoothstep(0.45, 1.0, uBeta) + 0.006 * uJumpSurge) * dist * dist;
  vec2 caOffset = centered * caAmt;

  vec3 scene;
  scene.r = texture(uSceneTex, vUv + caOffset).r;
  scene.g = texture(uSceneTex, vUv).g;
  scene.b = texture(uSceneTex, vUv - caOffset).b;

  vec3 bloom = texture(uBloomTex, vUv).rgb;
  float bloomStrength = mix(0.36, 0.52, uBeta) + uJumpSurge * 0.22;

  vec3 hdr = scene + bloom * bloomStrength;

  // Brief luminous relativistic jump flash centered on forward apex
  float flash = uJumpSurge * exp(-dist * dist * 5.8) * 0.22;
  hdr += vec3(0.38, 0.72, 1.22) * flash;

  // Subtle optical vignette (slightly deeper in cockpit view to frame canopy glass)
  float vigStrength = mix(0.28, 0.44, uViewBlend);
  float vig = 1.0 - smoothstep(0.35, 1.08, dist * 1.25) * vigStrength;
  hdr *= vig;

  // ACES Filmic tone mapping + sRGB gamma
  vec3 mapped = acesFilm(hdr * 1.05);
  mapped = pow(mapped, vec3(1.0 / 2.2));

  fragColor = vec4(mapped, 1.0);
}
`;

  global.FTL = global.FTL || {};
  global.FTL.Shaders = {
    FULLSCREEN_VS,
    SKY_FS,
    SHIP_VS,
    SHIP_FS,
    STAR_VS,
    STAR_FS,
    PLUME_VS,
    PLUME_FS,
    WARP_VS,
    WARP_FS,
    BRIGHT_FS,
    BLUR_FS,
    COMPOSITE_FS
  };
})(window);
