'use client';

import React from 'react';
import { BrewBuddySvg, type BuddyCharacter, type BuddyEmote } from './BrewBuddySvg';

interface BrewBuddyHuddleProps {
  count: number;
  active: boolean;
  character?: BuddyCharacter;
}

const HUDDLE_EMOTES: BuddyEmote[] = ['thinking', 'whisper', 'thinking', 'barista', 'excited'];

export function BrewBuddyHuddle({ count, active, character = 'classic' }: BrewBuddyHuddleProps) {
  if (!active) return null;
  const visibleCount = Math.min(Math.max(count, 2), 5);

  return (
    <div
      className="my-2 rounded-faq border-2 border-pink-500/80 bg-pink-50 px-3 py-2.5 text-center shadow-[0_0_20px_-4px_rgba(236,72,153,0.45)]"
      aria-live="polite"
    >
      <div className="flex items-center justify-center -space-x-2">
        {Array.from({ length: visibleCount }).map((_, idx) => (
          <div
            key={idx}
            style={{ animationDelay: `${idx * 90}ms` }}
            className="h-11 w-11 brew-buddy-huddle-pop"
          >
            <BrewBuddySvg
              emote={HUDDLE_EMOTES[idx % HUDDLE_EMOTES.length]}
              character={character}
              isActive
              className="h-full w-full"
            />
          </div>
        ))}
      </div>
      <p className="mt-1 font-label text-[11px] uppercase tracking-wider text-pink-900">
        {visibleCount} Buddies huddling for your group...
      </p>
    </div>
  );
}
