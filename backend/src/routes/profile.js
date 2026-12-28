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
      `SELECT id, name, email, role, kyc_status, phone, address, created_at FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ profile: result.rows[0] });
  })
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    const { name, phone, address } = req.body || {};
    const result = await pool.query(
      `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone), address = COALESCE($3, address)
       WHERE id = $4 RETURNING id, name, email, role, kyc_status, phone, address, created_at`,
      [name || null, phone || null, address || null, req.user.id]
    );
    return res.json({ profile: result.rows[0] });
  })
);

module.exports = router;
