// models/paymentModel.js
import { v4 as uuidv4 } from 'uuid';
import { isValidUUID, mapBorrow, mapPayment } from '../utils/mappers.js';

export class PaymentModel {
  constructor(db) {
    this.db = db;
  }

  calculateFine(dueDate) {
    const now = new Date();
    const due = new Date(dueDate);
    const msDiff = now - due;
    const daysLate = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
    return daysLate * 10;
  }

  async getFine(userId, username) {
    if (!userId || !username) throw new Error('userId & username required');
    const res = await this.db.query(
      `SELECT * FROM borrows WHERE user_id = $1 AND username = $2 AND returned_at IS NULL LIMIT 1`,
      [userId, username]
    );
    const borrow = res.rows[0];
    if (!borrow) return { fine: 0, borrowId: null, borrow: null };

    return {
      fine: this.calculateFine(borrow.due_date),
      borrowId: borrow._id,
      borrow: {
        bookId: borrow.book_id,
        bookName: borrow.book_name,
        bookTitle: borrow.book_title,
        dueDate: borrow.due_date,
        borrowedAt: borrow.borrowed_at,
      },
    };
  }

  async initPayment(userId, username, amount, borrowId, method = 'chapa') {
    if (!amount || amount <= 0 || !borrowId) throw new Error('Invalid request parameters');
    if (!isValidUUID(borrowId)) throw new Error('Invalid borrowId format');

    const tx_ref = `fine-${uuidv4()}`;
    const res = await this.db.query(
      `INSERT INTO payments (user_id, username, amount, borrow_id, tx_ref, method, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW(), NOW())
       RETURNING *`,
      [userId, username, Number(amount), borrowId, tx_ref, method]
    );
    return mapPayment(res.rows[0]);
  }

  async verifyPayment(tx_ref, status) {
    if (!tx_ref) throw new Error('tx_ref missing');

    const paymentStatus = status === 'success' ? 'completed' : 'failed';
    const paymentRes = await this.db.query(
      `UPDATE payments SET status = $1, updated_at = NOW() WHERE tx_ref = $2 RETURNING *`,
      [paymentStatus, tx_ref]
    );
    const paymentRow = paymentRes.rows[0];
    if (!paymentRow) throw new Error('Payment not found');

    const result = {
      payment: mapPayment(paymentRow),
      borrowUpdated: false,
      bookUpdated: false,
    };

    if (status === 'success' && paymentRow.borrow_id) {
      const borrowRes = await this.db.query(
        `UPDATE borrows
         SET fine = 0, returned_at = NOW(), status = 'returned', updated_at = NOW()
         WHERE _id = $1
         RETURNING *`,
        [paymentRow.borrow_id]
      );
      if (borrowRes.rowCount > 0) {
        result.borrowUpdated = true;
        const bookId = borrowRes.rows[0].book_id;
        if (bookId) {
          const bookRes = await this.db.query(
            'UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1',
            [bookId]
          );
          result.bookUpdated = bookRes.rowCount > 0;
        }
      }
    }

    return result;
  }

  async initTelebirrPayment(userId, username, amount, borrowId, mobile) {
    if (!amount || amount <= 0 || !borrowId || !mobile) throw new Error('All fields required');
    if (!mobile.match(/^09\d{8}$/)) throw new Error('Invalid mobile (09.......)');
    if (!isValidUUID(borrowId)) throw new Error('Invalid borrowId format');

    const tx_ref = `telebirr-${uuidv4()}`;

    const borrowRes = await this.db.query(
      `UPDATE borrows
       SET fine = 0, returned_at = NOW(), status = 'returned', updated_at = NOW()
       WHERE _id = $1 AND user_id = $2
       RETURNING *`,
      [borrowId, userId]
    );
    if (borrowRes.rowCount === 0) throw new Error('Borrow record not found');
    const borrowRow = borrowRes.rows[0];

    const paymentRes = await this.db.query(
      `INSERT INTO payments (user_id, username, amount, borrow_id, mobile, tx_ref, method, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'telebirr', 'completed', NOW(), NOW())
       RETURNING *`,
      [userId, username, Number(amount), borrowId, mobile, tx_ref]
    );

    const bookRes = borrowRow.book_id
      ? await this.db.query('UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1', [borrowRow.book_id])
      : { rowCount: 0 };

    return {
      success: true,
      payment: mapPayment(paymentRes.rows[0]),
      borrow: mapBorrow(borrowRow),
      bookUpdated: bookRes.rowCount > 0,
      tx_ref,
    };
  }

  async getById(paymentId) {
    if (!isValidUUID(paymentId)) return null;
    const res = await this.db.query('SELECT * FROM payments WHERE _id = $1 LIMIT 1', [paymentId]);
    return mapPayment(res.rows[0]);
  }

  async getByTxRef(tx_ref) {
    const res = await this.db.query('SELECT * FROM payments WHERE tx_ref = $1 LIMIT 1', [tx_ref]);
    return mapPayment(res.rows[0]);
  }

