import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUpiPaymentUri,
  isValidUpiId,
  isValidUtrNumber,
  normalizeUtrNumber,
} from './upi.ts';

test('UPI ID validation accepts valid handles and rejects invalid input', () => {
  assert.equal(isValidUpiId('tapdilli@fam'), true);
  assert.equal(isValidUpiId('rohan.sharma-1@okicici'), true);
  assert.equal(isValidUpiId('javascript:alert(1)'), false);
  assert.equal(isValidUpiId('not-a-upi-id'), false);
  assert.equal(isValidUpiId(''), false);
});

test('UPI URI builder encodes exact amount, order number, and payee cleanly', () => {
  const uri = buildUpiPaymentUri({
    upiId: 'tapdilli@fam',
    payeeName: 'TAPDILLI Store',
    orderNumber: 'TD-12345',
    amountInr: 148,
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('pa=tapdilli%40fam'));
  assert.ok(uri.includes('am=148.00'));
  assert.ok(uri.includes('tr=TD-12345'));
  assert.ok(uri.includes('cu=INR'));

  assert.equal(
    buildUpiPaymentUri({
      upiId: 'invalid',
      payeeName: 'TAPDILLI',
      orderNumber: 'TD-1',
      amountInr: 99,
    }),
    '',
  );
});

test('UTR normalization and validation handles spaces/hyphens and rejects short or symbol strings', () => {
  assert.equal(normalizeUtrNumber(' 4361-2345 6789 '), '436123456789');
  assert.equal(isValidUtrNumber('436123456789'), true);
  assert.equal(isValidUtrNumber('UPIREF1234ABCD'), true);
  assert.equal(isValidUtrNumber('12345'), false);
  assert.equal(isValidUtrNumber('4361<script>'), false);
});
