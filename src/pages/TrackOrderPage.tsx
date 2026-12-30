import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ExternalLink, Package, Search } from 'lucide-react';
import type { OrderRecord } from '../types/store';
import { formatInr, getOrderTimelineSteps } from '../utils/commerce';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('orderNumber') || '');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    const prefill = searchParams.get('orderNumber');
    if (prefill) setOrderNumber(prefill);
  }, [searchParams]);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&contact=${encodeURIComponent(contact.trim())}`,
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Order not found.');
      }
      setOrder(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch order.');
    } finally {
      setLoading(false);
    }
  };

  const timeline = order ? getOrderTimelineSteps(order.orderStatus) : [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10 text-[#670626]">
      <div className="border-b border-[#670626]/15 pb-6">
        <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
          Order Status & Dispatch
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
          Track Your Order
        </h1>
        <p className="text-sm text-[#4E0A20] mt-2 max-w-xl">
          Enter your TAPDILLI Order ID and the mobile number or email used at checkout to check real-time fulfillment status.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5">
          <label htmlFor="trk-id" className="block text-xs font-medium text-[#670626] mb-1">
            Order ID
          </label>
          <input
            id="trk-id"
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="TD-10421"
            className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm font-mono-tabular uppercase text-[#670626] focus:outline-none focus:border-[#670626]"
          />
        </div>

        <div className="md:col-span-5">
          <label htmlFor="trk-contact" className="block text-xs font-medium text-[#670626] mb-1">
            Mobile Number or Email
          </label>
          <input
            id="trk-contact"
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="9876543210 or email"
            className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-[42px] rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? '...' : 'Track'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#670626]/15 pb-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">
                Order Reference
              </p>
              <h2 className="font-mono-tabular text-2xl font-bold text-[#670626] mt-0.5">
                {order.orderNumber}
              </h2>
              <p className="text-xs text-[#4E0A20] mt-1">
                {order.customerName} · {order.city}, {order.state} {order.pinCode}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">
                {order.paymentStatus === 'pending_verification' ? 'Order Total' : 'Total Paid'}
              </p>
              <p className="font-mono-tabular text-lg font-semibold text-[#670626]">
                {formatInr(order.totalInr)}
              </p>
              <p className="text-xs text-[#7A1F3C]">
                {order.paymentMethod} ·{' '}
                {order.paymentStatus === 'pending_verification'
                  ? 'Pending Verification'
                  : order.paymentStatus === 'rejected'
                    ? 'Payment Not Verified'
                    : 'Paid'}
              </p>
            </div>
          </div>

          {/* 6-Step Progress Timeline */}
          <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {timeline.map((step, idx) => (
              <li key={step.key} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono-tabular border ${
                      step.state === 'completed'
                        ? 'bg-[#670626] text-[#FFF5F7] border-[#670626]'
                        : step.state === 'current'
                          ? 'bg-[#FFBDC5] text-[#670626] border-[#670626] font-bold'
                          : step.state === 'cancelled'
                            ? 'bg-red-800 text-white border-red-800'
                            : 'bg-white text-[#7A1F3C]/65 border-[#670626]/20'
                    }`}
                  >
                    {step.state === 'completed' ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                </div>
                <p
                  className={`text-xs font-medium ${
                    step.state === 'upcoming' ? 'text-[#7A1F3C]/75' : 'text-[#670626] font-semibold'
                  }`}
                >
                  {step.label}
                </p>
              </li>
            ))}
          </ol>

          {/* Honest Shipment Tracking Details */}
          <div className="bg-[#FFDDE2]/45 border border-[#670626]/15 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Package className="w-5 h-5 text-[#670626] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">
                  Courier & Shipment Tracking
                </p>
                {order.trackingNumber ? (
                  <p className="text-sm text-[#670626] mt-1">
                    {order.courierName ? `${order.courierName} · ` : ''}
                    <span className="font-mono-tabular font-semibold">
                      {order.trackingNumber}
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-[#4E0A20] mt-1">
                    Shipment AWB details will appear here once your parcel is handed over to the courier partner.
                  </p>
                )}
              </div>
            </div>

            {order.trackingUrl && (
              <a
                href={order.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#4B041B]"
              >
                <span>Track on Courier</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="border-t border-[#670626]/15 pt-4 divide-y divide-[#670626]/15">
            {order.items.map((item, i) => (
              <div key={i} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  {item.image && (
                    <div className="relative w-12 h-9 shrink-0">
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
                          className="w-6 h-4 object-cover rounded border border-[#670626]/30 bg-[#1D060D] absolute -bottom-1 -right-1 shadow-sm"
                        />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {item.name} ({item.variant}) × {item.quantity}
                    </p>
                    {item.customNote && (
                      <p className="text-xs text-[#7A1F3C] truncate">Note: {item.customNote}</p>
                    )}
                  </div>
                </div>
                <span className="font-mono-tabular font-semibold shrink-0">
                  {formatInr(item.priceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="font-display text-base font-semibold">Need help with an order?</p>
          <p className="text-sm text-[#4E0A20]">
            Share your Order ID with our support team for dispatch updates or replacement help.
          </p>
        </div>
        <Link
          to="/contact"
          className="px-5 py-2.5 rounded-full bg-white border border-[#670626]/30 text-sm font-medium text-[#670626] hover:bg-[#670626] hover:text-[#FFF5F7] transition-colors whitespace-nowrap shrink-0"
        >
          Contact Support
        </Link>
      </div>
    </div>
  );
}
