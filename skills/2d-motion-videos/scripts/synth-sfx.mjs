#!/usr/bin/env node
/**
 * Zero-dependency studio micro-SFX synthesizer (48kHz, 16-bit PCM WAV).
 *
 * Generates crisp procedural motion-graphics sound effects:
 *   - whoosh           : Stereo-swept resonant air swoosh for camera moves & transitions
 *   - mechanical-click : Tactile two-stage switch click for UI pops & keystrokes
 *   - sub-hit          : Deep pitch-dropped cinematic impact + low-mid speaker punch
 *   - riser            : Tension-building filtered sweep + harmonic shimmer with clean drop cut
 *   - tick             : Crisp editorial counter/paper detent tick for charts & captions
 *
 * Single-clip CLI usage:
 *   node skills/2d-motion-videos/scripts/synth-sfx.mjs --type whoosh --out public/sfx/whoosh.wav
 *   node skills/2d-motion-videos/scripts/synth-sfx.mjs --type sub-hit --out public/sfx/hit.wav --duration 0.7 --pitch 0.92 --gain 0.9
 *
 * Cue-sheet JSON batch usage:
 *   node skills/2d-motion-videos/scripts/synth-sfx.mjs --cue-sheet sfx-cue-sheet.json --out-dir public/sfx --render-stem public/sfx/sfx-stem.wav
 */

import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 48000;
const CHANNELS = 2; // Stereo 48kHz 16-bit PCM

const PRESET_DEFAULTS = {
  whoosh: { duration: 0.38, pitch: 1.0, gain: 0.86, description: 'Resonant stereo air sweep for camera zooms & whip transitions' },
  'mechanical-click': { duration: 0.055, pitch: 1.0, gain: 0.82, description: 'Crisp two-stage tactile switch click for UI pops & word hits' },
  'sub-hit': { duration: 0.72, pitch: 1.0, gain: 0.92, description: 'Pitch-dropped cinematic sub impact with tight low-mid punch' },
  riser: { duration: 1.4, pitch: 1.0, gain: 0.85, description: 'Filtered noise + harmonic tension swell with clean cutoff' },
  tick: { duration: 0.032, pitch: 1.0, gain: 0.78, description: 'Ultra-short editorial detent tick for counters, charts & captions' },
};

function mulberry32(seed) {
  let a = (seed >>> 0) || 0x6d2b79f5;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function softLimit(x) {
  // Smooth cubic/tanh soft clipper so hot transients stay punchy without harsh digital clipping
  return Math.tanh(x * 1.15) / Math.tanh(1.15);
}

/**
 * Simple stateful 2-pole RBJ biquad filter supporting lowpass, highpass, bandpass.
 */
class Biquad {
  constructor() {
    this.b0 = 1;
    this.b1 = 0;
    this.b2 = 0;
    this.a1 = 0;
    this.a2 = 0;
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  }

  configure(type, freq, q) {
    const f = clamp(freq, 20, SAMPLE_RATE * 0.45);
    const Q = Math.max(0.15, q);
    const w0 = (2 * Math.PI * f) / SAMPLE_RATE;
    const cosW = Math.cos(w0);
    const sinW = Math.sin(w0);
    const alpha = sinW / (2 * Q);

    let b0, b1, b2, a0, a1, a2;
    if (type === 'lowpass') {
      b0 = (1 - cosW) * 0.5;
      b1 = 1 - cosW;
      b2 = (1 - cosW) * 0.5;
      a0 = 1 + alpha;
      a1 = -2 * cosW;
      a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cosW) * 0.5;
      b1 = -(1 + cosW);
      b2 = (1 + cosW) * 0.5;
      a0 = 1 + alpha;
      a1 = -2 * cosW;
      a2 = 1 - alpha;
    } else {
      // Constant-skirt-gain bandpass (peak gain = Q) normalized for predictable level
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cosW;
      a2 = 1 - alpha;
    }

    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
  }

  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

function createStereoBuffer(durationSec) {
  const frames = Math.max(64, Math.round(durationSec * SAMPLE_RATE));
  return {
    frames,
    left: new Float32Array(frames),
    right: new Float32Array(frames),
  };
}

function applyEdgeFades(buf, attackSec = 0.002, releaseSec = 0.008) {
  const aN = Math.min(Math.floor(attackSec * SAMPLE_RATE), Math.floor(buf.frames * 0.25));
  const rN = Math.min(Math.floor(releaseSec * SAMPLE_RATE), Math.floor(buf.frames * 0.35));
  for (let i = 0; i < aN; i++) {
    const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / aN);
    buf.left[i] *= w;
    buf.right[i] *= w;
  }
  for (let i = 0; i < rN; i++) {
    const idx = buf.frames - 1 - i;
    const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / rN);
    buf.left[idx] *= w;
    buf.right[idx] *= w;
  }
}

