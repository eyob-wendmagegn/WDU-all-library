// models/profileModel.js
import { mapProfile } from '../utils/mappers.js';

export class ProfileModel {
  constructor(db) {
    this.db = db;
  }

  async getProfile(userId) {
    let userRes = await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    let user = userRes.rows[0];
    if (!user) {
      userRes = await this.db.query('SELECT * FROM users WHERE username = $1 LIMIT 1', [userId]);
      user = userRes.rows[0];
    }
    if (!user) throw new Error('User not found');

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const profileRes = await this.db.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [user.id]);
    const profile = profileRes.rows[0];

    return {
      userId: user.id,
      username: user.username || 'User',
      name: userName,
      profileImage: profile?.profile_image || null,
      defaultInitial,
      hasCustomImage: Boolean(profile?.profile_image),
      userRole: user.role || 'user',
      userStatus: user.status || 'active',
      email: user.email || null,
    };
  }

  async updateProfileImage(userId, profileImage) {
    if (!profileImage) throw new Error('Profile image is required');

    const maxBase64Length = 4.5 * 1024 * 1024;
    if (profileImage.length > maxBase64Length) {
      const sizeInMB = (profileImage.length / (1024 * 1024)).toFixed(2);
      throw new Error(`Image is too large (${sizeInMB}MB). Must be less than 3MB. Please choose a smaller image.`);
    }

    const base64ImageRegex = /^data:image\/(jpeg|jpg|png|gif|webp|bmp|svg\+xml);base64,/i;
    const anyBase64Regex = /^data:[^;]+;base64,/i;
    const pureBase64Regex = /^[A-Za-z0-9+/=]+$/;

    let isValidFormat = false;
    if (base64ImageRegex.test(profileImage)) {
      isValidFormat = true;
    } else if (anyBase64Regex.test(profileImage)) {
      if (profileImage.includes('data:image/jpg;base64,')) {
        profileImage = profileImage.replace('data:image/jpg;base64,', 'data:image/jpeg;base64,');
      }
      isValidFormat = true;
    } else if (pureBase64Regex.test(profileImage.replace(/\s/g, ''))) {
      profileImage = 'data:image/png;base64,' + profileImage;
      isValidFormat = true;
    }

    if (!isValidFormat) {
      throw new Error('Invalid image format. Please use JPG, PNG, GIF, WEBP, or BMP format.');
    }

    const userRes = await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) throw new Error('User not found');

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const existingRes = await this.db.query('SELECT 1 FROM profiles WHERE user_id = $1 LIMIT 1', [user.id]);
    const upsertRes = await this.db.query(
      `INSERT INTO profiles (user_id, username, name, profile_image, default_initial, has_custom_image, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET username = EXCLUDED.username,
           name = EXCLUDED.name,
           profile_image = EXCLUDED.profile_image,
           default_initial = EXCLUDED.default_initial,
           has_custom_image = TRUE,
           updated_at = NOW()
       RETURNING *`,
      [user.id, user.username || 'User', userName, profileImage, defaultInitial]
    );

    return {
      success: true,
      profile: mapProfile(upsertRes.rows[0]),
      operation: existingRes.rowCount > 0 ? 'updated' : 'created',
    };
  }

  async removeProfileImage(userId) {
    const userRes = await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) throw new Error('User not found');

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const res = await this.db.query(
      'UPDATE profiles SET profile_image = NULL, has_custom_image = FALSE, updated_at = NOW() WHERE user_id = $1',
      [user.id]
    );

    return {
      success: true,
      profile: {
        userId: user.id,
        username: user.username || 'User',
        name: userName,
        profileImage: null,
        defaultInitial,
        hasCustomImage: false,
      },
      modified: res.rowCount > 0,
    };
  }

  async createOrUpdateProfile(userId) {
    const userRes = await this.db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) throw new Error('User not found');

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const existingRes = await this.db.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [user.id]);
    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      return {
        success: true,
        profile: {
          userId: user.id,
          username: user.username || 'User',
          name: userName,
          profileImage: existing.profile_image || null,
          defaultInitial,
          hasCustomImage: Boolean(existing.profile_image),
          createdAt: existing.created_at,
          updatedAt: existing.updated_at,
        },
        operation: 'existing',
      };
    }

    const insertRes = await this.db.query(
      `INSERT INTO profiles (user_id, username, name, profile_image, default_initial, has_custom_image, created_at, updated_at)
       VALUES ($1, $2, $3, NULL, $4, FALSE, NOW(), NOW())
       RETURNING *`,
      [user.id, user.username || 'User', userName, defaultInitial]
    );

    return {
      success: true,
      profile: mapProfile(insertRes.rows[0]),
      operation: 'created',
    };
  }

  async getProfileByUserId(userId) {
    const res = await this.db.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1', [userId]);
    return mapProfile(res.rows[0]);
  }

  async getProfilesByUserIds(userIds) {
    if (!userIds || userIds.length === 0) return [];
    const [profilesRes, usersRes] = await Promise.all([
      this.db.query('SELECT * FROM profiles WHERE user_id = ANY($1::text[])', [userIds]),
      this.db.query('SELECT id, name, username, role FROM users WHERE id = ANY($1::text[])', [userIds]),
    ]);

    const userMap = {};
    usersRes.rows.forEach((u) => {
      userMap[u.id] = { name: u.name || u.username || 'User', username: u.username, role: u.role };
    });

    return userIds.map((uid) => {
      const profile = profilesRes.rows.find((p) => p.user_id === uid);
      const userInfo = userMap[uid] || { name: 'User', username: uid, role: 'user' };
      return {
        userId: uid,
        username: userInfo.username,
        name: userInfo.name,
        role: userInfo.role,
        profileImage: profile?.profile_image || null,
        defaultInitial: userInfo.name.charAt(0).toUpperCase(),
        hasCustomImage: Boolean(profile?.profile_image),
      };
    });
  }

  async searchProfiles(searchTerm, page = 1, limit = 10) {
    const params = [`%${searchTerm}%`];
    const where = `WHERE (u.id ILIKE $1 OR COALESCE(u.username, '') ILIKE $1 OR u.name ILIKE $1 OR COALESCE(u.email, '') ILIKE $1)`;
    const offset = (page - 1) * limit;

    const countRes = await this.db.query(`SELECT COUNT(*)::int AS total FROM users u ${where}`, params);
    const listRes = await this.db.query(
      `SELECT u.id, u.username, u.name, u.email, u.role, u.status, u.created_at,
              p.profile_image, p.created_at AS profile_created_at
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $2 OFFSET $3`,
      [...params, limit, offset]
    );

    const profiles = listRes.rows.map((u) => {
      const userName = u.name ? u.name.trim() : (u.username ? u.username.trim() : 'User');
      return {
        userId: u.id,
        username: u.username || 'User',
        name: userName,
        email: u.email || null,
        role: u.role || 'user',
        status: u.status || 'active',
        profileImage: u.profile_image || null,
        defaultInitial: userName.charAt(0).toUpperCase(),
        hasCustomImage: Boolean(u.profile_image),
        createdAt: u.created_at,
        profileCreatedAt: u.profile_created_at || null,
      };
    });

    const total = countRes.rows[0].total;
    return {
      profiles,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async updateProfileInfo(userId, updateData) {
    const allowedFields = ['name', 'email', 'bio', 'phone', 'address'];
    const filtered = {};
    for (const key of allowedFields) {
      if (updateData[key] !== undefined) filtered[key] = updateData[key];
    }
    if (Object.keys(filtered).length === 0) throw new Error('No valid fields to update');

    const res = await this.db.query(
      `INSERT INTO profiles (user_id, name, email, bio, phone, address, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET name = COALESCE(EXCLUDED.name, profiles.name),
           email = COALESCE(EXCLUDED.email, profiles.email),
           bio = COALESCE(EXCLUDED.bio, profiles.bio),
           phone = COALESCE(EXCLUDED.phone, profiles.phone),
           address = COALESCE(EXCLUDED.address, profiles.address),
           updated_at = NOW()`,
      [userId, filtered.name ?? null, filtered.email ?? null, filtered.bio ?? null, filtered.phone ?? null, filtered.address ?? null]
    );

    return { success: res.rowCount > 0, operation: 'upserted', modifiedCount: res.rowCount };
  }

  async getProfileStatistics() {
    const [totalRes, withImagesRes, byRoleRes, recentRes] = await Promise.all([
      this.db.query('SELECT COUNT(*)::int AS count FROM profiles'),
      this.db.query('SELECT COUNT(*)::int AS count FROM profiles WHERE profile_image IS NOT NULL'),
      this.db.query(
        `SELECT u.role AS _id,
                COUNT(u.id)::int AS "totalUsers",
                COUNT(p.user_id)::int AS "withProfile",
                SUM(CASE WHEN p.profile_image IS NOT NULL THEN 1 ELSE 0 END)::int AS "withImage"
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         GROUP BY u.role
         ORDER BY "totalUsers" DESC`
      ),
      this.db.query('SELECT * FROM profiles ORDER BY created_at DESC LIMIT 5'),
    ]);

    const totalProfiles = totalRes.rows[0].count;
    const profilesWithImages = withImagesRes.rows[0].count;

    return {
      totalProfiles,
      profilesWithImages,
      profilesWithoutImages: totalProfiles - profilesWithImages,
      byRole: byRoleRes.rows,
      recentProfiles: recentRes.rows.map(mapProfile),
      lastUpdated: new Date(),
    };
  }

  async deleteProfile(userId) {
    const res = await this.db.query('DELETE FROM profiles WHERE user_id = $1', [userId]);
    return { success: res.rowCount > 0, deletedCount: res.rowCount };
  }

  async bulkUpdateProfiles(updates) {
    if (!updates || updates.length === 0) return { modifiedCount: 0, upsertedCount: 0 };
    let count = 0;
    for (const update of updates) {
      const res = await this.updateProfileInfo(update.userId, update.data);
      count += res.modifiedCount;
    }
    return { modifiedCount: count, upsertedCount: 0 };
  }
}

export function initProfileModel(db) {
  return new ProfileModel(db);
}

export default ProfileModel;
