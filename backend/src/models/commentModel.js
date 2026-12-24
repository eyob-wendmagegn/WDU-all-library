// models/commentModel.js
import { v4 as uuidv4 } from 'uuid';
import { mapComment } from '../utils/mappers.js';

export class CommentModel {
  constructor(db) {
    this.db = db;
  }

  generateId() {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const r = uuidv4().slice(0, 8).toUpperCase();
    return `C-${d}-${r}`;
  }

  async create(userId, username, comment, userRole) {
    if (!userId || !username || !comment) throw new Error('All fields required');
    const res = await this.db.query(
      `INSERT INTO comments (id, user_id, username, role, comment, read_by_admin, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, NOW(), NOW())
       RETURNING *`,
      [this.generateId(), userId, username, userRole, comment]
    );
    return mapComment(res.rows[0]);
  }

  async getAll({ page = 1, limit = 10, search = '' }) {
    const params = [];
    let where = '';
    if (search) {
      params.push(`%${search}%`);
      where = `WHERE (COALESCE(user_id, '') ILIKE $1 OR username ILIKE $1 OR comment ILIKE $1)`;
    }
    const offset = (page - 1) * limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM comments ${where}`, params);
    const total = countRes.rows[0].total;
    const listRes = await this.db.query(
      `SELECT * FROM comments ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      comments: listRes.rows.map(mapComment),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUnreadCount() {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM comments WHERE read_by_admin = FALSE');
    return res.rows[0].count;
  }

  async markAllAsRead() {
    const res = await this.db.query(
      'UPDATE comments SET read_by_admin = TRUE, updated_at = NOW() WHERE read_by_admin = FALSE'
    );
    return { modifiedCount: res.rowCount, matchedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async markAsRead(commentId) {
    const res = await this.db.query(
      'UPDATE comments SET read_by_admin = TRUE, updated_at = NOW() WHERE id = $1',
      [commentId]
    );
    return { modifiedCount: res.rowCount, matchedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async getByUser(userId, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM comments WHERE user_id = $1', [userId]);
    const listRes = await this.db.query(
      'SELECT * FROM comments WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset]
    );
    return { comments: listRes.rows.map(mapComment), total: countRes.rows[0].total, page, limit };
  }

  async getByUsername(username, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM comments WHERE username = $1', [username]);
    const listRes = await this.db.query(
      'SELECT * FROM comments WHERE username = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [username, limit, offset]
    );
    return { comments: listRes.rows.map(mapComment), total: countRes.rows[0].total, page, limit };
  }

  async getByRole(role, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM comments WHERE role = $1', [role]);
    const listRes = await this.db.query(
      'SELECT * FROM comments WHERE role = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [role, limit, offset]
    );
    return { comments: listRes.rows.map(mapComment), total: countRes.rows[0].total, page, limit };
  }

  async deleteById(commentId) {
    const res = await this.db.query('DELETE FROM comments WHERE id = $1', [commentId]);
    return { deletedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async getStatistics() {
    const [totalRes, unreadRes, byRoleRes, dailyRes, recentRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM comments'),
      this.db.query('SELECT COUNT(*)::int AS count FROM comments WHERE read_by_admin = FALSE'),
      this.db.query('SELECT role AS _id, COUNT(*)::int AS count FROM comments GROUP BY role ORDER BY count DESC'),
      this.db.query(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id,
                COUNT(*)::int AS count,
                SUM(CASE WHEN read_by_admin = FALSE THEN 1 ELSE 0 END)::int AS unread
         FROM comments
         GROUP BY _id
         ORDER BY _id DESC
         LIMIT 7`
      ),
      this.db.query('SELECT * FROM comments ORDER BY created_at DESC LIMIT 5'),
    ]);

    const totalComments = totalRes.rows[0].count;
    const unreadComments = unreadRes.rows[0].count;

    return {
      totalComments,
      unreadComments,
      readComments: totalComments - unreadComments,
      byRole: byRoleRes.rows,
      dailyStats: dailyRes.rows,
      recentComments: recentRes.rows.map(mapComment),
      lastUpdated: new Date(),
    };
  }

  async searchComments(searchTerm, filters = {}, page = 1, limit = 10) {
    const conditions = [];
    const params = [];

    if (searchTerm) {
      params.push(`%${searchTerm}%`);
      const i = params.length;
      conditions.push(`(COALESCE(user_id, '') ILIKE $${i} OR username ILIKE $${i} OR comment ILIKE $${i} OR role ILIKE $${i})`);
    }
    if (filters.role) {
      params.push(filters.role);
      conditions.push(`role = $${params.length}`);
    }
    if (filters.readStatus !== undefined) {
      params.push(Boolean(filters.readStatus));
      conditions.push(`read_by_admin = $${params.length}`);
    }
    if (filters.startDate) {
      params.push(new Date(filters.startDate));
      conditions.push(`created_at >= $${params.length}`);
    }
    if (filters.endDate) {
      params.push(new Date(filters.endDate));
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM comments ${where}`, params);
    const listRes = await this.db.query(
      `SELECT * FROM comments ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      comments: listRes.rows.map(mapComment),
      total: countRes.rows[0].total,
      page,
      limit,
      filters,
    };
  }

  async getCountByDateRange(startDate, endDate) {
    const res = await this.db.query(
      `SELECT COUNT(*)::int AS total,
              SUM(CASE WHEN read_by_admin = FALSE THEN 1 ELSE 0 END)::int AS unread
       FROM comments
       WHERE created_at >= $1 AND created_at <= $2`,
      [new Date(startDate), new Date(endDate)]
    );
    const total = res.rows[0].total;
    const unread = res.rows[0].unread || 0;
    return { total, unread, read: total - unread, startDate, endDate };
  }

  async bulkUpdate(updates) {
    if (!updates || updates.length === 0) return { modifiedCount: 0 };
    let modifiedCount = 0;
    for (const update of updates) {
      const res = await this.updateComment(update.id, update.data);
      modifiedCount += res.modifiedCount;
    }
    return { modifiedCount };
  }

  async getById(commentId) {
    const res = await this.db.query('SELECT * FROM comments WHERE id = $1 LIMIT 1', [commentId]);
    return mapComment(res.rows[0]);
  }

  async updateComment(commentId, updateData) {
    const map = { comment: 'comment', readByAdmin: 'read_by_admin', role: 'role' };
    const sets = ['updated_at = NOW()'];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (updateData[k] !== undefined) {
        params.push(updateData[k]);
        sets.push(`${col} = $${params.length}`);
      }
    }
    params.push(commentId);
    const res = await this.db.query(
      `UPDATE comments SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }
}

export function initCommentModel(db) {
  return new CommentModel(db);
}

export default CommentModel;
