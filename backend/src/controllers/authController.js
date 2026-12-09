import bcrypt from 'bcrypt';
import { getDb } from '../database/db.js';
import { signToken } from '../middleware/auth.js';
import { sanitizeText } from '../utils/sanitize.js';

export async function register(req, res) {
  const db = getDb();
  const { full_name, email, password, student_id, department, phone_number } = req.validated;

  const cleanEmail = email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, student_id, department, phone_number, role, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 'student', 0)`
    )
    .run(
      sanitizeText(full_name, 120),
      cleanEmail,
      passwordHash,
      sanitizeText(student_id, 40),
      sanitizeText(department, 100),
      sanitizeText(phone_number, 30)
    );

  const user = db
    .prepare(
      `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, created_at
       FROM users WHERE id = ?`
    )
    .get(result.lastInsertRowid);

  const token = signToken(user);
  res.status(201).json({ user, token });
}

export async function login(req, res) {
  const db = getDb();
  const { email, password } = req.validated;
  const cleanEmail = email.toLowerCase();

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!userRow) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (userRow.is_suspended) {
    return res.status(403).json({ error: 'This account is suspended.' });
  }

  const valid = await bcrypt.compare(password, userRow.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = {
    id: userRow.id,
    full_name: userRow.full_name,
    email: userRow.email,
    student_id: userRow.student_id,
    department: userRow.department,
    phone_number: userRow.phone_number,
    role: userRow.role,
    is_demo: userRow.is_demo,
    created_at: userRow.created_at,
  };

  const token = signToken(user);
  res.json({ user, token });
}

export function getMe(req, res) {
  res.json({ user: req.user });
}

export function updateMe(req, res) {
  const db = getDb();
  const { full_name, department, phone_number } = req.validated;

  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const updatedName = full_name ? sanitizeText(full_name, 120) : current.full_name;
  const updatedDept = department ? sanitizeText(department, 100) : current.department;
  const updatedPhone = phone_number ? sanitizeText(phone_number, 30) : current.phone_number;

  db.prepare(
    `UPDATE users SET full_name = ?, department = ?, phone_number = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(updatedName, updatedDept, updatedPhone, req.user.id);

  const user = db
    .prepare(
      `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, created_at
       FROM users WHERE id = ?`
    )
    .get(req.user.id);

  res.json({ user });
}
