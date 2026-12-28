const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
const UPLOAD_ROOT = process.env.UPLOAD_DIR || '/app/uploads';
const KYC_DIR = path.join(UPLOAD_ROOT, 'kyc');

fs.mkdirSync(KYC_DIR, { recursive: true });

// VULNERABLE (Unrestricted File Upload): no extension/MIME allowlist and the
// client-supplied filename is used directly (path traversal possible).
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, KYC_DIR),
  filename: (req, file, cb) => cb(null, file.originalname),
});
const upload = multer({
  storage,
  preservePath: true,
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.use(authenticate);

router.get(
  '/documents',
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM kyc_documents WHERE user_id = $1 ORDER BY uploaded_at DESC', [
      req.user.id,
    ]);
    return res.json({ documents: result.rows });
  })
);

router.post(
  '/upload',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'file is required (multipart field name: file)' });
    }
    const documentType = req.body.documentType || 'identity';
    const inserted = await pool.query(
      `INSERT INTO kyc_documents (user_id, document_type, filename, original_name, file_path, status)
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
      [req.user.id, String(documentType), req.file.filename, req.file.originalname, req.file.path]
    );
    return res.status(201).json({ document: inserted.rows[0] });
  })
);

router.get(
  '/documents/:id/download',
  asyncHandler(async (req, res) => {
    const result = await pool.query('SELECT * FROM kyc_documents WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const doc = result.rows[0];
    if (!fs.existsSync(doc.file_path)) {
      return res.status(404).json({ error: 'Stored file is missing' });
    }
    return res.download(doc.file_path, doc.original_name);
  })
);

module.exports = router;
