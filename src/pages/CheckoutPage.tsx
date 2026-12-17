import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, QrCode, Smartphone, CreditCard } from 'lucide-react';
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
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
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
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function DeterministicQrGraphic({ seed }: { seed: string }) {
  const size = 15;
  const cells: boolean[] = [];
  for (let i = 0; i < size * size; i++) {
    const code = seed.charCodeAt(i % seed.length) || 65;
    const r = Math.floor(i / size);
    const c = i % size;
    const isCorner =
      (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
    cells.push(isCorner ? (r + c) % 2 === 0 || r === 0 || c === 0 : ((code + r * 7 + c * 13) % 3) === 0);
  }
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-36 h-36 rounded-xl border border-[#670626]/20 bg-white p-2.5"
      aria-label="Sandbox UPI QR preview"
    >
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % size}
            y={Math.floor(idx / size)}
            width="1"
            height="1"
            fill="#670626"
          />
        ) : null,
      )}
    </svg>
  );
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
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'UPI QR' | 'Card / NetBanking'>('UPI');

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

  const [sandboxSession, setSandboxSession] = useState<{
    orderNumber: string;
    checkoutToken: string;
    upiUri: string;
    totalInr: number;
  } | null>(null);
  const [confirmingSandbox, setConfirmingSandbox] = useState(false);

  if (cart.length === 0 && !sandboxSession) {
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
          theme: { color: '#670626' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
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
        rzp.open();
      } else {
        setSandboxSession({
          orderNumber: data.orderNumber,
          checkoutToken: data.checkoutToken,
          upiUri: data.upiUri,
          totalInr: data.totals.totalInr,
        });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] hover:underline mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Continue Shopping</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Shipping & Payment */}
        <div className="lg:col-span-7 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8 text-[#670626]">
          <div className="flex items-center justify-between border-b border-[#670626]/15 pb-4 mb-6">
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              Checkout & UPI Payment
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#7A1F3C] font-medium">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {razorpayConfigured ? 'Razorpay Secured' : 'Razorpay Sandbox Mode'}
            </span>
          </div>

          {submitError && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900">
              {submitError}
            </div>
          )}

          {sandboxSession ? (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-[#FFDDE2]/45 border border-[#670626]/15 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                  Razorpay Sandbox / Test UPI Verification
                </p>
                <p className="text-sm text-[#4E0A20]">
                  Live Razorpay credentials are not configured yet. Verify this order in Sandbox Mode for{' '}
                  <span className="font-mono-tabular font-semibold">{sandboxSession.orderNumber}</span>{' '}
                  ({formatInr(sandboxSession.totalInr)}).
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 bg-white/85 border border-[#670626]/15 rounded-2xl p-5">
                <DeterministicQrGraphic seed={sandboxSession.upiUri} />
                <div className="space-y-2 text-sm">
                  <p className="font-semibold text-[#670626]">
                    {paymentMethod} · Test Gateway Session
                  </p>
                  <p className="text-xs text-[#4E0A20] break-all font-mono-tabular">
                    {sandboxSession.upiUri}
                  </p>
                  <p className="text-xs text-[#7A1F3C]">
                    Orders are only created in PostgreSQL after backend payment verification completes.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={confirmingSandbox}
                  onClick={handleConfirmSandboxPayment}
                  className="px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer inline-flex items-center gap-2"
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
                  <div className="flex items-center justify-between">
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
                  Payment Method
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'UPI', label: 'UPI App', icon: Smartphone },
                    { id: 'UPI QR', label: 'UPI QR Scan', icon: QrCode },
                    { id: 'Card / NetBanking', label: 'Card / NetBanking', icon: CreditCard },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setPaymentMethod(m.id as 'UPI' | 'UPI QR' | 'Card / NetBanking')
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
                className="w-full py-3.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-semibold hover:bg-[#4B041B] transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Preparing Payment...'
                  : `Pay ${formatInr(checkoutTotals.totalInr)} via ${paymentMethod}`}
              </button>
            </form>
          )}
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8 space-y-5 text-[#670626]">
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
              className="flex-1 bg-white border border-[#670626]/25 rounded-full px-4 py-2 text-xs uppercase font-mono-tabular text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
            />
            <button
              type="button"
              onClick={handleApplyDiscount}
              className="px-5 py-2 rounded-full border border-[#670626] text-xs font-medium text-[#670626] hover:bg-[#670626] hover:text-[#FFF5F7] transition-colors cursor-pointer"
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
