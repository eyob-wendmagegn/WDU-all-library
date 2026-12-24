// src/controllers/newsController.js
import { connectDB } from '../config/db.js';
import { mapNews } from '../utils/mappers.js';
import { v4 as uuidv4 } from 'uuid';
import { GoogleGenAI } from '@google/genai';

const generateId = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const r = uuidv4().slice(0, 8).toUpperCase();
  return `N-${d}-${r}`;
};

export const createNews = async (req, res) => {
  try {
    const { role, news } = req.body;
    if (!role || !news || news.trim().length < 5) {
      return res.status(400).json({ message: 'Role and news (min 5 chars) required' });
    }

    const db = await connectDB();
    const roles = role === 'all' ? ['librarian', 'teacher', 'student'] : [role];
    const createdBy = req.user?.id || null;

    const insertRes = await db.query(
      `INSERT INTO news (id, role, news, read_by, created_by, created_at, updated_at)
       VALUES ($1, $2::text[], $3, ARRAY[]::text[], $4, NOW(), NOW())
       RETURNING *`,
      [generateId(), roles, news.trim(), createdBy]
    );

    res.status(201).json({ message: 'News posted', news: mapNews(insertRes.rows[0]) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getNews = async (req, res) => {
  try {
    const { role, page = 1, limit = 10, search = '' } = req.query;
    const db = await connectDB();

    const params = [role];
    const conditions = ['$1 = ANY(role)'];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`news ILIKE $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const pageNum = +page;
    const limitNum = +limit;
    const offset = (pageNum - 1) * limitNum;

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM news ${whereClause}`,
      params
    );
    const total = countRes.rows[0].total;

    const listParams = [...params, limitNum, offset];
    const newsRes = await db.query(
      `SELECT * FROM news ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      news: newsRes.rows.map(mapNews),
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const { role, userId } = req.query;

    if (!role || !userId) {
      return res.status(400).json({ message: 'role and userId required' });
    }

    const db = await connectDB();
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS count FROM news
       WHERE $1 = ANY(role) AND NOT ($2 = ANY(read_by))`,
      [role, userId]
    );

    res.json({ count: countRes.rows[0].count });
  } catch (e) {
    console.error('Unread count error:', e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const markNewsAsRead = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ message: 'userId required' });

    const db = await connectDB();
    await db.query(
      `UPDATE news
       SET read_by = array_append(read_by, $1), updated_at = NOW()
       WHERE NOT ($1 = ANY(read_by))`,
      [userId]
    );

    res.json({ message: 'News marked as read' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const generateIdeas = async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic) return res.status(400).json({ message: 'Topic is required' });

    const apiKey = process.env.API_KEY;

    if (!apiKey || apiKey.includes('your_gemini_api_key')) {
      return res.status(500).json({
        message: 'Invalid API Configuration. Please replace "your_gemini_api_key_here" with a valid API key in backend/.env',
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `Generate 3 catchy news post titles and short summaries (1-2 sentences) for a library announcement about: "${topic}". 
    Return the response strictly in JSON format with an array of objects under the key "ideas", where each object has "title" and "summary" properties.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { ideas: [] };
    }

    const ideas = Array.isArray(data) ? data : (data.ideas || []);
    res.json({ ideas });
  } catch (e) {
    console.error('AI Generation Error:', e);
    const msg = e.response?.data?.error?.message || e.message || 'Failed to generate ideas';
    res.status(500).json({ message: msg });
  }
};
