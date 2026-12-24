// models/dashboardModel.js
import { getCurrentISOWeek } from '../utils/mappers.js';

const ALLOWED_TABLES = new Set([
  'users',
  'books',
  'borrows',
  'news',
  'reports',
  'payments',
  'comments',
  'profiles',
  'translations',
  'telegram_links',
  'telegram_analytics',
]);

function assertValidTable(name) {
  if (!ALLOWED_TABLES.has(name)) {
    throw new Error(`Invalid table name: ${name}`);
  }
  return name;
}

function assertValidIdentifier(name) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Invalid column identifier: ${name}`);
  }
  return name;
}

const COLUMN_ALIASES = {
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  borrowedAt: 'borrowed_at',
  returnedAt: 'returned_at',
  requestedAt: 'requested_at',
  dueDate: 'due_date',
  userId: 'user_id',
  bookId: 'book_id',
  userType: 'user_type',
  addedBy: 'added_by',
  readByAdmin: 'read_by_admin',
};

function toCol(field) {
  return COLUMN_ALIASES[field] || assertValidIdentifier(field);
}

export class DashboardModel {
  constructor(db) {
    this.db = db;
  }

  getCurrentWeek() {
    return getCurrentISOWeek();
  }

  calculateFine(dueDate) {
    const now = new Date();
    const due = new Date(dueDate);
    const msDiff = now - due;
    const daysLate = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
    return daysLate * 10;
  }

  async getTotalBooks() {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM books');
    return res.rows[0].count;
  }

  async getUserCountsByStatus() {
    const [activeRes, deactiveRes, totalRes] = await Promise.all([
      this.db.query(`SELECT COUNT(*)::int AS count FROM users WHERE status = 'active'`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM users WHERE status = 'deactive'`),
      this.db.query('SELECT COUNT(*)::int AS count FROM users'),
    ]);
    return {
      totalUsers: totalRes.rows[0].count,
      activeUsers: activeRes.rows[0].count,
      deactiveUsers: deactiveRes.rows[0].count,
    };
  }

  async getTotalPosts() {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM news');
    return res.rows[0].count;
  }

  async getTotalReports() {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM reports');
    return res.rows[0].count;
  }

  async getUserGrowth(sixWeeksAgo) {
    const res = await this.db.query(
      `SELECT EXTRACT(WEEK FROM created_at AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
       FROM users WHERE created_at >= $1 GROUP BY _id ORDER BY _id ASC`,
      [sixWeeksAgo]
    );
    return res.rows;
  }

  async getPostActivity(fourWeeksAgo) {
    const res = await this.db.query(
      `SELECT EXTRACT(WEEK FROM created_at AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
       FROM news WHERE created_at >= $1 GROUP BY _id ORDER BY _id ASC`,
      [fourWeeksAgo]
    );
    return res.rows;
  }

  async getRecentUsers(limit = 5) {
    const res = await this.db.query(
      `SELECT name, username, created_at AS "createdAt"
       FROM users WHERE role <> 'admin' ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows;
  }

  async getBorrowCounts() {
    const [borrowedRes, returnedRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at IS NULL'),
      this.db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at IS NOT NULL'),
    ]);
    return {
      borrowedBooks: borrowedRes.rows[0].count,
      returnedBooks: returnedRes.rows[0].count,
    };
  }

  async getTotalFinesPaid() {
    const res = await this.db.query(
      `SELECT COALESCE(SUM(fine), 0)::float AS total FROM borrows WHERE returned_at IS NOT NULL AND fine > 0`
    );
    return Number(res.rows[0].total || 0);
  }

  async getReturnsByDay(sevenDaysAgo) {
    const res = await this.db.query(
      `SELECT EXTRACT(DOW FROM returned_at)::int AS _id, COUNT(*)::int AS count
       FROM borrows WHERE returned_at IS NOT NULL AND returned_at >= $1
       GROUP BY _id ORDER BY _id ASC`,
      [sevenDaysAgo]
    );
    return res.rows;
  }

  async getBooksAddedPerDay(sevenDaysAgo) {
    const res = await this.db.query(
      `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id, COUNT(*)::int AS count
       FROM books WHERE created_at >= $1 GROUP BY _id ORDER BY _id ASC`,
      [sevenDaysAgo]
    );
    return res.rows;
  }

  async getBorrowTrend(fourWeeksAgo) {
    const res = await this.db.query(
      `SELECT EXTRACT(WEEK FROM borrowed_at AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
       FROM borrows WHERE borrowed_at IS NOT NULL AND borrowed_at >= $1
       GROUP BY _id ORDER BY _id ASC`,
      [fourWeeksAgo]
    );
    return res.rows;
  }

  async getRecentLibraryActivity(limit = 5) {
    const res = await this.db.query(
      `SELECT user_id AS "userId", book_id AS "bookId", borrowed_at AS "borrowedAt",
              returned_at AS "returnedAt", fine::float AS fine
       FROM borrows ORDER BY borrowed_at DESC NULLS LAST LIMIT $1`,
      [limit]
    );
    return res.rows;
  }

  async getUserDetails(userId) {
    const res = await this.db.query('SELECT name FROM users WHERE id = $1 LIMIT 1', [userId]);
    return res.rows[0] || null;
  }

  async getBookDetails(bookId) {
    const res = await this.db.query('SELECT title FROM books WHERE id = $1 LIMIT 1', [bookId]);
    return res.rows[0] || null;
  }

  async getTeacherAddedBooksCount(teacherId) {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM books WHERE added_by = $1', [teacherId]);
    return res.rows[0].count;
  }

  async getTeacherBorrowCounts(teacherId) {
    const [borrowedRes, returnedRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1 AND returned_at IS NULL', [teacherId]),
      this.db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1 AND returned_at IS NOT NULL', [teacherId]),
    ]);
    return {
      borrowedBooks: borrowedRes.rows[0].count,
      returnedBooks: returnedRes.rows[0].count,
    };
  }

  async getTeacherBooksAddedPerDay(teacherId, sevenDaysAgo) {
    const res = await this.db.query(
      `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id, COUNT(*)::int AS count
       FROM books WHERE added_by = $1 AND created_at >= $2
       GROUP BY _id ORDER BY _id ASC`,
      [teacherId, sevenDaysAgo]
    );
    return res.rows;
  }

  async getTeacherBorrowTrend(teacherId, fourWeeksAgo) {
    const res = await this.db.query(
      `SELECT EXTRACT(WEEK FROM borrowed_at AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
       FROM borrows WHERE user_id = $1 AND borrowed_at IS NOT NULL AND borrowed_at >= $2
       GROUP BY _id ORDER BY _id ASC`,
      [teacherId, fourWeeksAgo]
    );
    return res.rows;
  }

  async getTeacherRecentAddedBooks(teacherId, limit = 10) {
    const res = await this.db.query(
      'SELECT title, created_at AS "createdAt" FROM books WHERE added_by = $1 ORDER BY created_at DESC LIMIT $2',
      [teacherId, limit]
    );
    return res.rows;
  }

  async getTeacherRecentBorrows(teacherId, limit = 10) {
    const res = await this.db.query(
      `SELECT book_id AS "bookId", borrowed_at AS "borrowedAt", returned_at AS "returnedAt"
       FROM borrows WHERE user_id = $1 ORDER BY borrowed_at DESC NULLS LAST LIMIT $2`,
      [teacherId, limit]
    );
    return res.rows;
  }

  async getBooksByIds(bookIds) {
    if (!bookIds || bookIds.length === 0) return [];
    const res = await this.db.query(
      'SELECT id, title FROM books WHERE id = ANY($1::text[])',
      [bookIds]
    );
    return res.rows;
  }

  async getStudentTotalBorrowed(studentId) {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1', [studentId]);
    return res.rows[0].count;
  }

  async getStudentCurrentBorrows(studentId) {
    const res = await this.db.query(
      'SELECT * FROM borrows WHERE user_id = $1 AND returned_at IS NULL ORDER BY borrowed_at DESC NULLS LAST',
      [studentId]
    );
    return res.rows;
  }

  async getStudentBorrowHistory(studentId, limit = 10) {
    const res = await this.db.query(
      'SELECT * FROM borrows WHERE user_id = $1 ORDER BY borrowed_at DESC NULLS LAST LIMIT $2',
      [studentId, limit]
    );
    return res.rows;
  }

  async getAllCollectionsCount() {
    const tables = ['users', 'books', 'borrows', 'news', 'reports', 'payments', 'comments'];
    const counts = {};
    for (const table of tables) {
      try {
        const res = await this.db.query(`SELECT COUNT(*)::int AS count FROM ${table}`);
        counts[table] = res.rows[0].count;
      } catch {
        counts[table] = 0;
      }
    }
    return counts;
  }

  async getDailyActivity(collectionName, dateField, days = 7) {
    const table = assertValidTable(collectionName);
    const col = toCol(dateField);
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    const res = await this.db.query(
      `SELECT TO_CHAR(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id, COUNT(*)::int AS count
       FROM ${table} WHERE ${col} >= $1 GROUP BY _id ORDER BY _id ASC`,
      [daysAgo]
    );
    return res.rows;
  }

  async getWeeklyActivity(collectionName, dateField, weeks = 4) {
    const table = assertValidTable(collectionName);
    const col = toCol(dateField);
    const weeksAgo = new Date();
    weeksAgo.setDate(weeksAgo.getDate() - weeks * 7);
    const res = await this.db.query(
      `SELECT EXTRACT(WEEK FROM ${col} AT TIME ZONE 'UTC')::int AS _id, COUNT(*)::int AS count
       FROM ${table} WHERE ${col} >= $1 GROUP BY _id ORDER BY _id ASC`,
      [weeksAgo]
    );
    return res.rows;
  }

  async getTopItems(collectionName, sortField, limit = 10) {
    const table = assertValidTable(collectionName);
    const col = toCol(sortField);
    const res = await this.db.query(
      `SELECT * FROM ${table} ORDER BY ${col} DESC NULLS LAST LIMIT $1`,
      [limit]
    );
    return res.rows;
  }

  async getCountsByField(collectionName, fieldName) {
    const table = assertValidTable(collectionName);
    const col = toCol(fieldName);
    const res = await this.db.query(
      `SELECT ${col} AS _id, COUNT(*)::int AS count FROM ${table} GROUP BY _id ORDER BY count DESC`
    );
    return res.rows;
  }

  async getRecentWithRelations(mainCollection, _lookupCollections, limit = 10) {
    const table = assertValidTable(mainCollection);
    const res = await this.db.query(
      `SELECT * FROM ${table} ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows;
  }
}

export function initDashboardModel(db) {
  return new DashboardModel(db);
}

export default DashboardModel;
