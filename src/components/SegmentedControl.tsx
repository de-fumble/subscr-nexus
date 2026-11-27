import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  /** Names the control for screen readers, e.g. "Chart period" */
  label: string;
  className?: string;
}

/**
 * An iOS-style segmented control: a white thumb glides under the selected option
 * with a slight spring. Arrow keys move the selection; it is a radio group to
 * assistive tech.
 */
export function SegmentedControl<T extends string>({ value, onChange, options, label, className }: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<T, HTMLButtonElement>());
  const [thumb, setThumb] = useState<{ x: number; width: number } | null>(null);
  // The thumb appears in place the first time, and only glides on later changes
  const [placed, setPlaced] = useState(false);

  const measure = useCallback(() => {
    const button = buttonRefs.current.get(value);
    if (!button) return;
    setThumb({ x: button.offsetLeft, width: button.offsetWidth });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, options]);

  useLayoutEffect(() => {
    if (!thumb || placed) return;
    const frame = requestAnimationFrame(() => setPlaced(true));
    return () => cancelAnimationFrame(frame);
  }, [thumb, placed]);

  // Labels can change width (fonts loading, container resizing)
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex((o) => o.value === value);
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    buttonRefs.current.get(next.value)?.focus();
  };

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("relative inline-flex items-center rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-[3px] bottom-[3px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_2px_8px_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.04)] dark:bg-white/[0.16]",
          placed && "transition-[transform,width] duration-300 ease-spring motion-reduce:transition-none",
          !thumb && "opacity-0",
        )}
        style={thumb ? { width: thumb.width, transform: `translateX(${thumb.x}px)` } : undefined}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) buttonRefs.current.set(option.value, node);
              else buttonRefs.current.delete(option.value);
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 select-none whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold tracking-[-0.005em] outline-none transition-[color,opacity] duration-200 ease-apple",
              "focus-visible:ring-2 focus-visible:ring-accent/40 active:opacity-60",
              selected ? "text-black dark:text-white" : "text-black/45 hover:text-black/70 dark:text-white/45 dark:hover:text-white/70",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
