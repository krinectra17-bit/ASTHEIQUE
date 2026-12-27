export interface RazorpayCheckoutOptions {
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  amount: number; // in paise
  keyId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface PaymentSuccessResult {
  orderNumber: string;
  orderId: string;
  paymentId: string;
}

/**
 * Dynamically loads the official Razorpay Standard Checkout script.
 */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

async function notifyPaymentOutcome(payload: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: 'FAILED' | 'CANCELLED';
  reason?: string;
}) {
  try {
    await fetch('/api/payments/razorpay/fail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking error notification
  }
}

/**
 * Mounts and opens the official Razorpay Standard Checkout payment modal.
 * Never simulates payment success on the client.
 */
export async function openRazorpayCheckout(
  options: RazorpayCheckoutOptions
): Promise<PaymentSuccessResult> {
  if (!options.keyId || !options.razorpayOrderId) {
    throw new Error('Razorpay payment session could not be initialized.');
  }

  const isLoaded = await loadRazorpayScript();
  if (!isLoaded) {
    throw new Error('Unable to load Razorpay payment gateway SDK. Please check your connection.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const rzpOptions = {
      key: options.keyId,
      amount: options.amount,
      currency: 'INR',
      name: 'AESTHIQUE',
      description: 'The cutest things, just a click away',
      image: '/brand/aesthique-logo.png',
      order_id: options.razorpayOrderId,
      prefill: {
        name: options.customerName,
        email: options.customerEmail,
        contact: options.customerPhone,
      },
      theme: {
        color: '#30251F',
      },
      modal: {
        ondismiss: async () => {
          if (settled) return;
          settled = true;
          await notifyPaymentOutcome({
            orderId: options.orderId,
            razorpayOrderId: options.razorpayOrderId,
            status: 'CANCELLED',
            reason: 'Customer dismissed Razorpay payment modal',
          });
          reject(new Error('Payment was cancelled. Your bag items have been released.'));
        },
      },
      handler: async (response: any) => {
        if (settled) return;
        settled = true;
        try {
          const verifyRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: options.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json();
          if (!verifyRes.ok || !verifyData.success) {
            throw new Error(verifyData.error || 'Payment verification failed');
          }

          resolve({
            orderNumber: verifyData.orderNumber || options.orderNumber,
            orderId: verifyData.orderId || options.orderId,
            paymentId: response.razorpay_payment_id,
          });
        } catch (err: any) {
          reject(err);
        }
      },
    };

    const rzp = new (window as any).Razorpay(rzpOptions);
    rzp.on('payment.failed', async (resp: any) => {
      if (settled) return;
      settled = true;
      const reason = resp?.error?.description || 'Payment transaction failed';
      await notifyPaymentOutcome({
        orderId: options.orderId,
        razorpayOrderId: options.razorpayOrderId,
        razorpayPaymentId: resp?.error?.metadata?.payment_id,
        status: 'FAILED',
        reason,
      });
      reject(new Error(reason));
    });
    rzp.open();
  });
}
