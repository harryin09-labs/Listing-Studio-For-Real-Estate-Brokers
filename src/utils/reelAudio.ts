import { MusicMood, ReelPage } from '../types';
import { computeReelTimeline } from './reelRenderer';

interface ChordSpec {
  pad: number[]; // Hz
  plucks: number[]; // Hz
}

const MOOD_CHORDS: Record<Exclude<MusicMood, 'off'>, ChordSpec[]> = {
  calm: [
    // Warm Dmaj7 -> Gmaj7 -> Bm7 -> A6
    { pad: [146.83, 220.0, 277.18, 369.99], plucks: [587.33, 440.0, 554.37, 659.25] },
    { pad: [196.0, 246.94, 293.66, 369.99], plucks: [587.33, 493.88, 739.99, 587.33] },
    { pad: [123.47, 246.94, 293.66, 369.99], plucks: [493.88, 587.33, 659.25, 440.0] },
    { pad: [110.0, 220.0, 277.18, 329.63], plucks: [440.0, 554.37, 659.25, 587.33] },
  ],
  bright: [
    // Uplifting Cmaj9 -> Fmaj7 -> Am7 -> G6
    { pad: [130.81, 196.0, 246.94, 293.66], plucks: [523.25, 659.25, 783.99, 587.33] },
    { pad: [174.61, 220.0, 261.63, 329.63], plucks: [659.25, 523.25, 698.46, 880.0] },
    { pad: [110.0, 220.0, 261.63, 329.63], plucks: [523.25, 659.25, 783.99, 659.25] },
    { pad: [196.0, 246.94, 293.66, 392.0], plucks: [587.33, 783.99, 659.25, 523.25] },
  ],
  luxe: [
    // Velvet Dusk Ebmaj7 -> Cm9 -> Abmaj7 -> Bb13
    { pad: [155.56, 233.08, 293.66, 392.0], plucks: [622.25, 466.16, 587.33, 783.99] },
    { pad: [130.81, 196.0, 233.08, 293.66], plucks: [587.33, 466.16, 622.25, 523.25] },
    { pad: [103.83, 207.65, 261.63, 311.13], plucks: [523.25, 622.25, 783.99, 622.25] },
    { pad: [116.54, 233.08, 293.66, 349.23], plucks: [466.16, 587.33, 698.46, 587.33] },
  ],
};

function createNoiseBuffer(ctx: AudioContext, durationSec = 0.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleWhoosh(
  ctx: AudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  when: number
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.8, when);
  filter.frequency.setValueAtTime(280, when);
  filter.frequency.exponentialRampToValueAtTime(1250, when + 0.18);
  filter.frequency.exponentialRampToValueAtTime(340, when + 0.38);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(0.085, when + 0.14);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.39);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  src.start(when);
  src.stop(when + 0.42);
}

/**
 * Schedules the soft music bed (warm pad chords + light plucks), end fade-out,
 * cut whooshes, and optional voice AudioBuffer onto a single AudioContext & destination.
 * Returns a stop() function that cleanly halts all audio.
 */
