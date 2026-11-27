import { useState } from "react";
import { ArrowUpRight, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { APPLE_FONT } from "@/lib/appleLayout";
import { formatNaira } from "@/components/charts/chartKit";
import {
  CopyLinkField,
  QrTile,
  downloadQrPng,
  paymentUrl,
  qrFileName,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetTitleClass,
} from "./paymentKit";

interface PaymentQrDialogProps {
  payment: { id: string; name: string; amount: number } | null;
  onOpenChange: (open: boolean) => void;
}

/** A link's QR code, ready to show on screen, print or share */
export function PaymentQrDialog({ payment, onOpenChange }: PaymentQrDialogProps) {
  const [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  // Keep the last payment while the dialog animates closed
  const [shown, setShown] = useState(payment);
  if (payment && payment !== shown) setShown(payment);

  const handleDownload = async () => {
    if (!svg || !shown) return;
    setDownloading(true);
    try {
      await downloadQrPng(svg, qrFileName(shown.name));
    } catch (error) {
      console.error(error);
      toast.error("Couldn't save the QR code");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!payment} onOpenChange={onOpenChange}>
      <DialogContent sheetOnMobile className="sm:max-w-[420px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        {shown && (
          <>
            <div>
              <DialogTitle className={`${sheetTitleClass} truncate`}>{shown.name}</DialogTitle>
              <DialogDescription className={sheetDescriptionClass}>{formatNaira(shown.amount)} per payment · scan with any phone camera</DialogDescription>
            </div>

            <div className="mt-6">
              <QrTile url={paymentUrl(shown.id)} svgRef={setSvg} />
            </div>

            <CopyLinkField url={paymentUrl(shown.id)} className="mt-6" />

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button type="button" onClick={handleDownload} disabled={!svg || downloading} className={secondaryActionClass}>
                {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Save image
              </button>
              <a href={paymentUrl(shown.id)} target="_blank" rel="noreferrer" className={secondaryActionClass}>
                Open page <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
