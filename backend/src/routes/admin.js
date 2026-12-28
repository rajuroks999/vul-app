const express = require('express');
const { pool } = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [users, accounts, transfers, tickets, volume] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS count FROM users'),
      pool.query('SELECT COUNT(*)::int AS count, COALESCE(SUM(balance), 0) AS total_balance FROM accounts'),
      pool.query("SELECT COUNT(*)::int AS count FROM transfers WHERE status = 'pending'"),
      pool.query("SELECT COUNT(*)::int AS count FROM tickets WHERE status = 'open'"),
      pool.query('SELECT COALESCE(SUM(amount), 0) AS total FROM transfers'),
    ]);
    return res.json({
      users: users.rows[0].count,
      accounts: accounts.rows[0].count,
      totalBalance: Number(accounts.rows[0].total_balance),
      pendingTransfers: transfers.rows[0].count,
      openTickets: tickets.rows[0].count,
      transferVolume: Number(volume.rows[0].total),
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.kyc_status, u.phone, u.address, u.created_at,
              (SELECT COUNT(*)::int FROM accounts a WHERE a.user_id = u.id) AS account_count,
              (SELECT COALESCE(SUM(balance), 0) FROM accounts a WHERE a.user_id = u.id) AS total_balance
       FROM users u ORDER BY u.id`
    );
    return res.json({ users: result.rows });
  })
);

router.get(
  '/accounts',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT a.*, u.name AS owner_name, u.email AS owner_email
       FROM accounts a JOIN users u ON u.id = a.user_id ORDER BY a.id`
    );
    return res.json({ accounts: result.rows });
  })
);

router.get(
  '/transfers',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT tr.*, u.name AS owner_name, u.email AS owner_email,
              a.name AS from_account_name, a.account_number AS from_account_number,
              p.name AS payee_name, p.bank_name AS payee_bank
       FROM transfers tr
       JOIN users u ON u.id = tr.user_id
       JOIN accounts a ON a.id = tr.from_account_id
       LEFT JOIN payees p ON p.id = tr.to_payee_id
       ORDER BY tr.created_at DESC`
    );
    return res.json({ transfers: result.rows });
  })
);

router.post(
  '/transfers/:id/approve',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      "UPDATE transfers SET status = 'approved' WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transfer not found' });
    }
    return res.json({ transfer: result.rows[0] });
  })
);

router.post(
  '/transfers/:id/reject',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      "UPDATE transfers SET status = 'rejected' WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transfer not found' });
    }
    return res.json({ transfer: result.rows[0] });
  })
);

router.get(
  '/tickets',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT t.*, u.name AS customer_name, u.email AS customer_email,
              (SELECT COUNT(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) AS message_count
       FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.updated_at DESC`
    );
    return res.json({ tickets: result.rows });
  })
);

router.get(
  '/tickets/:id',
  asyncHandler(async (req, res) => {
    const ticketResult = await pool.query(
      `SELECT t.*, u.name AS customer_name, u.email AS customer_email
       FROM tickets t JOIN users u ON u.id = t.user_id WHERE t.id = $1`,
      [req.params.id]
    );
    if (ticketResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    const messages = await pool.query(
      `SELECT m.*, u.name AS sender_name FROM ticket_messages m
       LEFT JOIN users u ON u.id = m.sender_id
       WHERE m.ticket_id = $1 ORDER BY m.created_at ASC`,
      [req.params.id]
    );
    return res.json({ ticket: ticketResult.rows[0], messages: messages.rows });
  })
);

router.post(
  '/tickets/:id/reply',
  asyncHandler(async (req, res) => {
    const { body } = req.body || {};
    if (!body) {
      return res.status(400).json({ error: 'body is required' });
    }
    const ticketResult = await pool.query('SELECT id FROM tickets WHERE id = $1', [req.params.id]);
    if (ticketResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    const inserted = await pool.query(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
       VALUES ($1, $2, 'admin', $3) RETURNING *`,
      [req.params.id, req.user.id, String(body)]
    );
    await pool.query('UPDATE tickets SET updated_at = NOW() WHERE id = $1', [req.params.id]);
    return res.status(201).json({ message: inserted.rows[0] });
  })
);

router.post(
  '/tickets/:id/close',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      "UPDATE tickets SET status = 'closed', updated_at = NOW() WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    return res.json({ ticket: result.rows[0] });
  })
);

router.get(
  '/kyc',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT k.*, u.name AS owner_name, u.email AS owner_email
       FROM kyc_documents k JOIN users u ON u.id = k.user_id ORDER BY k.uploaded_at DESC`
    );
    return res.json({ documents: result.rows });
  })
);

router.post(
  '/kyc/:id/review',
  asyncHandler(async (req, res) => {
    const status = req.body && req.body.status === 'rejected' ? 'rejected' : 'verified';
    const result = await pool.query(
      'UPDATE kyc_documents SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    await pool.query('UPDATE users SET kyc_status = $1 WHERE id = $2', [status, result.rows[0].user_id]);
    return res.json({ document: result.rows[0] });
  })
);

module.exports = router;
