import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckoutResult } from "@/components/CheckoutLayout";

const SubscriptionCallback = () => {
  const [searchParams] = useSearchParams();
  const [verifying, setVerifying] = useState(true);

  const reference = searchParams.get("reference");
  const status = searchParams.get("status");

  useEffect(() => {
    // Simulate verification process
    const timer = setTimeout(() => {
      setVerifying(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  if (verifying) {
    return (
      <CheckoutResult
        status="verifying"
        title="Confirming your subscription"
        message="This only takes a moment. Please keep this page open."
      />
    );
  }

  return (
    <CheckoutResult
      status="success"
      title="Subscription successful"
      message="Your payment has been processed successfully."
      details={[
        { label: "Transaction reference", value: <span className="font-mono text-[13px]">{reference || "N/A"}</span> },
        {
          label: "Status",
          value: <span className="text-accent">{status === "success" ? "Completed" : "Processing"}</span>,
        },
      ]}
      note="The receipt for this transaction has been forwarded to your registered email address."
    />
  );
};

export default SubscriptionCallback;
