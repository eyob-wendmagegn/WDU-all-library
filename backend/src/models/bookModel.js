// models/bookModel.js
import { mapBook } from '../utils/mappers.js';

export class BookModel {
  constructor(db) {
    this.db = db;
  }

  async findById(id) {
    const res = await this.db.query('SELECT * FROM books WHERE id = $1 LIMIT 1', [id]);
    return mapBook(res.rows[0]);
  }

  async findByISBN(isbn) {
    const res = await this.db.query('SELECT * FROM books WHERE isbn = $1 LIMIT 1', [isbn]);
    return mapBook(res.rows[0]);
  }

  async existsById(id) {
    const res = await this.db.query('SELECT 1 FROM books WHERE id = $1 LIMIT 1', [id]);
    return res.rowCount > 0;
  }

  async create(bookData, addedBy = null) {
    const res = await this.db.query(
      `INSERT INTO books (id, name, title, author, category, publisher, isbn, copies, added_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING *`,
      [
        bookData.id,
        bookData.name,
        bookData.title,
        bookData.author || null,
        bookData.category,
        bookData.publisher,
        bookData.isbn,
        bookData.copies,
        addedBy,
      ]
    );
    return mapBook(res.rows[0]);
  }

  async getAll({ page = 1, limit = 10, search = '' }) {
    const params = [];
    let where = '';
    if (search) {
      params.push(`%${search}%`);
      where = 'WHERE (id ILIKE $1 OR name ILIKE $1 OR title ILIKE $1)';
    }
    const offset = (+page - 1) * +limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM books ${where}`, params);
    const total = countRes.rows[0].total;

    const listRes = await this.db.query(
      `SELECT * FROM books ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );

    return {
      books: listRes.rows.map(mapBook),
      total,
      page: +page,
      limit: +limit,
      totalPages: Math.ceil(total / +limit),
    };
  }

  async updateById(id, updateData) {
    const map = {
      name: 'name',
      title: 'title',
      author: 'author',
      category: 'category',
      publisher: 'publisher',
      isbn: 'isbn',
      copies: 'copies',
    };
    const sets = ['updated_at = NOW()'];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (updateData[k] !== undefined) {
        params.push(updateData[k]);
        sets.push(`${col} = $${params.length}`);
      }
    }
    params.push(id);
    const res = await this.db.query(
      `UPDATE books SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async deleteById(id) {
    const res = await this.db.query('DELETE FROM books WHERE id = $1', [id]);
    return { deletedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async searchBooks(searchTerm, page = 1, limit = 10) {
    const params = [];
    let where = '';
    if (searchTerm) {
      params.push(`%${searchTerm}%`);
      where = `WHERE (id ILIKE $1 OR name ILIKE $1 OR title ILIKE $1 OR COALESCE(author, '') ILIKE $1 OR category ILIKE $1 OR publisher ILIKE $1 OR isbn ILIKE $1)`;
    }
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM books ${where}`, params);
    const listRes = await this.db.query(
      `SELECT * FROM books ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, +limit, offset]
    );
    return {
      books: listRes.rows.map(mapBook),
      total: countRes.rows[0].total,
      page: +page,
      limit: +limit,
    };
  }

  async getByCategory(category, page = 1, limit = 10) {
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM books WHERE category = $1', [category]);
    const listRes = await this.db.query(
      'SELECT * FROM books WHERE category = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [category, +limit, offset]
    );
    return {
      books: listRes.rows.map(mapBook),
      total: countRes.rows[0].total,
      page: +page,
      limit: +limit,
    };
  }

  async updateCopies(bookId, changeAmount) {
    const res = await this.db.query(
      'UPDATE books SET copies = copies + $1, updated_at = NOW() WHERE id = $2',
      [changeAmount, bookId]
    );
    return { matchedCount: res.rowCount, modifiedCount: res.rowCount, success: res.rowCount > 0 };
  }

  async hasAvailableCopies(bookId) {
    const res = await this.db.query('SELECT copies FROM books WHERE id = $1 LIMIT 1', [bookId]);
    return res.rowCount > 0 && res.rows[0].copies > 0;
  }

  async getTotalCount() {
    const res = await this.db.query('SELECT COUNT(*)::int AS count FROM books');
    return res.rows[0].count;
  }

  async getRecent(limit = 10) {
    const res = await this.db.query('SELECT * FROM books ORDER BY created_at DESC LIMIT $1', [limit]);
    return res.rows.map(mapBook);
  }

  async getBooksByUser(userId, page = 1, limit = 10) {
    const offset = (+page - 1) * +limit;
    const countRes = await this.db.query('SELECT COUNT(*)::int AS total FROM books WHERE added_by = $1', [userId]);
    const listRes = await this.db.query(
      'SELECT * FROM books WHERE added_by = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, +limit, offset]
    );
    return {
      books: listRes.rows.map(mapBook),
      total: countRes.rows[0].total,
      page: +page,
      limit: +limit,
    };
  }

  async getStatistics() {
    const [totalRes, availableRes, byCategoryRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM books'),
      this.db.query('SELECT COUNT(*)::int AS count FROM books WHERE copies > 0'),
      this.db.query(
        'SELECT category AS _id, COUNT(*)::int AS count FROM books GROUP BY category ORDER BY count DESC'
      ),
    ]);

    const totalBooks = totalRes.rows[0].count;
    const availableBooks = availableRes.rows[0].count;

    return {
      totalBooks,
      availableBooks,
      unavailableBooks: totalBooks - availableBooks,
      byCategory: byCategoryRes.rows,
      lastUpdated: new Date(),
    };
  }

  async bulkUpdate(updates) {
    if (!updates || updates.length === 0) return { modifiedCount: 0 };
    let modifiedCount = 0;
    for (const update of updates) {
      const res = await this.updateById(update.id, update.data);
      modifiedCount += res.modifiedCount;
    }
    return { modifiedCount };
  }

  async getCategories() {
    const res = await this.db.query(
      `SELECT DISTINCT category FROM books WHERE category IS NOT NULL AND category <> '' ORDER BY category ASC`
    );
    return res.rows.map((r) => r.category);
  }

  async getBookWithDetails(bookId) {
    return this.findById(bookId);
  }
}

export function initBookModel(db) {
  return new BookModel(db);
}

export default BookModel;
