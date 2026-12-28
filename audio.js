/* =========================================================
   RONIN // 2048 — Web Audio Soundtrack & Combat SFX Engine
   Procedural Neon Samurai music sequencer:
   - "rave"  : 128 BPM Blade Rave (taiko + shamisen arp + bass)
   - "duel"  : 96 BPM Midnight Duel (rolling taiko + drone + koto)
   - "zen"   : Silent Wind (ambient breeze + sparse chimes)
   Supports clean ad/visibility pausing for Poki, CrazyGames & Play Store.
   ========================================================= */

(function (window) {
  'use strict';

  const PENTATONIC = [
    261.63, 293.66, 329.63, 392.0, 440.0,
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66
  ];

  const INSEN_LOW = [73.42, 77.78, 98.0, 110.0, 130.81];
  const INSEN_LEAD = [
    293.66, 311.13, 392.0, 440.0, 523.25,
    587.33, 622.25, 783.99, 880.0, 1046.5
  ];

  const RAVE_ARP = [0, 3, 2, 0, 5, 3, 2, 1, 0, 4, 3, 2, 6, 5, 3, 1];
  const RAVE_BASS = [0, -1, 0, 0, 3, -1, 2, -1, 0, -1, 0, 1, 2, -1, 4, -1];
  const RAVE_KICK = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0];
  const RAVE_TAIKO = [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1];
  const RAVE_SNARE = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1];
  const RAVE_HAT = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

  const DUEL_TAIKO = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1];
  const DUEL_KOTO = [0, -1, -1, 3, -1, 2, -1, -1, 5, -1, 4, -1, 1, -1, 0, -1];

  class SamuraiAudio {
    constructor() {
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.masterReady = false;

      this.sfxEnabled = true;
      this.musicEnabled = true;
      this.duelSfx = true;
      this.musicTrack = 'rave';
      this.musicVolume = 0.42;
      this.sfxVolume = 0.65;
      this.systemPaused = false; // true during ad break or hidden tab

      this.isPlayingMusic = false;
      this.stepIndex = 0;
      this.nextNoteTime = 0;
      this.schedulerTimer = null;
      this.onBeat = null;
    }

    configure(settings = {}) {
      if (typeof settings.sfxEnabled === 'boolean') this.sfxEnabled = settings.sfxEnabled;
      if (typeof settings.musicEnabled === 'boolean') this.musicEnabled = settings.musicEnabled;
      if (typeof settings.duelSfx === 'boolean') this.duelSfx = settings.duelSfx;
      if (typeof settings.musicTrack === 'string') this.musicTrack = settings.musicTrack;
      if (typeof settings.musicVolume === 'number') this.musicVolume = settings.musicVolume;
      if (typeof settings.sfxVolume === 'number') this.sfxVolume = settings.sfxVolume;
      this.applyGains();
      if (this.musicEnabled && !this.systemPaused && this.ctx && this.ctx.state === 'running' && !this.isPlayingMusic) {
        this.startMusic();
      } else if ((!this.musicEnabled || this.systemPaused) && this.isPlayingMusic) {
        this.stopMusic();
      }
    }

    setSystemPaused(paused) {
      this.systemPaused = Boolean(paused);
      this.applyGains();
      if (this.systemPaused) {
        this.stopMusic();
      } else if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
        this.startMusic();
      }
    }

    ensureContext() {
      if (this.systemPaused) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.masterReady = true;
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          if (this.musicEnabled && !this.systemPaused && !this.isPlayingMusic) this.startMusic();
        }).catch(() => {});
      } else if (this.musicEnabled && !this.systemPaused && !this.isPlayingMusic) {
        this.startMusic();
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (this.musicEnabled && !this.systemPaused && !this.isPlayingMusic) {
        this.startMusic();
      }
    }

    applyGains() {
      if (!this.masterReady || !this.ctx) return;
      const now = this.ctx.currentTime;
      const mVal = this.musicEnabled && !this.systemPaused ? this.musicVolume : 0;
      const sVal = this.sfxEnabled && !this.systemPaused ? this.sfxVolume : 0;
      this.musicGain.gain.setTargetAtTime(mVal, now, 0.04);
      this.sfxGain.gain.setTargetAtTime(sVal, now, 0.02);
    }

    toggleSfx() {
      this.sfxEnabled = !this.sfxEnabled;
      this.applyGains();
      if (this.sfxEnabled && !this.systemPaused) {
        this.ensureContext();
        this.playKoto(523.25, 0.14, 0.22);
      }
      return this.sfxEnabled;
    }

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      this.applyGains();
      if (this.musicEnabled && !this.systemPaused) {
        this.ensureContext();
        this.startMusic();
      } else {
        this.stopMusic();
      }
      return this.musicEnabled;
    }

    startMusic() {
      if (!this.ctx || !this.musicEnabled || this.systemPaused || this.isPlayingMusic) return;
      this.isPlayingMusic = true;
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.06;
      this.schedulerTimer = setInterval(() => this.scheduleAhead(), 32);
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
    }

    getStepDuration() {
      const bpm = this.musicTrack === 'rave' ? 128 : this.musicTrack === 'duel' ? 96 : 64;
      return 60 / bpm / 4;
    }

    scheduleAhead() {
      if (!this.ctx || !this.isPlayingMusic || this.systemPaused || this.ctx.state !== 'running') return;
      const horizon = 0.12;
      while (this.nextNoteTime < this.ctx.currentTime + horizon) {
        this.scheduleStep(this.stepIndex, this.nextNoteTime);
        this.nextNoteTime += this.getStepDuration();
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    }

    scheduleStep(step, t) {
      const s16 = step % 16;
      const bar = Math.floor(step / 16);

      if (this.musicTrack === 'rave') {
        if (RAVE_KICK[s16]) {
          this.synthKick(t, 0.55);
          if (this.onBeat && s16 % 4 === 0) {
            const delay = Math.max(0, (t - this.ctx.currentTime) * 1000);
            setTimeout(() => this.onBeat && this.onBeat(1), delay);
          }
        }
        if (RAVE_TAIKO[s16]) this.synthMusicTaiko(t, 0.32, bar % 2 === 0 ? 92 : 82);
        if (RAVE_SNARE[s16]) this.synthSnare(t, 0.24);
        if (RAVE_HAT[s16]) this.synthHat(t, s16 % 2 === 0 ? 0.08 : 0.04);
        const b = RAVE_BASS[s16];
        if (b >= 0) {
          const shift = bar === 2 ? 1.122 : bar === 3 ? 0.944 : 1;
          this.synthBass(t, INSEN_LOW[b % INSEN_LOW.length] * shift, 0.26, this.getStepDuration() * 1.35);
        }
        const a = RAVE_ARP[s16];
        if (a >= 0) {
          const transpose = bar === 3 ? 1.0595 : 1;
          this.synthShamisen(t, INSEN_LEAD[a % INSEN_LEAD.length] * transpose, 0.16, 0.19);
        }
        if (s16 === 0 && (bar === 0 || bar === 2)) {
          this.synthShakuhachi(t, bar === 0 ? 587.33 : 622.25, 0.11, 1.3);
        }
      } else if (this.musicTrack === 'duel') {
        if (DUEL_TAIKO[s16]) {
          const accent = s16 === 0 || s16 === 8;
          this.synthMusicTaiko(t, accent ? 0.48 : 0.24, accent ? 76 : 108);
          if (accent && this.onBeat) {
            const delay = Math.max(0, (t - this.ctx.currentTime) * 1000);
            setTimeout(() => this.onBeat && this.onBeat(0.85), delay);
          }
        }
        const k = DUEL_KOTO[s16];
        if (k >= 0) {
          this.synthShamisen(t, INSEN_LEAD[(k + bar) % INSEN_LEAD.length], 0.19, 0.45);
        }
        if (s16 === 0) {
          this.synthBass(t, 73.42, 0.16, 1.8);
          if (bar % 2 === 1) this.synthShakuhachi(t, 523.25, 0.12, 2.0);
        }
      } else if (this.musicTrack === 'zen') {
        if (s16 === 0 && bar % 2 === 0) {
          this.synthShamisen(t, PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)], 0.11, 1.5);
        }
        if (s16 === 8 && Math.random() < 0.55) {
          this.synthShakuhachi(t, PENTATONIC[4 + Math.floor(Math.random() * 5)], 0.08, 1.8);
        }
      }
    }

    synthKick(t, vol) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    synthMusicTaiko(t, vol, pitch) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch * 1.5, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.58, t + 0.18);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.28);
    }

    synthSnare(t, vol) {
      const len = Math.floor(this.ctx.sampleRate * 0.11);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1100;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(t);
    }

    synthHat(t, vol) {
      const len = Math.floor(this.ctx.sampleRate * 0.035);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(t);
    }

    synthBass(t, freq, vol, dur) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    synthShamisen(t, freq, vol, dur) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.015, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.02);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 2.6, t);
      filter.Q.value = 2.0;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    synthShakuhachi(t, freq, vol, dur) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.96, t);
      osc.frequency.linearRampToValueAtTime(freq, t + 0.14);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.16);
      gain.gain.setValueAtTime(vol * 0.85, t + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    }

    playSlide() {
      if (!this.sfxEnabled || this.systemPaused) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = 0.08;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + dur);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(now);
    }

    playKoto(freq, volume = 0.22, duration = 0.42) {
      if (!this.sfxEnabled || this.systemPaused) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(4800, freq * 6), now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.0001, now);
      gain2.gain.linearRampToValueAtTime(volume * 0.35, now + 0.005);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);
      osc.connect(filter);
      osc2.connect(gain2);
      gain2.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.02);
      osc2.stop(now + duration + 0.02);
    }

    playMerge(maxValue, combo = 1) {
      if (!this.sfxEnabled || this.systemPaused) return;
      const tier = Math.max(0, Math.min(PENTATONIC.length - 1, Math.round(Math.log2(maxValue)) - 1));
      const baseFreq = PENTATONIC[tier];
      this.playKoto(baseFreq, 0.22 + Math.min(0.1, combo * 0.025), 0.48);
      if (maxValue >= 64 || combo >= 2) {
        setTimeout(() => this.playKoto(baseFreq * 1.5, 0.14, 0.55), 45);
      }
      if (maxValue >= 128) this.playTaiko(0.24, 96);
    }

    playTaiko(volume = 0.22, pitch = 82) {
      if (!this.sfxEnabled || this.systemPaused) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch * 1.6, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.28);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    playKatanaSlice() {
      if (!this.sfxEnabled || this.systemPaused) return;
      this.playSwordClash(true);
      this.playSwordWhoosh();
    }

    playAscend() {
      if (!this.sfxEnabled || this.systemPaused) return;
      [440, 587.33, 880].forEach((f, i) => setTimeout(() => this.playKoto(f, 0.18, 0.55), i * 55));
    }

    playSwordClash(big = false) {
      if (!this.sfxEnabled || !this.duelSfx || this.systemPaused || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const vol = big ? 0.16 : 0.1;
      const freqs = big ? [1420, 2190, 3410, 4680] : [1680, 2540, 3920];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (0.97 + Math.random() * 0.06), now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.35 + idx * 0.05);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0005, now + (big ? 0.48 : 0.26));
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.5);
      });
      const dur = 0.075;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3400;
      filter.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 1.4, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.sfxGain);
      src.start(now);
      if (big) this.playTaiko(0.16, 78);
    }

    playSwordWhoosh() {
      if (!this.sfxEnabled || !this.duelSfx || this.systemPaused || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const dur = 0.14;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + dur);
      filter.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
    }

    playBlocked() {
      this.playTaiko(0.1, 64);
    }

    playUndo() {
      this.playKoto(392.0, 0.14, 0.2);
      setTimeout(() => this.playKoto(329.63, 0.12, 0.26), 55);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((n, i) => setTimeout(() => this.playKoto(n, 0.24, 0.9), i * 85));
      this.playTaiko(0.32, 92);
    }

    playGameOver() {
      const notes = [392.0, 329.63, 293.66, 220.0];
      notes.forEach((n, i) => setTimeout(() => this.playKoto(n, 0.18, 0.72), i * 110));
      setTimeout(() => this.playTaiko(0.28, 58), 220);
    }
  }

  window.SamuraiAudio = SamuraiAudio;
})(window);