function normalizeAndGain(buf, targetGain) {
  let peak = 0;
  for (let i = 0; i < buf.frames; i++) {
    const al = Math.abs(buf.left[i]);
    const ar = Math.abs(buf.right[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  if (peak < 1e-6) return;
  const scale = clamp(targetGain, 0, 0.98) / peak;
  for (let i = 0; i < buf.frames; i++) {
    buf.left[i] = softLimit(buf.left[i] * scale);
    buf.right[i] = softLimit(buf.right[i] * scale);
  }
}

function synthWhoosh({ duration, pitch, gain, seed }) {
  const buf = createStereoBuffer(duration);
  const randL = mulberry32(seed);
  const randR = mulberry32(seed ^ 0x9e3779b9);
  const bpL = new Biquad();
  const bpR = new Biquad();
  const lpAir = new Biquad();

  let phase = 0;
  for (let i = 0; i < buf.frames; i++) {
    const u = i / (buf.frames - 1);
    // Asymmetric swell peaking around 38% for natural camera whip momentum
    const env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.6);
    const sweepFreq = (210 + 2350 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.78)), 1.9)) * pitch;

    if ((i & 7) === 0) {
      bpL.configure('bandpass', sweepFreq * 0.97, 1.85);
      bpR.configure('bandpass', sweepFreq * 1.04, 1.85);
      lpAir.configure('lowpass', 340 * pitch, 0.9);
    }

    const nL = randL() * 2 - 1;
    const nR = randR() * 2 - 1;
    const airL = bpL.process(nL) * 2.1;
    const airR = bpR.process(nR) * 2.1;

    // Subtle sub-air chest body that sweeps downward as the camera passes
    const bodyFreq = (135 - 70 * u) * pitch;
    phase += (2 * Math.PI * bodyFreq) / SAMPLE_RATE;
    const body = lpAir.process(Math.sin(phase) * 0.42 + (nL + nR) * 0.08);

    // Subtle left-to-right stereo motion across the sweep
    const pan = 0.5 + 0.24 * Math.sin((u - 0.5) * Math.PI);
    const gainL = Math.cos(pan * Math.PI * 0.5) * 1.25;
    const gainR = Math.sin(pan * Math.PI * 0.5) * 1.25;

    buf.left[i] = (airL * gainL + body * 0.55) * env;
    buf.right[i] = (airR * gainR + body * 0.55) * env;
  }

  applyEdgeFades(buf, 0.008, 0.025);
  normalizeAndGain(buf, gain);
  return buf;
}

function synthMechanicalClick({ duration, pitch, gain, seed }) {
  const buf = createStereoBuffer(duration);
  const rand = mulberry32(seed);
  const hp = new Biquad();
  const bpBody = new Biquad();
  hp.configure('highpass', 3600 * pitch, 0.9);
  bpBody.configure('bandpass', 1850 * pitch, 3.2);

  let phSub = 0;
  let phMeta1 = 0;
  let phMeta2 = 0;

  for (let i = 0; i < buf.frames; i++) {
    const t = i / SAMPLE_RATE;
    const noise = rand() * 2 - 1;

    // Stage 1: razor-fast 2.2ms tactile switch transient
    const clickEnv = Math.exp(-t / 0.0018);
    const snap = hp.process(noise) * clickEnv * 1.4;

    // Stage 2: resonant keycap / detent ping + 4ms micro-release click
    const bodyEnv = Math.exp(-t / 0.0075);
    const pingEnv = Math.exp(-t / 0.005);
    phMeta1 += (2 * Math.PI * 1680 * pitch) / SAMPLE_RATE;
    phMeta2 += (2 * Math.PI * 3480 * pitch) / SAMPLE_RATE;
    const metal = (Math.sin(phMeta1) * 0.55 + Math.sin(phMeta2) * 0.35) * pingEnv + bpBody.process(noise) * bodyEnv * 0.7;

    // Stage 3: tiny mechanical housing thump
    const subFreq = (210 * Math.exp(-t / 0.008) + 85) * pitch;
    phSub += (2 * Math.PI * subFreq) / SAMPLE_RATE;
    const thump = Math.sin(phSub) * Math.exp(-t / 0.009) * 0.45;

    // Second micro-bounce 5.5ms later (characteristic mechanical switch feel)
    const dt2 = t - 0.0055;
    const bounce = dt2 > 0 ? Math.sin(dt2 * 2 * Math.PI * 2450 * pitch) * Math.exp(-dt2 / 0.003) * 0.22 : 0;

    const sample = snap + metal * 0.65 + thump + bounce;
    buf.left[i] = sample;
    buf.right[i] = sample * 0.97 + bounce * 0.08;
  }

  applyEdgeFades(buf, 0.0003, 0.004);
  normalizeAndGain(buf, gain);
  return buf;
}

