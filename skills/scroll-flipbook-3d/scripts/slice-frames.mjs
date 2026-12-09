#!/usr/bin/env node
/**
 * Slices a video file into scroll-optimized WebP frames using FFmpeg
 * and writes a frames-manifest.json for the canvas scrubber.
 *
 * Usage:
 *   node slice-frames.mjs <inputVideo> <outputDir> [--fps 24] [--width 1920] [--quality 82]
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { fps: 24, width: 1920, quality: 82 };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--fps') args.fps = Number(argv[++i]);
    else if (token === '--width') args.width = Number(argv[++i]);
    else if (token === '--quality') args.quality = Number(argv[++i]);
    else positional.push(token);
  }
  args.input = positional[0];
  args.outDir = positional[1] || 'public/frames';
  return args;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.input) {
  console.error('Usage: node slice-frames.mjs <inputVideo> <outputDir> [--fps 24] [--width 1920] [--quality 82]');
  process.exit(1);
}

if (!fs.existsSync(opts.input)) {
  console.error(`Input video not found: ${opts.input}`);
  process.exit(1);
}

fs.mkdirSync(opts.outDir, { recursive: true });

// Remove previous frames so stale trailing frames never pollute the sequence
for (const file of fs.readdirSync(opts.outDir)) {
  if (/^frame_\d+\.webp$/i.test(file)) {
    fs.unlinkSync(path.join(opts.outDir, file));
  }
}

const outPattern = path.join(opts.outDir, 'frame_%04d.webp');
const vf = `fps=${opts.fps},scale=${opts.width}:-2:flags=lanczos`;

console.log(`Slicing ${opts.input} -> ${opts.outDir} (${opts.fps} fps, width ${opts.width}px, q=${opts.quality})...`);

try {
  execFileSync(
    'ffmpeg',
    ['-y', '-i', opts.input, '-vf', vf, '-c:v', 'libwebp', '-q:v', String(opts.quality), '-compression_level', '5', outPattern],
    { stdio: 'inherit' }
  );
} catch (err) {
  console.error('FFmpeg execution failed. Ensure ffmpeg is installed and on PATH.');
  process.exit(1);
}

const frames = fs
  .readdirSync(opts.outDir)
  .filter((f) => /^frame_\d+\.webp$/i.test(f))
  .sort();

const totalBytes = frames.reduce((sum, f) => sum + fs.statSync(path.join(opts.outDir, f)).size, 0);

const manifest = {
  frameCount: frames.length,
  fps: opts.fps,
  width: opts.width,
  quality: opts.quality,
  totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  pattern: 'frame_%04d.webp',
  files: frames,
};

const manifestPath = path.join(opts.outDir, 'frames-manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.log(`Done! Generated ${frames.length} WebP frames (${manifest.totalSizeMB} MB total).`);
console.log(`Manifest written to: ${manifestPath}`);
