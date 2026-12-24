export type BuddySfxType = 'pop' | 'chime' | 'huddle' | 'celebrate';

const MUTE_STORAGE_KEY = 'fizz_brew_buddy_muted_v1';
let sharedAudioCtx: AudioContext | null = null;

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

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.06
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playBuddySfx(type: BuddySfxType): void {
  if (isBuddyMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (type === 'pop') {
      scheduleTone(ctx, 520, 0, 0.07, 'sine', 0.05);
      scheduleTone(ctx, 760, 0.04, 0.08, 'sine', 0.05);
    } else if (type === 'chime') {
      scheduleTone(ctx, 587.33, 0, 0.11, 'triangle', 0.05);
      scheduleTone(ctx, 880, 0.08, 0.14, 'triangle', 0.05);
    } else if (type === 'huddle') {
      scheduleTone(ctx, 440, 0, 0.06, 'sine', 0.04);
      scheduleTone(ctx, 554.37, 0.08, 0.06, 'sine', 0.04);
      scheduleTone(ctx, 659.25, 0.16, 0.08, 'sine', 0.045);
      scheduleTone(ctx, 880, 0.25, 0.12, 'triangle', 0.05);
    } else if (type === 'celebrate') {
      scheduleTone(ctx, 523.25, 0, 0.09, 'triangle', 0.055);
      scheduleTone(ctx, 659.25, 0.07, 0.09, 'triangle', 0.055);
      scheduleTone(ctx, 783.99, 0.14, 0.11, 'triangle', 0.06);
      scheduleTone(ctx, 1046.5, 0.22, 0.18, 'triangle', 0.065);
    }
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

export function stopBuddySpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}

export function speakBuddyLine(text: string): void {
  if (isBuddyMuted()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (typeof SpeechSynthesisUtterance === 'undefined') return;
  const clean = text.trim();
  if (!clean) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.pitch = 1.22;
    utterance.rate = 1.05;
    utterance.volume = 0.85;

    const voices = window.speechSynthesis.getVoices?.() ?? [];
    const preferred =
      voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|google|samantha|aria|jenny/i.test(v.name)) ||
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) {
      utterance.voice = preferred;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore synthesis errors
  }
}
