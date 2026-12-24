// models/translationModel.js
import { mapTranslation } from '../utils/mappers.js';

export class TranslationModel {
  constructor(db) {
    this.db = db;
    this.DEFAULT_TRANSLATIONS = [
      {
        lang: 'en',
        name: 'English',
        data: {
          welcome: 'Welcome back!',
          library: 'Library Management System',
          getStarted: 'Get Started',
          explore: 'Explore Our Collection',
          discover: 'Discover thousands of books and resources',
          learn: 'Learn Without Limits',
          anywhere: 'anywhere',
          anytime: 'anytime',
          woldiaUniversity: 'Woldia University',
          connectsReaders: 'Library connects readers with knowledge',
          firstTimeLogin: ' Login',
          activateAccount: 'Activate Account',
          activate: 'Activate',
          username: 'Username',
          enterUsername: 'Enter your username',
          id: 'ID',
          enterId: 'Enter your ID',
          continue: 'Continue',
          checking: 'Checking...',
          verifying: 'Verifying...',
          error: 'An error occurred',
          alreadySetPassword: 'Already set password?',
          loginHere: 'Login here',
          setYourPassword: 'Set Your Password',
          firstLoginInstructions: 'This is your first login – please create a secure password.',
          passwordMinLength: 'Password must be 6+ characters',
          passwordsDoNotMatch: 'Passwords do not match',
          passwordsMatch: 'Passwords match',
          sessionExpired: 'Session expired. Please try again.',
          passwordChanged: 'Password changed! Redirecting...',
          changePasswordFailed: 'Failed to change password',
          saving: 'Saving...',
          settingPassword: 'Setting Password...',
          changePassword: 'Change Password',
          setAndContinue: 'Set Password & Continue',
          login: 'Login',
          password: 'Password',
          enterPassword: 'Enter your password',
          showPassword: 'Show password',
          hidePassword: 'Hide password',
          signingIn: 'Signing in...',
          authenticating: 'Authenticating...',
          signIn: 'Sign In',
          loginFailed: 'Login failed',
          firstTime: 'First time accessing the system?',
          setPasswordHere: 'Set your password here',
          copyright: 'Woldia University Library System © 2025',
          minChars: 'Minimum 6 characters',
          email: 'Email',
        },
      },
      {
        lang: 'am',
        name: 'Amharic',
        data: {
          welcome: 'እንኳን ደህና መጡ!',
          library: 'የቤተ መጻሕፍት አስተዳደር ሲስተም',
          getStarted: 'ይጀምሩ',
          explore: 'የእኛን ስብስብ ያስሱ',
          discover: 'ሺህዎች መጻሕፍትና መረጃዎች ይግለጡ',
          learn: 'ያለ ገደብ ይማሩ',
          anywhere: 'በማንኛውም ቦታ',
          anytime: 'በማንኛውም ጊዜ',
          woldiaUniversity: 'ወልዲያ ዩኒቨርሲቲ',
          connectsReaders: 'ቤተ መጻሕፍቱ አንባቢዎችን ከእውቀት ጋር ያገናኛል',
          firstTimeLogin: ' መግቢያ',
          activateAccount: 'መለያ አግብር',
          activate: 'አግብር',
          username: 'የመጠቀሚያ ስም',
          enterUsername: 'የመጠቀሚያ ስምዎን ያስገቡ',
          id: 'መለያ ቁጥር',
          enterId: 'መለያ ቁጥርዎን ያስገቡ',
          continue: 'ቀጥል',
          checking: 'በመፈተሽ ላይ...',
          verifying: 'በማረጋገጥ ላይ...',
          error: 'ስህተት ተከስቷል',
          alreadySetPassword: 'የይለፍ ቃል ቀድሞ አዘጋጅተዋል?',
          loginHere: 'እዚህ ይግቡ',
          setYourPassword: 'የይለፍ ቃልዎን ያዘጋጁ',
          firstLoginInstructions: 'ይህ የመጀመሪያ ጊዜ መግባትዎ ነው – ደህንነቱ የተጠበቀ የይለፍ ቃል ይፍጠሩ።',
          passwordMinLength: 'የይለፍ ቃል ቢያንስ 6 ፊደል መሆን አለበት',
          passwordsDoNotMatch: 'የይለፍ ቃላቱ አይዛመዱም',
          passwordsMatch: 'የይለፍ ቃላት ተጣጥመዋል',
          sessionExpired: 'ክፍለ ጊዜው አብቅቷል። እንደገና ይሞክሩ።',
          passwordChanged: 'የይለፍ ቃል ተቀይሯል! ወደ መግቢያ ገጽ በመምራት ላይ...',
          changePasswordFailed: 'የይለፍ ቃል መቀየር አልተሳካም',
          saving: 'በማስቀመጥ ላይ...',
          settingPassword: 'የይለፍ ቃል በማዘጋጀት ላይ...',
          changePassword: 'የይለፍ ቃል ቀይር',
          setAndContinue: 'የይለፍ ቃል አዘጋጅተው ይቀጥሉ',
          login: 'መግባት',
          password: 'የይለፍ ቃል',
          enterPassword: 'የይለፍ ቃልዎን ያስገቡ',
          showPassword: 'የይለፍ ቃል አሳይ',
          hidePassword: 'የይለፍ ቃል ደብቅ',
          signingIn: 'በመግባት ላይ...',
          authenticating: 'በማረጋገጥ ላይ...',
          signIn: 'ግባ',
          loginFailed: 'መግባት አልተሳካም',
          firstTime: 'የሲስተሙ አዲስ ተጠቃሚ ነዎት?',
          setPasswordHere: 'እዚህ የይለፍ ቃል ያዘጋጁ',
          copyright: 'ወልዲያ ዩኒቨርሲቲ ቤተ መጻሕፍት ሲስተም © 2025',
          minChars: 'ቢያንስ 6 ፊደላት',
          email: 'ኢሜይል',
        },
      },
    ];
  }

