import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { easeOutExpo, useReducedMotion } from "@/lib/motion";

interface AnimatedNumberProps {
  value: number;
  /** Turns the in-between value into text; receives fractional numbers mid-animation */
  format?: (value: number) => string;
  /** Milliseconds for a full count */
  duration?: number;
  className?: string;
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString();

/**
 * A figure that counts up to its value, then glides to any new value it is given.
 * Interrupting a count continues from wherever it had reached, so live updates never jump.
 * Screen readers get the final value only, never the in-between frames.
 */
export function AnimatedNumber({ value, format = defaultFormat, duration = 900, className }: AnimatedNumberProps) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(() => (reduced ? value : 0));
  const current = useRef(shown);

  useEffect(() => {
    const from = current.current;
    const to = Number.isFinite(value) ? value : 0;

    if (reduced || from === to) {
      current.current = to;
      setShown(to);
      return;
    }

    // The clock starts at the first frame: a frame's timestamp can be slightly earlier
    // than performance.now() read here, which would give negative progress (and "-0").
    let start: number | undefined;
    let frame = 0;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const next = from + (to - from) * easeOutExpo(t);
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);

  return (
    <span className={cn("tabular-nums", className)}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
