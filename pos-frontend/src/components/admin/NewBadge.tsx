import React from 'react';

// Auto-hide NEW badges after 7 days (2026-12-28 -> 2027-01-05)
const FEATURE_NEW_EXPIRY_MS = new Date('2027-01-05T00:00:00+05:00').getTime();

export function isNewBadgeActive(expiresAtMs: number = FEATURE_NEW_EXPIRY_MS): boolean {
  return Date.now() < expiresAtMs;
}

export const NewBadge: React.FC<{ expiresAtMs?: number; className?: string }> = ({
  expiresAtMs = FEATURE_NEW_EXPIRY_MS,
  className = '',
}) => {
  if (!isNewBadgeActive(expiresAtMs)) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-white leading-none shrink-0 whitespace-nowrap ${className}`.trim()}
    >
      <span>NEW</span>
      <span className="opacity-75">·</span>
      <span>Pay To Unlock</span>
    </span>
  );
};

