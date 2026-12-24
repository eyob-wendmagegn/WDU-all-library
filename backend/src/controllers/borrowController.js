// src/controllers/borrowController.js
import Joi from 'joi';
import { connectDB } from '../config/db.js';
import { isValidUUID, mapBorrow } from '../utils/mappers.js';

/* --------------------------------------------------------------
   JOI Schemas
   -------------------------------------------------------------- */
const requestSchema = Joi.object({
  userId: Joi.string().required(),
  username: Joi.string().required(),
  bookId: Joi.string().required(),
  bookName: Joi.string().required(),
  dueDate: Joi.date().min('now').required(),
  userType: Joi.string().valid('student', 'teacher', 'librarian', 'admin').optional(),
});

const approvalSchema = Joi.object({
  borrowId: Joi.string().required(),
  action: Joi.string().valid('approve', 'reject').required(),
  reason: Joi.string().optional(),
});

const returnSchema = Joi.object({
  userId: Joi.string().required(),
  bookId: Joi.string().required(),
});

const librarianBorrowSchema = Joi.object({
  userId: Joi.string().required(),
  username: Joi.string().required(),
  bookId: Joi.string().required(),
  bookName: Joi.string().required(),
  dueDate: Joi.date().min('now').required(),
  userType: Joi.string().valid('student', 'teacher', 'librarian', 'admin').optional(),
});

/* --------------------------------------------------------------
   Helper – calculate fine based on user type
   -------------------------------------------------------------- */
const calculateFine = (dueDate, userType = 'student') => {
  const now = new Date();
  const due = new Date(dueDate);
  const msDiff = now - due;

  if (msDiff <= 0) return 0;

  const daysLate = Math.ceil(msDiff / (1000 * 60 * 60 * 24));

  // Teacher: 2 days grace period, then 10 ETB per day
  if (userType === 'teacher') {
    const daysAfterGrace = Math.max(0, daysLate - 2);
    return daysAfterGrace * 10;
  }

  // Student: 1 day grace period, then 10 ETB per day
  if (userType === 'student') {
    const daysAfterGrace = Math.max(0, daysLate - 1);
    return daysAfterGrace * 10;
  }

  // Other user types: immediate fine
  return daysLate * 10;
};

/* --------------------------------------------------------------
   REQUEST BOOK – create a pending request for librarian approval
   -------------------------------------------------------------- */
