const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT t.*, (SELECT COUNT(*)::int FROM ticket_messages m WHERE m.ticket_id = t.id) AS message_count
       FROM tickets t WHERE t.user_id = $1 ORDER BY t.updated_at DESC`,
      [req.user.id]
    );
    return res.json({ tickets: result.rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { subject, category, priority, message } = req.body || {};
    if (!subject || !message) {
      return res.status(400).json({ error: 'subject and message are required' });
    }
    const ticketResult = await pool.query(
      `INSERT INTO tickets (user_id, subject, category, priority, status)
       VALUES ($1, $2, $3, $4, 'open') RETURNING *`,
      [req.user.id, String(subject), String(category || 'general'), String(priority || 'normal')]
    );
    // VULNERABLE (Stored XSS): message body is stored verbatim without sanitization.
    await pool.query(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
       VALUES ($1, $2, 'customer', $3)`,
      [ticketResult.rows[0].id, req.user.id, String(message)]
    );
    return res.status(201).json({ ticket: ticketResult.rows[0] });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const ticketResult = await pool.query('SELECT * FROM tickets WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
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
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const { body } = req.body || {};
    if (!body) {
      return res.status(400).json({ error: 'body is required' });
    }
    const ticketResult = await pool.query('SELECT * FROM tickets WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (ticketResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    // VULNERABLE (Stored XSS): stored verbatim, rendered as HTML in admin portal.
    const inserted = await pool.query(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
       VALUES ($1, $2, 'customer', $3) RETURNING *`,
      [req.params.id, req.user.id, String(body)]
    );
    await pool.query('UPDATE tickets SET updated_at = NOW() WHERE id = $1', [req.params.id]);
    return res.status(201).json({ message: inserted.rows[0] });
  })
);

module.exports = router;
