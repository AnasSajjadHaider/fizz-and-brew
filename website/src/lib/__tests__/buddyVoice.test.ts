import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isBuddyMuted,
  pickRoboKidVoice,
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

  it('cancels prior speech before speaking and respects mute state', () => {
    const cancel = vi.fn();
    const speak = vi.fn();
    const getVoices = vi.fn(() => []);
    const storage = new Map<string, string>();

    class MockUtterance {
      text: string;
      pitch = 1;
      rate = 1;
      volume = 1;
      voice: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal('window', {
      speechSynthesis: { cancel, speak, getVoices },
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storage.set(k, v);
        },
      },
    });
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);

    setBuddyMuted(false);
    speakBuddyLine('Try our Iced Spanish Latte!');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledTimes(1);

    setBuddyMuted(true);
    speakBuddyLine('Should not speak when muted');
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('prefers non-girl male/robo English voices over female voices', () => {
    const fakeVoices = [
      { name: 'Microsoft Zira - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Aria Online (Natural)', lang: 'en-US' },
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
    ] as unknown as SpeechSynthesisVoice[];

    const chosen = pickRoboKidVoice(fakeVoices);
    expect(chosen?.name).toContain('David');
  });
});

