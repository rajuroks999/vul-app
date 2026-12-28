const express = require('express');
const fs = require('fs');
const path = require('path');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
const UPLOAD_ROOT = process.env.UPLOAD_DIR || '/app/uploads';
const STATEMENTS_DIR = path.join(UPLOAD_ROOT, 'statements');

fs.mkdirSync(STATEMENTS_DIR, { recursive: true });

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const files = fs
      .readdirSync(STATEMENTS_DIR)
      .filter((name) => fs.statSync(path.join(STATEMENTS_DIR, name)).isFile())
      .map((name) => ({
        name,
        size: fs.statSync(path.join(STATEMENTS_DIR, name)).size,
        modifiedAt: fs.statSync(path.join(STATEMENTS_DIR, name)).mtime,
      }));
    return res.json({ statements: files });
  })
);

// VULNERABLE (Path Traversal): the `file` query parameter is joined to the
// statements directory without normalization or containment checks, allowing
// reads of arbitrary files readable by the API process.
router.get(
  '/download',
  asyncHandler(async (req, res) => {
    const file = req.query.file;
    if (!file || typeof file !== 'string') {
      return res.status(400).json({ error: 'file query parameter is required' });
    }
    const target = path.join(STATEMENTS_DIR, file);
    if (!fs.existsSync(target)) {
      return res.status(404).json({ error: 'Statement not found', resolvedPath: target });
    }
    return res.download(target, path.basename(target));
  })
);

module.exports = router;