function synthSubHit({ duration, pitch, gain, seed }) {
  const buf = createStereoBuffer(duration);
  const rand = mulberry32(seed);
  const bpPunch = new Biquad();
  const lpWarm = new Biquad();
  bpPunch.configure('bandpass', 720 * pitch, 1.4);
  lpWarm.configure('lowpass', 240 * pitch, 0.8);

  let phase1 = 0;
  let phase2 = 0;

  for (let i = 0; i < buf.frames; i++) {
    const t = i / SAMPLE_RATE;
    const u = i / (buf.frames - 1);

    // Exponential pitch drop: 122Hz -> 37Hz gives tight cinema chest slam
    const freq = (37 + 85 * Math.exp(-t / 0.055)) * pitch;
    phase1 += (2 * Math.PI * freq) / SAMPLE_RATE;
    phase2 += (2 * Math.PI * freq * 2.0) / SAMPLE_RATE;

    const subEnv = Math.pow(1 - u, 1.55) * (1 - Math.exp(-t / 0.0035));
    const subCore = Math.tanh((Math.sin(phase1) * 1.35 + Math.sin(phase2) * 0.28) * subEnv);

    // Tight low-mid transient so the hit cuts through laptop & phone speakers
    const noise = rand() * 2 - 1;
    const punchEnv = Math.exp(-t / 0.016);
    const punch = bpPunch.process(noise) * punchEnv * 1.2;

    // Subtle stereo air decay tail
    const tail = lpWarm.process(noise) * Math.exp(-t / 0.14) * 0.18;

    buf.left[i] = subCore * 0.95 + punch * 0.48 + tail;
    buf.right[i] = subCore * 0.95 + punch * 0.46 - tail * 0.85;
  }

  applyEdgeFades(buf, 0.001, 0.035);
  normalizeAndGain(buf, gain);
  return buf;
}

function synthRiser({ duration, pitch, gain, seed }) {
  const buf = createStereoBuffer(duration);
  const randL = mulberry32(seed);
  const randR = mulberry32(seed ^ 0x517cc1b7);
  const bpL = new Biquad();
  const bpR = new Biquad();

  let phA = 0;
  let phB = 0;
  let phC = 0;

  for (let i = 0; i < buf.frames; i++) {
    const u = i / (buf.frames - 1);
    // Accelerating exponential rise with crisp hard-stop before the drop
    const curve = Math.pow(u, 2.15);
    const env = Math.pow(u, 1.55) * (1 - Math.pow(Math.max(0, (u - 0.975) / 0.025), 2));

    const noiseFreq = (190 * Math.pow(24, curve)) * pitch;
    if ((i & 15) === 0) {
      bpL.configure('bandpass', noiseFreq * 0.96, 2.4 + curve * 2.0);
      bpR.configure('bandpass', noiseFreq * 1.04, 2.4 + curve * 2.0);
    }

    const nL = bpL.process(randL() * 2 - 1) * 1.5;
    const nR = bpR.process(randR() * 2 - 1) * 1.5;

    // Detuned harmonic tension triad rising one octave
    const fBase = 110 * Math.pow(2, curve) * pitch;
    phA += (2 * Math.PI * fBase) / SAMPLE_RATE;
    phB += (2 * Math.PI * fBase * 1.498) / SAMPLE_RATE; // fifth
    phC += (2 * Math.PI * fBase * 2.008) / SAMPLE_RATE; // detuned octave shimmer

    const toneL = (Math.sin(phA) * 0.45 + Math.sin(phB) * 0.25 + Math.sin(phC) * 0.22) * (0.3 + 0.7 * curve);
    const toneR = (Math.sin(phA + 0.15) * 0.45 + Math.sin(phB - 0.2) * 0.25 + Math.sin(phC + 0.3) * 0.22) * (0.3 + 0.7 * curve);

    buf.left[i] = (nL * 0.65 + toneL * 0.55) * env;
    buf.right[i] = (nR * 0.65 + toneR * 0.55) * env;
  }

  applyEdgeFades(buf, 0.02, 0.008);
  normalizeAndGain(buf, gain);
  return buf;
}

