import { useState, useEffect } from 'react';

export function useShiftTimer(startTime?: string | null) {
  const [elapsed, setElapsed] = useState('00h 00m 00s');

  useEffect(() => {
    if (!startTime) {
      setElapsed('--:--:--');
      return;
    }

    const calculate = () => {
      const diffMs = Math.max(0, Date.now() - new Date(startTime).getTime());
      const hours = Math.floor(diffMs / 3600000);
      const minutes = Math.floor((diffMs % 3600000) / 60000);
      const seconds = Math.floor((diffMs % 60000) / 1000);

      const h = String(hours).padStart(2, '0');
      const m = String(minutes).padStart(2, '0');
      const s = String(seconds).padStart(2, '0');
      setElapsed(`${h}h ${m}m ${s}s`);
    };

    calculate();
    const timer = setInterval(calculate, 1000);
    return () => clearInterval(timer);
  }, [startTime]);

  return elapsed;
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

