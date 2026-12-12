/* Optional Procedural Web Audio Drive Soundscape (User-Activated Only) */
(function (global) {
  'use strict';

  class DriveAudio {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.masterGain = null;
      this.subOsc = null;
      this.harmOsc = null;
      this.shimmerOsc = null;
      this.filter = null;
      this.noiseGain = null;
      this.noiseFilter = null;
    }

    init() {
      if (this.ctx) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0;
      master.connect(ctx.destination);
      this.masterGain = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      filter.Q.value = 1.6;
      filter.connect(master);
      this.filter = filter;

      // Deep plasma drive sub-hum
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sawtooth';
      subOsc.frequency.value = 44;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.24;
      subOsc.connect(subGain);
      subGain.connect(filter);
      subOsc.start();
      this.subOsc = subOsc;

      // Fifth harmonic magnetic confinement hum
      const harmOsc = ctx.createOscillator();
      harmOsc.type = 'triangle';
      harmOsc.frequency.value = 66;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.16;
      harmOsc.connect(harmGain);
      harmGain.connect(filter);
      harmOsc.start();
      this.harmOsc = harmOsc;

      // High-beta relativistic field harmonic resonance
      const shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = 'sine';
      shimmerOsc.frequency.value = 220;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.0;
      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmerOsc.start();
      this.shimmerOsc = shimmerOsc;
      this.shimmerGain = shimmerGain;

      // Filtered plasma slipstream noise
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 280;
      noiseFilter.Q.value = 1.2;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.025;

      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      noiseSrc.start();

      this.noiseFilter = noiseFilter;
      this.noiseGain = noiseGain;
      return true;
    }

    toggle() {
      if (!this.init()) return false;
      this.enabled = !this.enabled;
      if (this.enabled && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(this.enabled ? 0.24 : 0.0, now + 0.25);
      return this.enabled;
    }

    update(beta, thrust, jumpSurge) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const smooth = 0.08;

      const baseFreq = 40 + beta * 54 + thrust * 14 + jumpSurge * 22;
      this.subOsc.frequency.setTargetAtTime(baseFreq, now, smooth);
      this.harmOsc.frequency.setTargetAtTime(baseFreq * 1.498, now, smooth);
      this.filter.frequency.setTargetAtTime(110 + beta * 420 + thrust * 240 + jumpSurge * 380, now, smooth);

      const relGain = Math.max(0, (beta - 0.52) / 0.48) * 0.09 + jumpSurge * 0.07;
      this.shimmerOsc.frequency.setTargetAtTime(196 + beta * 260 + jumpSurge * 120, now, smooth);
      this.shimmerGain.gain.setTargetAtTime(relGain, now, smooth);

      this.noiseFilter.frequency.setTargetAtTime(220 + beta * 1450 + jumpSurge * 600, now, smooth);
      this.noiseGain.gain.setTargetAtTime(0.02 + beta * 0.075 + thrust * 0.04, now, smooth);
    }

    triggerJumpPulse() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.0);
    }
  }

  global.FTL = global.FTL || {};
  global.FTL.DriveAudio = DriveAudio;
})(window);