function synthTick({ duration, pitch, gain, seed }) {
  const buf = createStereoBuffer(duration);
  const rand = mulberry32(seed);
  const bp = new Biquad();
  bp.configure('bandpass', 2950 * pitch, 4.5);

  let ph = 0;
  for (let i = 0; i < buf.frames; i++) {
    const t = i / SAMPLE_RATE;
    const noise = rand() * 2 - 1;
    const freq = (980 * Math.exp(-t / 0.004) + 460) * pitch;
    ph += (2 * Math.PI * freq) / SAMPLE_RATE;

    const wood = Math.sin(ph) * Math.exp(-t / 0.0055) * 0.65;
    const air = bp.process(noise) * Math.exp(-t / 0.004) * 1.35;
    const sample = wood + air;
    buf.left[i] = sample;
    buf.right[i] = sample;
  }

  applyEdgeFades(buf, 0.0002, 0.003);
  normalizeAndGain(buf, gain);
  return buf;
}

function synthesizePreset(type, opts = {}) {
  const preset = PRESET_DEFAULTS[type];
  if (!preset) {
    throw new Error(`Unknown SFX type "${type}". Valid types: ${Object.keys(PRESET_DEFAULTS).join(', ')}`);
  }
  const params = {
    duration: Number.isFinite(opts.duration) && opts.duration > 0 ? opts.duration : preset.duration,
    pitch: Number.isFinite(opts.pitch) && opts.pitch > 0 ? opts.pitch : preset.pitch,
    gain: Number.isFinite(opts.gain) ? opts.gain : preset.gain,
    seed: Number.isFinite(opts.seed) ? opts.seed : 1337,
  };

  switch (type) {
    case 'whoosh':
      return synthWhoosh(params);
    case 'mechanical-click':
      return synthMechanicalClick(params);
    case 'sub-hit':
      return synthSubHit(params);
    case 'riser':
      return synthRiser(params);
    case 'tick':
      return synthTick(params);
    default:
      throw new Error(`Unhandled SFX type: ${type}`);
  }
}

function encodeWav16(buf) {
  const bytesPerSample = 2;
  const blockAlign = CHANNELS * bytesPerSample;
  const byteRate = SAMPLE_RATE * blockAlign;
  const dataSize = buf.frames * blockAlign;
  const out = Buffer.alloc(44 + dataSize);

  out.write('RIFF', 0, 4, 'ascii');
  out.writeUInt32LE(36 + dataSize, 4);
  out.write('WAVE', 8, 4, 'ascii');
  out.write('fmt ', 12, 4, 'ascii');
  out.writeUInt32LE(16, 16); // PCM fmt chunk size
  out.writeUInt16LE(1, 20); // PCM format = 1
  out.writeUInt16LE(CHANNELS, 22);
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(byteRate, 28);
  out.writeUInt16LE(blockAlign, 32);
  out.writeUInt16LE(16, 34); // 16-bit
  out.write('data', 36, 4, 'ascii');
  out.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < buf.frames; i++) {
    const l = Math.round(clamp(buf.left[i], -1, 1) * 32767);
    const r = Math.round(clamp(buf.right[i], -1, 1) * 32767);
    out.writeInt16LE(l, offset);
    out.writeInt16LE(r, offset + 2);
    offset += 4;
  }
  return out;
}

function writeWav(filePath, buf) {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  const wav = encodeWav16(buf);
  fs.writeFileSync(filePath, wav);
  return wav.length;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--list') args.list = true;
    else if (token === '--type') args.type = argv[++i];
    else if (token === '--out') args.out = argv[++i];
    else if (token === '--duration') args.duration = Number(argv[++i]);
    else if (token === '--pitch') args.pitch = Number(argv[++i]);
    else if (token === '--gain') args.gain = Number(argv[++i]);
    else if (token === '--seed') args.seed = Number(argv[++i]);
    else if (token === '--cue-sheet') args.cueSheet = argv[++i];
    else if (token === '--out-dir') args.outDir = argv[++i];
    else if (token === '--fps') args.fps = Number(argv[++i]);
    else if (token === '--render-stem') args.renderStem = argv[++i];
  }
  return args;
}

