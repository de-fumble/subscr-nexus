import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import logoImage from "@/assets/logo.svg";
import { cn } from "@/lib/utils";

/**
 * The branded launch screen shown while someone is being signed in: the Recurra
 * mark over a slim progress bar, with an optional caption.
 *
 * Pages don't draw it themselves. They render <LaunchScreen /> while they wait,
 * and the one <LaunchScreenHost /> at the app root draws a single overlay for as
 * long as any page is asking for it. Because the overlay is never re-created
 * between steps (boot → auth check → session check → core panel), it reads as one
 * continuous screen, and when the last request ends it plays a single exit into
 * the app instead of cutting.
 *
 * index.html draws an identical static copy (#boot-screen) before the app has
 * loaded; the host takes over from it without a visible change.
 */

type Intro = "delayed" | "immediate";

interface LaunchRequest {
  id: string;
  caption?: string;
  intro: Intro;
}

/** Quick loads never flash the screen: it only appears if waiting runs past this */
const SHOW_DELAY_MS = 200;
/** How long the overlay takes to fade in when someone has just pressed Sign in */
export const LAUNCH_ENTER_MS = 320;
/** Bar completes, then the overlay fades and lifts away */
const LEAVE_MS = 640;
/** Long waits get a reassurance line under the caption */
const SLOW_AFTER_MS = 8000;

/* Progress is honest about what it knows: it creeps towards CEILING while
   waiting and only completes once the app is ready. */
const CEILING = 0.92;
const CREEP_TAU_MS = 1800;
const FINISH_TAU_MS = 90;

// ── Request store ───────────────────────────────────────────────────────

const requests = new Map<string, LaunchRequest>();
let snapshot: LaunchRequest[] = [];
const listeners = new Set<() => void>();

const emit = () => {
  snapshot = [...requests.values()];
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => snapshot;

let signedInAt = Number.NEGATIVE_INFINITY;

/** Call when credentials have just been accepted, so the next screens say "Signing you in" */
export function markSignedIn() {
  signedInAt = performance.now();
}

/** True for a short while after a fresh sign-in */
export function justSignedIn(withinMs = 10_000) {
  return performance.now() - signedInAt < withinMs;
}

/** Shows the launch screen while mounted. Renders nothing in place. */
export function LaunchScreen({ caption, intro = "delayed" }: { caption?: string; intro?: Intro }) {
  const id = useId();

  useLayoutEffect(() => {
    requests.set(id, { id, caption, intro });
    emit();
    return () => {
      requests.delete(id);
      emit();
    };
  }, [id, caption, intro]);

  return null;
}

// ── Boot screen hand-over ───────────────────────────────────────────────

function bootScreen() {
  return document.getElementById("boot-screen");
}

/** Reads how far the static boot screen has got, so the host carries on from the same frame */
function readBootScreen(boot: HTMLElement) {
  const opacity = parseFloat(getComputedStyle(boot).opacity) || 0;
  let progress = 0;
  const bar = boot.querySelector<HTMLElement>("[data-boot-bar]");
  if (bar && bar.offsetWidth > 0) {
    try {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(bar).transform);
      progress = Math.min(CEILING, Math.max(0, 1 + matrix.m41 / bar.offsetWidth));
    } catch {
      // Unknown transform format: start the bar from empty
    }
  }
  // Where the glow is in its breathing cycle, so the app's glow carries on in step
  let glowTime = 0;
  try {
    const time = boot.querySelector<HTMLElement>("[data-boot-glow]")?.getAnimations?.()[0]?.currentTime;
    glowTime = typeof time === "number" ? time : 0;
  } catch {
    // getAnimations unsupported: the glow restarts its cycle
  }
  return { opacity, progress, glowTime };
}

/** Fades the boot screen out from wherever its own fade-in has reached, then removes it */
function dismissBootScreen() {
  const boot = bootScreen();
  if (!boot) return;
  const opacity = parseFloat(getComputedStyle(boot).opacity) || 0;
  if (opacity < 0.05) {
    boot.remove();
    return;
  }
  boot.style.animation = "none";
  boot.style.opacity = String(opacity);
  boot.style.pointerEvents = "none";
  void boot.offsetWidth;
  boot.style.transition = "opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1)";
  boot.style.opacity = "0";
  window.setTimeout(() => boot.remove(), 450);
}

// ── Host ────────────────────────────────────────────────────────────────

type Phase = "hidden" | "pending" | "shown" | "leaving";