export const requestBook = async (req, res) => {
  const { error, value } = requestSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();

    const userRes = await db.query(
      'SELECT id, username, role FROM users WHERE id = $1 AND username = $2 LIMIT 1',
      [value.userId, value.username]
    );
    const user = userRes.rows[0];
    if (!user) return res.status(404).json({ message: 'Invalid user ID or username' });

    const bookRes = await db.query(
      'SELECT id, name, title, copies FROM books WHERE id = $1 AND name = $2 LIMIT 1',
      [value.bookId, value.bookName]
    );
    const book = bookRes.rows[0];
    if (!book) return res.status(404).json({ message: 'Invalid book ID or name' });

    // Check if user already has a pending, approved, or active borrow
    const existingActiveRes = await db.query(
      `SELECT status FROM borrows
       WHERE user_id = $1 AND status IN ('pending', 'approved', 'borrowed') AND returned_at IS NULL
       LIMIT 1`,
      [value.userId]
    );
    if (existingActiveRes.rowCount > 0) {
      return res.status(400).json({
        message: 'You already have an active request or borrowed book',
        existingStatus: existingActiveRes.rows[0].status,
      });
    }

    // Check if user has a rejected request for the same book within 24 hours
    const rejectedRes = await db.query(
      `SELECT approved_at FROM borrows
       WHERE user_id = $1 AND book_id = $2 AND status = 'rejected'
       ORDER BY approved_at DESC NULLS LAST
       LIMIT 1`,
      [value.userId, value.bookId]
    );

    if (rejectedRes.rowCount > 0 && rejectedRes.rows[0].approved_at) {
      const rejectionTime = new Date(rejectedRes.rows[0].approved_at);
      const now = new Date();
      const hoursSinceRejection = (now - rejectionTime) / (1000 * 60 * 60);

      if (hoursSinceRejection < 24) {
        const hoursLeft = Math.ceil(24 - hoursSinceRejection);
        return res.status(400).json({
          message: `Please wait ${hoursLeft} hours before requesting this book again`,
          canRequestAfter: new Date(rejectionTime.getTime() + 24 * 60 * 60 * 1000),
        });
      }
    }

    const insertRes = await db.query(
      `INSERT INTO borrows (
         user_id, username, book_id, book_name, book_title, user_type,
         requested_at, due_date, status, borrowed_at, returned_at, fine,
         approved_by, approved_at, rejection_reason, requested_by, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, 'pending', NULL, NULL, 0, NULL, NULL, NULL, $8, NOW(), NOW())
       RETURNING *`,
      [
        value.userId,
        value.username,
        value.bookId,
        value.bookName,
        book.title,
        user.role || 'student',
        new Date(value.dueDate),
        value.userId,
      ]
    );

    res.status(201).json({
      message: 'Book request submitted for librarian approval',
      request: mapBorrow(insertRes.rows[0]),
      availability: book.copies > 0 ? 'available' : 'none',
      userType: user.role,
      finePolicy: user.role === 'teacher' ? '2 days grace period' : '1 day grace period',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   APPROVE/REJECT REQUEST – librarian action
   -------------------------------------------------------------- */
export const approveRequest = async (req, res) => {
  const { error, value } = approvalSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();

    if (!isValidUUID(value.borrowId)) {
      return res.status(404).json({ message: 'Pending request not found' });
    }

    const borrowRes = await db.query(
      `SELECT * FROM borrows WHERE _id = $1 AND status = 'pending' LIMIT 1`,
      [value.borrowId]
    );
    const borrow = borrowRes.rows[0];
    if (!borrow) return res.status(404).json({ message: 'Pending request not found' });

    if (value.action === 'approve') {
      const bookRes = await db.query(
        'SELECT copies FROM books WHERE id = $1 LIMIT 1',
        [borrow.book_id]
      );
      const book = bookRes.rows[0];
      if (!book || book.copies <= 0) {
        return res.status(400).json({ message: 'No copies available' });
      }

      const existingBorrowRes = await db.query(
        `SELECT 1 FROM borrows
         WHERE user_id = $1 AND status IN ('approved', 'borrowed') AND returned_at IS NULL
         LIMIT 1`,
        [borrow.user_id]
      );
      if (existingBorrowRes.rowCount > 0) {
        return res.status(400).json({
          message: 'User already has a borrowed book or an approved request',
        });
      }

      await db.query(
        `UPDATE borrows
         SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW()
         WHERE _id = $2`,
        [req.user.id, borrow._id]
      );

      res.json({
        message: 'Request approved. Student must confirm borrowing to finalize.',
        status: 'approved',
        userType: borrow.user_type,
      });
    } else if (value.action === 'reject') {
      await db.query(
        `UPDATE borrows
         SET status = 'rejected',
             approved_by = $1,
             approved_at = NOW(),
             rejection_reason = $2,
             updated_at = NOW()
         WHERE _id = $3`,
        [req.user.id, value.reason || 'Request rejected', borrow._id]
      );

      res.json({
        message: 'Request rejected',
        status: 'rejected',
      });
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   CONFIRM BORROW – student/teacher action to finalize borrowing
   -------------------------------------------------------------- */
export const confirmBorrow = async (req, res) => {
  const { borrowId } = req.body;
  if (!borrowId) return res.status(400).json({ message: 'Borrow ID is required' });

  try {
    const db = await connectDB();

    if (!isValidUUID(borrowId)) {
      return res.status(404).json({ message: 'No approved request found for confirmation' });
    }

    const client = await db.connect();
    try {
      await client.query('BEGIN');

      const borrowRes = await client.query(
        `SELECT * FROM borrows
         WHERE _id = $1 AND user_id = $2 AND status = 'approved' AND returned_at IS NULL
         FOR UPDATE`,
        [borrowId, req.user.id]
      );
      const borrow = borrowRes.rows[0];

      if (!borrow) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'No approved request found for confirmation' });
      }

      const bookRes = await client.query(
        'SELECT copies FROM books WHERE id = $1 FOR UPDATE',
        [borrow.book_id]
      );
      const book = bookRes.rows[0];
      if (!book || book.copies <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'No copies available for confirmation' });
      }

      await client.query(
        `UPDATE borrows
         SET status = 'borrowed', borrowed_at = NOW(), updated_at = NOW()
         WHERE _id = $1`,
        [borrow._id]
      );

      await client.query(
        'UPDATE books SET copies = copies - 1, updated_at = NOW() WHERE id = $1',
        [borrow.book_id]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      message: 'Book confirmed and borrowed successfully',
      status: 'borrowed',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   LIBRARIAN BORROW – Direct borrow without approval
   -------------------------------------------------------------- */
export const librarianBorrowBook = async (req, res) => {
  const { error, value } = librarianBorrowSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();

    const userRes = await db.query(
      'SELECT id, username, role FROM users WHERE id = $1 AND username = $2 LIMIT 1',
      [value.userId, value.username]
    );
    const user = userRes.rows[0];
    if (!user) return res.status(404).json({ message: 'Invalid user ID or username' });

    const bookRes = await db.query(
      'SELECT id, name, title, copies FROM books WHERE id = $1 AND name = $2 LIMIT 1',
      [value.bookId, value.bookName]
    );
    const book = bookRes.rows[0];
    if (!book) return res.status(404).json({ message: 'Invalid book ID or name' });

    const existingRes = await db.query(
      `SELECT 1 FROM borrows
       WHERE user_id = $1 AND status = 'borrowed' AND returned_at IS NULL
       LIMIT 1`,
      [value.userId]
    );
    if (existingRes.rowCount > 0) {
      return res.status(400).json({ message: 'User already has a borrowed book' });
    }

    if (book.copies <= 0) {
      return res.status(400).json({ message: 'No copies available' });
    }

    const client = await db.connect();
    let insertedRow;
    try {
      await client.query('BEGIN');

      const insertRes = await client.query(
        `INSERT INTO borrows (
           user_id, username, book_id, book_name, book_title, user_type,
           borrowed_at, due_date, returned_at, fine, status,
           approved_by, approved_at, requested_by, requested_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, NULL, 0, 'borrowed', $8, NOW(), $9, NOW(), NOW(), NOW())
         RETURNING *`,
        [
          value.userId,
          value.username,
          value.bookId,
          value.bookName,
          book.title,
          user.role || 'student',
          new Date(value.dueDate),
          req.user.id,
          req.user.id,
        ]
      );
      insertedRow = insertRes.rows[0];

      await client.query(
        'UPDATE books SET copies = copies - 1, updated_at = NOW() WHERE id = $1',
        [value.bookId]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.status(201).json({
      message: 'Book borrowed successfully',
      borrow: mapBorrow(insertedRow),
      finePolicy: user.role === 'teacher' ? '2 days grace period' : '1 day grace period',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   RETURN – Return book and calculate fine based on user type
   -------------------------------------------------------------- */
export const returnBook = async (req, res) => {
  const { error, value } = returnSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();
    const client = await db.connect();

    let borrow;
    let fine;
    const now = new Date();

    try {
      await client.query('BEGIN');

      const borrowRes = await client.query(
        `SELECT * FROM borrows
         WHERE user_id = $1 AND book_id = $2 AND status = 'borrowed' AND returned_at IS NULL
         FOR UPDATE`,
        [value.userId, value.bookId]
      );
      borrow = borrowRes.rows[0];

      if (!borrow) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'No active borrow found' });
      }

      fine = calculateFine(borrow.due_date, borrow.user_type);

      await client.query(
        `UPDATE borrows
         SET returned_at = $1, fine = $2, status = 'returned', updated_at = NOW()
         WHERE _id = $3`,
        [now, fine, borrow._id]
      );

      await client.query(
        'UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1',
        [value.bookId]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      message: 'Returned successfully',
      fine,
      userType: borrow.user_type,
      daysLate: Math.ceil((now - new Date(borrow.due_date)) / (1000 * 60 * 60 * 24)),
      gracePeriod: borrow.user_type === 'teacher' ? 2 : 1,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   DELETE BORROW RECORD – Delete borrow record (admin/librarian only)
   -------------------------------------------------------------- */
export const deleteBorrow = async (req, res) => {
  try {
    const db = await connectDB();
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return res.status(400).json({ message: 'Invalid borrow ID format' });
    }

    const client = await db.connect();
    let returnedCopy = false;

    try {
      await client.query('BEGIN');

      const borrowRes = await client.query(
        'SELECT * FROM borrows WHERE _id = $1 FOR UPDATE',
        [id]
      );
      const borrow = borrowRes.rows[0];

      if (!borrow) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Borrow record not found' });
      }

      if (borrow.status === 'borrowed' && !borrow.returned_at) {
        returnedCopy = true;
        if (borrow.book_id) {
          await client.query(
            'UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1',
            [borrow.book_id]
          );
        }
      }

      const deleteRes = await client.query('DELETE FROM borrows WHERE _id = $1', [id]);
      if (deleteRes.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Borrow record not found' });
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      message: 'Borrow record deleted successfully',
      returnedCopy,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   GET ALL BORROWS – include live fine for active borrows
   -------------------------------------------------------------- */
export const getAllBorrows = async (req, res) => {
  try {
    const db = await connectDB();
    const { page = 1, limit = 10, search = '', status, userType } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(user_id, '') ILIKE $${idx} OR username ILIKE $${idx} OR COALESCE(book_id, '') ILIKE $${idx} OR book_name ILIKE $${idx} OR book_title ILIKE $${idx})`
      );
    }

    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (userType) {
      params.push(userType);
      conditions.push(`user_type = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = +page;
    const limitNum = +limit;
    const offset = (pageNum - 1) * limitNum;

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM borrows ${whereClause}`,
      params
    );
    const total = countRes.rows[0].total;

    const listParams = [...params, limitNum, offset];
    const borrowsRes = await db.query(
      `SELECT * FROM borrows ${whereClause}
       ORDER BY requested_at DESC NULLS LAST, borrowed_at DESC NULLS LAST
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    const enriched = borrowsRes.rows.map((row) => {
      const b = mapBorrow(row);
      return {
        ...b,
        fine: b.status === 'borrowed' ? calculateFine(b.dueDate, b.userType) : (b.fine || 0),
      };
    });

    res.json({
      borrows: enriched,
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   GET MY BORROW – Teacher/Student views active borrow
   -------------------------------------------------------------- */
export const getMyBorrow = async (req, res) => {
  try {
    const db = await connectDB();

    const userId = req.user.id;
    const username = req.user.username;

    if (!userId || !username) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const borrowRes = await db.query(
      `SELECT * FROM borrows
       WHERE user_id = $1 AND username = $2 AND status = 'borrowed' AND returned_at IS NULL
       LIMIT 1`,
      [userId, username]
    );
    const borrowRow = borrowRes.rows[0];

    if (!borrowRow) {
      const pendingRes = await db.query(
        `SELECT * FROM borrows
         WHERE user_id = $1 AND username = $2 AND status IN ('pending', 'approved') AND returned_at IS NULL
         LIMIT 1`,
        [userId, username]
      );
      const pendingRow = pendingRes.rows[0];

      if (pendingRow) {
        const pendingRequest = mapBorrow(pendingRow);
        return res.status(200).json({
          message:
            pendingRequest.status === 'approved'
              ? 'Your request is approved! Please confirm borrowing.'
              : 'Your request is pending approval',
          request: pendingRequest,
          status: pendingRequest.status,
          userType: req.user.role || 'teacher',
        });
      }

      return res.status(404).json({
        message: 'No active borrow or pending request found',
      });
    }

    const borrow = mapBorrow(borrowRow);
    const fine = calculateFine(borrow.dueDate, req.user.role || 'teacher');
    const enriched = { ...borrow, fine, userType: req.user.role || 'teacher' };

    res.json({
      borrow: enriched,
      status: 'borrowed',
      userType: req.user.role || 'teacher',
      finePolicy: req.user.role === 'teacher' ? '2 days grace period' : '1 day grace period',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   GET MY REQUESTS – User views all their requests
   -------------------------------------------------------------- */
export const getMyRequests = async (req, res) => {
  try {
    const db = await connectDB();

    const userId = req.user.id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const requestsRes = await db.query(
      `SELECT * FROM borrows
       WHERE user_id = $1 AND status IN ('pending', 'approved', 'rejected')
       ORDER BY requested_at DESC NULLS LAST`,
      [userId]
    );

    res.json({
      requests: requestsRes.rows.map(mapBorrow),
      userType: req.user.role || 'teacher',
      finePolicy: req.user.role === 'teacher' ? '2 days grace period' : '1 day grace period',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

/* --------------------------------------------------------------
   GET FINE POLICY – Get fine policy for authenticated user
   -------------------------------------------------------------- */
export const getFinePolicy = async (req, res) => {
  try {
    const policy = {
      userType: req.user.role || 'teacher',
      gracePeriod: req.user.role === 'teacher' ? 2 : 1,
      finePerDay: 10,
      description:
        req.user.role === 'teacher'
          ? '2 days grace period, then 10 ETB per day'
          : '1 day grace period, then 10 ETB per day',
    };

    res.json(policy);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};
