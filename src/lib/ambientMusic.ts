import { useSyncExternalStore } from 'react';

const STORAGE_ENABLED_KEY = 'kq_bg_music_enabled';
const STORAGE_VOLUME_KEY = 'kq_bg_music_volume';

interface AmbientState {
  enabled: boolean;
  isPlaying: boolean;
  volume: number; // 0.1 .. 1.0 (mapped to a gentle non-intrusive ceiling)
  focusMode: boolean; // slightly softer while answering quiz questions
}

// Warm, serene 8-chord progression in D major / B minor (ambient clinical focus)
// Frequencies in Hz — soft mid-register so nothing clashes with reading or UI SFX
const CHORD_PROGRESSION: Array<{
  bass: number;
  pad: number[];
  melody: number[];
}> = [
  // Dmaj9
  { bass: 73.42, pad: [146.83, 220.0, 277.18, 329.63], melody: [369.99, 440.0, 554.37, 329.63] },
  // Bm9
  { bass: 61.74, pad: [123.47, 220.0, 277.18, 293.66], melody: [329.63, 440.0, 369.99, 293.66] },
  // Gmaj9
  { bass: 98.0, pad: [196.0, 246.94, 293.66, 369.99], melody: [440.0, 493.88, 369.99, 329.63] },
  // Asus4 -> A6
  { bass: 110.0, pad: [164.81, 220.0, 293.66, 329.63], melody: [369.99, 329.63, 293.66, 440.0] },
  // Em9
  { bass: 82.41, pad: [164.81, 196.0, 246.94, 369.99], melody: [329.63, 392.0, 440.0, 293.66] },
  // Dmaj7 / F#
  { bass: 92.5, pad: [146.83, 220.0, 277.18, 369.99], melody: [440.0, 369.99, 329.63, 277.18] },
  // Gmaj7
  { bass: 98.0, pad: [196.0, 246.94, 293.66, 369.99], melody: [493.88, 440.0, 369.99, 293.66] },
  // A6(9)
  { bass: 110.0, pad: [164.81, 220.0, 277.18, 329.63], melody: [369.99, 329.63, 277.18, 220.0] },
];

const BAR_DURATION_SEC = 4.6; // ~52 BPM slow breathing pace
const MAX_SAFE_MASTER_GAIN = 0.2; // Gentle ceiling so music never overwhelms SFX or reading

function readStoredEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_ENABLED_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

function readStoredVolume(): number {
  if (typeof window === 'undefined') return 0.45;
  try {
    const raw = window.localStorage.getItem(STORAGE_VOLUME_KEY);
    const parsed = raw ? Number(raw) : 0.45;
    if (!Number.isFinite(parsed)) return 0.45;
    return Math.min(1, Math.max(0.1, parsed));
  } catch {
    return 0.45;
  }
}

class AmbientFocusEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private schedulerId: number | null = null;
  private chordIndex = 0;
  private gestureBound = false;
  private visibilityBound = false;
  private pausedByVisibility = false;
  private listeners = new Set<() => void>();

  private state: AmbientState = {
    enabled: readStoredEnabled(),
    isPlaying: false,
    volume: readStoredVolume(),
    focusMode: false,
  };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AmbientState => this.state;

  private emit() {
    this.state = { ...this.state };
    this.listeners.forEach((fn) => fn());
  }

  private getTargetGain(): number {
    if (!this.state.enabled || this.pausedByVisibility) return 0.0001;
    const focusMultiplier = this.state.focusMode ? 0.58 : 1;
    return Math.max(0.0001, this.state.volume * MAX_SAFE_MASTER_GAIN * focusMultiplier);
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return null;
      this.ctx = new AudioContextCtor();
    }

    if (!this.masterGain && this.ctx) {
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      // Warm low-pass filter removes all harsh high frequencies
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(860, ctx.currentTime);
      filter.Q.setValueAtTime(0.65, ctx.currentTime);

      // Gentle slow breathing LFO on filter cutoff (0.045 Hz ~ 22s cycle)
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.045, ctx.currentTime);
      lfoGain.gain.setValueAtTime(160, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      // Soft warm stereo-feel echo for felt piano notes
      const delay = ctx.createDelay(1.2);
      delay.delayTime.setValueAtTime(0.46, ctx.currentTime);

      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(980, ctx.currentTime);

      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.26, ctx.currentTime);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.24, ctx.currentTime);

      filter.connect(master);
      filter.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wet);
      wet.connect(master);

      master.connect(ctx.destination);

      this.masterGain = master;
      this.filterNode = filter;
      this.delayNode = delay;
      this.delayFeedback = feedback;
      this.delayWet = wet;
      this.lfoOsc = lfo;
    }

    return this.ctx;
  }

  private scheduleBar() {
    if (!this.ctx || !this.filterNode || !this.state.enabled || this.pausedByVisibility) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const dest = this.filterNode;
    const chord = CHORD_PROGRESSION[this.chordIndex % CHORD_PROGRESSION.length];
    this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;

    const now = ctx.currentTime + 0.05;

    // 1. Deep subtle warm bass root (pure sine)
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(chord.bass, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.16, now + 1.1);
    bassGain.gain.setValueAtTime(0.14, now + BAR_DURATION_SEC - 0.8);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + BAR_DURATION_SEC + 0.9);
    bassOsc.connect(bassGain);
    bassGain.connect(dest);
    bassOsc.start(now);
    bassOsc.stop(now + BAR_DURATION_SEC + 1.0);

    // 2. Velvet breathing ambient pad (soft sine + slightly detuned triangle)
    chord.pad.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const padGain = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, now);
      oscB.frequency.setValueAtTime(freq * (idx % 2 === 0 ? 1.0022 : 0.9978), now);

      const peak = 0.048 / Math.sqrt(chord.pad.length);
      padGain.gain.setValueAtTime(0.0001, now);
      padGain.gain.linearRampToValueAtTime(peak, now + 1.5);
      padGain.gain.setValueAtTime(peak * 0.92, now + BAR_DURATION_SEC - 0.6);
      padGain.gain.exponentialRampToValueAtTime(0.0001, now + BAR_DURATION_SEC + 1.3);

      oscA.connect(padGain);
      oscB.connect(padGain);
      padGain.connect(dest);

      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + BAR_DURATION_SEC + 1.4);
      oscB.stop(now + BAR_DURATION_SEC + 1.4);
    });

    // 3. Sparse felt electric-piano notes (2-3 gentle notes per bar, never busy)
    const beatOffsets = [0.35, 1.85, 3.15];
    beatOffsets.forEach((offset, idx) => {
      // Skip occasional note for organic breathing space
      if (idx === 1 && this.chordIndex % 3 === 0) return;
      const noteFreq = chord.melody[idx % chord.melody.length];
      const noteStart = now + offset;
      const noteDur = 2.4;

      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const harmGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq, noteStart);

      // Gentle 2nd harmonic adds warm Rhodes bell body
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(noteFreq * 2, noteStart);
      harmGain.gain.setValueAtTime(0.14, noteStart);
      harmGain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.5);

      const velocity = idx === 0 ? 0.062 : 0.045;
      noteGain.gain.setValueAtTime(0.0001, noteStart);
      noteGain.gain.linearRampToValueAtTime(velocity, noteStart + 0.045);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + noteDur);

      osc.connect(noteGain);
      harmonic.connect(harmGain);
      harmGain.connect(noteGain);
      noteGain.connect(dest);

      osc.start(noteStart);
      harmonic.start(noteStart);
      osc.stop(noteStart + noteDur + 0.06);
      harmonic.stop(noteStart + noteDur + 0.06);
    });
  }

  private rampMasterGain(target: number, durationSec = 0.7) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), now + durationSec);
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  private startLoop(fadeSec = 1.4) {
    const ctx = this.ensureAudioGraph();
    if (!ctx) return;

    const begin = () => {
      if (!this.state.enabled || this.pausedByVisibility) return;
      this.rampMasterGain(this.getTargetGain(), fadeSec);

      if (this.schedulerId === null) {
        this.scheduleBar();
        this.schedulerId = window.setInterval(() => {
          this.scheduleBar();
        }, BAR_DURATION_SEC * 1000);
      }

      if (!this.state.isPlaying) {
        this.state.isPlaying = true;
        this.emit();
      }
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(begin)
        .catch(() => {
          // Will resume automatically on next user gesture
        });
    } else {
      begin();
    }
  }

  private stopLoop(fadeSec = 0.45) {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.rampMasterGain(0.0001, fadeSec);
    if (this.state.isPlaying) {
      this.state.isPlaying = false;
      this.emit();
    }
  }

  /**
   * Call once from App mount. Automatically unlocks soft ambient playback on the
   * user's first tap/click if enabled, and pauses cleanly when app goes to background.
   */
  init() {
    if (typeof window === 'undefined') return;

    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.pausedByVisibility = true;
          this.stopLoop(0.35);
        } else {
          this.pausedByVisibility = false;
          if (this.state.enabled && this.ctx) {
            this.startLoop(1.1);
          }
        }
      });
    }

    if (!this.gestureBound) {
      this.gestureBound = true;
      const unlock = () => {
        if (this.state.enabled && !this.state.isPlaying && !this.pausedByVisibility) {
          this.startLoop(2.0);
        }
        if (this.ctx && this.ctx.state === 'running') {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  setEnabled(enabled: boolean) {
    this.state.enabled = enabled;
    try {
      window.localStorage.setItem(STORAGE_ENABLED_KEY, String(enabled));
    } catch {
      // Ignore storage quota issues
    }
    if (enabled) {
      this.startLoop(0.8);
    } else {
      this.stopLoop(0.45);
    }
    this.emit();
  }

  toggle() {
    this.setEnabled(!this.state.enabled);
  }

  setVolume(volume: number) {
    const clamped = Math.min(1, Math.max(0.1, Number(volume) || 0.45));
    this.state.volume = clamped;
    try {
      window.localStorage.setItem(STORAGE_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore
    }
    if (this.state.enabled && this.state.isPlaying) {
      this.rampMasterGain(this.getTargetGain(), 0.25);
    }
    this.emit();
  }

  setFocusMode(inQuiz: boolean) {
    if (this.state.focusMode === inQuiz) return;
    this.state.focusMode = inQuiz;
    if (this.state.enabled && this.state.isPlaying) {
      this.rampMasterGain(this.getTargetGain(), 1.0);
    }
    this.emit();
  }
}

export const ambientMusic = new AmbientFocusEngine();

export function useAmbientMusic() {
  const snapshot = useSyncExternalStore(ambientMusic.subscribe, ambientMusic.getSnapshot);
  return {
    ...snapshot,
    toggle: () => ambientMusic.toggle(),
    setEnabled: (v: boolean) => ambientMusic.setEnabled(v),
    setVolume: (v: number) => ambientMusic.setVolume(v),
  };
}
