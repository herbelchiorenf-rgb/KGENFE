let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFx = {
  reveal(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.09, 'sine', 0.055, 0);
    playTone(783.99, 0.12, 'triangle', 0.05, 0.05);
  },
  tick(enabled: boolean) {
    if (!enabled) return;
    playTone(880, 0.05, 'sine', 0.032, 0);
  },
  correct(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.13, 'triangle', 0.085, 0);
    playTone(659.25, 0.13, 'triangle', 0.085, 0.075);
    playTone(783.99, 0.22, 'sine', 0.095, 0.15);
  },
  wrong(enabled: boolean) {
    if (!enabled) return;
    playTone(233.08, 0.16, 'triangle', 0.06, 0);
    playTone(185.0, 0.24, 'triangle', 0.05, 0.11);
  },
  timeout(enabled: boolean) {
    if (!enabled) return;
    playTone(293.66, 0.14, 'triangle', 0.055, 0);
    playTone(207.65, 0.24, 'triangle', 0.05, 0.13);
  },
  levelUp(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.13, 'triangle', 0.09, 0);
    playTone(554.37, 0.13, 'triangle', 0.09, 0.09);
    playTone(659.25, 0.13, 'triangle', 0.09, 0.18);
    playTone(880, 0.34, 'sine', 0.1, 0.27);
  },
  phasePass(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 'sine', 0.08, 0);
    playTone(659.25, 0.14, 'sine', 0.08, 0.09);
    playTone(783.99, 0.16, 'triangle', 0.085, 0.18);
    playTone(1046.5, 0.36, 'sine', 0.095, 0.27);
  },
  skill(enabled: boolean) {
    if (!enabled) return;
    playTone(698.46, 0.09, 'sine', 0.075, 0);
    playTone(1046.5, 0.16, 'triangle', 0.075, 0.065);
  },
  specialistIntro(enabled: boolean) {
    if (!enabled) return;
    playTone(329.63, 0.18, 'triangle', 0.085, 0);
    playTone(493.88, 0.18, 'triangle', 0.085, 0.13);
    playTone(659.25, 0.32, 'sine', 0.1, 0.26);
  },
};
