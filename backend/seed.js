// backend/seed.js
import 'dotenv/config';
import { pool, initSchema, closeDB } from './src/config/db.js';
import { hashPassword } from './src/utils/hash.js';

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set in .env');
  process.exit(1);
}

const users = [
  {
    username: 'WDU_ADMIN',
    id: '000000',
    name: 'Admin',
    role: 'admin',
    department: 'Administration',
  },
  {
    username: 'WDU_LIBRERIAN',
    id: '000001',
    name: 'tesema',
    role: 'librarian',
    department: 'library',
  },
  {
    username: 'WDU_TEACHER',
    id: '000002',
    name: 'negash',
    role: 'teacher',
    department: 'software',
  },
  {
    username: 'WDU_STUDENT',
    id: '000003',
    name: 'belay',
    role: 'student',
    department: 'computer science',
  },
];

async function seed() {
  try {
    console.log('🔄 Connecting to Neon PostgreSQL...');
    await pool.query('SELECT 1');

    console.log('🔄 Ensuring schema tables exist...');
    await initSchema();

    let insertedCount = 0;

    for (const u of users) {
      const hashedPassword = await hashPassword(u.id);

      // Check if ID already exists (e.g. created with NULL username by server startup)
      const byId = await pool.query(
        'SELECT id, username FROM users WHERE id = $1 LIMIT 1',
        [u.id]
      );

      if (byId.rowCount > 0) {
        if (!byId.rows[0].username) {
          await pool.query(
            `UPDATE users
             SET username = $1, name = $2, role = $3, department = $4, updated_at = NOW()
             WHERE id = $5`,
            [u.username, u.name, u.role, u.department, u.id]
          );
          console.log(`ℹ️  Updated existing user ID ${u.id} with username ${u.username}`);
        } else {
          console.log(`⏭️  Skipped existing user ${u.username} (ID: ${u.id})`);
        }
        continue;
      }

      const result = await pool.query(
        `INSERT INTO users (id, username, name, role, department, password, password_changed, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE, 'active', NOW(), NOW())
         ON CONFLICT (username) DO NOTHING`,
        [u.id, u.username, u.name, u.role, u.department, hashedPassword]
      );

      if (result.rowCount > 0) {
        insertedCount++;
        console.log(`✅ Seeded user ${u.username} (ID: ${u.id})`);
      } else {
        console.log(`⏭️  Skipped existing username ${u.username}`);
      }
    }

    console.log(`🎉 Seed complete! ${insertedCount} new user(s) inserted.`);
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

seed();
