'use client';

import React from 'react';

export type BuddyCharacter = 'classic' | 'waiter' | 'girl';

export type BuddyEmote =
  | 'idle'
  | 'thinking'
  | 'excited'
  | 'whisper'
  | 'barista'
  | 'pleading'
  | 'wave'
  | 'serve'
  | 'dance'
  | 'sip'
  | 'salute'
  | 'peek'
  | 'sleep';

interface BrewBuddySvgProps {
  emote?: BuddyEmote;
  character?: BuddyCharacter;
  isActive?: boolean;
  className?: string;
}

export function BrewBuddySvg({
  emote = 'idle',
  character = 'classic',
  isActive = false,
  className = 'h-full w-full',
}: BrewBuddySvgProps) {
  const motionClass =
    emote === 'thinking'
      ? 'brew-buddy-think'
      : emote === 'excited'
        ? 'brew-buddy-celebrate'
        : emote === 'dance'
          ? 'brew-buddy-dance'
          : emote === 'peek'
            ? 'brew-buddy-peek'
            : emote === 'sleep'
              ? 'brew-buddy-sleep'
              : emote === 'serve'
                ? 'brew-buddy-serve-body'
                : isActive
                  ? ''
                  : 'brew-buddy-float';

  const isGirl = character === 'girl';
  const isWaiter = character === 'waiter';
  const bodyFill = isGirl ? '#F4C6A8' : '#E2B86B';
  const accentFill = isGirl ? '#E88FA0' : '#E2B86B';
  const showCap = emote === 'barista' || emote === 'salute' || isWaiter;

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

      {/* Music notes for dance emote */}
      {emote === 'dance' && (
        <g className="brew-buddy-notes">
          <text x="8" y="26" fontSize="14" fontWeight="700" fill="#E2B86B">
            ♪
          </text>
          <text x="79" y="20" fontSize="13" fontWeight="700" fill="#FDE68A">
            ♫
          </text>
          <circle cx="15" cy="40" r="2" fill="#FDE68A" />
        </g>
      )}

      {/* Floating Zzz for sleep emote */}
      {emote === 'sleep' && (
        <g className="brew-buddy-zzz" fill="#FAF0DC" stroke="#2A170B" strokeWidth="0.6">
          <text x="70" y="28" fontSize="10" fontWeight="800">
            Z
          </text>
          <text x="78" y="19" fontSize="13" fontWeight="800">
            Z
          </text>
          <text x="87" y="10" fontSize="9" fontWeight="800">
            z
          </text>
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
            fill={emote === 'excited' || emote === 'whisper' || emote === 'dance' ? '#FFF7E0' : accentFill}
            stroke="#FAF0DC"
            strokeWidth="2"
          />
          <circle
            cx="48"
            cy="11"
            r="5"
            fill={emote === 'excited' || emote === 'whisper' || emote === 'dance' ? '#FFF7E0' : accentFill}
            stroke="#2A170B"
            strokeWidth="2.4"
            className="brew-buddy-antenna-hover"
          />

          {/* Waiter / Barista Cap */}
          {showCap && (
            <g>
              <path
                d="M31 24 C31 13, 65 13, 65 24 Z"
                fill={isWaiter ? '#1E120A' : '#3B2314'}
                stroke="#2A170B"
                strokeWidth="2.4"
              />
              <rect
                x="28"
                y="21"
                width="40"
                height="4.6"
                rx="2.3"
                fill={isWaiter ? '#FAF0DC' : '#E2B86B'}
                stroke="#2A170B"
                strokeWidth="2"
              />
              {isWaiter && <rect x="44" y="16.5" width="8" height="2.4" rx="1.2" fill="#E2B86B" />}
            </g>
          )}

          {/* Girl Side Bow Ribbon */}
          {isGirl && (
            <g transform="translate(65 21) rotate(14)">
              <path d="M0 0 C-7 -7 -12 -2 -8 4 C-5 7 -1 3 0 0 Z" fill="#E88FA0" stroke="#2A170B" strokeWidth="1.8" />
              <path d="M0 0 C7 -7 12 -2 8 4 C5 7 1 3 0 0 Z" fill="#E88FA0" stroke="#2A170B" strokeWidth="1.8" />
              <circle cx="0" cy="0.5" r="2.8" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.6" />
            </g>
          )}

          {/* Left & Right Ear Pods */}
          <rect
            x="14.5"
            y="34"
            width="8.5"
            height="16"
            rx="4.2"
            fill={accentFill}
            stroke="#2A170B"
            strokeWidth="2.6"
          />
          <rect
            x="73"
            y="34"
            width="8.5"
            height="16"
            rx="4.2"
            fill={accentFill}
            stroke="#2A170B"
            strokeWidth="2.6"
          />

          {/* Left Arm */}
          {emote === 'thinking' ? (
            <g>
              <line x1="31" y1="67" x2="28" y2="55" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="67" x2="28" y2="55" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="29" cy="54" r="4.8" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.4" />
            </g>
          ) : emote === 'serve' ? (
            <g className="brew-buddy-tray">
              <line x1="31" y1="68" x2="17" y2="66" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="68" x2="17" y2="66" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="16" cy="65" r="4.6" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.3" />
              {/* Serving Tray + Steaming Cup */}
              <rect x="2" y="59" width="24" height="3.6" rx="1.8" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2" />
              <path d="M8 59 L9 49 L18 49 L19 59 Z" fill="#E2B86B" stroke="#2A170B" strokeWidth="1.8" />
              <rect x="7.5" y="47" width="12" height="3" rx="1.2" fill="#3B2314" stroke="#2A170B" strokeWidth="1.5" />
              <path d="M12 44 Q13.5 40 12 37" fill="none" stroke="#FAF0DC" strokeWidth="1.6" strokeLinecap="round" className="brew-buddy-steam" />
              <path d="M16 44 Q17.5 41 16 38" fill="none" stroke="#FAF0DC" strokeWidth="1.4" strokeLinecap="round" className="brew-buddy-steam" />
            </g>
          ) : emote === 'dance' ? (
            <g className="brew-buddy-arm-left-dance">
              <line x1="31" y1="67" x2="16" y2="52" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="67" x2="16" y2="52" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="14" cy="50" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
            </g>
          ) : (
            <g>
              <line x1="31" y1="67" x2="21" y2="82" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="31" y1="67" x2="21" y2="82" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="20" cy="84" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
              {(emote === 'barista' || isWaiter) && (
                <g>
                  <rect x="11" y="74" width="10" height="11" rx="2" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2" />
                  <rect x="11" y="74" width="10" height="3" rx="1" fill="#3B2314" />
                </g>
              )}
            </g>
          )}

          {/* Right Arm (by emote) */}
          {emote === 'salute' ? (
            <g className="brew-buddy-salute">
              <line x1="65" y1="67" x2="77" y2="48" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="65" y1="67" x2="77" y2="48" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <line x1="77" y1="48" x2="65" y2="31" stroke="#2A170B" strokeWidth="7" strokeLinecap="round" />
              <line x1="77" y1="48" x2="65" y2="31" stroke={bodyFill} strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="64" cy="30" r="4.6" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.4" />
            </g>
          ) : emote === 'sip' ? (
            <g className="brew-buddy-sip">
              <line x1="65" y1="67" x2="74" y2="57" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="65" y1="67" x2="74" y2="57" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <line x1="74" y1="57" x2="59" y2="50" stroke="#2A170B" strokeWidth="7" strokeLinecap="round" />
              <line x1="74" y1="57" x2="59" y2="50" stroke={bodyFill} strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="58" cy="50" r="4.4" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.2" />
              {/* Mini Coffee Cup */}
              <rect x="49" y="46" width="9" height="10" rx="2" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.8" />
              <rect x="49" y="45" width="9" height="2.6" rx="1" fill="#3B2314" />
              <path d="M53.5 42 Q55 39 53.5 36" fill="none" stroke="#FAF0DC" strokeWidth="1.4" strokeLinecap="round" className="brew-buddy-steam" />
            </g>
          ) : emote === 'dance' ? (
            <g className="brew-buddy-arm-right-dance">
              <line x1="65" y1="67" x2="80" y2="50" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="65" y1="67" x2="80" y2="50" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="82" cy="48" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
            </g>
          ) : (
            <g className={emote === 'wave' ? 'brew-buddy-wave-fast' : 'brew-buddy-wave'}>
              <line x1="65" y1="67" x2="78" y2="52" stroke="#2A170B" strokeWidth="8" strokeLinecap="round" />
              <line x1="65" y1="67" x2="78" y2="52" stroke={bodyFill} strokeWidth="4" strokeLinecap="round" />
              <circle cx="80" cy="50" r="5" fill="#FAF0DC" stroke="#2A170B" strokeWidth="2.6" />
            </g>
          )}

          {/* Torso */}
          <rect
            x="29"
            y="60"
            width="38"
            height="31"
            rx="13.5"
            fill={isWaiter ? '#2A170B' : bodyFill}
            stroke="#2A170B"
            strokeWidth="3"
          />

          {/* Waiter Outfit Details */}
          {isWaiter && (
            <g>
              {/* Crisp White Shirt V-Neck */}
              <path d="M39 60 L48 76 L57 60 Z" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.6" />
              {/* Bow Tie */}
              <path d="M48 63 L42 60 L42 66 Z" fill="#B91C1C" stroke="#2A170B" strokeWidth="1.3" strokeLinejoin="round" />
              <path d="M48 63 L54 60 L54 66 Z" fill="#B91C1C" stroke="#2A170B" strokeWidth="1.3" strokeLinejoin="round" />
              <circle cx="48" cy="63" r="1.8" fill="#FAF0DC" stroke="#2A170B" strokeWidth="1.2" />
              {/* Gold Vest Buttons */}
              <circle cx="48" cy="79" r="1.7" fill="#E2B86B" />
              <circle cx="48" cy="85" r="1.7" fill="#E2B86B" />
              {/* Pocket Badge */}
              <circle cx="57" cy="74" r="3" fill="#E2B86B" />
            </g>
          )}

          {/* Classic / Girl Chest Badge */}
          {!isWaiter && (
            <g>
              {isGirl && (
                <path
                  d="M32 76 L64 76 L61 91 L35 91 Z"
                  fill="#FAF0DC"
                  stroke="#2A170B"
                  strokeWidth="2"
                  opacity="0.92"
                />
              )}
              <circle cx="48" cy="75.5" r="10.5" fill={isGirl ? '#6B2F3B' : '#3B2314'} />
              <image
                href="/images/logo-mark-cream.png"
                x="40.5"
                y="68"
                width="15"
                height="15"
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          )}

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

          {/* Girl Cheek Blush */}
          {isGirl && (
            <g opacity="0.72">
              <ellipse cx="33.5" cy="48" rx="3.4" ry="2" fill="#F472B6" />
              <ellipse cx="62.5" cy="48" rx="3.4" ry="2" fill="#F472B6" />
            </g>
          )}

          {/* Eyes by Emote */}
          {(emote === 'excited' || emote === 'dance') && (
            <g>
              <path d="M35 43 Q39.5 36 44 43" fill="none" stroke={accentFill} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M52 43 Q56.5 36 61 43" fill="none" stroke={accentFill} strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}

          {emote === 'sleep' && (
            <g>
              <path d="M35 42 Q39.5 46 44 42" fill="none" stroke={accentFill} strokeWidth="2.6" strokeLinecap="round" />
              <path d="M52 42 Q56.5 46 61 42" fill="none" stroke={accentFill} strokeWidth="2.6" strokeLinecap="round" />
            </g>
          )}

          {emote === 'whisper' && (
            <g>
              <rect x="36" y="37" width="6.5" height="9.5" rx="3.2" fill={accentFill} />
              <path d="M53 42 Q56.5 40 60 42" fill="none" stroke={accentFill} strokeWidth="2.8" strokeLinecap="round" />
            </g>
          )}

          {emote === 'thinking' && (
            <g>
              <rect x="37.5" y="35" width="6" height="8.5" rx="3" fill={accentFill} />
              <rect x="55" y="35" width="6" height="8.5" rx="3" fill={accentFill} />
            </g>
          )}

          {emote === 'pleading' && (
            <g>
              <circle cx="39.5" cy="41.5" r="5" fill={accentFill} />
              <circle cx="56.5" cy="41.5" r="5" fill={accentFill} />
              <circle cx="41" cy="40" r="1.7" fill="#FAF0DC" />
              <circle cx="58" cy="40" r="1.7" fill="#FAF0DC" />
            </g>
          )}

          {(emote === 'idle' ||
            emote === 'barista' ||
            emote === 'wave' ||
            emote === 'serve' ||
            emote === 'sip' ||
            emote === 'salute' ||
            emote === 'peek') && (
            <g className="brew-buddy-blink">
              <rect x="36" y="37" width="6.5" height="9.5" rx="3.2" fill={accentFill} />
              <rect x="53.5" y="37" width="6.5" height="9.5" rx="3.2" fill={accentFill} />
            </g>
          )}

          {/* Girl Cute Eyelashes */}
          {isGirl && emote !== 'sleep' && (
            <g stroke={accentFill} strokeWidth="1.6" strokeLinecap="round">
              <line x1="36.2" y1="36.5" x2="34.2" y2="34.5" />
              <line x1="39.2" y1="35.6" x2="38.2" y2="33.4" />
              <line x1="59.8" y1="36.5" x2="61.8" y2="34.5" />
              <line x1="56.8" y1="35.6" x2="57.8" y2="33.4" />
            </g>
          )}

          {/* Mouth by Emote */}
          {emote === 'excited' || emote === 'dance' ? (
            <path
              d="M40 47.5 Q48 56.5 56 47.5 Z"
              fill={accentFill}
              stroke={accentFill}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          ) : emote === 'sleep' ? (
            <circle cx="48" cy="50" r="2.2" fill="none" stroke={accentFill} strokeWidth="1.8" />
          ) : emote === 'sip' ? (
            <circle cx="48" cy="49.5" r="2" fill={accentFill} />
          ) : emote === 'thinking' ? (
            <line x1="44" y1="50" x2="52" y2="49" stroke={accentFill} strokeWidth="2.4" strokeLinecap="round" />
          ) : emote === 'pleading' ? (
            <path d="M43 51.5 Q48 48.5 53 51.5" fill="none" stroke={accentFill} strokeWidth="2.2" strokeLinecap="round" />
          ) : (
            <>
              <path
                d="M43 49.5 Q48 53.5 53 49.5"
                fill="none"
                stroke={accentFill}
                strokeWidth="2.4"
                strokeLinecap="round"
                className="brew-buddy-smile-idle"
              />
              <path
                d="M40.5 48.5 Q48 56 55.5 48.5 Z"
                fill={accentFill}
                stroke={accentFill}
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
