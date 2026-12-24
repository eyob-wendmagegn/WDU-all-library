// src/config/db.js
import pg from 'pg';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { hashPassword } from '../utils/hash.js';

dotenv.config();

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.DATABASE_URL) {
  console.warn('⚠️  DATABASE_URL is not set in environment variables.');
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

let initialized = false;

export async function initSchema() {
  const schemaPath = path.join(__dirname, '..', 'schema.sql');
  const schemaSql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schemaSql);
}

export async function query(text, params) {
  return pool.query(text, params);
}

export async function connectDB() {
  if (initialized) {
    return pool;
  }

  try {
    // Verify connection
    const res = await pool.query('SELECT current_database() AS db');
    const dbName = res.rows[0]?.db || 'postgresql';
    console.log(`✅ Neon PostgreSQL connected to database: "${dbName}"`);

    // Ensure schema tables exist
    await initSchema();

    // Ensure default admin user exists on first startup
    await createAdminUser();

    initialized = true;
    return pool;
  } catch (error) {
    console.error('❌ PostgreSQL connection failed:', error.message);
    throw error;
  }
}

// Create admin user on first startup
async function createAdminUser() {
  try {
    const existing = await pool.query(
      'SELECT id FROM users WHERE id = $1 LIMIT 1',
      ['000000']
    );

    if (existing.rowCount > 0) {
      console.log('✅ Admin user already exists');
      return;
    }

    const hashedPassword = await hashPassword('admin123');

    await pool.query(
      `INSERT INTO users (id, name, role, department, password, password_changed, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       ON CONFLICT (id) DO NOTHING`,
      ['000000', 'Admin', 'admin', 'Administration', hashedPassword, true, 'active']
    );

    console.log('=========================================');
    console.log('✅ ADMIN USER CREATED SUCCESSFULLY');
    console.log('=========================================');
    console.log('ID: 000000');
    console.log('Password: admin123');
    console.log('Name: Admin');
    console.log('Role: admin');
    console.log('=========================================');
    console.log('Note: Admin will set username/email on first login');
    console.log('=========================================');
  } catch (error) {
    console.log('Note: Could not create admin user (might already exist):', error.message);
  }
}

export async function closeDB() {
  initialized = false;
  await pool.end();
}

export default pool;
