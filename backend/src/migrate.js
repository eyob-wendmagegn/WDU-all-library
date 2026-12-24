// src/migrate.js
import 'dotenv/config';
import { initSchema, closeDB } from './config/db.js';

async function migrate() {
  try {
    console.log('🔄 Running PostgreSQL schema migration...');
    await initSchema();
    console.log('✅ Schema migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

migrate();
