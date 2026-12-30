const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/;
const UTR_PATTERN = /^[A-Z0-9]{8,30}$/;

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_PATTERN.test(upiId.trim());
}

export function normalizeUtrNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]+/g, '');
}

export function isValidUtrNumber(raw: string): boolean {
  const normalized = normalizeUtrNumber(raw);
  return UTR_PATTERN.test(normalized);
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  orderNumber: string;
  amountInr: number;
}): string {
  const upiId = params.upiId.trim();
  if (!isValidUpiId(upiId)) return '';
  const payeeName = (params.payeeName || 'TAPDILLI').trim().slice(0, 60);
  const amount = Math.max(0, params.amountInr).toFixed(2);
  const tr = params.orderNumber.trim().slice(0, 35);
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName,
  )}&tr=${encodeURIComponent(tr)}&tn=${encodeURIComponent(
    `TAPDILLI Order ${tr}`,
  )}&am=${encodeURIComponent(amount)}&cu=INR`;
}
