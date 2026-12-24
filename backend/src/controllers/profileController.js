// src/controllers/profileController.js
import { connectDB } from '../config/db.js';
import { mapProfile } from '../utils/mappers.js';

// Get user profile
export const getProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const db = await connectDB();

    let userRes = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    let user = userRes.rows[0];

    if (!user) {
      userRes = await db.query('SELECT * FROM users WHERE username = $1 LIMIT 1', [userId]);
      user = userRes.rows[0];
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const profileRes = await db.query(
      'SELECT * FROM profiles WHERE user_id = $1 LIMIT 1',
      [user.id]
    );
    const profile = profileRes.rows[0];

    const profileData = {
      userId: user.id,
      username: user.username || 'User',
      name: userName,
      profileImage: profile?.profile_image || null,
      defaultInitial,
      hasCustomImage: Boolean(profile?.profile_image),
    };

    res.json({
      success: true,
      profile: profileData,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
};

// Update profile image (base64 encoded)
export const updateProfileImage = async (req, res) => {
  try {
    const { userId } = req.params;
    let { profileImage } = req.body;

    if (!profileImage) {
      return res.status(400).json({
        success: false,
        message: 'Profile image is required',
      });
    }

    const maxBase64Length = 4.5 * 1024 * 1024;
    if (profileImage.length > maxBase64Length) {
      const sizeInMB = (profileImage.length / (1024 * 1024)).toFixed(2);
      return res.status(400).json({
        success: false,
        message: `Image is too large (${sizeInMB}MB). Must be less than 3MB. Please choose a smaller image.`,
      });
    }

    const base64ImageRegex = /^data:image\/(jpeg|jpg|png|gif|webp|bmp|svg\+xml);base64,/i;
    const anyBase64Regex = /^data:[^;]+;base64,/i;
    const pureBase64Regex = /^[A-Za-z0-9+/=]+$/;

    let isValidFormat = false;
    if (base64ImageRegex.test(profileImage)) {
      isValidFormat = true;
    } else if (anyBase64Regex.test(profileImage)) {
      isValidFormat = true;
      if (profileImage.includes('data:image/jpg;base64,')) {
        profileImage = profileImage.replace('data:image/jpg;base64,', 'data:image/jpeg;base64,');
      }
    } else if (pureBase64Regex.test(profileImage.replace(/\s/g, ''))) {
      profileImage = 'data:image/png;base64,' + profileImage;
      isValidFormat = true;
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid image format. Please use JPG, PNG, GIF, WEBP, or BMP format.',
      });
    }

    if (!isValidFormat) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image data format',
      });
    }

    const db = await connectDB();
    const userRes = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const upsertRes = await db.query(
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

    res.json({
      success: true,
      message: 'Profile image updated successfully',
      profile: mapProfile(upsertRes.rows[0]),
    });
  } catch (error) {
    console.error('Update profile image error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating profile image',
      error: error.message,
    });
  }
};

// Remove profile image (revert to default initial)
export const removeProfileImage = async (req, res) => {
  try {
    const { userId } = req.params;
    const db = await connectDB();

    const userRes = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    await db.query(
      `UPDATE profiles
       SET profile_image = NULL, has_custom_image = FALSE, updated_at = NOW()
       WHERE user_id = $1`,
      [user.id]
    );

    res.json({
      success: true,
      message: 'Profile image removed successfully',
      profile: {
        userId: user.id,
        username: user.username || 'User',
        name: userName,
        profileImage: null,
        defaultInitial,
        hasCustomImage: false,
      },
    });
  } catch (error) {
    console.error('Remove profile image error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
};

// Create or update user profile with default data
export const createOrUpdateProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const db = await connectDB();

    const userRes = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    const user = userRes.rows[0];
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userName = user.name ? user.name.trim() : (user.username ? user.username.trim() : 'User');
    const defaultInitial = userName.charAt(0).toUpperCase();

    const existingRes = await db.query(
      'SELECT * FROM profiles WHERE user_id = $1 LIMIT 1',
      [user.id]
    );
    const existingProfile = existingRes.rows[0];

    if (existingProfile) {
      return res.json({
        success: true,
        message: 'Profile already exists',
        profile: {
          userId: user.id,
          username: user.username || 'User',
          name: userName,
          profileImage: existingProfile.profile_image || null,
          defaultInitial,
          hasCustomImage: Boolean(existingProfile.profile_image),
        },
      });
    }

    const insertRes = await db.query(
      `INSERT INTO profiles (user_id, username, name, profile_image, default_initial, has_custom_image, created_at, updated_at)
       VALUES ($1, $2, $3, NULL, $4, FALSE, NOW(), NOW())
       RETURNING *`,
      [user.id, user.username || 'User', userName, defaultInitial]
    );

    res.json({
      success: true,
      message: 'Profile created successfully',
      profile: mapProfile(insertRes.rows[0]),
    });
  } catch (error) {
    console.error('Create/update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
};
