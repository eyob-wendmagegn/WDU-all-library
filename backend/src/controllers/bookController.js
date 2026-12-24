// controllers/bookController.js
import { connectDB } from '../config/db.js';
import { mapBook } from '../utils/mappers.js';
import Joi from 'joi';

const bookSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  title: Joi.string().required(),
  category: Joi.string().required(),
  publisher: Joi.string().required(),
  isbn: Joi.string().required(),
  copies: Joi.number().integer().min(0).required(),
});

const updateBookSchema = Joi.object({
  name: Joi.string().required(),
  title: Joi.string().required(),
  category: Joi.string().required(),
  publisher: Joi.string().required(),
  isbn: Joi.string().required(),
  copies: Joi.number().integer().min(0).required(),
});

export const addBook = async (req, res) => {
  const { error, value } = bookSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();
    const existing = await db.query('SELECT 1 FROM books WHERE id = $1 LIMIT 1', [value.id]);
    if (existing.rowCount > 0) return res.status(400).json({ message: 'Book ID already exists' });

    const addedBy = req.user ? req.user.id : null;
    const insertResult = await db.query(
      `INSERT INTO books (id, name, title, category, publisher, isbn, copies, added_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
       RETURNING *`,
      [value.id, value.name, value.title, value.category, value.publisher, value.isbn, value.copies, addedBy]
    );

    res.status(201).json({ message: 'Book added', book: mapBook(insertResult.rows[0]) });
  } catch (e) {
    console.error(e);
    if (e.code === '23505') {
      return res.status(400).json({ message: 'Book ID already exists' });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

export const getBooks = async (req, res) => {
  try {
    const db = await connectDB();
    const { page = 1, limit = 10, search = '' } = req.query;

    const params = [];
    let whereClause = '';
    if (search) {
      params.push(`%${search}%`);
      whereClause = 'WHERE (id ILIKE $1 OR name ILIKE $1 OR title ILIKE $1)';
    }

    const pageNum = +page;
    const limitNum = +limit;
    const offset = (pageNum - 1) * limitNum;

    const countResult = await db.query(
      `SELECT COUNT(*)::int AS total FROM books ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const listParams = [...params, limitNum, offset];
    const booksResult = await db.query(
      `SELECT * FROM books ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      books: booksResult.rows.map(mapBook),
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getBookById = async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.query('SELECT * FROM books WHERE id = $1 LIMIT 1', [req.params.id]);
    const book = result.rows[0];
    if (!book) return res.status(404).json({ message: 'Book not found' });
    res.json({ book: mapBook(book) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateBook = async (req, res) => {
  const { error, value } = updateBookSchema.validate(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  try {
    const db = await connectDB();
    const result = await db.query(
      `UPDATE books
       SET name = $1, title = $2, category = $3, publisher = $4, isbn = $5, copies = $6, updated_at = NOW()
       WHERE id = $7`,
      [value.name, value.title, value.category, value.publisher, value.isbn, value.copies, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Book not found' });
    res.json({ message: 'Book updated' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteBook = async (req, res) => {
  try {
    const db = await connectDB();
    const result = await db.query('DELETE FROM books WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ message: 'Book not found' });
    res.json({ message: 'Book deleted' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};
