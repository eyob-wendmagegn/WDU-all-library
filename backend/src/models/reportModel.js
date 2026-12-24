// models/reportModel.js
import { connectDB } from '../config/db.js';
import { mapUser, mapBook, mapNews, mapBorrow, mapComment, mapPayment } from '../utils/mappers.js';

const ALLOWED_TABLES = new Set([
  'users',
  'books',
  'borrows',
  'news',
  'comments',
  'payments',
  'profiles',
  'reports',
  'translations',
  'telegram_links',
  'telegram_analytics',
]);

function assertValidTable(tableName) {
  if (!ALLOWED_TABLES.has(tableName)) {
    throw new Error(`Invalid collection/table name: ${tableName}`);
  }
  return tableName;
}

function mapTableRow(tableName, row) {
  switch (tableName) {
    case 'users': return mapUser(row);
    case 'books': return mapBook(row);
    case 'borrows': return mapBorrow(row);
    case 'news': return mapNews(row);
    case 'comments': return mapComment(row);
    case 'payments': return mapPayment(row);
    default: return row;
  }
}

export class ReportModel {
  constructor(db) {
    this.db = db;
  }

  /**
   * Get weekly report by type
   */
  async getWeeklyReport(type) {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    weekAgo.setHours(0, 0, 0, 0);

    // 1. Users
    if (type === 'users') {
      const addedRes = await this.db.query(
        `SELECT * FROM users
         WHERE created_at >= $1 AND role <> 'admin'
         ORDER BY created_at DESC`,
        [weekAgo]
      );

      const deactivatedRes = await this.db.query(
        `SELECT * FROM users
         WHERE created_at >= $1 AND status = 'deactive' AND role <> 'admin'
         ORDER BY created_at DESC`,
        [weekAgo]
      );

      return {
        added: addedRes.rows.map((r) => mapUser(r)),
        deactivated: deactivatedRes.rows.map((r) => mapUser(r)),
      };
    }

    // 2. News
    if (type === 'news') {
      const addedRes = await this.db.query(
        `SELECT * FROM news
         WHERE created_at >= $1
         ORDER BY created_at DESC`,
        [weekAgo]
      );
      return { added: addedRes.rows.map(mapNews) };
    }

    // 3. Books
    if (type === 'books') {
      const addedRes = await this.db.query(
        `SELECT * FROM books
         WHERE created_at >= $1
         ORDER BY created_at DESC`,
        [weekAgo]
      );
      return { added: addedRes.rows.map(mapBook) };
    }

    // 4. Deactive users this week
    if (type === 'deactive') {
      const res = await this.db.query(
        `SELECT * FROM users
         WHERE status = 'deactive' AND role <> 'admin'
           AND (
             deactivated_at >= $1
             OR updated_at >= $1
             OR created_at >= $1
           )
         ORDER BY COALESCE(deactivated_at, updated_at, created_at) DESC`,
        [weekAgo]
      );

      return { deactivated: res.rows.map((r) => mapUser(r)) };
    }

    throw new Error('Invalid report type');
  }

  /**
   * Get daily report for any table
   */
  async getDailyReport(collectionName, days = 7) {
    const table = assertValidTable(collectionName);
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    daysAgo.setHours(0, 0, 0, 0);

    const res = await this.db.query(
      `SELECT * FROM ${table} WHERE created_at >= $1 ORDER BY created_at DESC`,
      [daysAgo]
    );
    const data = res.rows.map((r) => mapTableRow(table, r));

    return {
      collection: collectionName,
      period: `${days} days`,
      count: data.length,
      data,
    };
  }

  /**
   * Get report by date range
   */
  async getReportByDateRange(collectionName, startDate, endDate) {
    const table = assertValidTable(collectionName);
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const res = await this.db.query(
      `SELECT * FROM ${table}
       WHERE created_at >= $1 AND created_at <= $2
       ORDER BY created_at DESC`,
      [start, end]
    );
    const data = res.rows.map((r) => mapTableRow(table, r));

    return {
      collection: collectionName,
      period: { startDate, endDate },
      count: data.length,
      data,
    };
  }

