const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');
const { buildPdf } = require('../utils/pdf');

const router = express.Router();
router.use(authenticate);

function toCsv(rows) {
  const header = ['id', 'date', 'account', 'description', 'memo', 'category', 'type', 'amount', 'status'];
  const escape = (value) => {
    const str = value === null || value === undefined ? '' : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        new Date(row.created_at).toISOString(),
        row.account_name,
        row.description,
        row.memo,
        row.category,
        row.type,
        row.amount,
        row.status,
      ]
        .map(escape)
        .join(',')
    );
  }
  return lines.join('\n');
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { accountId, type, category, from, to, limit } = req.query;
    const params = [req.user.id];
    const clauses = ['a.user_id = $1'];

    if (accountId) {
      params.push(Number(accountId));
      clauses.push(`t.account_id = $${params.length}`);
    }
    if (type) {
      params.push(String(type));
      clauses.push(`t.type = $${params.length}`);
    }
    if (category) {
      params.push(String(category));
      clauses.push(`t.category = $${params.length}`);
    }
    if (from) {
      params.push(String(from));
      clauses.push(`t.created_at >= $${params.length}`);
    }
    if (to) {
      params.push(String(to));
      clauses.push(`t.created_at <= $${params.length}`);
    }

    const max = Math.min(Number(limit) || 200, 500);
    const result = await pool.query(
      `SELECT t.*, a.name AS account_name, a.account_number, a.currency
       FROM transactions t JOIN accounts a ON a.id = t.account_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY t.created_at DESC LIMIT ${max}`,
      params
    );
    return res.json({ transactions: result.rows });
  })
);

// VULNERABLE (SQL Injection - error-based and blind): raw user input is
// concatenated directly into the SQL string.
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = req.query.q === undefined ? '' : String(req.query.q);
    const sql = `SELECT t.*, a.name AS account_name, a.account_number, a.currency
      FROM transactions t JOIN accounts a ON a.id = t.account_id
      WHERE a.user_id = ${req.user.id} AND t.description ILIKE '%${q}%'
      ORDER BY t.created_at DESC LIMIT 100`;
    try {
      const result = await pool.query(sql);
      return res.json({ query: q, count: result.rows.length, transactions: result.rows });
    } catch (err) {
      // Error-based SQLi: database error details are reflected to the client.
      return res.status(500).json({ error: 'Search failed', detail: err.message, query: sql });
    }
  })
);

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const format = String(req.query.format || 'csv').toLowerCase();
    const accountId = req.query.accountId ? Number(req.query.accountId) : null;
    const params = [req.user.id];
    let clause = 'a.user_id = $1';
    if (accountId) {
      params.push(accountId);
      clause += ` AND t.account_id = $${params.length}`;
    }
    const result = await pool.query(
      `SELECT t.*, a.name AS account_name, a.account_number, a.currency
       FROM transactions t JOIN accounts a ON a.id = t.account_id
       WHERE ${clause} ORDER BY t.created_at DESC LIMIT 500`,
      params
    );

    if (format === 'pdf') {
      const lines = result.rows.map(
        (row) =>
          `${new Date(row.created_at).toISOString().slice(0, 10)}  ${row.type === 'credit' ? '+' : '-'}$${Number(row.amount).toFixed(2)}  ${row.description}`
      );
      const pdf = buildPdf(lines, 'ApexTrust Commercial Bank - Transaction Export');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="apextrust-transactions.pdf"');
      return res.send(pdf);
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="apextrust-transactions.csv"');
    return res.send(toCsv(result.rows));
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT t.*, a.name AS account_name, a.account_number, a.currency
       FROM transactions t JOIN accounts a ON a.id = t.account_id
       WHERE t.id = $1 AND a.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    return res.json({ transaction: result.rows[0] });
  })
);

module.exports = router;
