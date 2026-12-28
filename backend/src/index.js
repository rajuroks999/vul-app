require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { waitForDb, ensureSchema, pool } = require('./db');
const { connectRedis } = require('./redis');
const { seed } = require('./seed');

const authRoutes = require('./routes/auth');
const accountRoutes = require('./routes/accounts');
const transactionRoutes = require('./routes/transactions');
const transferRoutes = require('./routes/transfers');
const payeeRoutes = require('./routes/payees');
const ticketRoutes = require('./routes/tickets');
const kycRoutes = require('./routes/kyc');
const statementRoutes = require('./routes/statements');
const adminRoutes = require('./routes/admin');
const profileRoutes = require('./routes/profile');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const UPLOAD_ROOT = process.env.UPLOAD_DIR || '/app/uploads';

fs.mkdirSync(path.join(UPLOAD_ROOT, 'kyc'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_ROOT, 'statements'), { recursive: true });

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/v1/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'apextrust-api', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'degraded', error: err.message });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/accounts', accountRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/transfers', transferRoutes);
app.use('/api/v1/payees', payeeRoutes);
app.use('/api/v1/tickets', ticketRoutes);
app.use('/api/v1/kyc', kycRoutes);
app.use('/api/v1/statements', statementRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/profile', profileRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', detail: err.message });
});

async function start() {
  await waitForDb();
  await ensureSchema();
  await seed();
  await connectRedis();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ApexTrust API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
