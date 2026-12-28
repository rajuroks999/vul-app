const jwt = require('jsonwebtoken');

// Intentionally weak, guessable secret for the training lab.
const JWT_SECRET = process.env.JWT_SECRET || 'apextrust-secret-2026';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const rawId = payload.id !== undefined ? payload.id : payload.sub;
    const numericId = Number(rawId);

    // Role is trusted directly from the token payload. No database re-verification.
    req.user = {
      id: Number.isFinite(numericId) ? numericId : rawId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token', detail: err.message });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  // Trusts the role claim from the JWT payload without checking the users table.
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

module.exports = { JWT_SECRET, signToken, authenticate, requireAdmin };
