import { useState, useEffect } from 'react';

export interface ShiftTimerDetails {
  elapsed: string;
  hours: number;
  minutes: number;
  seconds: number;
  isExtended: boolean; // >= 8 hours
  isStale: boolean;    // >= 16 hours
}

export function useShiftTimer(startTime?: string | null): string {
  const details = useShiftTimerDetails(startTime);
  return details.elapsed;
}

export function useShiftTimerDetails(startTime?: string | null): ShiftTimerDetails {
  const [details, setDetails] = useState<ShiftTimerDetails>({
    elapsed: startTime ? '00h 00m 00s' : '--:--:--',
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExtended: false,
    isStale: false,
  });

  useEffect(() => {
    if (!startTime) {
      setDetails({
        elapsed: '--:--:--',
        hours: 0,
        minutes: 0,
        seconds: 0,
        isExtended: false,
        isStale: false,
      });
      return;
    }

    const calculate = () => {
      const parsedTime = new Date(startTime).getTime();
      if (isNaN(parsedTime) || parsedTime <= 0) {
        setDetails({
          elapsed: '--:--:--',
          hours: 0,
          minutes: 0,
          seconds: 0,
          isExtended: false,
          isStale: false,
        });
        return;
      }

      const diffMs = Math.max(0, Date.now() - parsedTime);
      const hours = Math.floor(diffMs / 3600000);
      const minutes = Math.floor((diffMs % 3600000) / 60000);
      const seconds = Math.floor((diffMs % 60000) / 1000);

      const h = String(hours).padStart(2, '0');
      const m = String(minutes).padStart(2, '0');
      const s = String(seconds).padStart(2, '0');

      setDetails({
        elapsed: `${h}h ${m}m ${s}s`,
        hours,
        minutes,
        seconds,
        isExtended: hours >= 8,
        isStale: hours >= 16,
      });
    };

    calculate();
    const timer = setInterval(calculate, 1000);
    return () => clearInterval(timer);
  }, [startTime]);

  return details;
}

export function useLiveClock() {
  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setTime(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setDate(now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return { time, date };
}
