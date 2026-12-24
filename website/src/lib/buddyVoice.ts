export type BuddySfxType = 'pop' | 'chime' | 'huddle' | 'celebrate' | 'whoosh';

const MUTE_STORAGE_KEY = 'fizz_brew_buddy_muted_v1';
let sharedAudioCtx: AudioContext | null = null;
let activeOscillators: OscillatorNode[] = [];

export function isBuddyMuted(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBuddyMuted(muted: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
  if (muted) {
    stopBuddySpeech();
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
      .AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function scheduleCartoonSyllable(
  ctx: AudioContext,
  startFreq: number,
  endFreq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.055
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(120, endFreq), now + durationSec);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.015);
  activeOscillators.push(osc);
  osc.onended = () => {
    activeOscillators = activeOscillators.filter((o) => o !== osc);
  };
}

export function playBuddySfx(type: BuddySfxType): void {
  if (isBuddyMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (type === 'pop') {
      scheduleCartoonSyllable(ctx, 640, 1080, 0, 0.07, 'sine', 0.05);
    } else if (type === 'chime') {
      scheduleCartoonSyllable(ctx, 784, 988, 0, 0.09, 'triangle', 0.05);
      scheduleCartoonSyllable(ctx, 1046, 1318, 0.08, 0.11, 'triangle', 0.05);
    } else if (type === 'huddle') {
      scheduleCartoonSyllable(ctx, 720, 960, 0, 0.055, 'sine', 0.045);
      scheduleCartoonSyllable(ctx, 880, 1140, 0.07, 0.055, 'sine', 0.045);
      scheduleCartoonSyllable(ctx, 1020, 1360, 0.14, 0.065, 'sine', 0.05);
      scheduleCartoonSyllable(ctx, 1240, 1560, 0.22, 0.09, 'triangle', 0.055);
    } else if (type === 'celebrate') {
      scheduleCartoonSyllable(ctx, 784, 880, 0, 0.08, 'triangle', 0.055);
      scheduleCartoonSyllable(ctx, 988, 1175, 0.07, 0.08, 'triangle', 0.055);
      scheduleCartoonSyllable(ctx, 1175, 1397, 0.14, 0.1, 'triangle', 0.06);
      scheduleCartoonSyllable(ctx, 1397, 1760, 0.22, 0.16, 'sine', 0.065);
    } else if (type === 'whoosh') {
      const duration = 0.32;
      const sampleRate = ctx.sampleRate || 44100;
      const frameCount = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.6, ctx.currentTime);
      filter.frequency.setValueAtTime(280, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 0.14);
      filter.frequency.exponentialRampToValueAtTime(380, ctx.currentTime + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(ctx.currentTime);
      noise.stop(ctx.currentTime + duration + 0.02);
    }
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

export function stopBuddySpeech(): void {
  for (const osc of activeOscillators) {
    try {
      osc.stop();
    } catch {
      // Ignore already stopped oscillators
    }
  }
  activeOscillators = [];
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

/**
 * Plays a cute, high-pitched cartoon-kid / Astro-Bot syllable melody
 * synthesized directly via Web Audio (never falls back to deep Windows SAPI voices).
 */
export function speakBuddyLine(text: string): void {
  if (isBuddyMuted()) return;
  const clean = text.trim();
  if (!clean) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    stopBuddySpeech();
    const words = clean.split(/\s+/).slice(0, 6);
    const isQuestion = clean.endsWith('?');
    const baseFreq = 980;
    let offset = 0;

    words.forEach((word, idx) => {
      const hash = Array.from(word).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const startFreq = baseFreq + (hash % 7) * 85;
      const isLast = idx === words.length - 1;
      const endFreq = isLast && isQuestion ? startFreq * 1.32 : startFreq * (idx % 2 === 0 ? 1.14 : 0.92);
      const dur = Math.min(0.09, Math.max(0.055, word.length * 0.011));

      scheduleCartoonSyllable(ctx, startFreq, endFreq, offset, dur, 'sine', 0.05);
      offset += dur + 0.025;
    });
  } catch {
    // Ignore Web Audio errors
  }
}
