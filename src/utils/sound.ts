// Subtle Web Audio API UI sound effects: soft click tick and warm brass station chime

let uiAudioCtx: AudioContext | null = null;
let isMuted = false;

export function setUiSoundMuted(muted: boolean): void {
  isMuted = muted;
}

export function getUiSoundMuted(): boolean {
  return isMuted;
}

function getContext(): AudioContext | null {
  if (isMuted || typeof window === 'undefined') return null;
  try {
    if (!uiAudioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      uiAudioCtx = new AudioCtx();
    }
    if (uiAudioCtx.state === 'suspended') {
      void uiAudioCtx.resume();
    }
    return uiAudioCtx;
  } catch {
    return null;
  }
}

export function playClickTick(): void {
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.032);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // Ignore audio errors silently
  }
}

export function playStationChime(): void {
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Warm D-major-9 ascending arpeggio chime
    const notes = [587.33, 739.99, 880.0, 1174.66];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065 / (1 + idx * 0.12), start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore audio errors silently
  }
}
