import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Pieces shared by the payment-link dialogs: the big amount field, the copyable
 * link, the QR tile, and the classes their forms and buttons use.
 */

export const paymentUrl = (paymentId: string) => `${window.location.origin}/pay/${paymentId}`;

// ── Classes ───────────────────────────────────────────────────────────────

/** 16px text on phones stops iOS zooming into the field */
export const sheetFieldClass =
  "h-12 w-full rounded-[12px] border border-black/[0.08] bg-black/[0.025] px-3.5 text-base text-black placeholder:text-black/30 transition-[border-color,box-shadow,background-color] duration-150 ease-apple focus:border-accent/50 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-accent/15 disabled:opacity-50 sm:text-[14px] dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/30 dark:focus:bg-white/[0.06]";

export const sheetLabelClass = "text-[12px] font-medium text-black/55 dark:text-white/50";

export const sheetTitleClass = "pr-10 text-[19px] font-semibold tracking-[-0.02em] text-black dark:text-white";

export const sheetDescriptionClass = "mt-1 pr-6 text-[13px] leading-relaxed text-black/50 dark:text-white/45";

export const primaryActionClass =
  "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-black text-[15px] font-semibold text-white transition-[opacity,transform,background-color] duration-150 ease-apple hover:bg-black/85 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-30 dark:bg-white dark:text-black dark:hover:bg-white/90";

export const secondaryActionClass =
  "flex h-11 items-center justify-center gap-2 rounded-[12px] bg-black/[0.05] px-4 text-[14px] font-medium text-black/80 transition-[background-color,transform] duration-150 ease-apple hover:bg-black/[0.08] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 dark:bg-white/[0.08] dark:text-white/85 dark:hover:bg-white/[0.12]";

// ── Copying ───────────────────────────────────────────────────────────────

/** Copies text and reports `copied` for a moment afterwards, so the control can confirm in place */
export function useCopy(resetAfter = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), resetAfter);
        return true;
      } catch {
        toast.error("Couldn't copy the link. Try selecting it instead.");
        return false;
      }
    },
    [resetAfter],
  );

  return { copied, copy };
}

/** A copy icon that turns into a check, in place */
export function CopyGlyph({ copied, className }: { copied: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex h-3.5 w-3.5 shrink-0", className)} aria-hidden="true">
      <Copy
        className={cn(
          "absolute inset-0 h-full w-full transition-[opacity,transform] duration-200 ease-apple",
          copied ? "scale-50 opacity-0" : "scale-100 opacity-100",
        )}
      />
      <Check
        strokeWidth={2.75}
        className={cn(
          "absolute inset-0 h-full w-full transition-[opacity,transform] duration-300 ease-spring",
          copied ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      />
    </span>
  );
}

/** The payment link as a read-only row with a copy button beside it */
export function CopyLinkField({ url, className }: { url: string; className?: string }) {
  const { copied, copy } = useCopy();
  const shown = url.replace(/^https?:\/\//, "");

  return (
    <div className={cn("flex items-center gap-2 rounded-[14px] bg-black/[0.04] py-1.5 pl-3.5 pr-1.5 dark:bg-white/[0.06]", className)}>
      <Link2 className="h-4 w-4 shrink-0 text-black/35 dark:text-white/35" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-[13px] text-black/65 dark:text-white/60" title={url}>
        {shown}
      </span>
      <button
        type="button"
        onClick={() => copy(url)}
        className={cn(
          "flex h-9 min-w-[88px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium transition-[background-color,color,box-shadow,transform] duration-200 ease-apple active:scale-95",
          copied
            ? "bg-accent/10 text-accent"
            : "bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_0.5px_rgba(0,0,0,0.08)] hover:bg-white/70 dark:bg-white/10 dark:text-white dark:shadow-none",
        )}
      >
        <CopyGlyph copied={copied} />
        <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
      </button>
    </div>
  );
}

// ── Amount ────────────────────────────────────────────────────────────────

interface AmountFieldProps {
  id: string;
  /** Whole naira as a string of digits ("" when empty) */
  value: string;
  onChange: (digits: string) => void;
  label?: string;
  /** Shown under the figure; pass an error to colour it */
  hint?: ReactNode;
  invalid?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
}

/**
 * The amount as the hero of the form: a large figure that formats itself as you
 * type (25000 → 25,000) and stays centred as it grows.
 */
export function AmountField({ id, value, onChange, label = "Amount", hint, invalid, autoFocus, disabled }: AmountFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = value ? Number(value).toLocaleString("en-NG") : "";
  // Long figures step down a size so they never overflow a phone-width sheet
  const size = shown.length > 9 ? "text-[32px]" : shown.length > 7 ? "text-[38px]" : "text-[44px]";

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex cursor-text flex-col items-center rounded-[18px] bg-black/[0.025] px-4 pb-3.5 pt-4 ring-1 ring-inset transition-[box-shadow,background-color] duration-200 ease-apple focus-within:bg-white focus-within:ring-2 dark:bg-white/[0.04] dark:focus-within:bg-white/[0.06]",
        invalid ? "ring-red-500/40 focus-within:ring-red-500/50" : "ring-black/[0.06] focus-within:ring-accent/45 dark:ring-white/10",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <label htmlFor={id} className="text-[11px] font-medium uppercase tracking-[0.08em] text-black/40 dark:text-white/40">
        {label}
      </label>
      <span className="mt-1 flex max-w-full items-baseline justify-center text-black dark:text-white">
        <span className={cn("mr-1 font-semibold text-black/30 transition-[font-size] duration-200 ease-apple dark:text-white/30", shown.length > 7 ? "text-[24px]" : "text-[28px]")}>
          ₦
        </span>
        {/* The hidden twin sizes the field to its text, so the figure stays centred */}
        <span className="inline-grid min-w-0">
          <span
            aria-hidden="true"
            className={cn("invisible col-start-1 row-start-1 whitespace-pre font-semibold tracking-[-0.03em] tabular-nums", size)}
          >
            {shown || "0"}
          </span>
          <input
            ref={inputRef}
            id={id}
            inputMode="numeric"
            // Without this the field keeps a ~20-character minimum width and the figure drifts off centre
            size={1}
            autoComplete="off"
            autoFocus={autoFocus}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            value={shown}
            placeholder="0"
            onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10))}
            className={cn(
              "col-start-1 row-start-1 w-full min-w-0 bg-transparent p-0 font-semibold tracking-[-0.03em] tabular-nums outline-none transition-[font-size] duration-200 ease-apple placeholder:text-black/15 dark:placeholder:text-white/20",
              size,
            )}
          />
        </span>
      </span>
      {hint && (
        <span
          className={cn(
            "mt-0.5 min-h-[18px] text-[12px] transition-colors duration-150",
            invalid ? "text-red-500" : "text-black/40 dark:text-white/40",
          )}
        >
          {hint}
        </span>
      )}
    </div>
  );
}

