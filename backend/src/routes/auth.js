const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { signToken, authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    kycStatus: user.kyc_status,
    phone: user.phone,
    address: user.address,
    createdAt: user.created_at,
  };
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [String(email).toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hash = await bcrypt.hash(String(password), 10);
    const inserted = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, kyc_status)
       VALUES ($1, $2, $3, 'customer', 'pending') RETURNING *`,
      [String(name), String(email).toLowerCase(), hash]
    );
    const user = inserted.rows[0];

    // Provision a starter checking account with a welcome deposit.
    const accountNumber = `1002${String(Date.now()).slice(-8)}`;
    const accountResult = await pool.query(
      `INSERT INTO accounts (user_id, name, type, account_number, routing_number, balance, currency)
       VALUES ($1, 'ApexTrust Everyday Checking', 'checking', $2, '021000021', 2500.00, 'USD') RETURNING *`,
      [user.id, accountNumber]
    );
    await pool.query(
      `INSERT INTO transactions (account_id, amount, type, description, memo, status, category)
       VALUES ($1, 2500.00, 'credit', 'Welcome Deposit - New Account Funding', 'Account opening bonus', 'posted', 'Deposit')`,
      [accountResult.rows[0].id]
    );

    const token = signToken(user);
    return res.status(201).json({ token, user: publicUser(user) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [String(email).toLowerCase()]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = result.rows[0];
    const valid = await bcrypt.compare(String(password), user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = signToken(user);
    return res.json({ token, user: publicUser(user) });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const accounts = await pool.query('SELECT * FROM accounts WHERE user_id = $1 ORDER BY id', [req.user.id]);
    return res.json({ user: publicUser(result.rows[0]), accounts: accounts.rows });
  })
);

// Intentionally exposes enterprise auth configuration details.
router.get('/config', (req, res) => {
  res.json({
    issuer: 'apextrust-auth',
    algorithm: 'HS256',
    accessTokenTtl: '30d',
    refreshTokens: false,
    mfaRequired: false,
    roleSource: 'jwt-payload',
    passwordPolicy: 'min-6-chars',
  });
});

module.exports = router;
