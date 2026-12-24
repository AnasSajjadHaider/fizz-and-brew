'use client';

import React from 'react';

export type BuddyEmote =
  | 'idle'
  | 'thinking'
  | 'excited'
  | 'whisper'
  | 'barista'
  | 'pleading';

interface BrewBuddySvgProps {
  emote?: BuddyEmote;
  isActive?: boolean;
  className?: string;
}

export function BrewBuddySvg({
  emote = 'idle',
  isActive = false,
  className = 'h-full w-full',
}: BrewBuddySvgProps) {
  const motionClass =
    emote === 'thinking'
      ? 'brew-buddy-think'
      : emote === 'excited'
        ? 'brew-buddy-celebrate'
        : isActive
          ? ''
          : 'brew-buddy-float';

  return (
    <svg
      viewBox="0 0 100 108"
      className={`${className} drop-shadow-[0_0_8px_rgba(250,240,220,0.38)] overflow-visible`}
      aria-hidden="true"
    >
      {/* Ground Shadow */}
      <ellipse
        cx="48"
        cy="101"
        rx="19"
        ry="3.8"
        fill="#140903"
        className="brew-buddy-shadow"
      />

      {/* Sparkles for excited emote */}
      {emote === 'excited' && (
        <g className="brew-buddy-sparkle">
          <path d="M12 20 L14 14 L16 20 L22 22 L16 24 L14 30 L12 24 L6 22 Z" fill="#FDE68A" />
          <path d="M84 16 L85.5 11 L87 16 L92 17.5 L87 19 L85.5 24 L84 19 L79 17.5 Z" fill="#FDE68A" />
          <circle cx="84" cy="36" r="2.5" fill="#E2B86B" />
        </g>
      )}

      {/* Thought dots for thinking emote */}
      {emote === 'thinking' && (
        <g>
          <circle cx="77" cy="22" r="2.4" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.4" />
          <circle cx="84" cy="14" r="3.4" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.4" />
        </g>
      )}

      {/* Floating + Rolling Character Group */}
      <g className={motionClass}>
        <g className={isActive || emote !== 'idle' ? '' : 'brew-buddy-roll'}>
          {/* Antenna */}
          <line
            x1="48"
            y1="14"
            x2="48"
            y2="24"
            stroke="#FAF0DC"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="48"
            y1="14"
            x2="48"
            y2="24"
            stroke="#2A170B"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle
            cx="48"
            cy="11"
            r="5.2"
            fill={emote === 'excited' || emote === 'whisper' ? '#FFF7E0' : '#E2B86B'}
            stroke="#FAF0DC"
            strokeWidth="2"
          />
          <circle
            cx="48"
            cy="11"
            r="5"
            fill={emote === 'excited' || emote === 'whisper' ? '#FFF7E0' : '#E2B86B'}
            stroke="#2A170B"
            strokeWidth="2.4"
            className="brew-buddy-antenna-hover"
          />

          {/* Barista Cap */}
          {emote === 'barista' && (
            <g>
              <path
                d="M32 24 C32 14, 64 14, 64 24 Z"
                fill="#3B2314"
                stroke="#2A170B"
                strokeWidth="2.4"
              />
              <rect
                x="30"
                y="21"
                width="36"
                height="4.5"
                rx="2"
                fill="#E2B86B"
                stroke="#2A170B"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Left & Right Ear Pods */}
          <rect
            x="14.5"
            y="34"
            width="8.5"
            height="16"
            rx="4.2"
            fill="#E2B86B"
            stroke="#2A170B"
            strokeWidth="2.6"
          />
          <rect
            x="73"
            y="34"
            width="8.5"
            height="16"
            rx="4.2"
            fill="#E2B86B"
            stroke="#2A170B"
            strokeWidth="2.6"
          />

          {/* Left Arm */}
          {emote === 'thinking' ? (
            <g>
              <line x1="31" y1="67" x2="28" y2="55" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="67" x2="28" y2="55" stroke="#E2B86B" strokeWidth="4" strokeLinecap="round" />
              <circle cx="29" cy="54" r="4.8" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.4" />
            </g>
          ) : (
            <g>
              <line x1="31" y1="67" x2="21" y2="82" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="67" x2="21" y2="82" stroke="#E2B86B" strokeWidth="4" strokeLinecap="round" />
              <circle cx="20" cy="84" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
              {emote === 'barista' && (
                <g>
                  <rect x="11" y="74" width="10" height="11" rx="2" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2" />
                  <rect x="11" y="74" width="10" height="3" rx="1" fill="#3B2314" />
                </g>
              )}
            </g>
          )}

          {/* Right Arm (waving) */}
          <g className="brew-buddy-wave">
            <line x1="65" y1="67" x2="78" y2="52" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
            <line x1="65" y1="67" x2="78" y2="52" stroke="#E2B86B" strokeWidth="4" strokeLinecap="round" />
            <circle cx="80" cy="50" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
          </g>

          {/* Torso */}
          <rect
            x="29"
            y="60"
            width="38"
            height="31"
            rx="13.5"
            fill="#E2B86B"
            stroke="#2A170B"
            strokeWidth="3"
          />

          {/* Chest Badge */}
          <circle cx="48" cy="75.5" r="10.5" fill="#3B2314" />
          <image
            href="/images/logo-mark-cream.png"
            x="40.5"
            y="68"
            width="15"
            height="15"
            preserveAspectRatio="xMidYMid meet"
          />

          {/* Head Outer Shell */}
          <rect
            x="22"
            y="24"
            width="52"
            height="37"
            rx="15"
            fill="#FAF0DC"
            stroke="#2A170B"
            strokeWidth="3"
          />

          {/* Dark Face Screen */}
          <rect x="28" y="30" width="40" height="25" rx="10" fill="#2A170B" />

          {/* Eyes by Emote */}
          {emote === 'excited' && (
            <g>
              <path d="M35 43 Q39.5 36 44 43" fill="none" stroke="#E2B86B" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M52 43 Q56.5 36 61 43" fill="none" stroke="#E2B86B" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}

          {emote === 'whisper' && (
            <g>
              <rect x="36" y="37" width="6.5" height="9.5" rx="3.2" fill="#E2B86B" />
              <path d="M53 42 Q56.5 40 60 42" fill="none" stroke="#E2B86B" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}

          {emote === 'thinking' && (
            <g>
              <rect x="37.5" y="35" width="6" height="8.5" rx="3" fill="#E2B86B" />
              <rect x="55" y="35" width="6" height="8.5" rx="3" fill="#E2B86B" />
            </g>
          )}

          {emote === 'pleading' && (
            <g>
              <circle cx="39.5" cy="41.5" r="5" fill="#E2B86B" />
              <circle cx="56.5" cy="41.5" r="5" fill="#E2B86B" />
              <circle cx="41" cy="40" r="1.7" fill="#FAF0DC" />
              <circle cx="58" cy="40" r="1.7" fill="#FAF0DC" />
            </g>
          )}

          {(emote === 'idle' || emote === 'barista') && (
            <g className="brew-buddy-blink">
              <rect x="36" y="37" width="6.5" height="9.5" rx="3.2" fill="#E2B86B" />
              <rect x="53.5" y="37" width="6.5" height="9.5" rx="3.2" fill="#E2B86B" />
            </g>
          )}

          {/* Mouth by Emote */}
          {emote === 'excited' ? (
            <path
              d="M40 47.5 Q48 56.5 56 47.5 Z"
              fill="#E2B86B"
              stroke="#E2B86B"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          ) : emote === 'thinking' ? (
            <line x1="44" y1="50" x2="52" y2="49" stroke="#E2B86B" strokeWidth="2.4" strokeLinecap="round" />
          ) : emote === 'pleading' ? (
            <path d="M43 51.5 Q48 48.5 53 51.5" fill="none" stroke="#E2B86B" strokeWidth="2.2" strokeLinecap="round" />
          ) : (
            <>
              <path
                d="M43 49.5 Q48 53.5 53 49.5"
                fill="none"
                stroke="#E2B86B"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="brew-buddy-smile-idle"
              />
              <path
                d="M40.5 48.5 Q48 56 55.5 48.5 Z"
                fill="#E2B86B"
                stroke="#E2B86B"
                strokeWidth="1.2"
                strokeLinejoin="round"
                className="brew-buddy-smile-happy"
              />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
