-- WDU All Library - Neon PostgreSQL Schema
-- Safe to run multiple times (idempotent)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id VARCHAR(100) NOT NULL UNIQUE,
  username VARCHAR(150) UNIQUE,
  email VARCHAR(255) UNIQUE,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'librarian', 'teacher', 'student')),
  department VARCHAR(255),
  password TEXT NOT NULL,
  password_changed BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deactive')),
  is_password_resetting BOOLEAN NOT NULL DEFAULT FALSE,
  otp VARCHAR(20),
  otp_expires TIMESTAMPTZ,
  deactivated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

-- 2. Books table
CREATE TABLE IF NOT EXISTS books (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255),
  category VARCHAR(150) NOT NULL,
  publisher VARCHAR(255) NOT NULL,
  isbn VARCHAR(100) NOT NULL,
  copies INTEGER NOT NULL DEFAULT 0 CHECK (copies >= 0),
  added_by VARCHAR(100) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_books_category ON books (category);
CREATE INDEX IF NOT EXISTS idx_books_added_by ON books (added_by);
CREATE INDEX IF NOT EXISTS idx_books_isbn ON books (isbn);
CREATE INDEX IF NOT EXISTS idx_books_created_at ON books (created_at DESC);

-- 3. Borrows table
CREATE TABLE IF NOT EXISTS borrows (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(100) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  username VARCHAR(150) NOT NULL,
  book_id VARCHAR(100) REFERENCES books(id) ON UPDATE CASCADE ON DELETE SET NULL,
  book_name VARCHAR(255) NOT NULL,
  book_title VARCHAR(255) NOT NULL,
  user_type VARCHAR(50) NOT NULL DEFAULT 'student',
  requested_at TIMESTAMPTZ DEFAULT NOW(),
  due_date TIMESTAMPTZ NOT NULL,
  borrowed_at TIMESTAMPTZ,
  returned_at TIMESTAMPTZ,
  fine NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'borrowed', 'returned', 'rejected')),
  approved_by VARCHAR(100),
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  requested_by VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_borrows_user_id ON borrows (user_id);
CREATE INDEX IF NOT EXISTS idx_borrows_book_id ON borrows (book_id);
CREATE INDEX IF NOT EXISTS idx_borrows_status ON borrows (status);
CREATE INDEX IF NOT EXISTS idx_borrows_returned_at ON borrows (returned_at);
CREATE INDEX IF NOT EXISTS idx_borrows_requested_at ON borrows (requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_borrows_borrowed_at ON borrows (borrowed_at DESC);

-- 4. Comments table
CREATE TABLE IF NOT EXISTS comments (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id VARCHAR(100) NOT NULL UNIQUE,
  user_id VARCHAR(100) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  username VARCHAR(150) NOT NULL,
  role VARCHAR(50) NOT NULL,
  comment TEXT NOT NULL,
  read_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments (user_id);
CREATE INDEX IF NOT EXISTS idx_comments_read_by_admin ON comments (read_by_admin);
CREATE INDEX IF NOT EXISTS idx_comments_created_at ON comments (created_at DESC);

-- 5. News table
CREATE TABLE IF NOT EXISTS news (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id VARCHAR(100) NOT NULL UNIQUE,
  role TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  news TEXT NOT NULL,
  read_by TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_by VARCHAR(100) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_role ON news USING GIN (role);
CREATE INDEX IF NOT EXISTS idx_news_read_by ON news USING GIN (read_by);
CREATE INDEX IF NOT EXISTS idx_news_created_at ON news (created_at DESC);

-- 6. Payments table
CREATE TABLE IF NOT EXISTS payments (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(100) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  username VARCHAR(150) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  borrow_id UUID REFERENCES borrows(_id) ON DELETE SET NULL,
  mobile VARCHAR(30),
  tx_ref VARCHAR(255) NOT NULL UNIQUE,
  method VARCHAR(50) NOT NULL DEFAULT 'chapa',
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments (user_id);
CREATE INDEX IF NOT EXISTS idx_payments_borrow_id ON payments (borrow_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments (created_at DESC);

-- 7. Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(100) NOT NULL UNIQUE REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  username VARCHAR(150),
  name VARCHAR(255),
  profile_image TEXT,
  default_initial VARCHAR(10),
  has_custom_image BOOLEAN NOT NULL DEFAULT FALSE,
  bio TEXT,
  phone VARCHAR(50),
  address TEXT,
  email VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON profiles (created_at DESC);

-- 8. Reports table
CREATE TABLE IF NOT EXISTS reports (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(100),
  data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at DESC);

-- 9. Translations table
CREATE TABLE IF NOT EXISTS translations (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lang VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Telegram links table
CREATE TABLE IF NOT EXISTS telegram_links (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by VARCHAR(100),
  description TEXT,
  member_count INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telegram_links_is_active ON telegram_links (is_active);
CREATE INDEX IF NOT EXISTS idx_telegram_links_created_at ON telegram_links (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_telegram_links_updated_at ON telegram_links (updated_at DESC);

-- 11. Telegram analytics table
CREATE TABLE IF NOT EXISTS telegram_analytics (
  _id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(100),
  user_agent TEXT,
  ip_address VARCHAR(100),
  referrer TEXT,
  redirected_to TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telegram_analytics_timestamp ON telegram_analytics (timestamp DESC);
