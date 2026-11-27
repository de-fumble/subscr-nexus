import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { cn } from "@/lib/utils";

const TooltipProvider = TooltipPrimitive.Provider;

const Tooltip = TooltipPrimitive.Root;

const TooltipTrigger = TooltipPrimitive.Trigger;

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <TooltipPrimitive.Content
    ref={ref}
    sideOffset={sideOffset}
    className={cn(
      "z-50 overflow-hidden rounded-lg border border-black/[0.06] bg-popover px-3 py-1.5 text-[13px] text-popover-foreground shadow-[0_8px_24px_-6px_rgba(0,0,0,0.16)] origin-[--radix-tooltip-content-transform-origin] animate-in fade-in-0 zoom-in-[0.96] duration-150 ease-apple data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      className,
    )}
    {...props}
  />
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

const TooltipArrow = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Arrow>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Arrow>
>(({ className, ...props }, ref) => (
  <TooltipPrimitive.Arrow ref={ref} className={cn("fill-popover", className)} {...props} />
));
TooltipArrow.displayName = TooltipPrimitive.Arrow.displayName;


// Extended tooltip content class for the sidebar
// Sidebar hints: a compact dark label in the style of macOS menu-bar tooltips
export const sidebarTooltipContentClass =
  "z-[200] overflow-visible rounded-[10px] border border-white/10 " +
  "bg-[#1d1d1f]/95 backdrop-blur-xl " +
  "max-w-[240px] px-3 py-2 text-[12px] font-medium leading-snug tracking-[-0.005em] text-white/90 " +
  "shadow-[0_10px_30px_-8px_rgba(0,0,0,0.45)] " +
  "animate-in fade-in-0 zoom-in-[0.96] duration-200 ease-apple " +
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-100 " +
  "data-[side=right]:slide-in-from-left-1";

export const sidebarTooltipArrowClass = "fill-[#1d1d1f]/95";



  // Export the tooltip components

export { Tooltip, TooltipTrigger, TooltipContent, TooltipArrow, TooltipProvider };
