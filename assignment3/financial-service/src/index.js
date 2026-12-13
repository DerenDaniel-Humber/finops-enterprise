const express = require('express');
const crypto = require('node:crypto');

const app = express();
app.use(express.json({ limit: '32kb' }));
const transactions = new Map();

app.get('/api/health', (_req, res) => res.json({
  status: 'available',
  service: 'simulated-financial-service',
  timestamp: new Date().toISOString(),
}));

app.post('/api/accounts/verify', (req, res) => {
  const { accountNumber, currency = 'CAD' } = req.body || {};
  if (typeof accountNumber !== 'string' || !accountNumber.trim() || !['CAD', 'USD'].includes(currency)) {
    return res.status(400).json({ message: 'A simulated account number and supported currency are required.' });
  }
  const normalized = accountNumber.trim().toUpperCase();
  const verified = !['INVALID', 'BLOCKED', '000000'].some((marker) => normalized.includes(marker));
  const accountReference = verified
    ? `EXT-ACC-${crypto.createHash('sha1').update(normalized).digest('hex').slice(0, 10).toUpperCase()}`
    : null;
  return res.json({ verified, accountReference, currency, status: verified ? 'Verified' : 'Rejected' });
});

app.post('/api/transactions', (req, res) => {
  const transaction = req.body || {};
  if (!transaction.transactionId || !transaction.idempotencyKey || !transaction.sourceAccountId ||
      !transaction.destinationAccountId || !Number.isSafeInteger(transaction.amountMinor) ||
      transaction.amountMinor <= 0 || !['CAD', 'USD'].includes(transaction.currency)) {
    return res.status(400).json({ message: 'A valid approved transaction is required.' });
  }
  if (!['Approved', 'NotRequired'].includes(transaction.approvalStatus)) {
    return res.status(409).json({ message: 'Risk and approval requirements must be satisfied before submission.' });
  }
  if (transactions.has(transaction.idempotencyKey)) return res.json(transactions.get(transaction.idempotencyKey));
  const record = {
    externalReference: `EXT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
    status: 'Accepted',
    transactionId: transaction.transactionId,
    currency: transaction.currency,
    amountMinor: transaction.amountMinor,
    submittedAt: new Date().toISOString(),
  };
  transactions.set(transaction.idempotencyKey, record);
  return res.status(201).json(record);
});

app.get('/api/transactions/:id', (req, res) => {
  const record = [...transactions.values()].find((item) => item.externalReference === req.params.id || item.transactionId === req.params.id);
  if (!record) return res.status(404).json({ message: 'External transaction was not found.' });
  return res.json({ ...record, status: 'Processed' });
});

app.get('/api/exchange-rates', (_req, res) => res.json({
  base: 'CAD',
  rates: { CAD: 1, USD: 0.74 },
  asOf: new Date().toISOString(),
  simulated: true,
}));

app.use((_req, res) => res.status(404).json({ message: 'External endpoint was not found.' }));
app.listen(Number(process.env.PORT || 4100), '0.0.0.0', () => {
  console.log(`Simulated financial service listening on ${process.env.PORT || 4100}`);
});