function printUsage() {
  console.log(`Studio Micro-SFX Synthesizer (48kHz 16-bit Stereo PCM WAV)

Single-clip mode:
  node synth-sfx.mjs --type <preset> --out <file.wav> [--duration 0.38] [--pitch 1.0] [--gain 0.85] [--seed 1337]

Cue-sheet mode:
  node synth-sfx.mjs --cue-sheet <sfx-cue-sheet.json> [--out-dir public/sfx] [--fps 60] [--render-stem public/sfx/sfx-stem.wav]

Presets:`);
  for (const [name, info] of Object.entries(PRESET_DEFAULTS)) {
    console.log(`  - ${name.padEnd(18)} (${info.duration}s default)  ${info.description}`);
  }
}

function runCueSheet(args) {
  const raw = JSON.parse(fs.readFileSync(args.cueSheet, 'utf8'));
  const fps = args.fps || raw.fps || 60;
  const cues = Array.isArray(raw) ? raw : raw.cues;
  if (!Array.isArray(cues) || cues.length === 0) {
    throw new Error('Cue sheet must contain a non-empty array of cues (either top-level array or { "cues": [...] }).');
  }

  const outDir = args.outDir || raw.outDir || 'public/sfx';
  const renderStemPath = args.renderStem || raw.renderStem || null;
  const generatedClips = [];

  // Pre-synthesize every cue and write individual WAVs (deduped by filename)
  const rendered = cues.map((cue, idx) => {
    const type = cue.type || cue.sfx;
    const startSec = Number.isFinite(cue.time)
      ? cue.time
      : Number.isFinite(cue.frame)
        ? cue.frame / fps
        : 0;
    const buf = synthesizePreset(type, {
      duration: cue.duration,
      pitch: cue.pitch,
      gain: cue.gain,
      seed: Number.isFinite(cue.seed) ? cue.seed : 1337 + idx * 79,
    });

    const safeId = String(cue.id || `${String(idx + 1).padStart(2, '0')}-${type}`).replace(/[^a-zA-Z0-9_-]/g, '-');
    const fileName = cue.file ? path.basename(cue.file) : `${safeId}.wav`;
    const clipPath = path.join(outDir, fileName);
    const bytes = writeWav(clipPath, buf);
    generatedClips.push({ id: safeId, type, startSec: Number(startSec.toFixed(3)), file: clipPath, bytes });
    return { startSec, buf };
  });

  let stemSummary = null;
  if (renderStemPath) {
    let maxEndSec = Number.isFinite(raw.durationSec) ? raw.durationSec : 0;
    for (const item of rendered) {
      const endSec = item.startSec + item.buf.frames / SAMPLE_RATE;
      if (endSec > maxEndSec) maxEndSec = endSec;
    }
    const stem = createStereoBuffer(Math.max(0.25, maxEndSec + 0.1));
    for (const item of rendered) {
      const startSample = Math.max(0, Math.round(item.startSec * SAMPLE_RATE));
      const { left, right, frames } = item.buf;
      for (let i = 0; i < frames && startSample + i < stem.frames; i++) {
        stem.left[startSample + i] += left[i];
        stem.right[startSample + i] += right[i];
      }
    }
    // Soft-limit summed master stem so overlapping cues stay crisp with zero clipping
    for (let i = 0; i < stem.frames; i++) {
      stem.left[i] = softLimit(stem.left[i]);
      stem.right[i] = softLimit(stem.right[i]);
    }
    const stemBytes = writeWav(renderStemPath, stem);
    stemSummary = {
      file: renderStemPath,
      durationSec: Number((stem.frames / SAMPLE_RATE).toFixed(3)),
      bytes: stemBytes,
    };
  }

  console.log(
    JSON.stringify(
      {
        sampleRate: SAMPLE_RATE,
        channels: CHANNELS,
        bitDepth: 16,
        fps,
        clips: generatedClips,
        stem: stemSummary,
      },
      null,
      2
    )
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.list || (!args.type && !args.cueSheet)) {
    printUsage();
    process.exit(args.help || args.list ? 0 : 1);
  }

  if (args.cueSheet) {
    runCueSheet(args);
    return;
  }

  if (!args.out) {
    console.error('Missing required --out <file.wav> for single-clip synthesis.');
    process.exit(1);
  }

  const buf = synthesizePreset(args.type, {
    duration: args.duration,
    pitch: args.pitch,
    gain: args.gain,
    seed: args.seed,
  });
  const bytes = writeWav(args.out, buf);
  console.log(
    `Synthesized ${args.type} -> ${args.out} (${(buf.frames / SAMPLE_RATE).toFixed(3)}s, 48kHz 16-bit stereo, ${bytes} bytes)`
  );
}

main();
