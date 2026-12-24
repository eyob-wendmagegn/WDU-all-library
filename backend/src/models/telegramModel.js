// models/telegramModel.js
import { isValidUUID, mapTelegramLink } from '../utils/mappers.js';

export class TelegramModel {
  constructor(db) {
    this.db = db;
  }

  async getRedirectUrl() {
    const storedLink = await this.getStoredTelegramLink();
    if (storedLink && storedLink.url) return storedLink.url;
    return process.env.TELEGRAM_GROUP_URL || 'https://t.me';
  }

  async getStoredTelegramLink() {
    try {
      const res = await this.db.query(
        'SELECT * FROM telegram_links WHERE is_active = TRUE ORDER BY updated_at DESC LIMIT 1'
      );
      return mapTelegramLink(res.rows[0]);
    } catch {
      return null;
    }
  }

  async updateTelegramLink(newUrl, updatedBy = null) {
    try {
      await this.db.query('UPDATE telegram_links SET is_active = FALSE, updated_at = NOW() WHERE is_active = TRUE');
      const res = await this.db.query(
        `INSERT INTO telegram_links (url, is_active, updated_by, created_at, updated_at)
         VALUES ($1, TRUE, $2, NOW(), NOW())
         RETURNING *`,
        [newUrl, updatedBy || 'system']
      );
      return {
        success: true,
        message: 'Telegram link updated successfully',
        link: mapTelegramLink(res.rows[0]),
      };
    } catch (error) {
      console.error('Error updating Telegram link:', error);
      return { success: false, error: error.message };
    }
  }

  async getTelegramLinkHistory(page = 1, limit = 10) {
    try {
      const offset = (page - 1) * limit;
      const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM telegram_links');
      const listRes = await this.db.query(
        'SELECT * FROM telegram_links ORDER BY created_at DESC LIMIT $1 OFFSET $2',
        [limit, offset]
      );
      const total = countRes.rows[0].total;
      return {
        links: listRes.rows.map(mapTelegramLink),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch {
      return { links: [], total: 0, page, limit, totalPages: 0 };
    }
  }

  async getTelegramStats() {
    try {
      const [totalRes, activeRes, byYearRes, recentRes] = await Promise.all([
        this.db.query('SELECT COUNT(*)::int AS count FROM telegram_links'),
        this.db.query('SELECT * FROM telegram_links WHERE is_active = TRUE ORDER BY updated_at DESC LIMIT 1'),
        this.db.query(
          `SELECT EXTRACT(YEAR FROM created_at AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
           FROM telegram_links GROUP BY _id ORDER BY _id DESC`
        ),
        this.db.query('SELECT * FROM telegram_links ORDER BY updated_at DESC LIMIT 5'),
      ]);

      return {
        totalLinks: totalRes.rows[0].count,
        activeLink: mapTelegramLink(activeRes.rows[0]),
        statsByYear: byYearRes.rows,
        recentUpdates: recentRes.rows.map(mapTelegramLink),
        lastChecked: new Date(),
      };
    } catch {
      return {
        totalLinks: 0,
        activeLink: null,
        statsByYear: [],
        recentUpdates: [],
        lastChecked: new Date(),
        error: 'Table not initialized',
      };
    }
  }

  async ensureCollectionExists() {
    return true;
  }

  async searchTelegramLinks(searchTerm, page = 1, limit = 10) {
    try {
      const params = [];
      let where = '';
      if (searchTerm) {
        params.push(`%${searchTerm}%`);
        where = `WHERE (url ILIKE $1 OR COALESCE(description, '') ILIKE $1 OR COALESCE(updated_by, '') ILIKE $1)`;
      }
      const offset = (page - 1) * limit;
      const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM telegram_links ${where}`, params);
      const listRes = await this.db.query(
        `SELECT * FROM telegram_links ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      );
      const total = countRes.rows[0].total;
      return {
        links: listRes.rows.map(mapTelegramLink),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch {
      return { links: [], total: 0, page, limit, totalPages: 0 };
    }
  }

  async deleteTelegramLink(linkId) {
    try {
      if (!linkId || !isValidUUID(linkId)) {
        return { success: false, error: 'Valid Link ID is required' };
      }
      const res = await this.db.query('DELETE FROM telegram_links WHERE _id = $1', [linkId]);
      return { success: res.rowCount > 0, deletedCount: res.rowCount };
    } catch (error) {
      console.error('Error deleting Telegram link:', error);
      return { success: false, error: error.message };
    }
  }

  async getTelegramLinkById(linkId) {
    try {
      if (!isValidUUID(linkId)) return null;
      const res = await this.db.query('SELECT * FROM telegram_links WHERE _id = $1 LIMIT 1', [linkId]);
      return mapTelegramLink(res.rows[0]);
    } catch (error) {
      console.error('Error getting Telegram link:', error);
      return null;
    }
  }

  async getActiveTelegramLink() {
    try {
      const link = await this.getStoredTelegramLink();
      if (link) {
        return { ...link, isValid: true, lastChecked: new Date() };
      }
      return null;
    } catch (error) {
      console.error('Error getting active Telegram link:', error);
      return null;
    }
  }

  async logRedirect(userId = null, userAgent = null) {
    try {
      await this.db.query(
        `INSERT INTO telegram_analytics (user_id, user_agent, redirected_to, timestamp)
         VALUES ($1, $2, $3, NOW())`,
        [userId, userAgent, process.env.TELEGRAM_GROUP_URL || 'https://t.me']
      );
      return { success: true, logged: true };
    } catch (error) {
      console.error('Error logging Telegram redirect:', error);
      return { success: false, error: error.message, logged: false };
    }
  }

  async getRedirectAnalytics(startDate = null, endDate = null) {
    try {
      const conditions = [];
      const params = [];
      if (startDate) {
        params.push(new Date(startDate));
        conditions.push(`timestamp >= $${params.length}`);
      }
      if (endDate) {
        params.push(new Date(endDate));
        conditions.push(`timestamp <= $${params.length}`);
      }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const [totalRes, dailyRes, recentRes] = await Promise.all([
        this.db.query(`SELECT COUNT(*)::int AS count FROM telegram_analytics ${where}`, params),
        this.db.query(
          `SELECT TO_CHAR(timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id, COUNT(*)::int AS count
           FROM telegram_analytics ${where}
           GROUP BY _id ORDER BY _id DESC LIMIT 30`,
          params
        ),
        this.db.query(
          `SELECT * FROM telegram_analytics ${where} ORDER BY timestamp DESC LIMIT 10`,
          params
        ),
      ]);

      return {
        totalRedirects: totalRes.rows[0].count,
        dailyStats: dailyRes.rows,
        recentRedirects: recentRes.rows,
        period: { startDate, endDate },
      };
    } catch {
      return {
        totalRedirects: 0,
        dailyStats: [],
        recentRedirects: [],
        period: { startDate, endDate },
        error: 'Analytics not available',
      };
    }
  }
}

export function initTelegramModel(db) {
  return new TelegramModel(db);
}

export default TelegramModel;
