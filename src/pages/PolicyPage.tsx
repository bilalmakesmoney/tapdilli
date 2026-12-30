import { Link, useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../utils/commerce';

export function PolicyPage() {
  const { slug } = useParams();
  const { settings } = useStore();

  const shippingFee = settings?.shippingFeeInr ?? 49;
  const freeThreshold = settings?.freeShippingThresholdInr ?? 399;
  const email = settings?.contactEmail || 'hello@tapdilli.in';

  const policies: Record<
    string,
    { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
  > = {
    shipping: {
      title: 'Shipping Policy',
      subtitle: 'Dispatch timelines and Pan-India delivery information',
      sections: [
        {
          heading: 'Dispatch Schedule',
          body: 'Orders placed before 2:00 PM IST on business days are processed and dispatched within 24–48 hours from our Delhi NCR studio.',
        },
        {
          heading: 'Shipping Rates',
          body: `Delivery charges are based on region: Delhi is ${formatInr(shippingFee)}, Delhi NCR (Noida, Gurugram, Faridabad, Ghaziabad) is ${formatInr(69)}, and Other States across India are ${formatInr(99)}. Orders totaling ${formatInr(freeThreshold)} or more automatically qualify for free shipping.`,
        },
        {
          heading: 'Tracking Updates',
          body: 'Once handed over to our courier partner, your AWB tracking number becomes available on the Track Your Order page.',
        },
      ],
    },
    'refund-replacement': {
      title: 'Refund & Replacement Policy',
      subtitle: 'Damaged, misprinted, or incorrect item resolution',
      sections: [
        {
          heading: 'Damaged or Incorrect Delivery',
          body: `If your skin arrives bent, damaged in transit, or differs from the design ordered, write to ${email} within 48 hours of delivery with your Order ID and a clear photo for a free replacement.`,
        },
        {
          heading: 'Order Cancellations',
          body: 'Prepaid orders can be cancelled prior to dispatch by contacting support with your Order ID. Verified refunds are processed back to the original UPI/payment source.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How TAPDILLI handles shipping and payment information',
      sections: [
        {
          heading: 'Information Collected',
          body: 'We collect your name, mobile number, email (optional), and shipping address strictly to fulfill and deliver your metro card skin orders and provide tracking support.',
        },
        {
          heading: 'Payment Security',
          body: 'All UPI (including FamPay, Google Pay, PhonePe, and Paytm) and card transactions are automatically verified and processed through Razorpay. TAPDILLI never stores raw UPI PINs, card numbers, or banking credentials.',
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Store usage and product compatibility notes',
      sections: [
        {
          heading: 'Card Compatibility',
          body: 'TAPDILLI skins are cut to standard ISO-7810 ID-1 card dimensions (85.6 × 53.98 mm) for DMRC, NCMC, and standard transit cards. Customers are responsible for selecting Full Cover vs. Half Chip based on their card layout.',
        },
        {
          heading: 'Support Contact',
          body: `For any order or policy questions, please reach out to ${email} or via our Contact page.`,
        },
      ],
    },
  };

  const active = policies[slug || 'shipping'] || policies.shipping;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8 text-[#670626]">
      <div className="border-b border-[#670626]/15 pb-6">
        <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
          Store Information
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
          {active.title}
        </h1>
        <p className="text-sm text-[#4E0A20] mt-2">{active.subtitle}</p>
      </div>

      <div className="space-y-6 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8">
        {active.sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#670626]">
              {sec.heading}
            </h2>
            <p className="text-sm text-[#4E0A20] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>

      <div className="text-sm">
        <Link to="/contact" className="underline font-semibold text-[#670626]">
          Need assistance? Contact customer support
        </Link>
      </div>
    </div>
  );
}