  /**
   * Get user growth report
   */
  async getUserGrowthReport(weeks = 4) {
    const weeksAgo = new Date();
    weeksAgo.setDate(weeksAgo.getDate() - weeks * 7);
    weeksAgo.setHours(0, 0, 0, 0);

    const res = await this.db.query(
      `SELECT
         EXTRACT(YEAR FROM created_at AT TIME ZONE 'UTC')::int AS year,
         EXTRACT(WEEK FROM created_at AT TIME ZONE 'UTC')::int AS week,
         COUNT(*)::int AS count,
         JSON_AGG(JSON_BUILD_OBJECT(
           'id', id,
           'name', name,
           'username', username,
           'role', role,
           'createdAt', created_at
         )) AS users
       FROM users
       WHERE created_at >= $1
       GROUP BY year, week
       ORDER BY year ASC, week ASC`,
      [weeksAgo]
    );

    const data = res.rows.map((r) => ({
      _id: { year: r.year, week: r.week },
      count: r.count,
      users: r.users,
    }));

    return {
      period: `${weeks} weeks`,
      totalWeeks: data.length,
      data,
    };
  }

  /**
   * Get book borrowing statistics
   */
  async getBorrowingStats(days = 30) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    daysAgo.setHours(0, 0, 0, 0);

    const res = await this.db.query(
      `SELECT * FROM borrows WHERE borrowed_at >= $1 ORDER BY borrowed_at DESC`,
      [daysAgo]
    );
    const borrows = res.rows.map(mapBorrow);

    const returns = borrows.filter((b) => b.returnedAt);
    const overdue = borrows.filter((b) => !b.returnedAt && new Date(b.dueDate) < new Date());