// ── QR code ───────────────────────────────────────────────────────────────

interface QrTileProps {
  url: string;
  size?: number;
  /** Breathing outline while the code waits to be scanned */
  waiting?: boolean;
  /** Receives the rendered <svg> so it can be saved as an image */
  svgRef?: (svg: SVGSVGElement | null) => void;
}

/** The QR code on its own white tile: white in dark mode too, so it always scans */
export function QrTile({ url, size = 196, waiting = false, svgRef }: QrTileProps) {
  const tileRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    svgRef?.(tileRef.current?.querySelector("svg") ?? null);
    return () => svgRef?.(null);
  }, [svgRef, url]);

  return (
    <div className="relative mx-auto w-fit">
      {waiting && <span aria-hidden="true" className="qr-breathe absolute -inset-[7px] rounded-[28px] ring-2 ring-accent/35" />}
      <div
        ref={tileRef}
        className="relative rounded-[22px] bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.06),0_0_0_0.5px_rgba(0,0,0,0.1)]"
      >
        <QRCodeSVG value={url} size={size} level="M" bgColor="#ffffff" fgColor="#0b0b0c" title="Payment QR code" />
      </div>
    </div>
  );
}

/** Saves a rendered QR <svg> as a crisp PNG with a white quiet zone */
export async function downloadQrPng(svg: SVGSVGElement, fileName: string) {
  const scale = 4;
  const side = svg.width.baseVal.value || 196;
  const pad = 28;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (side + pad * 2) * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");

  const markup = new XMLSerializer().serializeToString(svg);
  const source = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("QR image failed to load"));
      image.src = source;
    });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, pad * scale, pad * scale, side * scale, side * scale);
  } finally {
    URL.revokeObjectURL(source);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Couldn't create the image");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export const qrFileName = (name: string) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "payment"}-qr.png`;

// ── Layout ────────────────────────────────────────────────────────────────

/**
 * Animates its height to fit its content, so a dialog grows or shrinks smoothly
 * when it moves between steps instead of jumping. Pads by 4px so focus rings
 * at the edges aren't clipped.
 */
export function AutoHeight({ children, className }: { children: ReactNode; className?: string }) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => setHeight(inner.offsetHeight + 8);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      style={{ height }}
      className={cn("-m-1 overflow-hidden p-1 transition-[height] duration-300 ease-apple motion-reduce:transition-none", className)}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}
