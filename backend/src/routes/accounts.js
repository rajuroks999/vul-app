const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM accounts WHERE user_id = $1 ORDER BY id', [req.user.id]);
    return res.json({ accounts: result.rows });
  })
);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT currency, SUM(balance) AS total_balance, COUNT(*)::int AS account_count
       FROM accounts WHERE user_id = $1 GROUP BY currency ORDER BY currency`,
      [req.user.id]
    );
    return res.json({ summary: result.rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM accounts WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }
    return res.json({ account: result.rows[0] });
  })
);

// VULNERABLE (IDOR / BOLA): verifies authentication but never checks that the
// account belongs to the authenticated user.
router.get(
  '/:id/transactions',
  asyncHandler(async (req, res) => {
    const accountResult = await pool.query('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
    if (accountResult.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }
    const txResult = await pool.query(
      'SELECT * FROM transactions WHERE account_id = $1 ORDER BY created_at DESC LIMIT 200',
      [req.params.id]
    );
    return res.json({ account: accountResult.rows[0], transactions: txResult.rows });
  })
);

module.exports = router;
