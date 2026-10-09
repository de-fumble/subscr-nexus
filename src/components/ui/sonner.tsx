import React from "react";
import { Toaster as Sonner } from "sonner";
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { LoaderRing } from "@/components/RecurraLogoLoader";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="top-center"
      expand={false}
      richColors={false}
      closeButton={false}
      visibleToasts={3}
      gap={10}
      offset={20}
      className="apple-toaster"
      toastOptions={{
        duration: 4000,
        classNames: {
          toast: "apple-toast group",
          title: "apple-toast-title",
          description: "apple-toast-description",
          actionButton: "apple-toast-action",
          cancelButton: "apple-toast-cancel",
        },
      }}
      icons={{
        success: (
          <span className="apple-toast-icon apple-toast-icon--success">
            <CheckCircle2 strokeWidth={2} />
          </span>
        ),
        error: (
          <span className="apple-toast-icon apple-toast-icon--error">
            <AlertCircle strokeWidth={2} />
          </span>
        ),
        warning: (
          <span className="apple-toast-icon apple-toast-icon--warning">
            <AlertTriangle strokeWidth={2} />
          </span>
        ),
        info: (
          <span className="apple-toast-icon apple-toast-icon--info">
            <Info strokeWidth={2} />
          </span>
        ),
        loading: (
          <span className="apple-toast-icon apple-toast-icon--loading">
            <LoaderRing className="h-[18px] w-[18px]" />
          </span>
        ),
      }}
      {...props}
    />
  );
};

export { Toaster };