/** Mount once, near the root of the app */
export function LaunchScreenHost() {
  const active = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const requested = active.length > 0;
  const wantsNow = active.some((request) => request.intro === "immediate");

  const [phase, setPhaseState] = useState<Phase>("hidden");
  const phaseRef = useRef<Phase>("hidden");
  const setPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  // How the overlay arrives: continuing from the boot screen, or fading in
  const [entrance, setEntrance] = useState<{ from: number; pop: boolean; glowTime?: number }>({ from: 0, pop: true });
  const progress = useRef(0);
  const barRef = useRef<HTMLDivElement>(null);

  // Keep the last caption through the exit, so the text doesn't vanish first
  const latestCaption = [...active].reverse().find((request) => request.caption)?.caption;
  const [caption, setCaption] = useState<string | undefined>(latestCaption);
  if (requested && latestCaption !== caption) setCaption(latestCaption);

  const [slow, setSlow] = useState(false);

  // Show
  useLayoutEffect(() => {
    if (!requested) return;
    const current = phaseRef.current;
    if (current === "shown") return;
    if (current === "leaving") {
      // Another page asked for it while it was going away: stay, without replaying the entrance
      setEntrance({ from: 1, pop: false });
      setPhase("shown");
      return;
    }

    const boot = bootScreen();
    if (boot) {
      const { opacity, progress: bootProgress, glowTime } = readBootScreen(boot);
      boot.remove();
      if (opacity > 0.05) {
        progress.current = bootProgress;
        setEntrance({ from: opacity, pop: false, glowTime });
        setPhase("shown");
        return;
      }
    }

    if (wantsNow) {
      progress.current = 0;
      setEntrance({ from: 0, pop: true });
      setPhase("shown");
      return;
    }

    setPhase("pending");
    const timer = window.setTimeout(() => {
      if (phaseRef.current !== "pending") return;
      progress.current = 0;
      setEntrance({ from: 0, pop: true });
      setPhase("shown");
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [requested, wantsNow, setPhase]);

  // Leave once nothing needs it. The short grace lets a screen that follows
  // straight on (auth check → session check) claim it without a flicker.
  useEffect(() => {
    if (requested) return;
    if (phase === "pending") {
      setPhase("hidden");
      return;
    }
    if (phase !== "shown") return;
    const timer = window.setTimeout(() => setPhase("leaving"), 60);
    return () => window.clearTimeout(timer);
  }, [requested, phase, setPhase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(() => setPhase("hidden"), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, setPhase]);

  // Nothing asked for it on the first render (a public page): let the page show through
  useEffect(() => {
    if (snapshot.length === 0) dismissBootScreen();
  }, []);

  // Progress bar
  const visible = phase === "shown" || phase === "leaving";
  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const leaving = phaseRef.current === "leaving";
      const target = leaving ? 1 : CEILING;
      const tau = leaving ? FINISH_TAU_MS : CREEP_TAU_MS;
      progress.current += (target - progress.current) * (1 - Math.exp(-dt / tau));
      if (barRef.current) {
        barRef.current.style.transform = `translateX(${((progress.current - 1) * 100).toFixed(3)}%)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  // Reassure on long waits
  useEffect(() => {
    if (phase !== "shown") {
      if (phase === "hidden") setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (!visible) return null;

  return createPortal(
    <div
      className={cn(
        "launch-screen",
        phase === "shown" && entrance.from < 1 && "launch-screen-enter",
        phase === "shown" && entrance.pop && "launch-screen-pop",
        phase === "leaving" && "launch-screen-leave",
      )}
      style={{ ["--launch-from" as string]: entrance.from }}
      role="status"
      aria-live="polite"
      aria-busy={phase === "shown"}
    >
      <div className="launch-stack">
        <div className="launch-mark">
          <span
            className="launch-glow"
            aria-hidden="true"
            style={entrance.glowTime ? { animationDelay: `${-entrance.glowTime}ms` } : undefined}
          />
          <span className="launch-icon">
            <img src={logoImage} alt="" draggable={false} />
          </span>
        </div>
        <div className="launch-track" aria-hidden="true">
          <div ref={barRef} className="launch-bar" style={{ transform: `translateX(${(progress.current - 1) * 100}%)` }} />
        </div>
        <div className="launch-caption">
          {caption && (
            <p key={caption} className="launch-caption-line">
              {caption}
            </p>
          )}
          {slow && phase === "shown" && <p className="launch-caption-note">Taking a little longer than usual</p>}
        </div>
      </div>
      <span className="sr-only">{caption ?? "Loading"}</span>
    </div>,
    document.body,
  );
}
