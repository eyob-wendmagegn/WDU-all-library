// src/utils/mappers.js
// Helpers to map PostgreSQL snake_case rows back to exact camelCase API shapes

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(id) {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

export function mapUser(row, { includePassword = false, includeInternalId = false } = {}) {
  if (!row) return null;
  const mapped = {
    id: row.id,
    username: row.username ?? null,
    email: row.email ?? null,
    name: row.name,
    role: row.role,
    department: row.department ?? '',
    passwordChanged: row.password_changed,
    status: row.status,
    isPasswordResetting: row.is_password_resetting ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (row.deactivated_at) {
    mapped.deactivatedAt = row.deactivated_at;
  }
  if (row.otp !== undefined && row.otp !== null) {
    mapped.otp = row.otp;
  }
  if (row.otp_expires !== undefined && row.otp_expires !== null) {
    mapped.otpExpires = row.otp_expires;
  }
  if (includeInternalId && row._id) {
    mapped._id = row._id;
  }
  if (includePassword) {
    mapped.password = row.password;
  }

  return mapped;
}

export function mapBook(row) {
  if (!row) return null;
  return {
    _id: row._id,
    id: row.id,
    name: row.name,
    title: row.title,
    ...(row.author !== undefined && row.author !== null ? { author: row.author } : {}),
    category: row.category,
    publisher: row.publisher,
    isbn: row.isbn,
    copies: Number(row.copies),
    addedBy: row.added_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapBorrow(row) {
  if (!row) return null;
  return {
    _id: row._id,
    userId: row.user_id,
    username: row.username,
    bookId: row.book_id,
    bookName: row.book_name,
    bookTitle: row.book_title,
    userType: row.user_type,
    requestedAt: row.requested_at,
    dueDate: row.due_date,
    borrowedAt: row.borrowed_at,
    returnedAt: row.returned_at,
    fine: Number(row.fine ?? 0),
    status: row.status,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    rejectionReason: row.rejection_reason,
    requestedBy: row.requested_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapComment(row) {
  if (!row) return null;
  return {
    _id: row._id,
    id: row.id,
    userId: row.user_id,
    username: row.username,
    role: row.role,
    comment: row.comment,
    readByAdmin: row.read_by_admin,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapNews(row) {
  if (!row) return null;
  return {
    _id: row._id,
    id: row.id,
    role: Array.isArray(row.role) ? row.role : [],
    news: row.news,
    readBy: Array.isArray(row.read_by) ? row.read_by : [],
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapPayment(row) {
  if (!row) return null;
  return {
    _id: row._id,
    userId: row.user_id,
    username: row.username,
    amount: Number(row.amount),
    borrowId: row.borrow_id,
    ...(row.mobile !== undefined && row.mobile !== null ? { mobile: row.mobile } : {}),
    tx_ref: row.tx_ref,
    method: row.method,
    status: row.status,
    ...(row.notes !== undefined && row.notes !== null ? { notes: row.notes } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProfile(row) {
  if (!row) return null;
  return {
    _id: row._id,
    userId: row.user_id,
    username: row.username,
    name: row.name,
    profileImage: row.profile_image ?? null,
    defaultInitial: row.default_initial,
    hasCustomImage: Boolean(row.has_custom_image),
    ...(row.bio !== undefined && row.bio !== null ? { bio: row.bio } : {}),
    ...(row.phone !== undefined && row.phone !== null ? { phone: row.phone } : {}),
    ...(row.address !== undefined && row.address !== null ? { address: row.address } : {}),
    ...(row.email !== undefined && row.email !== null ? { email: row.email } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTelegramLink(row) {
  if (!row) return null;
  return {
    _id: row._id,
    url: row.url,
    isActive: row.is_active,
    updatedBy: row.updated_by,
    ...(row.description !== undefined && row.description !== null ? { description: row.description } : {}),
    ...(row.member_count !== undefined && row.member_count !== null ? { memberCount: row.member_count } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTranslation(row) {
  if (!row) return null;
  return {
    _id: row._id,
    lang: row.lang,
    name: row.name ?? (row.lang === 'en' ? 'English' : row.lang === 'am' ? 'Amharic' : row.lang),
    data: row.data || {},
    updatedBy: row.updated_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Compute ISO week number using the same logic as the existing dashboard
export function getCurrentISOWeek(dateInput = new Date()) {
  const date = new Date(dateInput.getTime());
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const week1 = new Date(date.getFullYear(), 0, 4);
  return 1 + Math.round(((date - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
}
