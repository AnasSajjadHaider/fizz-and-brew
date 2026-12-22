'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Phone, ShoppingBag, X } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatWhatsAppHref } from '@/lib/format';

const GREETING_LINES = [
  'Assalam-o-Alaikum! Craving fresh coffee or craft soda?',
  'Freshly brewed to order — ready for pickup or delivery!',
  'Need a quick espresso, frappe, or dessert fix?',
  'Open all days 9:00 AM – 3:00 AM in Gulshan-e-Iqbal!',
  'Tap below to order online, WhatsApp us, or call now.',
];

const POPOVER_WIDTH = 276;
const POPOVER_HEIGHT = 270;

function getMascotSize(viewportWidth: number): number {
  return viewportWidth < 640 ? 88 : 112;
}

export function BrewBuddy() {
  const { publicConfig } = useCartUI();
  const cafePhone = publicConfig?.cafePhone || '+92 311 0044032';
  const phoneHref = formatPhoneHref(cafePhone) || 'tel:+923110044032';
  const whatsappHref = formatWhatsAppHref(cafePhone) || 'https://wa.me/923110044032';

  const [isOpen, setIsOpen] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1200, h: 800 });
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const clampPos = useCallback((x: number, y: number, w: number, h: number) => {
    const size = getMascotSize(w);
    const minX = 8;
    const maxX = Math.max(minX, w - size - 8);
    const minY = 76; // Stay below fixed 68px Navbar
    const maxY = Math.max(minY, h - size - 12);
    return {
      x: Math.min(Math.max(x, minX), maxX),
      y: Math.min(Math.max(y, minY), maxY),
    };
  }, []);

  // Initialize default bottom-right position and keep clamped on resize
  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h });
      const size = getMascotSize(w);
      setPos((prev) => {
        if (!prev) {
          const bottomOffset = w < 640 ? 88 : 24;
          const rightOffset = w < 640 ? 12 : 24;
          return clampPos(w - size - rightOffset, h - size - bottomOffset, w, h);
        }
        return clampPos(prev.x, prev.y, w, h);
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, [clampPos]);

  // Rotate greeting lines every 4 seconds while popover is open
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => {
      setGreetingIndex((prev) => (prev + 1) % GREETING_LINES.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // Close on Escape or outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) >= 6) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      setPos(clampPos(drag.origX + dx, drag.origY + dy, viewport.w, viewport.h));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragged = drag.moved;
    dragStateRef.current = null;
    setIsDragging(false);

    if (!wasDragged) {
      setIsOpen((prev) => !prev);
    }
  };

  if (!pos) return null;

  const size = getMascotSize(viewport.w);
  const effectivePopoverWidth = Math.min(POPOVER_WIDTH, viewport.w - 24);
  const openAbove = pos.y > POPOVER_HEIGHT + 84 || pos.y > viewport.h / 2;
  const popoverLeft = Math.min(
    Math.max(12 - pos.x, size - effectivePopoverWidth),
    viewport.w - 12 - effectivePopoverWidth - pos.x
  );
  const popoverTop = openAbove ? -(POPOVER_HEIGHT + 8) : size + 8;

  return (
    <div
      ref={containerRef}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
      }}
      className="fixed left-0 top-0 z-[35] select-none"
    >
      {/* Quick-Action Popover */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Fizz & Brew Quick Assistant"
          style={{
            width: `${effectivePopoverWidth}px`,
            left: `${popoverLeft}px`,
            top: `${popoverTop}px`,
          }}
          className="absolute rounded-card border border-hairline bg-warmWhite p-4 shadow-[0_18px_40px_-10px_rgba(42,23,11,0.38)] text-darkBrown"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-hairline">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-darkBrown p-1">
                <img
                  src="/images/logo-mark-cream.png"
                  alt="Fizz & Brew"
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <p className="font-label text-sm uppercase tracking-wider text-darkBrown leading-none">
                  Fizz &amp; Brew
                </p>
                <p className="font-body text-[11px] text-darkBrown/70 leading-tight mt-0.5">
                  Brew Buddy · Quick Help
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-white text-darkBrown hover:border-darkBrown transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Rotating Greeting Line */}
          <div className="my-3 rounded-faq border border-hairline bg-white px-3 py-2.5 min-h-[54px] flex items-center">
            <p
              key={greetingIndex}
              className="font-body text-sm font-medium text-darkBrown leading-snug"
            >
              {GREETING_LINES[greetingIndex]}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <Link
              href="/#menu"
              onClick={() => setIsOpen(false)}
              className="inline-flex w-full min-h-[40px] items-center justify-center gap-2 rounded-pill bg-primary px-4 font-label text-sm uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>Order Now</span>
            </Link>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-pill bg-[#1E7E45] px-3 font-label text-xs uppercase tracking-wider text-white hover:bg-[#166534] transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0"
                >
                  <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .16 5.33.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.32-1.66a11.86 11.86 0 0 0 5.74 1.46h.01c6.57 0 11.9-5.33 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.3h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.23c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.46-4.44 9.9-9.89 9.9Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
                </svg>
                <span>WhatsApp</span>
              </a>
              <a
                href={phoneHref}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-pill border border-hairline bg-white px-3 font-label text-xs uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>Call</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Draggable Animated Mascot Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={isOpen ? 'Close Fizz & Brew helper' : 'Open Fizz & Brew helper (drag to move)'}
        aria-expanded={isOpen}
        style={{ width: `${size}px`, height: `${size}px` }}
        className={`group relative flex items-center justify-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full ${
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
        } transition-transform duration-150`}
      >
        <svg
          viewBox="0 0 100 108"
          className="h-full w-full drop-shadow-[0_0_8px_rgba(250,240,220,0.38)] overflow-visible"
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

          {/* Floating + Rolling Character Group */}
          <g className={isDragging || isOpen ? '' : 'brew-buddy-float'}>
            <g className={isDragging || isOpen ? '' : 'brew-buddy-roll'}>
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
                fill="#E2B86B"
                stroke="#FAF0DC"
                strokeWidth="2"
              />
              <circle
                cx="48"
                cy="11"
                r="5"
                fill="#E2B86B"
                stroke="#2A170B"
                strokeWidth="2.4"
                className="brew-buddy-antenna-hover"
              />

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

              {/* Left Arm (resting) */}
              <line
                x1="31"
                y1="67"
                x2="21"
                y2="82"
                stroke="#2A170B"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                x1="31"
                y1="67"
                x2="21"
                y2="82"
                stroke="#E2B86B"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle
                cx="20"
                cy="84"
                r="5"
                fill="#FAF0DC"
                stroke="#2A170B"
                strokeWidth="2.6"
              />

              {/* Right Arm (waving!) */}
              <g className="brew-buddy-wave">
                <line
                  x1="65"
                  y1="67"
                  x2="78"
                  y2="52"
                  stroke="#2A170B"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <line
                  x1="65"
                  y1="67"
                  x2="78"
                  y2="52"
                  stroke="#E2B86B"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle
                  cx="80"
                  cy="50"
                  r="5"
                  fill="#FAF0DC"
                  stroke="#2A170B"
                  strokeWidth="2.6"
                />
              </g>

              {/* Torso (Golden Brew so it pops on dark & light backgrounds) */}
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

              {/* Espresso badge + Fizz & Brew "B" Logo on Chest */}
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

              {/* Blinking Eyes */}
              <g className="brew-buddy-blink">
                <rect x="36" y="37" width="6.5" height="9.5" rx="3.2" fill="#E2B86B" />
                <rect x="53.5" y="37" width="6.5" height="9.5" rx="3.2" fill="#E2B86B" />
              </g>

              {/* Smile (idle -> big happy smile on hover) */}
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
            </g>
          </g>
        </svg>
      </button>
    </div>
  );
}