  async getTranslations(lang) {
    if (!['en', 'am'].includes(lang)) {
      throw new Error('Invalid language. Supported languages: en, am');
    }

    const res = await this.db.query('SELECT data FROM translations WHERE lang = $1 LIMIT 1', [lang]);
    if (res.rowCount > 0) return res.rows[0].data || {};

    const def = this.DEFAULT_TRANSLATIONS.find((t) => t.lang === lang);
    if (!def) throw new Error('Language not found');

    await this.db.query(
      `INSERT INTO translations (lang, name, data, created_at, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW(), NOW())
       ON CONFLICT (lang) DO NOTHING`,
      [def.lang, def.name, JSON.stringify(def.data)]
    );
    return def.data;
  }

  async getAvailableLanguages() {
    const res = await this.db.query('SELECT lang, name FROM translations ORDER BY lang ASC');
    if (res.rowCount === 0) {
      return this.DEFAULT_TRANSLATIONS.map((t) => ({ lang: t.lang, name: t.name }));
    }
    return res.rows.map((l) => ({
      lang: l.lang,
      name:
        l.name ||
        (l.lang === 'en' ? 'English' : l.lang === 'am' ? 'Amharic' : l.lang.charAt(0).toUpperCase() + l.lang.slice(1)),
    }));
  }

