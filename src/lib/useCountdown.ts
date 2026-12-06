import { useEffect, useState } from 'react';

export const EVENT_OPEN_ISO = '2026-12-31T06:00:00+09:00';
export const EVENT_CLOSE_ISO = '2026-12-31T23:00:00+09:00';

export interface EventTimers {
  /** Formatted countdown until 06:00 OPEN (e.g. '08:14:22' or 'D-24일 10:52:14') */
  openCountdownText: string;
  /** Formatted discount timer until 23:00 CLOSE (e.g. '04:29:18') */
  closeCountdownText: string;
  /** True when real clock has passed 23:00 on event day */
  isPastCloseRealTime: boolean;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatDiff(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (days >= 2) {
    return `D-${days}일 ${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  const totalHours = days * 24 + hours;
  return `${pad2(totalHours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

/**
 * Provides 1-second live ticking countdowns for:
 *  - Pre-open waiting screen (counting down to 12/31 06:00:00; in sample preview on earlier dates,
 *    also shows realistic ticking HH:MM:SS to next 06:00 if >48h away so demo looks vivid!)
 *  - Open participation discount timer (counting down to 23:00:00 deadline!)
 */
export function useEventTimers(isSampleMode: boolean): EventTimers {
  const compute = (): EventTimers => {
    const now = Date.now();
    const realOpenMs = new Date(EVENT_OPEN_ISO).getTime();
    const realCloseMs = new Date(EVENT_CLOSE_ISO).getTime();

    // In Sample Mode before Dec 30, show countdown to tomorrow 06:00 & tonight 23:00 so live ticking HH:MM:SS is immediately demonstrable!
    if (isSampleMode && realOpenMs - now > 48 * 3600 * 1000) {
      const d = new Date();
      const sampleOpen = new Date(d);
      sampleOpen.setHours(6, 0, 0, 0);
      if (sampleOpen.getTime() <= now) {
        sampleOpen.setDate(sampleOpen.getDate() + 1);
      }

      const sampleClose = new Date(d);
      sampleClose.setHours(23, 0, 0, 0);
      if (sampleClose.getTime() <= now) {
        sampleClose.setDate(sampleClose.getDate() + 1);
      }

      return {
        openCountdownText: formatDiff(sampleOpen.getTime() - now),
        closeCountdownText: formatDiff(sampleClose.getTime() - now),
        isPastCloseRealTime: false,
      };
    }

    return {
      openCountdownText: formatDiff(realOpenMs - now),
      closeCountdownText: formatDiff(realCloseMs - now),
      isPastCloseRealTime: now > realCloseMs,
    };
  };

  const [timers, setTimers] = useState<EventTimers>(compute);

  useEffect(() => {
    setTimers(compute());
    const id = window.setInterval(() => {
      setTimers(compute());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSampleMode]);

  return timers;
}