export function scheduleReelAudio(params: {
  ctx: AudioContext;
  destination: AudioNode;
  mood: MusicMood;
  reel: ReelPage[];
  voiceBuffer: AudioBuffer | null;
  offsetSeconds?: number;
}): () => void {
  const { ctx, destination, mood, reel, voiceBuffer } = params;
  const offset = Math.max(0, params.offsetSeconds ?? 0);
  const { timings, totalDuration } = computeReelTimeline(reel);
  const remaining = Math.max(0.2, totalDuration - offset);
  const now = ctx.currentTime + 0.03;

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, now);
  master.connect(destination);

  const activeNodes: AudioScheduledSourceNode[] = [];

  // 1. Voice track (if present)
  if (voiceBuffer && offset < voiceBuffer.duration) {
    const voiceSource = ctx.createBufferSource();
    voiceSource.buffer = voiceBuffer;
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(1.0, now);
    voiceSource.connect(voiceGain);
    voiceGain.connect(master);
    voiceSource.start(now, offset);
    activeNodes.push(voiceSource);
  }

  // 2. Cut whooshes at each page cut > offset
  const noiseBuffer = createNoiseBuffer(ctx, 0.5);
  for (let i = 1; i < timings.length; i++) {
    const cutTime = timings[i].start;
    if (cutTime >= offset - 0.05 && cutTime < totalDuration) {
      const when = now + Math.max(0, cutTime - offset);
      scheduleWhoosh(ctx, master, noiseBuffer, when);
    }
  }

  // 3. Soft procedural music bed
  if (mood !== 'off') {
    const chords = MOOD_CHORDS[mood];
    const musicBus = ctx.createGain();
    // Duck slightly when voice is present so narration stays crystal clear
    const bedLevel = voiceBuffer ? 0.2 : 0.34;
    musicBus.gain.setValueAtTime(0.0001, now);
    musicBus.gain.linearRampToValueAtTime(bedLevel, now + 0.5);

    // Smooth fade out at the end of the reel
    const fadeOutStart = now + Math.max(0.5, remaining - 2.0);
    musicBus.gain.setValueAtTime(bedLevel, fadeOutStart);
    musicBus.gain.linearRampToValueAtTime(0.0001, now + remaining);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(mood === 'bright' ? 2100 : mood === 'luxe' ? 1450 : 1650, now);

    musicBus.connect(lowpass);
    lowpass.connect(master);

    const chordLength = 4.0;
    const pluckInterval = mood === 'bright' ? 0.5 : mood === 'luxe' ? 0.85 : 0.72;

    for (let t = Math.floor(offset / chordLength) * chordLength; t < totalDuration; t += chordLength) {
      const chordIdx = Math.floor(t / chordLength) % chords.length;
      const chord = chords[chordIdx];
      const segStart = Math.max(offset, t);
      const segEnd = Math.min(totalDuration, t + chordLength);
      const dur = segEnd - segStart;
      if (dur <= 0.08) continue;

      const startAt = now + (segStart - offset);
      const endAt = startAt + dur;

      // Warm pad voices
      chord.pad.forEach((freq, vi) => {
        const osc = ctx.createOscillator();
        osc.type = vi === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, startAt);
        // Gentle detune for lush warmth
        osc.detune.setValueAtTime((vi % 2 === 0 ? -1 : 1) * 4, startAt);

        const g = ctx.createGain();
        const peak = vi === 0 ? 0.24 : 0.12;
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(peak, startAt + Math.min(0.6, dur * 0.35));
        g.gain.setValueAtTime(peak, Math.max(startAt + 0.1, endAt - 0.5));
        g.gain.exponentialRampToValueAtTime(0.0001, endAt + 0.12);

        osc.connect(g);
        g.connect(musicBus);
        osc.start(startAt);
        osc.stop(endAt + 0.15);
        activeNodes.push(osc);
      });

      // Light melodic plucks inside the chord bar
      let pIdx = 0;
      for (let pt = t + 0.25; pt < segEnd - 0.15; pt += pluckInterval) {
        if (pt < offset) {
          pIdx++;
          continue;
        }
        const pluckAt = now + (pt - offset);
        const freq = chord.plucks[pIdx % chord.plucks.length];
        const osc = ctx.createOscillator();
        osc.type = mood === 'luxe' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, pluckAt);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, pluckAt);
        g.gain.linearRampToValueAtTime(0.11, pluckAt + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, pluckAt + 0.58);

        osc.connect(g);
        g.connect(musicBus);
        osc.start(pluckAt);
        osc.stop(pluckAt + 0.62);
        activeNodes.push(osc);
        pIdx++;
      }
    }
  }

  return () => {
    try {
      const stopNow = ctx.currentTime;
      master.gain.cancelScheduledValues(stopNow);
      master.gain.setValueAtTime(master.gain.value, stopNow);
      master.gain.linearRampToValueAtTime(0.0001, stopNow + 0.06);
      setTimeout(() => {
        activeNodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            // Already stopped
          }
        });
        try {
          master.disconnect();
        } catch {
          // Ignore
        }
      }, 90);
    } catch {
      // Ignore cleanup errors
    }
  };
}