  async updateTranslations(lang, translations, updatedBy = null) {
    if (!lang || !translations || typeof translations !== 'object') {
      throw new Error('Invalid parameters');
    }
    const existingRes = await this.db.query('SELECT 1 FROM translations WHERE lang = $1 LIMIT 1', [lang]);
    const name = lang === 'en' ? 'English' : lang === 'am' ? 'Amharic' : lang.charAt(0).toUpperCase() + lang.slice(1);
    const res = await this.db.query(
      `INSERT INTO translations (lang, name, data, updated_by, created_at, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, NOW(), NOW())
       ON CONFLICT (lang) DO UPDATE
       SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [lang, name, JSON.stringify(translations), updatedBy || 'system']
    );
    return {
      success: true,
      operation: existingRes.rowCount > 0 ? 'updated' : 'created',
      lang,
      modifiedCount: res.rowCount,
    };
  }

  async addLanguage(lang, translations, languageName = null) {
    if (!lang || !translations) throw new Error('Language code and translations are required');
    const existing = await this.db.query('SELECT 1 FROM translations WHERE lang = $1 LIMIT 1', [lang]);
    if (existing.rowCount > 0) throw new Error(`Language '${lang}' already exists`);

    const name = languageName || lang.charAt(0).toUpperCase() + lang.slice(1);
    const res = await this.db.query(
      `INSERT INTO translations (lang, name, data, created_at, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW(), NOW())
       RETURNING *`,
      [lang, name, JSON.stringify(translations)]
    );
    return {
      success: true,
      message: `Language '${lang}' added successfully`,
      language: mapTranslation(res.rows[0]),
    };
  }

  async deleteLanguage(lang) {
    if (!lang) throw new Error('Language code is required');
    if (['en', 'am'].includes(lang)) {
      throw new Error(`Language '${lang}' is protected and cannot be deleted`);
    }
    const res = await this.db.query('DELETE FROM translations WHERE lang = $1', [lang]);
    return {
      success: res.rowCount > 0,
      deletedCount: res.rowCount,
      message: res.rowCount > 0 ? `Language '${lang}' deleted successfully` : `Language '${lang}' not found`,
    };
  }

  async getAllTranslationsFormatted() {
    const res = await this.db.query('SELECT * FROM translations ORDER BY lang ASC');
    const languages = res.rows.map(mapTranslation);

    const allKeys = new Set();
    languages.forEach((l) => {
      if (l.data) Object.keys(l.data).forEach((k) => allKeys.add(k));
    });

    const formatted = Array.from(allKeys).map((key) => {
      const keyData = { key };
      languages.forEach((l) => {
        keyData[l.lang] = l.data?.[key] || '';
      });
      return keyData;
    });

    return {
      keys: formatted,
      languages: languages.map((l) => ({ lang: l.lang, name: l.name || l.lang })),
      totalKeys: allKeys.size,
      totalLanguages: languages.length,
    };
  }

  async searchTranslations(searchTerm, lang = null) {
    const res = lang
      ? await this.db.query('SELECT * FROM translations WHERE lang = $1', [lang])
      : await this.db.query('SELECT * FROM translations');
    const needle = searchTerm.toLowerCase();
    const results = [];

    res.rows.forEach((language) => {
      const data = language.data || {};
      Object.entries(data).forEach(([key, value]) => {
        const keyMatch = key.toLowerCase().includes(needle);
        const valMatch = String(value).toLowerCase().includes(needle);
        if (keyMatch || valMatch) {
          results.push({
            lang: language.lang,
            key,
            value,
            matches: { key: keyMatch, value: valMatch },
          });
        }
      });
    });

    return { results, total: results.length, searchTerm, langFilter: lang };
  }

  async getTranslationStats() {
    const res = await this.db.query('SELECT * FROM translations ORDER BY lang ASC');
    const languages = res.rows.map(mapTranslation);
    const totalKeys = new Set();

    const stats = languages.map((l) => {
      const keys = l.data ? Object.keys(l.data) : [];
      keys.forEach((k) => totalKeys.add(k));
      return {
        lang: l.lang,
        name: l.name || l.lang,
        keyCount: keys.length,
        lastUpdated: l.updatedAt || l.createdAt,
        completeness: keys.length > 0 ? 'Complete' : 'Empty',
      };
    });

    return {
      totalLanguages: languages.length,
      totalKeys: totalKeys.size,
      languages: stats,
      lastUpdated: new Date(),
    };
  }

  async exportTranslations(format = 'json') {
    if (format !== 'json') throw new Error(`Format '${format}' not supported`);
    const res = await this.db.query('SELECT lang, data FROM translations ORDER BY lang ASC');
    const exportData = {};
    res.rows.forEach((l) => {
      exportData[l.lang] = l.data || {};
    });
    return { format: 'json', data: exportData, timestamp: new Date().toISOString() };
  }

  async importTranslations(importData, merge = true, importedBy = null) {
    if (!importData || typeof importData !== 'object') throw new Error('Invalid import data');
    const results = [];

    for (const [lang, translations] of Object.entries(importData)) {
      if (!translations || typeof translations !== 'object') {
        results.push({ lang, success: false, error: 'Invalid translations format' });
        continue;
      }

      try {
        const existingRes = await this.db.query('SELECT data FROM translations WHERE lang = $1 LIMIT 1', [lang]);
        const existing = existingRes.rows[0];

        if (existing && merge) {
          const merged = { ...(existing.data || {}), ...translations };
          await this.db.query(
            'UPDATE translations SET data = $1::jsonb, updated_by = $2, updated_at = NOW() WHERE lang = $3',
            [JSON.stringify(merged), importedBy || 'import', lang]
          );
          results.push({
            lang,
            success: true,
            operation: 'merged',
            keysAdded: Object.keys(translations).length,
            totalKeys: Object.keys(merged).length,
          });
        } else {
          await this.updateTranslations(lang, translations, importedBy || 'import');
          results.push({
            lang,
            success: true,
            operation: existing ? 'replaced' : 'created',
            keysAdded: Object.keys(translations).length,
          });
        }
      } catch (error) {
        results.push({ lang, success: false, error: error.message });
      }
    }

    return {
      success: true,
      results,
      totalProcessed: results.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    };
  }

  async getMissingTranslations(lang) {
    const res = await this.db.query('SELECT lang, data FROM translations');
    const allKeys = new Set();
    res.rows.forEach((l) => {
      if (l.data) Object.keys(l.data).forEach((k) => allKeys.add(k));
    });

    const target = res.rows.find((l) => l.lang === lang);
    const targetKeys = target?.data ? Object.keys(target.data) : [];
    const missingKeys = Array.from(allKeys).filter((k) => !targetKeys.includes(k));
    const english = res.rows.find((l) => l.lang === 'en');
    const referenceValues = {};
    missingKeys.forEach((k) => {
      referenceValues[k] = english?.data?.[k] || '';
    });

    return {
      lang,
      missingCount: missingKeys.length,
      totalKeys: allKeys.size,
      missingKeys,
      referenceValues,
      completeness:
        allKeys.size > 0 && targetKeys.length > 0
          ? ((targetKeys.length / allKeys.size) * 100).toFixed(1) + '%'
          : '0%',
    };
  }

  async initializeDefaultTranslations() {
    const initialized = [];
    for (const def of this.DEFAULT_TRANSLATIONS) {
      const res = await this.db.query(
        `INSERT INTO translations (lang, name, data, created_at, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW(), NOW())
         ON CONFLICT (lang) DO NOTHING`,
        [def.lang, def.name, JSON.stringify(def.data)]
      );
      if (res.rowCount > 0) initialized.push(def.lang);
    }
    return {
      success: true,
      initialized,
      message:
        initialized.length > 0
          ? `Initialized languages: ${initialized.join(', ')}`
          : 'All default languages already exist',
    };
  }
}

export function initTranslationModel(db) {
  return new TranslationModel(db);
}

export default TranslationModel;
