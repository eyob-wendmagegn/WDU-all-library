// src/controllers/userController.js
import { connectDB } from '../config/db.js';
import { hashPassword } from '../utils/hash.js';
import { mapUser } from '../utils/mappers.js';
import Joi from 'joi';

// ------------------------------------------------------------
// CREATE USER (admin only)
// ------------------------------------------------------------
const createSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().min(2).required(),
  username: Joi.string().min(3).allow('').optional(),
  email: Joi.string().email().allow('').optional(),
  role: Joi.string().valid('admin', 'librarian', 'teacher', 'student').required(),
  department: Joi.string().allow('').optional(),
  status: Joi.string().valid('active', 'deactive').default('active'),
});

export const createUser = async (req, res) => {
  const { error, value } = createSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();

    const idExists = await db.query('SELECT 1 FROM users WHERE id = $1 LIMIT 1', [value.id]);
    if (idExists.rowCount > 0) return res.status(400).json({ message: 'ID already in use' });

    const cleanUsername = value.username && value.username.trim() !== '' ? value.username.trim() : null;
    const cleanEmail = value.email && value.email.trim() !== '' ? value.email.trim() : null;
    const cleanDept = value.department ? value.department.trim() : '';

    if (cleanUsername) {
      const usernameExists = await db.query('SELECT 1 FROM users WHERE username = $1 LIMIT 1', [cleanUsername]);
      if (usernameExists.rowCount > 0) return res.status(400).json({ message: 'Username already taken' });
    }

    if (cleanEmail) {
      const emailExists = await db.query('SELECT 1 FROM users WHERE email = $1 LIMIT 1', [cleanEmail]);
      if (emailExists.rowCount > 0) return res.status(400).json({ message: 'Email already registered' });
    }

    const tempPwd = 'temp123';
    const hashed = await hashPassword(tempPwd);

    const insertResult = await db.query(
      `INSERT INTO users (id, name, username, email, role, department, status, password, password_changed, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW(), NOW())
       RETURNING *`,
      [value.id, value.name.trim(), cleanUsername, cleanEmail, value.role, cleanDept, value.status, hashed]
    );

    res.status(201).json(mapUser(insertResult.rows[0]));
  } catch (e) {
    console.error(e);
    if (e.code === '23505') {
      return res.status(400).json({ message: 'Duplicate ID, username, or email' });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

// ------------------------------------------------------------
// IMPORT USERS BULK
// ------------------------------------------------------------
const importSchema = Joi.object({
  users: Joi.array().items(createSchema).required(),
});

export const importUsers = async (req, res) => {
  const { error, value } = importSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();
    const usersToImport = value.users;
    const errors = [];
    let importedCount = 0;

    const tempPwd = 'temp123';
    const hashed = await hashPassword(tempPwd);

    for (const userData of usersToImport) {
      try {
        const userId = String(userData.id).trim();
        const username = userData.username ? userData.username.trim() : '';
        const email = userData.email ? userData.email.trim() : '';
        const department = userData.department ? userData.department.trim() : '';

        const conditions = ['id = $1'];
        const params = [userId];

        if (username !== '') {
          params.push(username);
          conditions.push(`username = $${params.length}`);
        }
        if (email !== '') {
          params.push(email);
          conditions.push(`email = $${params.length}`);
        }

        const existing = await db.query(
          `SELECT id FROM users WHERE ${conditions.join(' OR ')} LIMIT 1`,
          params
        );

        if (existing.rowCount > 0) {
          errors.push({ id: userId, message: `Conflict: User with ID, Username, or Email '${userId}' already exists.` });
          continue;
        }

        await db.query(
          `INSERT INTO users (id, name, username, email, role, department, status, password, password_changed, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW(), NOW())`,
          [
            userId,
            userData.name.trim(),
            username !== '' ? username : null,
            email !== '' ? email : null,
            userData.role,
            department,
            userData.status || 'active',
            hashed,
          ]
        );
        importedCount++;
      } catch (err) {
        console.error(`Error importing user ${userData.id}:`, err);
        errors.push({ id: userData.id, message: err.message || 'Database error during insertion' });
      }
    }

    res.status(201).json({
      message: 'Import process completed',
      importedCount,
      errors,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error during import' });
  }
};

// ------------------------------------------------------------
// GET CURRENT USER (ME) – FOR PROFILE
// ------------------------------------------------------------
export const getMe = async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.query(
      'SELECT * FROM users WHERE id = $1 LIMIT 1',
      [req.user.id]
    );
    const user = result.rows[0];

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(mapUser(user));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

// ------------------------------------------------------------
// GET ALL USERS (admin)
// ------------------------------------------------------------
export const getUsers = async (req, res) => {
  try {
    const db = await connectDB();
    const { page = 1, limit = 10, search = '', role = '', status = '' } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(name ILIKE $${idx} OR COALESCE(username, '') ILIKE $${idx} OR id ILIKE $${idx} OR COALESCE(email, '') ILIKE $${idx})`
      );
    }

    if (role) {
      params.push(role);
      conditions.push(`role = $${params.length}`);
    }

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = +page;
    const limitNum = +limit;
    const offset = (pageNum - 1) * limitNum;

    const countResult = await db.query(
      `SELECT COUNT(*)::int AS total FROM users ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const listParams = [...params, limitNum, offset];
    const usersResult = await db.query(
      `SELECT * FROM users ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      users: usersResult.rows.map((row) => mapUser(row)),
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

// ------------------------------------------------------------
// UPDATE USER – ADMIN CANNOT BE DEACTIVATED
// ------------------------------------------------------------
const updateSchema = Joi.object({
  id: Joi.string().optional(),
  name: Joi.string().min(2).optional(),
  username: Joi.string().min(3).optional(),
  email: Joi.string().email().optional(),
  role: Joi.string().valid('admin', 'librarian', 'teacher', 'student').optional(),
  department: Joi.string().allow('').optional(),
  status: Joi.string().valid('active', 'deactive').optional(),
});

export const updateUser = async (req, res) => {
  const { id } = req.params;
  const { error, value } = updateSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();

    const currentResult = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    const currentUser = currentResult.rows[0];
    if (!currentUser) return res.status(404).json({ message: 'User not found' });

    if (currentUser.role === 'admin' && value.role && value.role !== 'admin') {
      return res.status(403).json({ message: 'Cannot change admin role.' });
    }

    if (currentUser.role === 'admin' && value.status === 'deactive') {
      return res.status(403).json({ message: 'Cannot deactivate admin account.' });
    }

    if (value.id && value.id !== id) {
      const idExists = await db.query('SELECT 1 FROM users WHERE id = $1 LIMIT 1', [value.id]);
      if (idExists.rowCount > 0) return res.status(400).json({ message: 'ID already in use' });
    }

    if (value.username && value.username !== currentUser.username) {
      const exists = await db.query(
        'SELECT 1 FROM users WHERE username = $1 AND id <> $2 LIMIT 1',
        [value.username, id]
      );
      if (exists.rowCount > 0) return res.status(400).json({ message: 'Username already taken' });
    }

    if (value.email && value.email !== currentUser.email) {
      const exists = await db.query(
        'SELECT 1 FROM users WHERE email = $1 AND id <> $2 LIMIT 1',
        [value.email, id]
      );
      if (exists.rowCount > 0) return res.status(400).json({ message: 'Email already registered to another user' });
    }

    const fieldMap = {
      id: 'id',
      name: 'name',
      username: 'username',
      email: 'email',
      role: 'role',
      department: 'department',
      status: 'status',
    };

    const sets = ['updated_at = NOW()'];
    const params = [];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (value[key] !== undefined) {
        params.push(value[key]);
        sets.push(`${col} = $${params.length}`);
      }
    }

    if (value.status === 'deactive' && currentUser.status !== 'deactive') {
      sets.push('deactivated_at = NOW()');
    }

    params.push(id);
    const updatedResult = await db.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );

    const updatedUser = updatedResult.rows[0];
    if (!updatedUser) return res.status(404).json({ message: 'User not found' });

    res.json(mapUser(updatedUser));
  } catch (e) {
    console.error(e);
    if (e.code === '23505') {
      return res.status(400).json({ message: 'Duplicate ID, username, or email' });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

// ------------------------------------------------------------
// DELETE USER (non-admin only)
// ------------------------------------------------------------
export const deleteUser = async (req, res) => {
  const { id } = req.params;
  try {
    const db = await connectDB();
    const userResult = await db.query('SELECT role FROM users WHERE id = $1 LIMIT 1', [id]);
    const user = userResult.rows[0];

    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Cannot delete admin account.' });
    }

    await db.query('DELETE FROM users WHERE id = $1', [id]);
    res.json({ message: 'User deleted successfully' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};
