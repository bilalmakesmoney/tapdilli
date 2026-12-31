import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateCartTotals,
  formatInr,
  getCartItemKey,
  getShippingFeeForZone,
  getShippingZoneLabel,
  inferShippingZone,
  SHIPPING_ZONE_OPTIONS,
  type ShippingZone,
  validateIndianCheckoutForm,
} from '../utils/commerce';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on?: (event: string, callback: (response: { error?: { description?: string; reason?: string } }) => void) => void;
    };
  }
}

const INDIAN_STATES = [
  'Delhi',
  'Haryana',
  'Uttar Pradesh',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Telangana',
  'West Bengal',
  'Gujarat',
  'Rajasthan',
  'Punjab',
  'Chandigarh',
  'Kerala',
  'Madhya Pradesh',
  'Bihar',
  'Odisha',
  'Assam',
  'Other',
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const {
    cart,
    settings,
    appliedDiscount,
    setAppliedDiscount,
    clearCart,
    razorpayConfigured,
    razorpayMode,
    refreshStorefront,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Delhi');
  const [pinCode, setPinCode] = useState('');
  const [shippingZone, setShippingZone] = useState<ShippingZone>('delhi');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'UPI QR' | 'Card'>('UPI');

  const zoneShippingFeeInr = getShippingFeeForZone(
    shippingZone,
    settings?.shippingFeeInr ?? 49,
  );
  const checkoutTotals = calculateCartTotals(
    cart.map((item) => ({ priceInr: item.priceInr, quantity: item.quantity })),
    zoneShippingFeeInr,
    settings?.freeShippingThresholdInr ?? 399,
    appliedDiscount,
  );

  const [promoCode, setPromoCode] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const ACTIVE_SESSION_KEY = 'tapdilli_active_rzp_session';

  const [pendingLiveSession, setPendingLiveSession] = useState<{
    orderNumber: string;
    razorpayOrderId: string;
    checkoutToken: string;
    totalInr: number;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        orderNumber?: string;
        razorpayOrderId?: string;
        checkoutToken?: string;
        totalInr?: number;
        createdAt?: number;
      };
      if (
        !parsed.orderNumber ||
        !parsed.razorpayOrderId ||
        !parsed.totalInr ||
        (parsed.createdAt && Date.now() - parsed.createdAt > 60 * 60 * 1000)
      ) {
        sessionStorage.removeItem(ACTIVE_SESSION_KEY);
        return null;
      }
      return {
        orderNumber: parsed.orderNumber,
        razorpayOrderId: parsed.razorpayOrderId,
        checkoutToken: parsed.checkoutToken || '',
        totalInr: parsed.totalInr,
      };
    } catch {
      return null;
    }
  });
  const [checkingLiveStatus, setCheckingLiveStatus] = useState(false);

  const persistPendingSession = (
    session: {
      orderNumber: string;
      razorpayOrderId: string;
      checkoutToken: string;
      totalInr: number;
    } | null,
  ) => {
    setPendingLiveSession(session);
    try {
      if (session) {
        sessionStorage.setItem(
          ACTIVE_SESSION_KEY,
          JSON.stringify({ ...session, createdAt: Date.now() }),
        );
      } else {
        sessionStorage.removeItem(ACTIVE_SESSION_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const [sandboxSession, setSandboxSession] = useState<{
    orderNumber: string;
    checkoutToken: string;
    totalInr: number;
  } | null>(null);
  const [confirmingSandbox, setConfirmingSandbox] = useState(false);

  // Automatically poll Razorpay order status when returning from UPI app-switch or modal dismiss
  useEffect(() => {
    if (!pendingLiveSession) return;
    let active = true;
    let attempts = 0;

    const poll = async () => {
      if (!active || attempts >= 24) return;
      attempts += 1;
      try {
        const res = await fetch('/api/checkout/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            checkoutToken: pendingLiveSession.checkoutToken,
          }),
        });
        if (!active) return;
        if (res.status === 200 || res.status === 201) {
          const data = await res.json();
          if (data.order) {
            persistPendingSession(null);
            clearCart();
            await refreshStorefront();
            navigate(`/order-confirmation/${data.order.orderNumber}`, {
              state: { order: data.order },
            });
          }
        }
      } catch {
        // Retry silently on next tick
      }
    };

    const timer = window.setInterval(poll, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [pendingLiveSession, clearCart, refreshStorefront, navigate]);

  if (cart.length === 0 && !sandboxSession && !pendingLiveSession) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-10">
          <h1 className="font-display text-2xl font-semibold text-[#670626]">Your bag is empty</h1>
          <p className="text-sm text-[#4E0A20] mt-2">
            Add at least one metro card skin before proceeding to checkout.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B]"
          >
            Browse Metro Skins
          </Link>
        </div>
      </div>
    );
  }

  const handleApplyDiscount = async () => {
    const code = promoCode.trim().toUpperCase();
    if (!code) return;
    setPromoError(null);
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalInr: checkoutTotals.subtotalInr }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPromoError(data.error || 'Invalid code');
      } else {
        setAppliedDiscount(data.discount);
        setPromoCode('');
      }
    } catch {
      setPromoError('Unable to validate code.');
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateIndianCheckoutForm({
      customerName,
      customerPhone,
      customerEmail,
      shippingAddress,
      city,
      state,
      pinCode,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch('/api/checkout/create-payment-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          shippingAddress,
          city,
          state,
          pinCode,
          shippingZone,
          paymentMethod,
          discountCode: appliedDiscount?.code || null,
          items: cart.map((item) => ({
            productId: item.productId,
            variant: item.variant,
            quantity: item.quantity,
            isCustom: item.isCustom,
            customImageUrl: item.customImageUrl,
            customBackImageUrl: item.customBackImageUrl,
            customNote: item.customNote,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        throw new Error(data.error || 'Unable to start payment.');
      }

      if (data.mode === 'razorpay_live') {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Unable to load Razorpay Checkout.');
        }

        const isCardFirst = paymentMethod === 'Card';
        const rzp = new window.Razorpay({
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency,
          name: 'TAPDILLI',
          description: `Order ${data.orderNumber}`,
          order_id: data.razorpayOrderId,
          prefill: {
            name: customerName,
            contact: validation.normalizedPhone,
            email: customerEmail || undefined,
          },
          remember_customer: false,
          method: {
            upi: true,
            card: true,
            netbanking: false,
            wallet: false,
            emi: false,
            paylater: false,
          },
          config: {
            display: {
              blocks: {
                upi_block: {
                  name: 'Pay via UPI',
                  instruments: [{ method: 'upi' }],
                },
                card_block: {
                  name: 'Pay via Credit / Debit Card',
                  instruments: [{ method: 'card', types: ['credit', 'debit'] }],
                },
              },
              hide: [
                { method: 'netbanking' },
                { method: 'wallet' },
                { method: 'emi' },
                { method: 'paylater' },
              ],
              sequence: isCardFirst
                ? ['block.card_block', 'block.upi_block']
                : ['block.upi_block', 'block.card_block'],
              preferences: {
                show_default_blocks: false,
              },
            },
          },
          theme: { color: '#670626' },
          modal: {
            ondismiss: () => {
              setSubmitError(
                'Payment window closed before completion. If you already paid, we are checking your status automatically below.',
              );
              persistPendingSession({
                orderNumber: data.orderNumber,
                razorpayOrderId: data.razorpayOrderId,
                checkoutToken: data.checkoutToken,
                totalInr: data.totals.totalInr,
              });
            },
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            persistPendingSession(null);
            setSubmitError(null);
            const verifyRes = await fetch('/api/checkout/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                checkoutToken: data.checkoutToken,
                ...response,
              }),
            });
            const verified = await verifyRes.json();
            if (!verifyRes.ok) {
              setSubmitError(verified.error || 'Payment verification failed.');
              return;
            }
            clearCart();
            await refreshStorefront();
            navigate(`/order-confirmation/${verified.order.orderNumber}`, {
              state: { order: verified.order },
            });
          },
        });
        rzp.on?.('payment.failed', (failure) => {
          persistPendingSession(null);
          const msg =
            failure?.error?.description ||
            failure?.error?.reason ||
            'Payment failed. Please try another payment method.';
          setSubmitError(msg);
        });
        // Persist before opening modal so mobile UPI app-switches resume polling automatically
        persistPendingSession({
          orderNumber: data.orderNumber,
          razorpayOrderId: data.razorpayOrderId,
          checkoutToken: data.checkoutToken,
          totalInr: data.totals.totalInr,
        });
        rzp.open();
      } else {
        setSandboxSession({
          orderNumber: data.orderNumber,
          checkoutToken: data.checkoutToken,
          totalInr: data.totals.totalInr,
        });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckLivePaymentNow = async () => {
    if (!pendingLiveSession) return;
    setCheckingLiveStatus(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/checkout/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutToken: pendingLiveSession.checkoutToken }),
      });
      const data = await res.json();
      if (res.status === 202) {
        setSubmitError('Payment is still pending. We will confirm automatically as soon as Razorpay receives it.');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Unable to verify payment status.');
      }
      persistPendingSession(null);
      clearCart();
      await refreshStorefront();
      navigate(`/order-confirmation/${data.order.orderNumber}`, {
        state: { order: data.order },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to check payment status.');
    } finally {
      setCheckingLiveStatus(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxSession) return;
    setConfirmingSandbox(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/checkout/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutToken: sandboxSession.checkoutToken,
          testConfirmed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }
      clearCart();
      await refreshStorefront();
      navigate(`/order-confirmation/${data.order.orderNumber}`, {
        state: { order: data.order },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to confirm test payment.');
    } finally {
      setConfirmingSandbox(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] hover:underline mb-5 sm:mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Continue Shopping</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
        {/* Left: Shipping & Razorpay Payment */}
        <div className="lg:col-span-7 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-4 sm:p-8 text-[#670626]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#670626]/15 pb-4 mb-6">
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
              Checkout & UPI Payment
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#7A1F3C] font-medium whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {razorpayMode === 'live'
                ? 'Razorpay Live Secured'
                : razorpayConfigured
                  ? 'Razorpay Test Mode'
                  : 'Razorpay Sandbox Preview'}
            </span>
          </div>

          {submitError && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900">
              {submitError}
            </div>
          )}

          {pendingLiveSession ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#FFDDE2]/45 border border-[#670626]/15 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#670626] flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Listening for Automatic Razorpay Confirmation
                </p>
                <p className="text-sm text-[#4E0A20]">
                  We are automatically checking payment status for Order{' '}
                  <span className="font-mono-tabular font-semibold">
                    {pendingLiveSession.orderNumber}
                  </span>{' '}
                  ({formatInr(pendingLiveSession.totalInr)}). The page will confirm as soon as your payment completes.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  disabled={checkingLiveStatus}
                  onClick={handleCheckLivePaymentNow}
                  className="px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{checkingLiveStatus ? 'Checking...' : 'Check Status Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    persistPendingSession(null);
                    setSubmitError(null);
                  }}
                  className="px-5 py-3 rounded-full bg-white border border-[#670626]/25 text-sm text-[#670626] hover:border-[#670626] cursor-pointer"
                >
                  Retry Checkout
                </button>
              </div>
            </div>
          ) : sandboxSession ? (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-[#FFDDE2]/45 border border-[#670626]/15 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                  Razorpay Sandbox / Test UPI Verification
                </p>
                <p className="text-sm text-[#4E0A20]">
                  Live Razorpay keys are not configured yet. Once you add your Razorpay Key ID & Secret in Settings → Secrets, customers get automatic real-time UPI QR (FamPay, GPay, PhonePe, Paytm) & Card verification for Order{' '}
                  <span className="font-mono-tabular font-semibold">{sandboxSession.orderNumber}</span>{' '}
                  ({formatInr(sandboxSession.totalInr)}).
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 bg-white/90 border border-[#670626]/15 rounded-2xl p-5">
                <div className="w-32 h-32 rounded-xl border border-dashed border-[#670626]/30 bg-[#FFF5F7] flex flex-col items-center justify-center gap-1.5 text-center px-3 shrink-0">
                  <QrCode className="w-9 h-9 text-[#670626]/45" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[#670626]/75 leading-tight">
                    Preview Only (Not Scannable)
                  </span>
                </div>
                <div className="space-y-2 text-sm min-w-0">
                  <p className="font-semibold text-[#670626]">
                    {paymentMethod} · Test Gateway Session
                  </p>
                  <p className="text-xs text-[#4E0A20]">
                    No real UPI ID is generated in Sandbox Mode, so do not try to pay this preview with FamPay or other real UPI apps. Real FamPay/UPI QR payments activate automatically once live Razorpay keys are configured.
                  </p>
                  <p className="text-xs text-[#7A1F3C]">
                    Orders are only created in PostgreSQL after verified payment confirmation.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  disabled={confirmingSandbox}
                  onClick={handleConfirmSandboxPayment}
                  className="px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {confirmingSandbox
                      ? 'Verifying Payment...'
                      : `Complete Sandbox Payment (${formatInr(sandboxSession.totalInr)})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxSession(null)}
                  className="px-5 py-3 rounded-full bg-white border border-[#670626]/25 text-sm text-[#670626] hover:border-[#670626] cursor-pointer"
                >
                  Edit Shipping Details
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-6" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="chk-name" className="block text-xs font-medium text-[#670626] mb-1">
                    Full Name
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ananya Mehta"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.customerName && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.customerName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium text-[#670626] mb-1">
                    Mobile Number (10 digits)
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm font-mono-tabular text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.customerPhone && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.customerPhone}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-email" className="block text-xs font-medium text-[#670626] mb-1">
                    Email (Optional)
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.customerEmail && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.customerEmail}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="chk-addr" className="block text-xs font-medium text-[#670626] mb-1">
                    Complete Shipping Address
                  </label>
                  <input
                    id="chk-addr"
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="House/Flat No, Street, Landmark"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.shippingAddress && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.shippingAddress}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-city" className="block text-xs font-medium text-[#670626] mb-1">
                    City
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      setCity(nextCity);
                      setShippingZone(
                        inferShippingZone({
                          shippingZone,
                          state,
                          city: nextCity,
                          pinCode,
                        }),
                      );
                    }}
                    placeholder="New Delhi"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.city && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.city}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-state" className="block text-xs font-medium text-[#670626] mb-1">
                    State
                  </label>
                  <select
                    id="chk-state"
                    value={state}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      setState(nextState);
                      setShippingZone(
                        inferShippingZone({
                          state: nextState,
                          city,
                          pinCode,
                        }),
                      );
                    }}
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.state && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.state}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-pin" className="block text-xs font-medium text-[#670626] mb-1">
                    PIN Code
                  </label>
                  <input
                    id="chk-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => {
                      const nextPin = e.target.value;
                      setPinCode(nextPin);
                      setShippingZone(
                        inferShippingZone({
                          shippingZone,
                          state,
                          city,
                          pinCode: nextPin,
                        }),
                      );
                    }}
                    placeholder="110001"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm font-mono-tabular text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                  {fieldErrors.pinCode && (
                    <p className="text-xs text-red-800 mt-1">{fieldErrors.pinCode}</p>
                  )}
                </div>

                {/* Delivery Region / Shipping Fee Tier */}
                <div className="sm:col-span-2 pt-2 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                      Delivery Region & Shipping Fee
                    </p>
                    <span className="text-[11px] text-[#7A1F3C]">
                      Free above {formatInr(settings?.freeShippingThresholdInr ?? 399)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {SHIPPING_ZONE_OPTIONS.map((zoneOpt) => {
                      const active = shippingZone === zoneOpt.id;
                      const fee = getShippingFeeForZone(
                        zoneOpt.id,
                        settings?.shippingFeeInr ?? 49,
                      );
                      return (
                        <button
                          key={zoneOpt.id}
                          type="button"
                          onClick={() => {
                            setShippingZone(zoneOpt.id);
                            if (zoneOpt.id === 'delhi') {
                              setState('Delhi');
                            } else if (zoneOpt.id === 'delhi_ncr' && state === 'Delhi') {
                              setState('Uttar Pradesh');
                            } else if (zoneOpt.id === 'other_states' && state === 'Delhi') {
                              setState('Maharashtra');
                            }
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#670626] bg-[#670626] text-[#FFF5F7]'
                              : 'border-[#670626]/25 bg-white text-[#670626] hover:border-[#670626]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{zoneOpt.label}</span>
                            <span className="font-mono-tabular text-xs font-bold">
                              {formatInr(fee)}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] mt-1 leading-snug ${
                              active ? 'text-[#FFDDE2]' : 'text-[#7A1F3C]'
                            }`}
                          >
                            {zoneOpt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Payment Method */}
              <div className="pt-4 border-t border-[#670626]/15 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                  Payment Method (Auto-Verified via Razorpay)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'UPI', label: 'UPI App', icon: Smartphone },
                    { id: 'UPI QR', label: 'UPI QR Scan', icon: QrCode },
                    { id: 'Card', label: 'Card', icon: CreditCard },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setPaymentMethod(m.id as 'UPI' | 'UPI QR' | 'Card')
                        }
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'border-[#670626] bg-[#670626] text-[#FFF5F7]'
                            : 'border-[#670626]/25 bg-white text-[#670626] hover:border-[#670626]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-semibold hover:bg-[#4B041B] transition-colors cursor-pointer text-center"
              >
                {submitting
                  ? 'Preparing Payment...'
                  : `Pay ${formatInr(checkoutTotals.totalInr)} via ${paymentMethod}`}
              </button>
            </form>
          )}
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-4 sm:p-8 space-y-5 text-[#670626]">
          <h2 className="font-display text-lg font-semibold border-b border-[#670626]/15 pb-3">
            Order Summary
          </h2>

          <div className="divide-y divide-[#670626]/15">
            {cart.map((item) => (
              <div
                key={getCartItemKey(item)}
                className="py-3 flex items-center justify-between gap-3 first:pt-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-14 h-11 shrink-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-lg border border-[#670626]/15 bg-[#FFDDE2]/40"
                    />
                    {item.customBackImageUrl && (
                      <img
                        src={item.customBackImageUrl}
                        alt={`${item.name} back`}
                        referrerPolicy="no-referrer"
                        className="w-7 h-5 object-cover rounded border border-[#670626]/30 bg-[#1D060D] absolute -bottom-1 -right-1 shadow-sm"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#670626] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#7A1F3C]">
                      {item.variant} · Qty {item.quantity}
                    </p>
                    {item.customNote && (
                      <p className="text-[11px] text-[#4E0A20] truncate">
                        Note: {item.customNote}
                      </p>
                    )}
                  </div>
                </div>
                <span className="font-mono-tabular text-sm font-semibold shrink-0">
                  {formatInr(item.priceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t border-[#670626]/15">
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="Discount code (TAP10)"
              className="flex-1 min-w-0 bg-white border border-[#670626]/25 rounded-full px-4 py-2 text-xs uppercase font-mono-tabular text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
            />
            <button
              type="button"
              onClick={handleApplyDiscount}
              className="px-4 sm:px-5 py-2 rounded-full border border-[#670626] text-xs font-medium text-[#670626] hover:bg-[#670626] hover:text-[#FFF5F7] transition-colors cursor-pointer shrink-0"
            >
              Apply
            </button>
          </div>
          {promoError && <p className="text-xs text-red-800">{promoError}</p>}

          <div className="space-y-2 text-sm border-t border-[#670626]/15 pt-4">
            <div className="flex justify-between text-[#4E0A20]">
              <span>Subtotal</span>
              <span className="font-mono-tabular">{formatInr(checkoutTotals.subtotalInr)}</span>
            </div>
            {checkoutTotals.discountInr > 0 && (
              <div className="flex justify-between text-emerald-900">
                <span>Discount ({checkoutTotals.discountAppliedCode})</span>
                <span className="font-mono-tabular">-{formatInr(checkoutTotals.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4E0A20]">
              <span>Shipping ({getShippingZoneLabel(shippingZone)})</span>
              <span className="font-mono-tabular">
                {checkoutTotals.shippingInr === 0 ? 'Free' : formatInr(checkoutTotals.shippingInr)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-[#670626] pt-3 border-t border-[#670626]/15 text-base">
              <span>Total Payable</span>
              <span className="font-mono-tabular">{formatInr(checkoutTotals.totalInr)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
