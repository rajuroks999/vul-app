const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM payees WHERE user_id = $1 ORDER BY created_at DESC', [
      req.user.id,
    ]);
    return res.json({ payees: result.rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, bankName, accountNumber, routingNumber, type, email } = req.body || {};
    if (!name || !bankName || !accountNumber) {
      return res.status(400).json({ error: 'name, bankName and accountNumber are required' });
    }
    const result = await pool.query(
      `INSERT INTO payees (user_id, name, bank_name, account_number, routing_number, type, email)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        req.user.id,
        String(name),
        String(bankName),
        String(accountNumber),
        routingNumber ? String(routingNumber) : null,
        type === 'internal' ? 'internal' : 'external',
        email ? String(email) : null,
      ]
    );
    return res.status(201).json({ payee: result.rows[0] });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await pool.query('DELETE FROM payees WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.id,
      req.user.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payee not found' });
    }
    return res.json({ deleted: true });
  })
);

// VULNERABLE (SSRF): fetches an arbitrary user-supplied URL server-side and
// returns the response status and body snippet. No allowlist or private-IP
// filtering is applied.
router.post(
  '/verify-webhook',
  asyncHandler(async (req, res) => {
    const { url, method, body } = req.body || {};
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'url is required' });
    }

    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL', detail: err.message });
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ error: 'Only http and https URLs are supported' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const upstream = await fetch(url, {
        method: (method || 'GET').toUpperCase(),
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ApexTrust-WebhookVerifier/1.0' },
        body: body && (method || 'GET').toUpperCase() !== 'GET' ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        redirect: 'follow',
      });
      const text = await upstream.text();
      return res.json({
        url,
        status: upstream.status,
        contentType: upstream.headers.get('content-type'),
        bodySnippet: text.slice(0, 4000),
      });
    } catch (err) {
      return res.status(502).json({ url, error: 'Webhook verification failed', detail: err.message });
    } finally {
      clearTimeout(timer);
    }
  })
);

module.exports = router;