    return {
      period: `${days} days`,
      totalBorrows: borrows.length,
      returns: returns.length,
      overdue: overdue.length,
      borrows,
      returnsData: returns,
      overdueData: overdue,
    };
  }

  /**
   * Get system activity report
   */
  async getSystemActivityReport(days = 7) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    daysAgo.setHours(0, 0, 0, 0);

    const tables = ['users', 'books', 'borrows', 'news', 'comments', 'payments'];
    const report = {};

    for (const table of tables) {
      try {
        const res = await this.db.query(
          `SELECT COUNT(*)::int AS count FROM ${table} WHERE created_at >= $1`,
          [daysAgo]
        );
        report[table] = res.rows[0].count;
      } catch {
        report[table] = 0;
      }
    }

    return {
      period: `${days} days`,
      startDate: daysAgo,
      endDate: new Date(),
      activity: report,
      totalActivity: Object.values(report).reduce((a, b) => a + b, 0),
    };
  }

  /**
   * Get user activity report
   */
  async getUserActivityReport(userId, days = 30) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    daysAgo.setHours(0, 0, 0, 0);

    const [borrowsRes, commentsRes, paymentsRes] = await Promise.all([
      this.db.query(
        'SELECT * FROM borrows WHERE user_id = $1 AND borrowed_at >= $2 ORDER BY borrowed_at DESC',
        [userId, daysAgo]
      ),
      this.db.query(
        'SELECT * FROM comments WHERE user_id = $1 AND created_at >= $2 ORDER BY created_at DESC',
        [userId, daysAgo]
      ),
      this.db.query(
        'SELECT * FROM payments WHERE user_id = $1 AND created_at >= $2 ORDER BY created_at DESC',
        [userId, daysAgo]
      ),
    ]);

    const borrows = borrowsRes.rows.map(mapBorrow);
    const comments = commentsRes.rows.map(mapComment);
    const payments = paymentsRes.rows.map(mapPayment);

    return {
      userId,
      period: `${days} days`,
      borrows: { count: borrows.length, data: borrows },
      comments: { count: comments.length, data: comments },
      payments: { count: payments.length, data: payments },
      totalActivity: borrows.length + comments.length + payments.length,
    };
  }

  /**
   * Get monthly summary report
   */
  async getMonthlySummaryReport(year, month) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    endDate.setHours(23, 59, 59, 999);

    const [
      newUsersRes,
      activeUsersRes,
      deactiveUsersRes,
      newBooksRes,
      totalBooksRes,
      availableBooksRes,
      newBorrowsRes,
      returnsRes,
      activeBorrowsRes,
      paymentsAggRes,
    ] = await Promise.all([
      this.db.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE created_at >= $1 AND created_at <= $2 AND role <> 'admin'`,
        [startDate, endDate]
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE status = 'active' AND role <> 'admin'`
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE status = 'deactive' AND role <> 'admin'`
      ),
      this.db.query(
        'SELECT COUNT(*)::int AS count FROM books WHERE created_at >= $1 AND created_at <= $2',
        [startDate, endDate]
      ),
      this.db.query('SELECT COUNT(*)::int AS count FROM books'),
      this.db.query('SELECT COUNT(*)::int AS count FROM books WHERE copies > 0'),
      this.db.query(
        'SELECT COUNT(*)::int AS count FROM borrows WHERE borrowed_at >= $1 AND borrowed_at <= $2',
        [startDate, endDate]
      ),
      this.db.query(
        'SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at >= $1 AND returned_at <= $2',
        [startDate, endDate]
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at IS NULL AND status = 'borrowed'`
      ),
      this.db.query(
        `SELECT COALESCE(SUM(amount), 0)::float AS total, COUNT(*)::int AS count
         FROM payments
         WHERE created_at >= $1 AND created_at <= $2 AND status = 'completed'`,
        [startDate, endDate]
      ),
    ]);

    return {
      period: `${year}-${month.toString().padStart(2, '0')}`,
      users: {
        newUsers: newUsersRes.rows[0].count,
        activeUsers: activeUsersRes.rows[0].count,
        deactiveUsers: deactiveUsersRes.rows[0].count,
      },
      books: {
        newBooks: newBooksRes.rows[0].count,
        totalBooks: totalBooksRes.rows[0].count,
        availableBooks: availableBooksRes.rows[0].count,
      },
      borrowing: {
        newBorrows: newBorrowsRes.rows[0].count,
        returns: returnsRes.rows[0].count,
        activeBorrows: activeBorrowsRes.rows[0].count,
      },
      financial: {
        totalRevenue: Number(paymentsAggRes.rows[0].total || 0),
        transactions: paymentsAggRes.rows[0].count,
      },
      startDate,
      endDate,
    };
  }

  /**
   * Export report data
   */
  async exportReport(type, format = 'json', options = {}) {
    let data;

    switch (type) {
      case 'weekly':
        data = await this.getWeeklyReport(options.reportType || 'users');
        break;
      case 'monthly': {
        const now = new Date();
        data = await this.getMonthlySummaryReport(now.getFullYear(), now.getMonth() + 1);
        break;
      }
      case 'custom':
        if (!options.collection || !options.startDate || !options.endDate) {
          throw new Error('Collection, startDate, and endDate are required for custom reports');
        }
        data = await this.getReportByDateRange(
          options.collection,
          options.startDate,
          options.endDate
        );
        break;
      default:
        throw new Error('Invalid export type');
    }

    if (format === 'json') {
      return { format: 'json', type, generatedAt: new Date(), data };
    }
    if (format === 'csv') {
      return { format: 'csv', type, generatedAt: new Date(), data: JSON.stringify(data) };
    }

    throw new Error(`Format '${format}' not supported`);
  }
}

export function initReportModel(db) {
  return new ReportModel(db);
}

export const getWeeklyReport = async (type) => {
  const db = await connectDB();
  const model = new ReportModel(db);
  return await model.getWeeklyReport(type);
};

export default ReportModel;
