/**
 * =====================================================================
 * Classcade - Shared Offline Web Audio Engine
 * Path: /shared/audio.js
 * Exposes: window.AudioEngine
 * Zero external dependencies — pure Web Audio API synthesis.
 * =====================================================================
 */

(function (global) {
  'use strict';

  function detectEmbeddedMode() {
    let inIframe = false;
    try {
      inIframe = global.self !== global.top;
    } catch {
      inIframe = true;
    }
    let hasQueryParam = false;
    try {
      const search = global.location && typeof global.location.search === 'string'
        ? global.location.search
        : '';
      hasQueryParam = new URLSearchParams(search).get('embedded') === '1';
    } catch {
      hasQueryParam = false;
    }
    return inIframe || hasQueryParam;
  }

  class ArcadeAudioEngine {
    constructor() {
      this._ctx = null;
      this.muted = false;
      this.isEmbedded = detectEmbeddedMode();
      this.isOverlayActive = !this.isEmbedded;
      this.allowAudio = !this.isEmbedded;
    }

    canPlayAudio() {
      return Boolean(!this.muted && this.isOverlayActive && this.allowAudio);
    }

    suspend() {
      if (this._ctx && this._ctx.state !== 'closed' && this._ctx.state !== 'suspended') {
        try {
          this._ctx.suspend().catch(() => {});
        } catch (_) {}
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.suspend();
      } else if (this.canPlayAudio() && this._ctx && this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
    }

    activateOverlay(allowAudio = true) {
      this.isOverlayActive = true;
      this.allowAudio = Boolean(allowAudio);
      if (this.canPlayAudio()) {
        if (this._ctx && this._ctx.state === 'suspended') {
          this._ctx.resume().catch(() => {});
        }
      } else {
        this.suspend();
      }
    }

    deactivateOverlay() {
      this.isOverlayActive = false;
      this.allowAudio = false;
      try {
        if (global.document && typeof global.document.querySelectorAll === 'function') {
          global.document.querySelectorAll('audio').forEach((el) => {
            try {
              el.pause();
            } catch (_) {}
          });
        }
      } catch (_) {}
      this.suspend();
    }

    _getContext() {
      if (!this.canPlayAudio()) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this._ctx) {
        this._ctx = new AudioCtx();
      }
      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return this._ctx;
    }

    /**
     * Unlock AudioContext synchronously inside a user gesture (e.g. click/keydown)
     * Strictly no-op while dormant or audio is disallowed.
     */
    unlock() {
      if (!this.canPlayAudio()) return null;
      return this._getContext();
    }

    /**
     * Subtle mechanical lock-in sound when a reel stops
     * @param {number} [reelIndex=0]
     */
    playReelStopSound(reelIndex = 0) {
      try {
        const ctx = this._getContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        const baseFreq = 210 + reelIndex * 45;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.08);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.095);
      } catch (_) {}
    }

    /**
     * Subtle ascending bell chime as each group column locks into place
     * @param {number} [step=0]
     */
    playGroupLockChime(step = 0) {
      try {
        const ctx = this._getContext();
        if (!ctx) return;

        const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 987.77, 1046.50, 1174.66];
        const freq = scale[step % scale.length];
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.30);
      } catch (_) {}
    }

    /**
     * Upbeat arcade victory arpeggio (C5 -> E5 -> G5 -> C6) synchronized with modal/confetti
     */
    playJackpotSound() {
      try {
        const ctx = this._getContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        // C5, E5, G5, C6 frequencies in Hz
        const notes = [
          { freq: 523.25, offset: 0.00, dur: 0.22 },
          { freq: 659.25, offset: 0.09, dur: 0.22 },
          { freq: 783.99, offset: 0.18, dur: 0.24 },
          { freq: 1046.50, offset: 0.28, dur: 0.52 }
        ];

        notes.forEach(({ freq, offset, dur }) => {
          const start = now + offset;

          // Primary bright chime
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, start);

          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + dur + 0.02);

          // Harmonic shimmer an octave higher
          const overtone = ctx.createOscillator();
          const overGain = ctx.createGain();
          overtone.type = 'sine';
          overtone.frequency.setValueAtTime(freq * 2, start);

          overGain.gain.setValueAtTime(0.001, start);
          overGain.gain.linearRampToValueAtTime(0.045, start + 0.015);
          overGain.gain.exponentialRampToValueAtTime(0.001, start + dur * 0.75);

          overtone.connect(overGain);
          overGain.connect(ctx.destination);
          overtone.start(start);
          overtone.stop(start + dur);
        });
      } catch (_) {}
    }

    /**
     * Synthesized clear chime/alarm sequence for Timer 00:00 alert
     */
    playTimerAlarm() {
      try {
        const ctx = this._getContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const pulses = [
          { freq: 880, offset: 0.00, dur: 0.22 },
          { freq: 1174.66, offset: 0.20, dur: 0.24 },
          { freq: 880, offset: 0.48, dur: 0.22 },
          { freq: 1174.66, offset: 0.68, dur: 0.38 }
        ];

        pulses.forEach(({ freq, offset, dur }) => {
          const start = now + offset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);

          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.22, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + dur + 0.02);
        });
      } catch (_) {}
    }
  }

  global.AudioEngine = new ArcadeAudioEngine();
})(typeof window !== 'undefined' ? window : this);
