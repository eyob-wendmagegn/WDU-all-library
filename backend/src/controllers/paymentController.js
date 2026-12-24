// src/controllers/paymentController.js
import { connectDB } from '../config/db.js';
import { isValidUUID } from '../utils/mappers.js';
import { v4 as uuidv4 } from 'uuid';

const calculateFine = (dueDate) => {
  const now = new Date();
  const due = new Date(dueDate);
  const msDiff = now - due;
  const daysLate = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
  return daysLate * 10;
};

export const getFine = async (req, res) => {
  const { userId, username } = req.body;
  if (!userId || !username) return res.status(400).json({ message: 'userId & username required' });

  try {
    const db = await connectDB();
    const borrowRes = await db.query(
      `SELECT _id, due_date FROM borrows
       WHERE user_id = $1 AND username = $2 AND returned_at IS NULL
       LIMIT 1`,
      [userId, username]
    );
    const borrow = borrowRes.rows[0];
    if (!borrow) return res.status(404).json({ message: 'No active borrow' });

    const fine = calculateFine(borrow.due_date);
    res.json({ fine, borrowId: borrow._id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const initPayment = async (req, res) => {
  const { amount, borrowId } = req.body;
  if (!amount || amount <= 0 || !borrowId) {
    return res.status(400).json({ message: 'Invalid request' });
  }

  if (!isValidUUID(borrowId)) {
    return res.status(400).json({ message: 'Invalid borrowId format' });
  }

  const tx_ref = `fine-${uuidv4()}`;

  try {
    const db = await connectDB();

    await db.query(
      `INSERT INTO payments (user_id, username, amount, borrow_id, tx_ref, method, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'chapa', 'pending', NOW(), NOW())`,
      [req.user.id, req.user.username, Number(amount), borrowId, tx_ref]
    );

    res.json({ checkout_url: 'https://checkout.chapa.co/checkout/payment/fake-test-url', tx_ref });
  } catch (e) {
    console.error(e.response?.data || e);
    res.status(500).json({ message: 'Payment init failed' });
  }
};

export const verifyPayment = async (req, res) => {
  const { tx_ref, status } = req.body;
  if (!tx_ref) return res.status(400).json({ message: 'tx_ref missing' });

  try {
    const db = await connectDB();
    const client = await db.connect();

    try {
      await client.query('BEGIN');

      const paymentStatus = status === 'success' ? 'completed' : 'failed';
      const paymentRes = await client.query(
        `UPDATE payments
         SET status = $1, updated_at = NOW()
         WHERE tx_ref = $2
         RETURNING *`,
        [paymentStatus, tx_ref]
      );
      const payment = paymentRes.rows[0];

      if (!payment) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Payment not found' });
      }

      if (status === 'success' && payment.borrow_id) {
        const borrowRes = await client.query(
          `UPDATE borrows
           SET fine = 0, returned_at = NOW(), status = 'returned', updated_at = NOW()
           WHERE _id = $1
           RETURNING book_id`,
          [payment.borrow_id]
        );
        const borrow = borrowRes.rows[0];

        if (borrow?.book_id) {
          await client.query(
            'UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1',
            [borrow.book_id]
          );
        }
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({ message: 'Webhook processed' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const initTelebirrPayment = async (req, res) => {
  const { amount, borrowId, mobile } = req.body;

  if (!amount || amount <= 0 || !borrowId || !mobile) {
    return res.status(400).json({ message: 'All fields required' });
  }

  if (!mobile.match(/^09\d{8}$/)) {
    return res.status(400).json({ message: 'Invalid mobile (09.......)' });
  }

  if (!isValidUUID(borrowId)) {
    return res.status(404).json({ message: 'Borrow record not found' });
  }

  try {
    const db = await connectDB();
    const client = await db.connect();
    const tx_ref = `telebirr-${uuidv4()}`;

    try {
      await client.query('BEGIN');

      const borrowRes = await client.query(
        `UPDATE borrows
         SET fine = 0, returned_at = NOW(), status = 'returned', updated_at = NOW()
         WHERE _id = $1 AND user_id = $2
         RETURNING book_id`,
        [borrowId, req.user.id]
      );
      const borrow = borrowRes.rows[0];

      if (!borrow) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Borrow record not found' });
      }

      await client.query(
        `INSERT INTO payments (user_id, username, amount, borrow_id, mobile, tx_ref, method, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'telebirr', 'completed', NOW(), NOW())`,
        [req.user.id, req.user.username, Number(amount), borrowId, mobile, tx_ref]
      );

      if (borrow.book_id) {
        await client.query(
          'UPDATE books SET copies = copies + 1, updated_at = NOW() WHERE id = $1',
          [borrow.book_id]
        );
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      success: true,
      message: 'Fine paid via Telebirr – book returned!',
      tx_ref,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};
