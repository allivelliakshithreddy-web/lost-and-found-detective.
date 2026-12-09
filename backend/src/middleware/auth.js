import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../database/db.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, is_suspended, created_at
         FROM users WHERE id = ?`
      )
      .get(payload.sub);

    if (!user) {
      return res.status(401).json({ error: 'Invalid authentication session' });
    }
    if (user.is_suspended) {
      return res.status(403).json({ error: 'Account suspended. Contact campus administrator.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, is_suspended, created_at
         FROM users WHERE id = ?`
      )
      .get(payload.sub);
    if (user && !user.is_suspended) {
      req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    next();
  };
}
