import { useEffect, useState } from 'react';

function formatKoreanClock(date: Date): string {
  return new Intl.DateTimeFormat('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

export function useLiveClock(): string {
  const [clockText, setClockText] = useState<string>(() => formatKoreanClock(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(formatKoreanClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return clockText;
}
