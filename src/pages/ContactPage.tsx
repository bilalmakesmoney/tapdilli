import { useState, type FormEvent } from 'react';
import { CheckCircle2, Instagram, Mail, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ContactPage() {
  const { settings } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const instagramUrl = settings?.instagramUrl || 'https://www.instagram.com/tapdillil';
  const contactEmail = settings?.contactEmail || 'hello@tapdilli.in';
  const whatsappNumber = (settings?.whatsappNumber || '919876543210').replace(/\D/g, '');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, orderNumber, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit your message.');
      }
      setSubmitted(true);
      setName('');
      setEmail('');
      setOrderNumber('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-16 text-[#670626]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Customer Care
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
              Get in Touch
            </h1>
            <p className="text-sm text-[#4E0A20] leading-relaxed mt-3">
              Questions about card compatibility, custom bulk orders, or an existing parcel? Drop us a note and our team in Delhi NCR will respond within 24 hours.
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#670626]/15">
            <a
              href={`mailto:${contactEmail}`}
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#FFF5F7] border border-[#670626]/15 hover:border-[#670626] transition-colors min-w-0"
            >
              <Mail className="w-4 h-4 text-[#670626] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-[#7A1F3C]">Business Email</p>
                <p className="text-sm font-semibold text-[#670626] break-all">{contactEmail}</p>
              </div>
            </a>

            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#FFF5F7] border border-[#670626]/15 hover:border-[#670626] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#670626] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7A1F3C]">WhatsApp Support</p>
                <p className="text-sm font-semibold text-[#670626]">Message on WhatsApp</p>
              </div>
            </a>

            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 rounded-2xl bg-[#FFF5F7] border border-[#670626]/15 hover:border-[#670626] transition-colors"
            >
              <Instagram className="w-4 h-4 text-[#670626] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7A1F3C]">Instagram</p>
                <p className="text-sm font-semibold text-[#670626]">@tapdillil</p>
              </div>
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-800 mx-auto" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold">Message Received</h2>
              <p className="text-sm text-[#4E0A20] max-w-md mx-auto">
                Thank you for reaching out. Our support team has logged your inquiry and will reply via email shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-4 px-5 py-2.5 rounded-full bg-white border border-[#670626] text-xs font-medium text-[#670626] hover:bg-[#670626] hover:text-[#FFF5F7] cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-display text-xl font-semibold border-b border-[#670626]/15 pb-3">
                Send a Support Message
              </h2>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cnt-name" className="block text-xs font-medium text-[#670626] mb-1">
                    Name
                  </label>
                  <input
                    id="cnt-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                </div>
                <div>
                  <label htmlFor="cnt-email" className="block text-xs font-medium text-[#670626] mb-1">
                    Email
                  </label>
                  <input
                    id="cnt-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cnt-order" className="block text-xs font-medium text-[#670626] mb-1">
                  Order ID (Optional)
                </label>
                <input
                  id="cnt-order"
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="TD-10421"
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm font-mono-tabular uppercase text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>

              <div>
                <label htmlFor="cnt-msg" className="block text-xs font-medium text-[#670626] mb-1">
                  Message
                </label>
                <textarea
                  id="cnt-msg"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3.5 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
