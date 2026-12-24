import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isBuddyMuted,
  playBuddySfx,
  setBuddyMuted,
  speakBuddyLine,
  stopBuddySpeech,
} from '../buddyVoice';

describe('buddyVoice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fails silently in SSR/headless environments without window', () => {
    expect(isBuddyMuted()).toBe(false);
    expect(() => setBuddyMuted(true)).not.toThrow();
    expect(() => playBuddySfx('pop')).not.toThrow();
    expect(() => speakBuddyLine('Hello!')).not.toThrow();
    expect(() => stopBuddySpeech()).not.toThrow();
  });

  it('synthesizes high-pitched cartoon syllables via AudioContext and respects mute state', () => {
    const start = vi.fn();
    const stop = vi.fn();
    const setValueAtTime = vi.fn();
    const exponentialRampToValueAtTime = vi.fn();
    const storage = new Map<string, string>();

    class MockAudioContext {
      currentTime = 0;
      state = 'running';
      destination = {};
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime, exponentialRampToValueAtTime },
          connect: vi.fn(),
          start,
          stop,
          onended: null,
        };
      }
      createGain() {
        return {
          gain: { setValueAtTime, exponentialRampToValueAtTime },
          connect: vi.fn(),
        };
      }
      resume = vi.fn();
    }

    vi.stubGlobal('window', {
      AudioContext: MockAudioContext,
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storage.set(k, v);
        },
      },
    });

    setBuddyMuted(false);
    speakBuddyLine('Hi there!');
    expect(start).toHaveBeenCalledTimes(2);

    setBuddyMuted(true);
    speakBuddyLine('Should stay silent');
    expect(start).toHaveBeenCalledTimes(2);
  });
});
