"use client";
type RazorpayOptions = {
  key: string;
  order_id?: string;
  subscription_id?: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  handler: () => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: string, callback: () => void) => void;
    };
  }
}
export async function openRazorpay(
  order: Omit<RazorpayOptions, "handler" | "modal">,
  notify: (s: string) => void,
) {
  if (!window.Razorpay)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve();
      script.onerror = () =>
        reject(Error("Could not load secure checkout. Please try again."));
      document.head.appendChild(script);
    });
  if (!window.Razorpay) throw Error("Checkout is unavailable.");
  const checkout = new window.Razorpay({
    ...order,
    handler: () => {
      notify("Payment submitted. Access activates after payment verification.");
      setTimeout(() => (location.href = "/student/payments"), 1600);
    },
    modal: {
      ondismiss: () =>
        notify("Checkout closed. You can return whenever you’re ready."),
    },
  });
  checkout.on("payment.failed", () =>
    notify("Payment failed. Please retry or contact the academy."),
  );
  checkout.open();
}
