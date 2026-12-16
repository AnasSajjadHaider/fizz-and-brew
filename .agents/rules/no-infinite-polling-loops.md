# No Infinite Loops, Accidental Resets, or Excessive Polling

- **No `useEffect` feedback loops:** Never include state (or `useMemo` values derived from state, such as `variantTaxableMap`) in the dependency array of a `useEffect` that fetches data and updates that state (`loadInitialData()`).
- **No blind dependency edits:** Never add dependencies to `useEffect` / `useCallback` / `useMemo` via search-and-replace without verifying each hook actually uses the dependency and does not loop.
- **Modal initialization on open only:** Only reset modal state (e.g., `TenderModal` method/inputs) when `isOpen` transitions from `false` to `true` (`wasOpenRef`), never when props update while already open.
- **Conservative polling:** Keep background polling intervals conservative (30s+ with `visibilityState` pause) to avoid burning Vercel Function Invocations and CDN Requests.

