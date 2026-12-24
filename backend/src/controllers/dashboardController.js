// src/controllers/dashboardController.js
import { connectDB } from '../config/db.js';
import { getCurrentISOWeek } from '../utils/mappers.js';

// Helper: Calculate fine (10 ETB per day after due)
const calculateFine = (dueDate) => {
  const now = new Date();
  const due = new Date(dueDate);
  const msDiff = now - due;
  const daysLate = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
  return daysLate * 10;
};

export const getDashboardStats = async (req, res) => {
  try {
    const db = await connectDB();
    const user = req.user;

    const totalBooksRes = await db.query('SELECT COUNT(*)::int AS count FROM books');
    const totalBooks = totalBooksRes.rows[0].count;

    // === ADMIN STATS ===
    let adminStats = null;
    if (user.role === 'admin') {
      const [
        totalUsersRes,
        activeUsersRes,
        deactiveUsersRes,
        totalPostsRes,
        totalReportsRes,
      ] = await Promise.all([
        db.query('SELECT COUNT(*)::int AS count FROM users'),
        db.query(`SELECT COUNT(*)::int AS count FROM users WHERE status = 'active'`),
        db.query(`SELECT COUNT(*)::int AS count FROM users WHERE status = 'deactive'`),
        db.query('SELECT COUNT(*)::int AS count FROM news'),
        db.query('SELECT COUNT(*)::int AS count FROM reports'),
      ]);

      const sixWeeksAgo = new Date();
      sixWeeksAgo.setDate(sixWeeksAgo.getDate() - 42);

      const userGrowthRes = await db.query(
        `SELECT EXTRACT(WEEK FROM created_at AT TIME ZONE 'UTC')::int AS week,
                COUNT(*)::int AS count
         FROM users
         WHERE created_at >= $1
         GROUP BY week
         ORDER BY week ASC`,
        [sixWeeksAgo]
      );

      const currentWeek = getCurrentISOWeek();
      const weekLabels = Array(6).fill(0).map((_, i) => `Week ${i + 1}`);
      const growthData = Array(6).fill(0).map((_, i) => {
        const targetWeek = currentWeek - (5 - i);
        const found = userGrowthRes.rows.find((g) => g.week === targetWeek);
        return found ? found.count : 0;
      });

      const fourWeeksAgo = new Date();
      fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

      const postActivityRes = await db.query(
        `SELECT EXTRACT(WEEK FROM created_at AT TIME ZONE 'UTC')::int AS week,
                COUNT(*)::int AS count
         FROM news
         WHERE created_at >= $1
         GROUP BY week
         ORDER BY week ASC`,
        [fourWeeksAgo]
      );

      const activityLabels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const activityData = Array(4).fill(0).map((_, i) => {
        const targetWeek = currentWeek - (3 - i);
        const found = postActivityRes.rows.find((p) => p.week === targetWeek);
        return found ? found.count : 0;
      });

      const recentUsersRes = await db.query(
        `SELECT name, username, created_at AS "createdAt"
         FROM users
         WHERE role <> 'admin'
         ORDER BY created_at DESC
         LIMIT 5`
      );

      adminStats = {
        totals: {
          users: totalUsersRes.rows[0].count,
          activeUsers: activeUsersRes.rows[0].count,
          deactiveUsers: deactiveUsersRes.rows[0].count,
          books: totalBooks,
          posts: totalPostsRes.rows[0].count,
          reports: totalReportsRes.rows[0].count,
        },
        charts: {
          userGrowth: { labels: weekLabels, data: growthData },
          postActivity: { labels: activityLabels, data: activityData },
        },
        recentUsers: recentUsersRes.rows,
      };
    }

    // === LIBRARIAN STATS ===
    let librarianStats = null;
    if (['librarian', 'admin'].includes(user.role)) {
      const [borrowedRes, returnedRes, totalPaidRes] = await Promise.all([
        db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at IS NULL'),
        db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE returned_at IS NOT NULL'),
        db.query(
          `SELECT COALESCE(SUM(fine), 0)::float AS total
           FROM borrows
           WHERE returned_at IS NOT NULL AND fine > 0`
        ),
      ]);

      const borrowedBooks = borrowedRes.rows[0].count;
      const returnedBooks = returnedRes.rows[0].count;
      const totalFine = Number(totalPaidRes.rows[0].total || 0);
      const availableBooks = totalBooks - borrowedBooks;

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const returnsByDayRes = await db.query(
        `SELECT EXTRACT(DOW FROM returned_at)::int AS dow,
                COUNT(*)::int AS count
         FROM borrows
         WHERE returned_at IS NOT NULL AND returned_at >= $1
         GROUP BY dow
         ORDER BY dow ASC`,
        [sevenDaysAgo]
      );

      // PG DOW: 0=Sun, 1=Mon, ..., 6=Sat
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const returnData = days.map((_, i) => {
        const pgDay = i === 6 ? 0 : i + 1;
        return returnsByDayRes.rows.find((r) => r.dow === pgDay)?.count || 0;
      });

      const booksAddedRes = await db.query(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS count
         FROM books
         WHERE created_at >= $1
         GROUP BY day
         ORDER BY day ASC`,
        [sevenDaysAgo]
      );

      const last7Days = Array(7).fill(0).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const str = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en', { weekday: 'short' });
        const found = booksAddedRes.rows.find((b) => b.day === str);
        return { label, value: found?.count || 0 };
      });

      const fourWeeksAgo = new Date();
      fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

      const borrowTrendRes = await db.query(
        `SELECT EXTRACT(WEEK FROM borrowed_at AT TIME ZONE 'UTC')::int AS week,
                COUNT(*)::int AS count
         FROM borrows
         WHERE borrowed_at IS NOT NULL AND borrowed_at >= $1
         GROUP BY week
         ORDER BY week ASC`,
        [fourWeeksAgo]
      );

      const currentWeek = getCurrentISOWeek();
      const borrowData = Array(4).fill(0).map((_, i) => {
        const week = currentWeek - (3 - i);
        return borrowTrendRes.rows.find((b) => b.week === week)?.count || 0;
      });

      const recentActivityRes = await db.query(
        `SELECT b.borrowed_at, b.returned_at, b.fine,
                u.name AS user_name,
                bk.title AS book_title
         FROM borrows b
         INNER JOIN users u ON u.id = b.user_id
         INNER JOIN books bk ON bk.id = b.book_id
         ORDER BY b.borrowed_at DESC NULLS LAST
         LIMIT 5`
      );

      const recentActivity = recentActivityRes.rows.map((act) => ({
        action: act.returned_at ? 'Returned' : 'Borrowed',
        user: act.user_name || 'Unknown',
        book: act.book_title || 'Unknown',
        date: act.borrowed_at ? new Date(act.borrowed_at).toLocaleDateString() : '',
        fine: Number(act.fine || 0),
      }));

      librarianStats = {
        totals: { books: totalBooks, borrowed: borrowedBooks, returned: returnedBooks, paid: totalFine },
        pie: { borrowed: borrowedBooks, available: availableBooks },
        returns: { labels: days, data: returnData },
        added: { labels: last7Days.map((d) => d.label), data: last7Days.map((d) => d.value) },
        borrowedTrend: { labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'], data: borrowData },
        recentActivity,
      };
    }

    // === TEACHER STATS – PERSONAL ONLY ===
    let teacherStats = null;
    if (user.role === 'teacher') {
      const [addedRes, borrowedRes, returnedRes] = await Promise.all([
        db.query('SELECT COUNT(*)::int AS count FROM books WHERE added_by = $1', [user.id]),
        db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1 AND returned_at IS NULL', [user.id]),
        db.query('SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1 AND returned_at IS NOT NULL', [user.id]),
      ]);

      const addedBooks = addedRes.rows[0].count;
      const borrowedBooks = borrowedRes.rows[0].count;
      const returnedBooks = returnedRes.rows[0].count;

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const booksAddedRes = await db.query(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS count
         FROM books
         WHERE added_by = $1 AND created_at >= $2
         GROUP BY day
         ORDER BY day ASC`,
        [user.id, sevenDaysAgo]
      );

      const last7Days = Array(7).fill(0).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const str = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en', { weekday: 'short' });
        const found = booksAddedRes.rows.find((b) => b.day === str);
        return { label, value: found?.count || 0 };
      });

      const fourWeeksAgo = new Date();
      fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

      const borrowTrendRes = await db.query(
        `SELECT EXTRACT(WEEK FROM borrowed_at AT TIME ZONE 'UTC')::int AS week,
                COUNT(*)::int AS count
         FROM borrows
         WHERE user_id = $1 AND borrowed_at IS NOT NULL AND borrowed_at >= $2
         GROUP BY week
         ORDER BY week ASC`,
        [user.id, fourWeeksAgo]
      );

      const currentWeek = getCurrentISOWeek();
      const borrowData = Array(4).fill(0).map((_, i) => {
        const week = currentWeek - (3 - i);
        return borrowTrendRes.rows.find((b) => b.week === week)?.count || 0;
      });

      const [addedRawRes, borrowRawRes] = await Promise.all([
        db.query(
          'SELECT title, created_at FROM books WHERE added_by = $1 ORDER BY created_at DESC LIMIT 10',
          [user.id]
        ),
        db.query(
          `SELECT b.book_id, b.book_title, b.borrowed_at, b.returned_at, bk.title AS current_title
           FROM borrows b
           LEFT JOIN books bk ON bk.id = b.book_id
           WHERE b.user_id = $1
           ORDER BY b.borrowed_at DESC NULLS LAST
           LIMIT 10`,
          [user.id]
        ),
      ]);

      const recentActivity = [];

      addedRawRes.rows.forEach((b) => {
        recentActivity.push({
          action: 'Added',
          book: b.title,
          date: new Date(b.created_at).toLocaleDateString(),
          type: 'add',
        });
      });

      borrowRawRes.rows.forEach((b) => {
        const title = b.current_title || b.book_title || 'Unknown Book';
        if (b.returned_at) {
          recentActivity.push({
            action: 'Returned',
            book: title,
            date: new Date(b.returned_at).toLocaleDateString(),
            type: 'return',
          });
        } else {
          recentActivity.push({
            action: 'Borrowed',
            book: title,
            date: b.borrowed_at ? new Date(b.borrowed_at).toLocaleDateString() : '',
            type: 'borrow',
          });
        }
      });

      recentActivity.sort((a, b) => new Date(b.date) - new Date(a.date));

      teacherStats = {
        totals: { addedBooks, borrowedBooks, returnedBooks },
        charts: {
          booksAdded: { labels: last7Days.map((d) => d.label), data: last7Days.map((d) => d.value) },
          borrowedTrend: { labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'], data: borrowData },
        },
        recentActivity: recentActivity.slice(0, 5),
      };
    }

    // === STUDENT STATS – PERSONAL ONLY ===
    let studentStats = null;
    if (user.role === 'student') {
      const totalRes = await db.query(
        'SELECT COUNT(*)::int AS count FROM borrows WHERE user_id = $1',
        [user.id]
      );
      const totalBorrowed = totalRes.rows[0].count;
      const totalViews = totalBorrowed;

      const currentBorrowsRes = await db.query(
        `SELECT * FROM borrows
         WHERE user_id = $1 AND returned_at IS NULL
         ORDER BY borrowed_at DESC NULLS LAST`,
        [user.id]
      );

      const currentBooks = currentBorrowsRes.rows.map((b) => ({
        bookId: b.book_id,
        bookTitle: b.book_title,
        dueDate: b.due_date ? new Date(b.due_date).toISOString().split('T')[0] : null,
        borrowedAt: b.borrowed_at ? new Date(b.borrowed_at).toISOString().split('T')[0] : null,
        fine: calculateFine(b.due_date),
      }));

      const historyRes = await db.query(
        `SELECT * FROM borrows
         WHERE user_id = $1
         ORDER BY borrowed_at DESC NULLS LAST
         LIMIT 10`,
        [user.id]
      );

      const historyFormatted = historyRes.rows.map((b) => ({
        bookTitle: b.book_title,
        borrowedAt: b.borrowed_at ? new Date(b.borrowed_at).toISOString().split('T')[0] : null,
        returnedAt: b.returned_at ? new Date(b.returned_at).toISOString().split('T')[0] : null,
        fine: Number(b.fine || 0),
        status: b.returned_at ? 'Returned' : 'Active',
      }));

      let readingProgress = 0;
      if (totalViews === 0) readingProgress = 0;
      else if (totalViews < 3) readingProgress = 10;
      else if (totalViews < 6) readingProgress = 20;
      else if (totalViews < 10) readingProgress = 25;
      else if (totalViews < 20) readingProgress = 30;
      else if (totalViews < 40) readingProgress = 40;
      else if (totalViews < 70) readingProgress = 50;
      else if (totalViews < 90) readingProgress = 60;
      else if (totalViews < 100) readingProgress = 70;
      else if (totalViews < 150) readingProgress = 80;
      else if (totalViews <= 200) readingProgress = 90;
      else readingProgress = 100;

      studentStats = {
        totalBorrowed,
        totalViews,
        booksToReturn: currentBorrowsRes.rows.length,
        currentBooks,
        history: historyFormatted,
        readingProgress,
      };
    }

    res.json({
      admin: adminStats,
      librarian: librarianStats,
      teacher: teacherStats,
      student: studentStats,
    });
  } catch (e) {
    console.error('Dashboard error:', e);
    res.status(500).json({ message: 'Server error' });
  }
};
