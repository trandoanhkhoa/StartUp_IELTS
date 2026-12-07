import { useEffect, useEffectEvent, useRef, useState } from "react";

export const maxPracticeMinutes = 60;

export function isValidPracticeMinutes(value, minimum = 1) {
  const text = String(value).trim();
  const minutes = Number(text);
  return /^\d+$/.test(text) && minutes >= minimum && minutes <= maxPracticeMinutes;
}

export default function usePracticeTimer(defaultMinutes, onExpire) {
  const initial = Math.min(maxPracticeMinutes, Math.max(1, Math.round(Number(defaultMinutes) || 1)));
  const [minutes, setMinutes] = useState(initial);
  const [remaining, setRemaining] = useState(initial * 60);
  const [started, setStarted] = useState(false);
  const startedAt = useRef(null);
  const deadline = useRef(null);
  const notifyExpired = useEffectEvent(onExpire);

  function start(value) {
    if (startedAt.current != null || !isValidPracticeMinutes(value)) return false;
    const duration = Number(value);
    const now = Date.now();
    startedAt.current = now;
    deadline.current = now + duration * 60_000;
    setMinutes(duration);
    setRemaining(duration * 60);
    setStarted(true);
    return true;
  }

  function extend(value) {
    const now = Date.now();
    if (startedAt.current == null || now >= deadline.current || !isValidPracticeMinutes(value, minutes + 1)) {
      return false;
    }
    const duration = Number(value);
    deadline.current = startedAt.current + duration * 60_000;
    setMinutes(duration);
    setRemaining(Math.ceil((deadline.current - now) / 1000));
    return true;
  }

  useEffect(() => {
    if (!started) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) {
        window.clearInterval(timer);
        notifyExpired();
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [started]);

  return { started, minutes, remaining, start, extend };
}

