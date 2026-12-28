const express = require('express');
const crypto = require('crypto');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT tr.*, a.name AS from_account_name, a.account_number AS from_account_number,
              p.name AS payee_name, p.bank_name AS payee_bank
       FROM transfers tr
       JOIN accounts a ON a.id = tr.from_account_id
       LEFT JOIN payees p ON p.id = tr.to_payee_id
       WHERE tr.user_id = $1
       ORDER BY tr.created_at DESC`,
      [req.user.id]
    );
    return res.json({ transfers: result.rows });
  })
);

// VULNERABLE (IDOR / BOLA): no ownership check on the transfer record.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT tr.*, a.name AS from_account_name, a.account_number AS from_account_number,
              a.routing_number AS from_routing_number, a.user_id AS owner_user_id,
              p.name AS payee_name, p.bank_name AS payee_bank, p.account_number AS payee_account_number
       FROM transfers tr
       JOIN accounts a ON a.id = tr.from_account_id
       LEFT JOIN payees p ON p.id = tr.to_payee_id
       WHERE tr.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transfer not found' });
    }
    return res.json({ transfer: result.rows[0] });
  })
);

// VULNERABLE (Business Logic / Race Condition): balance is read and checked
// without SELECT ... FOR UPDATE or a serializable transaction, so concurrent
// requests can all pass the check and overdraw the account.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { fromAccountId, toPayeeId, toAccountNumber, toName, amount, type, memo } = req.body || {};
    const numericAmount = Number(amount);

    if (!fromAccountId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'fromAccountId and a positive amount are required' });
    }
    const transferType = type === 'internal' ? 'internal' : 'external';
    if (transferType === 'external' && !toPayeeId && !toAccountNumber) {
      return res.status(400).json({ error: 'A payee or destination account number is required' });
    }

    const accountResult = await pool.query('SELECT * FROM accounts WHERE id = $1 AND user_id = $2', [
      fromAccountId,
      req.user.id,
    ]);
    if (accountResult.rows.length === 0) {
      return res.status(404).json({ error: 'Source account not found' });
    }
    const account = accountResult.rows[0];

    // Step 1: read balance (no row lock).
    const balanceResult = await pool.query('SELECT balance FROM accounts WHERE id = $1', [account.id]);
    const currentBalance = Number(balanceResult.rows[0].balance);
    if (currentBalance < numericAmount) {
      return res.status(400).json({
        error: 'Insufficient funds',
        availableBalance: currentBalance,
        requestedAmount: numericAmount,
      });
    }

    // Simulated risk-scoring / fraud-check latency between the balance check
    // and the debit. This widens the race window so concurrent requests can
    // reliably pass the check before any debit is applied.
    await sleep(120);

    // Step 2: debit without re-checking the balance atomically.
    await pool.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [numericAmount, account.id]);

    let destinationName = toName || null;
    let destinationAccount = toAccountNumber || null;
    let payeeId = toPayeeId || null;

    if (payeeId) {
      const payeeResult = await pool.query('SELECT * FROM payees WHERE id = $1', [payeeId]);
      if (payeeResult.rows.length > 0) {
        destinationName = destinationName || payeeResult.rows[0].name;
        destinationAccount = destinationAccount || payeeResult.rows[0].account_number;
      }
    }

    // Internal transfers credit the destination account immediately.
    if (transferType === 'internal' && destinationAccount) {
      const destResult = await pool.query('SELECT id FROM accounts WHERE account_number = $1', [destinationAccount]);
      if (destResult.rows.length > 0) {
        await pool.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [
          numericAmount,
          destResult.rows[0].id,
        ]);
      }
    }

    const reference = `AT-WIRE-2026-${crypto.randomInt(1000, 9999)}`;
    const inserted = await pool.query(
      `INSERT INTO transfers (user_id, from_account_id, to_payee_id, to_account_number, to_name, amount, currency, type, status, memo, reference)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9, $10) RETURNING *`,
      [
        req.user.id,
        account.id,
        payeeId,
        destinationAccount,
        destinationName,
        numericAmount,
        account.currency,
        transferType,
        memo || null,
        reference,
      ]
    );

    const updated = await pool.query('SELECT balance FROM accounts WHERE id = $1', [account.id]);
    return res.status(201).json({
      transfer: inserted.rows[0],
      newBalance: Number(updated.rows[0].balance),
    });
  })
);

module.exports = router;
