import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CheckoutResult, type CheckoutResultStatus } from "@/components/CheckoutLayout";

const PaymentCallback = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<CheckoutResultStatus>("verifying");
  const [message, setMessage] = useState("");

  const reference = searchParams.get("reference");
  const trxref = searchParams.get("trxref");
  const paymentId = searchParams.get("payment_id");

  useEffect(() => {
    const verifyPayment = async () => {
      const ref = reference || trxref;

      if (!ref) {
        setStatus("failed");
        setMessage("No payment reference found");
        return;
      }

      try {
        // Call edge function to verify and update payment
        const { data, error } = await supabase.functions.invoke("verify-one-time-payment", {
          body: { reference: ref, payment_id: paymentId },
        });

        if (error) {
          console.error("Verification error:", error);
          setStatus("failed");
          setMessage("Failed to verify payment");
          return;
        }

        if (data.success) {
          setStatus("success");
          setMessage("Payment completed successfully!");
        } else {
          setStatus("failed");
          setMessage(data.message || "Payment verification failed");
        }
      } catch (error) {
        console.error("Error:", error);
        setStatus("failed");
        setMessage("An error occurred while verifying payment");
      }
    };

    verifyPayment();
  }, [reference, trxref]);

  const ref = reference || trxref;
  const details = ref ? [{ label: "Reference", value: <span className="font-mono text-[13px]">{ref}</span> }] : undefined;

  if (status === "verifying") {
    return (
      <CheckoutResult
        status="verifying"
        title="Confirming your payment"
        message="This only takes a moment. Please keep this page open."
      />
    );
  }

  if (status === "success") {
    return (
      <CheckoutResult
        status="success"
        title="Payment successful"
        message={message}
        details={details}
        actions={
          <Button asChild className="h-12 w-full rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-800">
            <Link to="/">Go to homepage</Link>
          </Button>
        }
      />
    );
  }

  return (
    <CheckoutResult
      status="failed"
      title="Payment not completed"
      message={message}
      details={details}
      actions={
        <>
          {paymentId && (
            <Button asChild className="h-12 w-full rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-800">
              <Link to={`/pay/${paymentId}`}>Try again</Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="h-11 w-full rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            <Link to="/">Go back</Link>
          </Button>
        </>
      }
    />
  );
};

export default PaymentCallback;
