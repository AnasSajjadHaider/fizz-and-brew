'use client';

import React from 'react';
import { BrewBuddySvg, type BuddyEmote } from './BrewBuddySvg';

interface BrewBuddyHuddleProps {
  count: number;
  active: boolean;
}

const HUDDLE_EMOTES: BuddyEmote[] = ['thinking', 'whisper', 'thinking', 'barista', 'excited'];

export function BrewBuddyHuddle({ count, active }: BrewBuddyHuddleProps) {
  if (!active) return null;
  const visibleCount = Math.min(Math.max(count, 2), 5);

  return (
    <div
      className="my-2 rounded-faq border border-hairline bg-white px-3 py-2.5 text-center"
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
              isActive
              className="h-full w-full"
            />
          </div>
        ))}
      </div>
      <p className="mt-1 font-label text-[11px] uppercase tracking-wider text-darkBrown">
        {visibleCount} Buddies huddling for your group...
      </p>
    </div>
  );
}