  async getUserPayments(userId, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM payments WHERE user_id = $1', [userId]);
    const total = countRes.rows[0].total;
    const listRes = await this.db.query(
      'SELECT * FROM payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset]
    );
    return {
      payments: listRes.rows.map(mapPayment),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getAllPayments({ page = 1, limit = 10, search = '', status, method, startDate, endDate }) {
    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      conditions.push(`(COALESCE(user_id, '') ILIKE $${i} OR username ILIKE $${i} OR tx_ref ILIKE $${i} OR COALESCE(mobile, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (method) {
      params.push(method);
      conditions.push(`method = $${params.length}`);
    }
    if (startDate) {
      params.push(new Date(startDate));
      conditions.push(`created_at >= $${params.length}`);
    }
    if (endDate) {
      params.push(new Date(endDate));
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM payments ${where}`, params);
    const total = countRes.rows[0].total;
    const listRes = await this.db.query(
      `SELECT * FROM payments ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      payments: listRes.rows.map(mapPayment),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getStatistics() {
    const [totalRes, amountRes, byStatusRes, byMethodRes, dailyRes, recentRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM payments'),
      this.db.query('SELECT COALESCE(SUM(amount), 0)::float AS total FROM payments'),
      this.db.query(
        `SELECT status AS _id, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float AS "totalAmount"
         FROM payments GROUP BY status ORDER BY count DESC`
      ),
      this.db.query(
        `SELECT method AS _id, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float AS "totalAmount"
         FROM payments GROUP BY method ORDER BY count DESC`
      ),
      this.db.query(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS _id,
                COUNT(*)::int AS count,
                COALESCE(SUM(amount), 0)::float AS "totalAmount"
         FROM payments GROUP BY _id ORDER BY _id DESC LIMIT 7`
      ),
      this.db.query('SELECT * FROM payments ORDER BY created_at DESC LIMIT 5'),
    ]);

    return {
      totalPayments: totalRes.rows[0].count,
      totalAmount: Number(amountRes.rows[0].total || 0),
      byStatus: byStatusRes.rows,
      byMethod: byMethodRes.rows,
      dailyStats: dailyRes.rows,
      recentPayments: recentRes.rows.map(mapPayment),
      lastUpdated: new Date(),
    };
  }

  async updatePaymentStatus(paymentId, status, notes = '') {
    if (!isValidUUID(paymentId)) return { success: false, error: 'Invalid payment ID' };
    const res = await this.db.query(
      'UPDATE payments SET status = $1, notes = $2, updated_at = NOW() WHERE _id = $3',
      [status, notes, paymentId]
    );
    return { success: res.rowCount > 0, modifiedCount: res.rowCount, matchedCount: res.rowCount };
  }

  async getPaymentsByBorrowId(borrowId) {
    if (!isValidUUID(borrowId)) return [];
    const res = await this.db.query(
      'SELECT * FROM payments WHERE borrow_id = $1 ORDER BY created_at DESC',
      [borrowId]
    );
    return res.rows.map(mapPayment);
  }

  async hasPaymentForBorrow(borrowId) {
    if (!isValidUUID(borrowId)) return false;
    const res = await this.db.query(
      `SELECT 1 FROM payments WHERE borrow_id = $1 AND status = 'completed' LIMIT 1`,
      [borrowId]
    );
    return res.rowCount > 0;
  }

  async getSuccessfulPayments(page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM payments WHERE status = 'completed'`);
    const listRes = await this.db.query(
      `SELECT * FROM payments WHERE status = 'completed' ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return { payments: listRes.rows.map(mapPayment), total: countRes.rows[0].total, page, limit };
  }

  async deletePayment(paymentId) {
    if (!isValidUUID(paymentId)) return { success: false, error: 'Invalid payment ID' };
    const res = await this.db.query('DELETE FROM payments WHERE _id = $1', [paymentId]);
    return { success: res.rowCount > 0, deletedCount: res.rowCount };
  }

  async searchPayments(searchTerm, filters = {}, page = 1, limit = 10) {
    const conditions = [];
    const params = [];

    if (searchTerm) {
      params.push(`%${searchTerm}%`);
      const i = params.length;
      conditions.push(`(COALESCE(user_id, '') ILIKE $${i} OR username ILIKE $${i} OR tx_ref ILIKE $${i} OR COALESCE(mobile, '') ILIKE $${i})`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filters.method) {
      params.push(filters.method);
      conditions.push(`method = $${params.length}`);
    }
    if (filters.minAmount !== undefined) {
      params.push(Number(filters.minAmount));
      conditions.push(`amount >= $${params.length}`);
    }
    if (filters.maxAmount !== undefined) {
      params.push(Number(filters.maxAmount));
      conditions.push(`amount <= $${params.length}`);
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
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM payments ${where}`, params);
    const listRes = await this.db.query(
      `SELECT * FROM payments ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      payments: listRes.rows.map(mapPayment),
      total: countRes.rows[0].total,
      page,
      limit,
      filters,
    };
  }

  async getRevenueByPeriod(startDate, endDate) {
    const res = await this.db.query(
      `SELECT * FROM payments
       WHERE status = 'completed' AND created_at >= $1 AND created_at <= $2
       ORDER BY created_at DESC`,
      [new Date(startDate), new Date(endDate)]
    );
    const payments = res.rows.map(mapPayment);
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    return {
      period: { startDate, endDate },
      totalAmount,
      count: payments.length,
      payments,
    };
  }
}

export function initPaymentModel(db) {
  return new PaymentModel(db);
}

export default PaymentModel;
