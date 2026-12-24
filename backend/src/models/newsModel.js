// models/newsModel.js
import { v4 as uuidv4 } from 'uuid';
import { mapNews } from '../utils/mappers.js';

export class NewsModel {
  constructor(db) {
    this.db = db;
  }

  generateId() {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const r = uuidv4().slice(0, 8).toUpperCase();
    return `N-${d}-${r}`;
  }

  async create(role, news, createdBy = null) {
    if (!role || !news || news.trim().length < 5) {
      throw new Error('Role and news (min 5 chars) required');
    }
    const roles = role === 'all' ? ['librarian', 'teacher', 'student'] : [role];
    const res = await this.db.query(
      `INSERT INTO news (id, role, news, read_by, created_by, created_at, updated_at)
       VALUES ($1, $2::text[], $3, ARRAY[]::text[], $4, NOW(), NOW())
       RETURNING *`,
      [this.generateId(), roles, news.trim(), createdBy || null]
    );
    return mapNews(res.rows[0]);
  }

  async getByRole(role, { page = 1, limit = 10, search = '' }) {
    const params = [role];
    const conditions = ['$1 = ANY(role)'];
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`news ILIKE $${params.length}`);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const offset = (+page - 1) * +limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM news ${where}`, params);
    const total = countRes.rows[0].total;
    const listRes = await this.db.query(
      `SELECT * FROM news ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );
    return {
      news: listRes.rows.map(mapNews),
      total,
      page: +page,
      limit: +limit,
      totalPages: Math.ceil(total / +limit),
    };
  }

  async getUnreadCount(role, userId) {
    if (!role || !userId) throw new Error('role and userId required');
    const res = await this.db.query(
      'SELECT COUNT(*)::int AS count FROM news WHERE $1 = ANY(role) AND NOT ($2 = ANY(read_by))',
      [role, userId]
    );
    return res.rows[0].count;
  }

  async markAsRead(userId) {
    if (!userId) throw new Error('userId required');
    const res = await this.db.query(
      `UPDATE news SET read_by = array_append(read_by, $1), updated_at = NOW() WHERE NOT ($1 = ANY(read_by))`,
      [userId]
    );
    return { modifiedCount: res.rowCount, matchedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async markNewsAsRead(newsId, userId) {
    const res = await this.db.query(
      `UPDATE news SET read_by = array_append(read_by, $1), updated_at = NOW()
       WHERE id = $2 AND NOT ($1 = ANY(read_by))`,
      [userId, newsId]
    );
    return { modifiedCount: res.rowCount, matchedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async getAll({ page = 1, limit = 10, search = '', roleFilter = '' }) {
    const conditions = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(news ILIKE $${params.length} OR id ILIKE $${params.length})`);
    }
    if (roleFilter) {
      params.push(roleFilter);
      conditions.push(`$${params.length} = ANY(role)`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (+page - 1) * +limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM news ${where}`, params);
    const listRes = await this.db.query(
      `SELECT * FROM news ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );
    return { news: listRes.rows.map(mapNews), total: countRes.rows[0].total, page: +page, limit: +limit };
  }

  async getById(newsId) {
    const res = await this.db.query('SELECT * FROM news WHERE id = $1 LIMIT 1', [newsId]);
    return mapNews(res.rows[0]);
  }

  async update(newsId, updateData) {
    const sets = ['updated_at = NOW()'];
    const params = [];
    if (updateData.news !== undefined) {
      params.push(updateData.news);
      sets.push(`news = $${params.length}`);
    }
    if (updateData.role !== undefined) {
      params.push(Array.isArray(updateData.role) ? updateData.role : [updateData.role]);
      sets.push(`role = $${params.length}::text[]`);
    }
    params.push(newsId);
    const res = await this.db.query(`UPDATE news SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async delete(newsId) {
    const res = await this.db.query('DELETE FROM news WHERE id = $1', [newsId]);
    return { deletedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async getStatistics() {
    const [totalRes, byRoleRes, dailyRes, recentRes, readersRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM news'),
      this.db.query(
        'SELECT r AS _id, COUNT(*)::int AS count FROM news, UNNEST(role) AS r GROUP BY r ORDER BY count DESC'
      ),
      this.db.query(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id, COUNT(*)::int AS count
         FROM news GROUP BY _id ORDER BY _id DESC LIMIT 7`
      ),
      this.db.query('SELECT * FROM news ORDER BY created_at DESC LIMIT 5'),
      this.db.query('SELECT COUNT(DISTINCT reader)::int AS count FROM news, UNNEST(read_by) AS reader'),
    ]);

    return {
      totalNews: totalRes.rows[0].count,
      byRole: byRoleRes.rows,
      dailyStats: dailyRes.rows,
      recentNews: recentRes.rows.map(mapNews),
      totalReaders: readersRes.rows[0].count,
      lastUpdated: new Date(),
    };
  }

  async getForRoles(roles, page = 1, limit = 10) {
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query(
      'SELECT COUNT(*)::int AS total FROM news WHERE role && $1::text[]',
      [roles]
    );
    const listRes = await this.db.query(
      'SELECT * FROM news WHERE role && $1::text[] ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [roles, +limit, offset]
    );
    return { news: listRes.rows.map(mapNews), total: countRes.rows[0].total, page: +page, limit: +limit };
  }

  async searchNews(searchTerm, filters = {}, page = 1, limit = 10) {
    const conditions = [];
    const params = [];

    if (searchTerm) {
      params.push(`%${searchTerm}%`);
      const i = params.length;
      conditions.push(`(news ILIKE $${i} OR id ILIKE $${i} OR COALESCE(created_by, '') ILIKE $${i})`);
    }
    if (filters.role && filters.role !== 'all') {
      params.push(filters.role);
      conditions.push(`$${params.length} = ANY(role)`);
    }
    if (filters.startDate) {
      params.push(new Date(filters.startDate));
      conditions.push(`created_at >= $${params.length}`);
    }
    if (filters.endDate) {
      params.push(new Date(filters.endDate));
      conditions.push(`created_at <= $${params.length}`);
    }
    if (filters.userId && filters.readStatus !== undefined) {
      params.push(filters.userId);
      conditions.push(
        filters.readStatus
          ? `$${params.length} = ANY(read_by)`
          : `NOT ($${params.length} = ANY(read_by))`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM news ${where}`, params);
    const listRes = await this.db.query(
      `SELECT * FROM news ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );
    return {
      news: listRes.rows.map(mapNews),
      total: countRes.rows[0].total,
      page: +page,
      limit: +limit,
      filters,
    };
  }

  async getPopularNews(limit = 10) {
    const res = await this.db.query(
      'SELECT * FROM news ORDER BY array_length(read_by, 1) DESC NULLS LAST, created_at DESC LIMIT $1',
      [limit]
    );
    return res.rows.map(mapNews);
  }

  async getByCreator(createdBy, page = 1, limit = 10) {
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM news WHERE created_by = $1', [createdBy]);
    const listRes = await this.db.query(
      'SELECT * FROM news WHERE created_by = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [createdBy, +limit, offset]
    );
    return { news: listRes.rows.map(mapNews), total: countRes.rows[0].total, page: +page, limit: +limit };
  }

  async bulkUpdate(updates) {
    if (!updates || updates.length === 0) return { modifiedCount: 0 };
    let modifiedCount = 0;
    for (const update of updates) {
      const res = await this.update(update.id, update.data);
      modifiedCount += res.modifiedCount;
    }
    return { modifiedCount };
  }

  async getCountByDateRange(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const [totalRes, byRoleRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM news WHERE created_at >= $1 AND created_at <= $2', [start, end]),
      this.db.query(
        `SELECT r AS _id, COUNT(*)::int AS count
         FROM news, UNNEST(role) AS r
         WHERE created_at >= $1 AND created_at <= $2
         GROUP BY r ORDER BY count DESC`,
        [start, end]
      ),
    ]);
    return { total: totalRes.rows[0].count, byRole: byRoleRes.rows, startDate, endDate };
  }
}

export function initNewsModel(db) {
  return new NewsModel(db);
}

export default NewsModel;
