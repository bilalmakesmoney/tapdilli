import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { OrderRecord } from '../types/store';
import { formatInr } from '../utils/commerce';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const order = (location.state as { order?: OrderRecord } | null)?.order;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-10 space-y-6 text-[#670626]">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Payment Verified
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
              Order {order?.orderNumber || orderNumber} Confirmed
            </h1>
            <p className="text-sm text-[#4E0A20] mt-1">
              Thank you for shopping with TAPDILLI. Your metro card skins are queued for dispatch.
            </p>
          </div>
        </div>

        {order && (
          <div className="border-t border-[#670626]/15 pt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">Delivering To</p>
                <p className="font-semibold text-[#670626] mt-1">{order.customerName}</p>
                <p className="text-[#4E0A20]">{order.shippingAddress}</p>
                <p className="text-[#4E0A20]">
                  {order.city}, {order.state} – {order.pinCode}
                </p>
                <p className="text-[#4E0A20] font-mono-tabular mt-0.5">+91 {order.customerPhone}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">Payment Receipt</p>
                <p className="font-semibold text-[#670626] mt-1">
                  {order.paymentMethod} · Verified ({order.paymentMode === 'razorpay_live' ? 'Live' : 'Sandbox'})
                </p>
                {order.razorpayPaymentId && (
                  <p className="text-xs font-mono-tabular text-[#7A1F3C] mt-0.5">
                    Ref: {order.razorpayPaymentId}
                  </p>
                )}
                <p className="font-mono-tabular font-bold text-base text-[#670626] mt-2">
                  Total Paid: {formatInr(order.totalInr)}
                </p>
              </div>
            </div>

            <div className="border-t border-[#670626]/15 pt-4 divide-y divide-[#670626]/15">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-9 object-cover rounded-lg border border-[#670626]/15 shrink-0 bg-[#FFDDE2]/40"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-[#670626] truncate">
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

        <div className="pt-4 border-t border-[#670626]/15 flex flex-wrap gap-3">
          <Link
            to={`/track-order?orderNumber=${encodeURIComponent(order?.orderNumber || orderNumber || '')}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors"
          >
            <span>Track Your Order</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#670626]/25 text-[#670626] text-sm font-medium hover:border-[#670626]"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
