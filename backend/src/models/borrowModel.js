// models/borrowModel.js
import { isValidUUID, mapBorrow } from '../utils/mappers.js';

export class BorrowModel {
  constructor(db) {
    this.db = db;
  }

  calculateFine(dueDate, userType = 'student') {
    const now = new Date();
    const due = new Date(dueDate);
    const msDiff = now - due;
    if (msDiff <= 0) return 0;

    const daysLate = Math.ceil(msDiff / (1000 * 60 * 60 * 24));
    if (userType === 'teacher') return Math.max(0, daysLate - 2) * 10;
    if (userType === 'student') return Math.max(0, daysLate - 1) * 10;
    return daysLate * 10;
  }

  async findById(id) {
    if (!isValidUUID(id)) return null;
    const res = await this.db.query('SELECT * FROM borrows WHERE _id = $1 LIMIT 1', [id]);
    return mapBorrow(res.rows[0]);
  }

  async findPendingById(borrowId) {
    if (!isValidUUID(borrowId)) return null;
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE _id = $1 AND status = 'pending' LIMIT 1`,
      [borrowId]
    );
    return mapBorrow(res.rows[0]);
  }

  async findActiveBorrow(userId) {
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND status = 'borrowed' AND returned_at IS NULL LIMIT 1`,
      [userId]
    );
    return mapBorrow(res.rows[0]);
  }

  async findByUserAndBook(userId, bookId, status = 'borrowed') {
    const res = await this.db.query(
      'SELECT * FROM borrows WHERE user_id = $1 AND book_id = $2 AND status = $3 AND returned_at IS NULL LIMIT 1',
      [userId, bookId, status]
    );
    return mapBorrow(res.rows[0]);
  }

  async hasActiveBorrow(userId) {
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND status IN ('pending', 'approved', 'borrowed') AND returned_at IS NULL LIMIT 1`,
      [userId]
    );
    return mapBorrow(res.rows[0]);
  }

  async findRecentRejected(userId, bookId, hoursLimit = 24) {
    const timeLimit = new Date();
    timeLimit.setHours(timeLimit.getHours() - hoursLimit);
    const res = await this.db.query(
      `SELECT * FROM borrows
       WHERE user_id = $1 AND book_id = $2 AND status = 'rejected' AND approved_at >= $3
       ORDER BY approved_at DESC LIMIT 1`,
      [userId, bookId, timeLimit]
    );
    return mapBorrow(res.rows[0]);
  }

  async createRequest(borrowData) {
    const res = await this.db.query(
      `INSERT INTO borrows (
         user_id, username, book_id, book_name, book_title, user_type,
         requested_at, due_date, status, borrowed_at, returned_at, fine,
         approved_by, approved_at, rejection_reason, requested_by, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, 'pending', NULL, NULL, 0, NULL, NULL, NULL, $8, NOW(), NOW())
       RETURNING *`,
      [
        borrowData.userId,
        borrowData.username,
        borrowData.bookId,
        borrowData.bookName,
        borrowData.bookTitle,
        borrowData.userType || 'student',
        new Date(borrowData.dueDate),
        borrowData.requestedBy || borrowData.userId,
      ]
    );
    return mapBorrow(res.rows[0]);
  }

  async createDirectBorrow(borrowData, approvedById) {
    const res = await this.db.query(
      `INSERT INTO borrows (
         user_id, username, book_id, book_name, book_title, user_type,
         borrowed_at, due_date, returned_at, fine, status,
         approved_by, approved_at, requested_by, requested_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, NULL, 0, 'borrowed', $8, NOW(), $8, NOW(), NOW(), NOW())
       RETURNING *`,
      [
        borrowData.userId,
        borrowData.username,
        borrowData.bookId,
        borrowData.bookName,
        borrowData.bookTitle,
        borrowData.userType || 'student',
        new Date(borrowData.dueDate),
        approvedById,
      ]
    );
    return mapBorrow(res.rows[0]);
  }

  async approveRequest(borrowId, approvedById) {
    if (!isValidUUID(borrowId)) return { matchedCount: 0, modifiedCount: 0, success: false };
    const res = await this.db.query(
      `UPDATE borrows SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE _id = $2`,
      [approvedById, borrowId]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async confirmBorrow(borrowId, userId) {
    if (!isValidUUID(borrowId)) return { success: false, error: 'Approved request not found' };
    const res = await this.db.query(
      `UPDATE borrows
       SET status = 'borrowed', borrowed_at = NOW(), updated_at = NOW()
       WHERE _id = $1 AND user_id = $2 AND status = 'approved'
       RETURNING *`,
      [borrowId, userId]
    );
    if (res.rowCount === 0) return { success: false, error: 'Approved request not found' };
    return { success: true, borrow: mapBorrow(res.rows[0]) };
  }

  async rejectRequest(borrowId, approvedById, reason = 'Request rejected') {
    if (!isValidUUID(borrowId)) return { matchedCount: 0, modifiedCount: 0, success: false };
    const res = await this.db.query(
      `UPDATE borrows
       SET status = 'rejected', approved_by = $1, approved_at = NOW(), rejection_reason = $2, updated_at = NOW()
       WHERE _id = $3`,
      [approvedById, reason, borrowId]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async returnBook(userId, bookId) {
    const findRes = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND book_id = $2 AND status = 'borrowed' AND returned_at IS NULL LIMIT 1`,
      [userId, bookId]
    );
    const borrow = findRes.rows[0];
    if (!borrow) return null;

    const fine = this.calculateFine(borrow.due_date, borrow.user_type);
    const now = new Date();
    const updateRes = await this.db.query(
      `UPDATE borrows SET returned_at = $1, fine = $2, status = 'returned', updated_at = NOW() WHERE _id = $3`,
      [now, fine, borrow._id]
    );
    return {
      success: updateRes.rowCount > 0,
      fine,
      borrow: mapBorrow(borrow),
      daysLate: Math.ceil((now - new Date(borrow.due_date)) / (1000 * 60 * 60 * 24)),
      gracePeriod: borrow.user_type === 'teacher' ? 2 : 1,
    };
  }

  async deleteBorrow(id) {
    if (!isValidUUID(id)) return { success: false, error: 'Invalid borrow ID format' };
    const findRes = await this.db.query('SELECT * FROM borrows WHERE _id = $1 LIMIT 1', [id]);
    const borrow = findRes.rows[0];
    if (!borrow) return { success: false, error: 'Borrow record not found' };

    const delRes = await this.db.query('DELETE FROM borrows WHERE _id = $1', [id]);
    return {
      success: delRes.rowCount > 0,
      returnedCopy: borrow.status === 'borrowed' && !borrow.returned_at,
      borrow: mapBorrow(borrow),
    };
  }

  async getAll({ page = 1, limit = 10, search = '', status, userType }) {
    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      conditions.push(`(COALESCE(user_id, '') ILIKE $${i} OR username ILIKE $${i} OR COALESCE(book_id, '') ILIKE $${i} OR book_name ILIKE $${i} OR book_title ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (userType) {
      params.push(userType);
      conditions.push(`user_type = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (+page - 1) * +limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM borrows ${where}`, params);
    const total = countRes.rows[0].total;

    const listRes = await this.db.query(
      `SELECT * FROM borrows ${where}
       ORDER BY requested_at DESC NULLS LAST, borrowed_at DESC NULLS LAST
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );

    const enriched = listRes.rows.map((r) => {
      const b = mapBorrow(r);
      return {
        ...b,
        fine: b.status === 'borrowed' ? this.calculateFine(b.dueDate, b.userType) : (b.fine || 0),
      };
    });

    return {
      borrows: enriched,
      total,
      page: +page,
      limit: +limit,
      totalPages: Math.ceil(total / +limit),
    };
  }

  async getUserActiveBorrow(userId, username) {
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND username = $2 AND status = 'borrowed' AND returned_at IS NULL LIMIT 1`,
      [userId, username]
    );
    return mapBorrow(res.rows[0]);
  }

  async getUserPendingRequest(userId, username) {
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND username = $2 AND status IN ('pending', 'approved') AND returned_at IS NULL LIMIT 1`,
      [userId, username]
    );
    return mapBorrow(res.rows[0]);
  }

  async getUserRequests(userId) {
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND status IN ('pending', 'approved', 'rejected') ORDER BY requested_at DESC NULLS LAST`,
      [userId]
    );
    return res.rows.map(mapBorrow);
  }

  async getUserHistory(userId, limit = 10) {
    const res = await this.db.query(
      'SELECT * FROM borrows WHERE user_id = $1 ORDER BY borrowed_at DESC NULLS LAST LIMIT $2',
      [userId, limit]
    );
    return res.rows.map(mapBorrow);
  }

  async getStatistics() {
    const [
      totalRes,
      activeRes,
      pendingRes,
      approvedRes,
      returnedRes,
      finesRes,
      byUserTypeRes,
      byStatusRes,
    ] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM borrows'),
      this.db.query(`SELECT COUNT(*)::int AS count FROM borrows WHERE status = 'borrowed' AND returned_at IS NULL`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM borrows WHERE status = 'pending'`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM borrows WHERE status = 'approved'`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM borrows WHERE status = 'returned'`),
      this.db.query('SELECT COALESCE(SUM(fine), 0)::float AS total FROM borrows WHERE fine > 0'),
      this.db.query('SELECT user_type AS _id, COUNT(*)::int AS count FROM borrows GROUP BY user_type ORDER BY count DESC'),
      this.db.query('SELECT status AS _id, COUNT(*)::int AS count FROM borrows GROUP BY status ORDER BY count DESC'),
    ]);

    return {
      totalBorrows: totalRes.rows[0].count,
      activeBorrows: activeRes.rows[0].count,
      pendingRequests: pendingRes.rows[0].count,
      approvedRequests: approvedRes.rows[0].count,
      returnedBooks: returnedRes.rows[0].count,
      totalFines: Number(finesRes.rows[0].total || 0),
      byUserType: byUserTypeRes.rows,
      byStatus: byStatusRes.rows,
      lastUpdated: new Date(),
    };
  }

  async getOverdueBorrows() {
    const now = new Date();
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE status = 'borrowed' AND returned_at IS NULL AND due_date < $1`,
      [now]
    );
    return res.rows.map((r) => {
      const b = mapBorrow(r);
      return {
        ...b,
        fine: this.calculateFine(b.dueDate, b.userType),
        daysOverdue: Math.ceil((now - new Date(b.dueDate)) / (1000 * 60 * 60 * 24)),
      };
    });
  }

  async getBorrowsByDateRange(startDate, endDate, page = 1, limit = 10) {
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query(
      'SELECT COUNT(*)::int AS total FROM borrows WHERE borrowed_at >= $1 AND borrowed_at <= $2',
      [new Date(startDate), new Date(endDate)]
    );
    const listRes = await this.db.query(
      'SELECT * FROM borrows WHERE borrowed_at >= $1 AND borrowed_at <= $2 ORDER BY borrowed_at DESC LIMIT $3 OFFSET $4',
      [new Date(startDate), new Date(endDate), +limit, offset]
    );
    return {
      borrows: listRes.rows.map(mapBorrow),
      total: countRes.rows[0].total,
      page: +page,
      limit: +limit,
    };
  }

  async getTopBorrowers(limit = 10) {
    const res = await this.db.query(
      `SELECT user_id, username, COUNT(*)::int AS "totalBorrows", COALESCE(SUM(fine), 0)::float AS "totalFines"
       FROM borrows
       GROUP BY user_id, username
       ORDER BY "totalBorrows" DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows.map((r) => ({
      _id: { userId: r.user_id, username: r.username },
      totalBorrows: r.totalBorrows,
      totalFines: Number(r.totalFines || 0),
    }));
  }

  getFinePolicy(userType) {
    return {
      userType: userType || 'student',
      gracePeriod: userType === 'teacher' ? 2 : 1,
      finePerDay: 10,
      description:
        userType === 'teacher'
          ? '2 days grace period, then 10 ETB per day'
          : '1 day grace period, then 10 ETB per day',
    };
  }
}

export function initBorrowModel(db) {
  return new BorrowModel(db);
}

export default BorrowModel;
