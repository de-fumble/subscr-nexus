import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  icon?: ComponentType<{ className?: string }>;
  /**
   * data-tour values to spotlight, in order of preference. The first one on screen wins
   * (e.g. the sidebar item on desktop, the bottom bar tab on phones). If none is
   * visible the step shows as a centred card.
   */
  targets?: string[];
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6; // breathing room around the spotlit element
const GAP = 14; // between spotlight and card
const EDGE = 16; // keep the card this far from the viewport edge
const CARD_W = 340;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function findTarget(targets: string[] | undefined): HTMLElement | null {
  for (const key of targets ?? []) {
    const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(key)}"]`);
    for (const node of nodes) {
      const r = node.getBoundingClientRect();
      const style = window.getComputedStyle(node);
      if (r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.display !== "none") return node;
    }
  }
  return null;
}

/** Whether the element lives in a fixed bar (sidebar, bottom nav), where scrolling won't help */
function isInFixedLayer(el: HTMLElement) {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const pos = window.getComputedStyle(node).position;
    if (pos === "fixed" || pos === "sticky") return true;
  }
  return false;
}

function placeCard(rect: Rect | null, cardH: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(CARD_W, vw - EDGE * 2);
  if (!rect) return { top: Math.max(EDGE, (vh - cardH) / 2), left: (vw - width) / 2, width };

  const clampLeft = (x: number) => Math.min(Math.max(EDGE, x), vw - width - EDGE);
  const clampTop = (y: number) => Math.min(Math.max(EDGE, y), vh - cardH - EDGE);
  const right = rect.left + rect.width + PAD + GAP;
  const below = rect.top + rect.height + PAD + GAP;
  const above = rect.top - PAD - GAP - cardH;

  // Beside it, when there's room (sidebar items on desktop)
  if (vw >= 768 && right + width + EDGE <= vw && rect.height < vh * 0.6) {
    return { top: clampTop(rect.top + rect.height / 2 - cardH / 2), left: right, width };
  }
  const centredX = clampLeft(rect.left + rect.width / 2 - width / 2);
  if (below + cardH + EDGE <= vh) return { top: below, left: centredX, width };
  if (above >= EDGE) return { top: above, left: centredX, width };
  // Target fills the screen: float the card over its lower part
  return { top: vh - cardH - EDGE, left: (vw - width) / 2, width };
}

interface GuidedTourProps {
  open: boolean;
  steps: TourStep[];
  /** Closed early (skip, Esc) */
  onClose: () => void;
  /** Reached the end */
  onFinish: () => void;
}

export function GuidedTour({ open, steps, onClose, onFinish }: GuidedTourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(220);
  const cardRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  const measure = useCallback(() => {
    const el = targetRef.current;
    if (!el || !el.isConnected) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, []);

  // Find this step's element, bring it into view, then keep the spotlight on it
  useLayoutEffect(() => {
    if (!open || !step) return;
    const el = findTarget(step.targets);
    targetRef.current = el;
    if (el) {
      // Fixed bars (sidebar) only scroll their own list; the page itself centres the element
      el.scrollIntoView({ block: isInFixedLayer(el) ? "nearest" : "center", inline: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    measure();

    // Smooth scrolling moves the element for a while; follow it
    let frame = 0;
    const started = performance.now();
    const follow = () => {
      measure();
      if (performance.now() - started < 700) frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [open, step, measure]);

  useEffect(() => {
    if (!open) return;
    const onChange = () => measure();
    window.addEventListener("resize", onChange);
    window.addEventListener("scroll", onChange, true); // capture: the page scrolls inside <main>
    return () => {
      window.removeEventListener("resize", onChange);
      window.removeEventListener("scroll", onChange, true);
    };
  }, [open, measure]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [index, open, rect?.width]);

  const next = useCallback(() => (last ? onFinish() : setIndex((i) => i + 1)), [last, onFinish]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, back, onClose]);

  // Move focus to the card each step, so keyboard and screen reader users follow along
  useEffect(() => {
    if (open) cardRef.current?.focus({ preventScroll: true });
  }, [open, index]);

  if (!open || !step) return null;

  const spot = rect && { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
  const pos = placeCard(rect, cardH);
  const Icon = step.icon;

  return createPortal(
    <div className="fixed inset-0 z-[200]" style={{ fontFamily: APPLE_FONT }}>
      {/* Click shield: the page stays still while the tour is open */}
      <div className="absolute inset-0" aria-hidden="true" />

      {spot ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[14px] ring-2 ring-[hsl(180_97%_45%)]/70 transition-[top,left,width,height] duration-300 ease-apple motion-reduce:transition-none"
          style={{ ...spot, boxShadow: "0 0 0 9999px rgba(4, 20, 20, 0.62)" }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgba(4,20,20,0.62)] animate-in fade-in duration-200" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
        key={step.id}
        className="absolute overflow-hidden rounded-[18px] bg-white text-black shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)] outline-none ring-1 ring-black/5 animate-rise-in motion-reduce:animate-none dark:bg-[#1c1c1e] dark:text-white dark:ring-white/10"
        style={{ top: pos.top, left: pos.left, width: pos.width, transition: prefersReducedMotion() ? undefined : "top 300ms cubic-bezier(.25,.1,.25,1), left 300ms cubic-bezier(.25,.1,.25,1)" }}
      >
        <div className="h-1 bg-black/[0.05] dark:bg-white/10">
          <div className="h-full bg-[hsl(180_97%_32%)] transition-[width] duration-300 ease-apple" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <div className="flex items-start gap-3">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[hsl(180_97%_32%)]/10 text-[hsl(180_97%_32%)] dark:text-[hsl(180_97%_50%)]">
                <Icon className="h-[18px] w-[18px]" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 tabular-nums dark:text-white/40" aria-live="polite">
                {index + 1} of {steps.length}
              </p>
              <h2 id="tour-title" className="mt-0.5 text-[16px] font-semibold leading-snug tracking-[-0.01em]">
                {step.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="End tour"
              className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-black/40 transition-colors hover:bg-black/[0.05] hover:text-black/70 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white/80"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p id="tour-body" className="mt-2.5 text-[13.5px] leading-relaxed text-black/65 dark:text-white/65">
            {step.body}
          </p>
          {!rect && step.targets?.some((t) => t.startsWith("nav:")) && (
            <p className="mt-2 text-[12px] font-medium text-[hsl(180_97%_28%)] dark:text-[hsl(180_97%_50%)]">Find it in the menu at the top left.</p>
          )}

          <div className="mt-5 flex items-center gap-2">
            {index === 0 ? (
              <button type="button" onClick={onClose} className="h-9 rounded-full px-3 text-[13px] font-medium text-black/50 transition-colors hover:text-black/80 dark:text-white/50 dark:hover:text-white/80">
                Skip tour
              </button>
            ) : (
              <button
                type="button"
                onClick={back}
                className="flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-black/60 transition-colors hover:bg-black/[0.05] hover:text-black dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-[hsl(180_60%_15%)] px-4 text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 ease-apple hover:bg-[hsl(180_60%_20%)] active:scale-[0.97] dark:bg-[hsl(180_97%_32%)] dark:hover:bg-[hsl(180_97%_36%)]"
            >
              {last ? "Finish" : "Next"}
              {!last && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
