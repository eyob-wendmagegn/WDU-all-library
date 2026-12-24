// src/controllers/commentController.js
import { connectDB } from '../config/db.js';
import { mapComment } from '../utils/mappers.js';
import { v4 as uuidv4 } from 'uuid';

const generateId = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const r = uuidv4().slice(0, 8).toUpperCase();
  return `C-${d}-${r}`;
};

export const createComment = async (req, res) => {
  try {
    const { userId, username, comment } = req.body;
    if (!userId || !username || !comment) {
      return res.status(400).json({ message: 'All fields required' });
    }

    const db = await connectDB();

    const userRes = await db.query(
      'SELECT role FROM users WHERE id = $1 AND username = $2 LIMIT 1',
      [userId, username]
    );
    const user = userRes.rows[0];
    if (!user) return res.status(404).json({ message: 'User not found' });

    const insertRes = await db.query(
      `INSERT INTO comments (id, user_id, username, role, comment, read_by_admin, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, NOW(), NOW())
       RETURNING *`,
      [generateId(), userId, username, user.role, comment]
    );

    res.status(201).json({ message: 'Comment sent', comment: mapComment(insertRes.rows[0]) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllComments = async (req, res) => {
  try {
    const db = await connectDB();
    const page = +req.query.page || 1;
    const limit = +req.query.limit || 10;
    const search = req.query.search || '';
    const offset = (page - 1) * limit;

    const params = [];
    let whereClause = '';
    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE (COALESCE(user_id, '') ILIKE $1 OR username ILIKE $1 OR comment ILIKE $1)`;
    }

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM comments ${whereClause}`,
      params
    );
    const total = countRes.rows[0].total;

    const listParams = [...params, limit, offset];
    const commentsRes = await db.query(
      `SELECT * FROM comments ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      comments: commentsRes.rows.map(mapComment),
      total,
      page,
      limit,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const db = await connectDB();
    const countRes = await db.query(
      'SELECT COUNT(*)::int AS count FROM comments WHERE read_by_admin = FALSE'
    );
    res.json({ count: countRes.rows[0].count });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const markAllAsRead = async (req, res) => {
  try {
    const db = await connectDB();
    await db.query(
      'UPDATE comments SET read_by_admin = TRUE, updated_at = NOW() WHERE read_by_admin = FALSE'
    );
    res.json({ message: 'All comments marked as read' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};
