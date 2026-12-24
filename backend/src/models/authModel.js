// models/authModel.js
import { mapUser } from '../utils/mappers.js';

export class UserModel {
  constructor(db) {
    this.db = db;
  }

  async findById(id) {
    const res = await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async findByUsername(username) {
    const res = await this.db.query('SELECT * FROM users WHERE username = $1 LIMIT 1', [username]);
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async findByEmail(email) {
    const res = await this.db.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async findByIdOrUsername(id, username) {
    const res = await this.db.query(
      'SELECT * FROM users WHERE id = $1 OR username = $2 LIMIT 1',
      [id, username]
    );
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async findByIdAndUsername(id, username) {
    const res = await this.db.query(
      'SELECT * FROM users WHERE id = $1 AND username = $2 LIMIT 1',
      [id, username]
    );
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async findByIdAndEmail(id, email) {
    const res = await this.db.query(
      'SELECT * FROM users WHERE id = $1 AND email = $2 LIMIT 1',
      [id, email]
    );
    return mapUser(res.rows[0], { includePassword: true, includeInternalId: true });
  }

  async checkUsernameEmailExists(username, email, excludeId = null) {
    const res = excludeId
      ? await this.db.query(
          'SELECT * FROM users WHERE (username = $1 OR email = $2) AND id <> $3 LIMIT 1',
          [username, email, excludeId]
        )
      : await this.db.query(
          'SELECT * FROM users WHERE username = $1 OR email = $2 LIMIT 1',
          [username, email]
        );
    return mapUser(res.rows[0], { includeInternalId: true });
  }

  async create(userData) {
    const res = await this.db.query(
      `INSERT INTO users (id, username, email, name, role, department, password, password_changed, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING *`,
      [
        userData.id,
        userData.username || null,
        userData.email || null,
        userData.name,
        userData.role,
        userData.department || '',
        userData.password,
        Boolean(userData.passwordChanged),
        userData.status || 'active',
      ]
    );
    return mapUser(res.rows[0], { includeInternalId: true });
  }

  async updateById(id, updateData) {
    const map = {
      name: 'name',
      username: 'username',
      email: 'email',
      role: 'role',
      department: 'department',
      status: 'status',
      password: 'password',
      passwordChanged: 'password_changed',
      isPasswordResetting: 'is_password_resetting',
      otp: 'otp',
      otpExpires: 'otp_expires',
    };
    const sets = ['updated_at = NOW()'];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (updateData[k] !== undefined) {
        params.push(updateData[k]);
        sets.push(`${col} = $${params.length}`);
      }
    }
    params.push(id);
    const res = await this.db.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async updatePassword(id, hashedPassword) {
    const res = await this.db.query(
      `UPDATE users
       SET password = $1, password_changed = TRUE, is_password_resetting = FALSE,
           otp = NULL, otp_expires = NULL, updated_at = NOW()
       WHERE id = $2`,
      [hashedPassword, id]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async updateUsername(id, newUsername) {
    const res = await this.db.query(
      'UPDATE users SET username = $1, updated_at = NOW() WHERE id = $2',
      [newUsername, id]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async setOTP(email, otp, otpExpires) {
    const res = await this.db.query(
      'UPDATE users SET otp = $1, otp_expires = $2, updated_at = NOW() WHERE email = $3',
      [otp, otpExpires, email]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async verifyOTP(email, otp) {
    const res = await this.db.query(
      'SELECT * FROM users WHERE email = $1 AND otp = $2 AND otp_expires > NOW() LIMIT 1',
      [email, otp]
    );
    return mapUser(res.rows[0], { includeInternalId: true });
  }

  async setPasswordResetFlag(userId) {
    const res = await this.db.query(
      'UPDATE users SET is_password_resetting = TRUE, updated_at = NOW() WHERE _id = $1',
      [userId]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async clearOTP(email) {
    const res = await this.db.query(
      'UPDATE users SET otp = NULL, otp_expires = NULL, updated_at = NOW() WHERE email = $1',
      [email]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async findForPasswordReset(email, otp) {
    return this.verifyOTP(email, otp);
  }

  async getAllUsers(page = 1, limit = 10, filters = {}) {
    const conditions = [];
    const params = [];

    if (filters.role) {
      params.push(filters.role);
      conditions.push(`role = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      const i = params.length;
      conditions.push(`(COALESCE(username, '') ILIKE $${i} OR COALESCE(email, '') ILIKE $${i} OR name ILIKE $${i})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM users ${where}`, params);
    const total = countRes.rows[0].total;

    const listRes = await this.db.query(
      `SELECT * FROM users ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    return {
      users: listRes.rows.map((r) => mapUser(r)),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async countUsers(filters = {}) {
    const conditions = [];
    const params = [];
    if (filters.role) {
      params.push(filters.role);
      conditions.push(`role = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(`SELECT COUNT(*)::int AS count FROM users ${where}`, params);
    return res.rows[0].count;
  }

  async updateStatus(id, status) {
    const extra = status === 'deactive' ? ', deactivated_at = NOW()' : '';
    const res = await this.db.query(
      `UPDATE users SET status = $1, updated_at = NOW()${extra} WHERE id = $2`,
      [status, id]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount };
  }

  async deleteById(id) {
    const res = await this.db.query('DELETE FROM users WHERE id = $1', [id]);
    return { deletedCount: res.rowCount };
  }

  async existsById(id) {
    const res = await this.db.query('SELECT 1 FROM users WHERE id = $1 LIMIT 1', [id]);
    return res.rowCount > 0;
  }

  async findByTokenPayload(userId, username = null) {
    const res = username
      ? await this.db.query('SELECT * FROM users WHERE id = $1 AND username = $2 LIMIT 1', [userId, username])
      : await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    return mapUser(res.rows[0], { includeInternalId: true });
  }
}

export function initUserModel(db) {
  return new UserModel(db);
}

export default UserModel;
