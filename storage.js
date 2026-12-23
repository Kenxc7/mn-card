(() => {
  'use strict';

  const BANNER_STORAGE_KEY = 'profile_custom_banner_v1';
  const NOTEBOOK_STORAGE_KEY = 'profile_memory_book_v1';
  const THEME_STORAGE_KEY = 'profile_theme_v1';
  const MOMENTS_STORAGE_KEY = 'profile_moments_v1';
  const PROFILE_STORAGE_KEY = 'profile_identity_v1';
  const SOCIALS_STORAGE_KEY = 'profile_socials_v1';
  const STATS_STORAGE_KEY = 'profile_stats_v1';
  const GAMES_STORAGE_KEY = 'profile_game_accounts_v1';
  const VISIT_SESSION_KEY = 'mn_visit_counted_session_v1';
  const DEFAULT_VISIT_COOLDOWN_MS = 30 * 60 * 1000;
  const DEFAULT_STATS_RECORD = {
    visits: 128,
    followers: 11,
    likes: 6,
    hasFollowed: false,
    hasLiked: false,
    lastVisitAt: null,
    updatedAt: null,
  };
  const AUDIO_TRACK_STORAGE_KEY = 'profile_selected_track_v1';
  const AUDIO_LIKED_STORAGE_KEY = 'profile_liked_tracks_v1';
  const AUDIO_VOLUME_STORAGE_KEY = 'profile_audio_volume_v1';
  const AUDIO_MUTED_STORAGE_KEY = 'profile_audio_muted_v1';
  const AUDIO_SOURCE_STORAGE_KEY = 'profile_audio_source_v1';
  const AUDIO_DEFAULT_VOLUME = 0.85;
  const ALLOWED_AUDIO_SOURCES = new Set(['audius', 'itunes', 'radio']);
  const AUDIUS_BASE = 'https://api.audius.co/v1';
  const AUDIUS_APP_NAME = 'profile_hub';
  const DEFAULT_THEME_ID = 'pastel-aura';
  const ALLOWED_THEME_IDS = new Set([
    'pastel-aura',
    'midnight-velvet',
    'matcha-cream',
    'rose-quartz',
  ]);
  const MAX_BANNER_WIDTH = 1200;
  const BANNER_JPEG_QUALITY = 0.82;
  const MAX_NOTEBOOK_WIDTH = 900;
  const NOTEBOOK_JPEG_QUALITY = 0.80;
  const MAX_MOMENTS_WIDTH = 1000;
  const MOMENTS_JPEG_QUALITY = 0.80;
  const AVATAR_SIZE = 400;
  const AVATAR_JPEG_QUALITY = 0.82;
  const MAX_CAPTION_LENGTH = 60;
  const MAX_NOTE_LABEL_LENGTH = 32;
  const MAX_NOTE_TEXT_LENGTH = 220;
  const DEFAULT_PAGE1_NOTE_LABEL = 'VOL. 01 • KEEPSAKES';
  const DEFAULT_PAGE1_NOTE_TEXT = 'cozy moments &\nsnapshots';
  const MAX_MOMENT_CAPTION_LENGTH = 40;
  const MAX_DISPLAY_NAME = 40;
  const MAX_HANDLE = 30;
  const MAX_WELCOME_BADGE = 40;
  const MAX_NOTE_HEADING = 32;
  const MAX_NOTE_SUBTITLE = 60;
  const MAX_NOTE_BIO = 140;
  const MAX_TAGS_COUNT = 5;
  const MAX_TAG_LENGTH = 20;
  const MAX_SOCIAL_LABEL = 24;
  const MAX_SOCIAL_HANDLE = 40;
  const MAX_SOCIAL_URL = 200;
  const ALLOWED_PLATFORMS = new Set([
    'instagram', 'tiktok', 'facebook', 'x', 'youtube', 'pinterest',
    'spotify', 'github', 'linkedin', 'threads', 'discord', 'twitch',
    'telegram', 'website',
  ]);
  const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);
  const ALLOWED_SOURCES = new Set(['default', 'local', 'remote']);

  const DEFAULT_NOTEBOOK_PAGES = [
    {
      id: 'default-selfie',
      imageUrl: 'assets/images/selfie.jpg',
      caption: 'Selfie — GRWM look',
      noteLabel: DEFAULT_PAGE1_NOTE_LABEL,
      noteText: DEFAULT_PAGE1_NOTE_TEXT,
      sticker: 'you so pretty cute! ✨',
      source: 'default',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'default-cafe',
      imageUrl: 'assets/images/moments/moment-1.jpg',
      caption: 'Cozy cafe catch-ups',
      noteLabel: '',
      noteText: '',
      source: 'default',
      createdAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'default-vinyl',
      imageUrl: 'assets/images/moments/moment-3.jpg',
      caption: 'Late-night vinyl & notes',
      noteLabel: '',
      noteText: '',
      source: 'default',
      createdAt: '2026-01-03T00:00:00.000Z',
    },
  ];

  const cloneDefaultPages = () => DEFAULT_NOTEBOOK_PAGES.map((item) => ({ ...item }));

  /**
   * Returns a clean default banner record matching the future DB schema.
   * @returns {{ url: string | null, source: 'default' | 'local' | 'remote', updatedAt: string | null }}
   */
  const createDefaultRecord = () => ({
    url: null,
    source: 'default',
    updatedAt: null,
  });

  const isValidStoredUrl = (url, allowRelativeAssets = false) => {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    return (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      (allowRelativeAssets && trimmed.startsWith('assets/'))
    );
  };

  const normalizeRecord = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (!ALLOWED_SOURCES.has(raw.source)) return null;

    if (raw.source === 'default') {
      return createDefaultRecord();
    }

    if (!isValidStoredUrl(raw.url)) return null;

    return {
      url: raw.url,
      source: raw.source,
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt
        : null,
    };
  };

  const clearCorruptedStorage = () => {
    try {
      window.localStorage.removeItem(BANNER_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted modes
    }
  };

  const validateImageFile = (file) => {
    if (!(file instanceof File) && !(file instanceof Blob)) {
      throw new Error('Please choose a valid image file.');
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throw new Error('Please select a JPG, PNG, or WebP image.');
    }
  };

  /**
   * Decodes, resizes, and JPEG-compresses an uploaded image file
   * using an offscreen <canvas> so data URLs stay well inside ~5 MB localStorage quotas.
   */
  const compressImageFile = (file, maxWidth = MAX_BANNER_WIDTH, quality = BANNER_JPEG_QUALITY) =>
    new Promise((resolve, reject) => {
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        reject(new Error('Image processing is unavailable in this browser.'));
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      const cleanup = () => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore revoke failure
        }
      };

      img.onload = () => {
        try {
          const naturalWidth = img.naturalWidth || img.width;
          const naturalHeight = img.naturalHeight || img.height;
          if (!naturalWidth || !naturalHeight) {
            cleanup();
            reject(new Error('Could not read image dimensions.'));
            return;
          }

          const scale = naturalWidth > maxWidth
            ? maxWidth / naturalWidth
            : 1;
          const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
          const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            cleanup();
            reject(new Error('Could not initialize canvas image processor.'));
            return;
          }

          // Fill soft white backdrop before JPEG encode so transparent PNG/WebP edges stay clean.
          ctx.fillStyle = '#FAF8F5';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          cleanup();
          resolve(dataUrl);
        } catch {
          cleanup();
          reject(new Error('Failed to process the selected image.'));
        }
      };

      img.onerror = () => {
        cleanup();
        reject(new Error('Could not decode that image file. Please try another photo.'));
      };

      img.src = objectUrl;
    });

  /**
   * Center-crops and resizes an uploaded image into a square JPEG data URL
   * (400x400, quality 0.82) for profile avatars.
   */
  const cropSquareImageFile = (file, size = AVATAR_SIZE, quality = AVATAR_JPEG_QUALITY) =>
    new Promise((resolve, reject) => {
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        reject(new Error('Image processing is unavailable in this browser.'));
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      const cleanup = () => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore revoke failure
        }
      };

      img.onload = () => {
        try {
          const nw = img.naturalWidth || img.width;
          const nh = img.naturalHeight || img.height;
          if (!nw || !nh) {
            cleanup();
            reject(new Error('Could not read image dimensions.'));
            return;
          }

          const side = Math.min(nw, nh);
          const sx = Math.max(0, (nw - side) / 2);
          const sy = Math.max(0, (nh - side) / 2);

          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            cleanup();
            reject(new Error('Could not initialize canvas image processor.'));
            return;
          }

          ctx.fillStyle = '#FAF8F5';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          cleanup();
          resolve(dataUrl);
        } catch {
          cleanup();
          reject(new Error('Failed to crop the selected avatar image.'));
        }
      };

      img.onerror = () => {
        cleanup();
        reject(new Error('Could not decode that image file. Please try another photo.'));
      };

      img.src = objectUrl;
    });

  /**
   * Normalizes and strictly validates social link URLs.
   * Allows ONLY https:, http:, or mailto: schemes; blocks javascript:, data:, vbscript:.
   */
  const normalizeAndValidateSocialUrl = (rawInput) => {
    const trimmed = typeof rawInput === 'string' ? rawInput.trim().slice(0, MAX_SOCIAL_URL) : '';
    if (!trimmed) {
      throw new Error('Please enter a valid https://, http://, or mailto: link');
    }

    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:')
    ) {
      throw new Error('Please enter a valid https://, http://, or mailto: link');
    }

    let candidate = trimmed;
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(candidate);
    if (!hasScheme) {
      if (/^[^\s]+\.[^\s]+/.test(candidate)) {
        candidate = `https://${candidate}`;
      } else {
        throw new Error('Please enter a valid https://, http://, or mailto: link');
      }
    }

    let parsed;
    try {
      parsed = new URL(candidate);
    } catch {
      throw new Error('Please enter a valid https://, http://, or mailto: link');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:' && parsed.protocol !== 'mailto:') {
      throw new Error('Please enter a valid https://, http://, or mailto: link');
    }

    if (parsed.protocol === 'mailto:') {
      return candidate;
    }

    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      throw new Error('Please enter a valid https://, http://, or mailto: link');
    }

    return parsed.href;
  };

  /**
   * Database-ready storage adapter for the Hero Banner.
   * All persistence is encapsulated behind async methods so migrating from
   * localStorage to Supabase/Firebase/S3 requires editing only this file.
   */
  const BannerStore = {
    /**
     * Reads the active banner record safely.
     * @returns {Promise<{ url: string | null, source: 'default' | 'local' | 'remote', updatedAt: string | null }>}
     */
    async get() {
      let raw = null;
      try {
        raw = window.localStorage.getItem(BANNER_STORAGE_KEY);
      } catch {
        return createDefaultRecord();
      }

      if (!raw) {
        return createDefaultRecord();
      }

      try {
        const parsed = JSON.parse(raw);
        const normalized = normalizeRecord(parsed);
        if (!normalized) {
          clearCorruptedStorage();
          return createDefaultRecord();
        }
        return normalized;
      } catch {
        clearCorruptedStorage();
        return createDefaultRecord();
      }
    },

    /**
     * Validates, resizes, and saves a user-selected banner image.
     * @param {File} file
     * @returns {Promise<{ record: { url: string, source: 'local' | 'remote', updatedAt: string }, persisted: boolean, warning?: string }>}
     */
    async save(file) {
      if (!file || !ALLOWED_MIME_TYPES.has(file.type)) {
        throw new Error('Unsupported file type. Please choose a JPG, PNG, or WebP image.');
      }

      const dataUrl = await compressImageFile(file, MAX_BANNER_WIDTH, BANNER_JPEG_QUALITY);
      const record = {
        url: dataUrl,
        source: 'local',
        updatedAt: new Date().toISOString(),
      };

      /*
       * TODO (Future Database Migration):
       * 1. Upload original/resized image Blob (canvas.toBlob) to object storage (e.g., Supabase Storage / S3):
       *      const { data, error } = await supabase.storage.from('banners').upload(path, blob, { upsert: true });
       * 2. Resolve the public HTTPS CDN URL:
       *      const { data: { publicUrl } } = supabase.storage.from('banners').getPublicUrl(data.path);
       * 3. Upsert `profiles.banner_url` and `updated_at` in PostgreSQL:
       *      await supabase.from('profiles').upsert({ id: profileId, banner_url: publicUrl, updated_at: record.updatedAt });
       * 4. Return `{ record: { url: publicUrl, source: 'remote', updatedAt: record.updatedAt }, persisted: true }`.
       */

      try {
        window.localStorage.setItem(BANNER_STORAGE_KEY, JSON.stringify(record));
        return {
          record,
          persisted: true,
        };
      } catch {
        return {
          record,
          persisted: false,
          warning: 'Banner previewing for this session only (browser storage quota exceeded).',
        };
      }
    },

    /**
     * Removes any custom banner override and returns the default record.
     * @returns {Promise<{ url: string | null, source: 'default', updatedAt: string | null }>}
     */
    async remove() {
      try {
        window.localStorage.removeItem(BANNER_STORAGE_KEY);
      } catch {
        // Ignore storage removal errors
      }
      return createDefaultRecord();
    },
  };

  const sanitizeNoteLabel = (val) => (
    typeof val === 'string' ? val.trim().slice(0, MAX_NOTE_LABEL_LENGTH) : ''
  );

  const sanitizeNoteText = (val) => (
    typeof val === 'string' ? val.replace(/\r\n/g, '\n').trim().slice(0, MAX_NOTE_TEXT_LENGTH) : ''
  );

  const normalizeNotebookPage = (raw, index = 0) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
    if (!ALLOWED_SOURCES.has(raw.source)) return null;
    if (!isValidStoredUrl(raw.imageUrl, raw.source === 'default')) return null;

    const caption = typeof raw.caption === 'string'
      ? raw.caption.trim().slice(0, MAX_CAPTION_LENGTH)
      : '';
    // Only backfill Page 1 defaults when properties were never saved; preserve user-cleared '' strings!
    const noteLabel = typeof raw.noteLabel === 'string'
      ? sanitizeNoteLabel(raw.noteLabel)
      : (index === 0 ? DEFAULT_PAGE1_NOTE_LABEL : '');
    const noteText = typeof raw.noteText === 'string'
      ? sanitizeNoteText(raw.noteText)
      : (index === 0 ? DEFAULT_PAGE1_NOTE_TEXT : '');

    const page = {
      id: raw.id.trim(),
      imageUrl: raw.imageUrl.trim(),
      caption: caption || 'Memory snapshot',
      noteLabel,
      noteText,
      source: raw.source,
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? raw.createdAt
        : new Date().toISOString(),
    };

    if (typeof raw.updatedAt === 'string' && raw.updatedAt.trim()) {
      page.updatedAt = raw.updatedAt;
    }

    if (typeof raw.sticker === 'string' && raw.sticker.trim()) {
      page.sticker = raw.sticker.trim();
    }

    return page;
  };

  const readNotebookPagesSync = () => {
    let raw = null;
    try {
      raw = window.localStorage.getItem(NOTEBOOK_STORAGE_KEY);
    } catch {
      return cloneDefaultPages();
    }

    if (!raw) {
      return cloneDefaultPages();
    }

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        window.localStorage.removeItem(NOTEBOOK_STORAGE_KEY);
        return cloneDefaultPages();
      }
      const normalized = parsed.map((item, idx) => normalizeNotebookPage(item, idx)).filter(Boolean);
      if (normalized.length === 0 || normalized.length !== parsed.length) {
        window.localStorage.removeItem(NOTEBOOK_STORAGE_KEY);
        return cloneDefaultPages();
      }
      return normalized;
    } catch {
      try {
        window.localStorage.removeItem(NOTEBOOK_STORAGE_KEY);
      } catch {
        // Ignore storage cleanup errors
      }
      return cloneDefaultPages();
    }
  };

  const writeNotebookPagesSync = (pages) => {
    try {
      window.localStorage.setItem(NOTEBOOK_STORAGE_KEY, JSON.stringify(pages));
      return true;
    } catch {
      return false;
    }
  };

  /**
   * Database-ready async storage adapter for the 3D Memory Notebook.
   * All page reads and writes go through this adapter so switching to a
   * remote database + object storage requires editing only this file.
   */
  const NotebookStore = {
    async getPages() {
      return readNotebookPagesSync();
    },

    async addPage(file, caption = '', noteOptions = {}) {
      if (!file || !ALLOWED_MIME_TYPES.has(file.type)) {
        throw new Error('Unsupported file type. Please choose a JPG, PNG, or WebP image.');
      }

      const dataUrl = await compressImageFile(file, MAX_NOTEBOOK_WIDTH, NOTEBOOK_JPEG_QUALITY);
      const cleanCaption = typeof caption === 'string'
        ? caption.trim().slice(0, MAX_CAPTION_LENGTH)
        : '';
      const cleanNoteLabel = sanitizeNoteLabel(noteOptions?.noteLabel);
      const cleanNoteText = sanitizeNoteText(noteOptions?.noteText);

      const page = {
        id: `page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        imageUrl: dataUrl,
        caption: cleanCaption || 'Memory snapshot',
        noteLabel: cleanNoteLabel,
        noteText: cleanNoteText,
        source: 'local',
        createdAt: new Date().toISOString(),
      };

      /*
       * TODO (Future Database Migration):
       * 1. Upload resized image Blob to object storage (e.g., Supabase Storage / Firebase Storage):
       *      const { data, error } = await supabase.storage.from('notebook').upload(path, blob, { upsert: false });
       * 2. Resolve the public HTTPS CDN URL:
       *      const { data: { publicUrl } } = supabase.storage.from('notebook').getPublicUrl(data.path);
       * 3. Insert row into `notebook_pages` table (`profile_id`, `image_url`, `caption`, `note_label`, `note_text`, `source: 'remote'`, `created_at`):
       *      const { data: row } = await supabase.from('notebook_pages').insert({ ... }).select().single();
       * 4. Return `{ page: row, persisted: true }`.
       */

      const currentPages = readNotebookPagesSync();
      const updatedPages = [...currentPages, page];
      const persisted = writeNotebookPagesSync(updatedPages);

      if (persisted) {
        return { page, pages: updatedPages, persisted: true };
      }

      return {
        page,
        pages: updatedPages,
        persisted: false,
        warning: 'Photo previewing for this session only (browser storage quota exceeded).',
      };
    },

    async updatePageNote(pageId, { noteLabel = '', noteText = '' } = {}) {
      if (typeof pageId !== 'string' || !pageId.trim()) return null;
      const currentPages = readNotebookPagesSync();
      const idx = currentPages.findIndex((item) => item.id === pageId);
      if (idx === -1) return null;

      /*
       * TODO (Future Database Migration):
       * Update `note_label`, `note_text`, and `updated_at` on `notebook_pages`:
       *   await supabase.from('notebook_pages').update({
       *     note_label: cleanLabel,
       *     note_text: cleanText,
       *     updated_at: updatedAt,
       *   }).eq('id', pageId);
       */
      const updatedPage = {
        ...currentPages[idx],
        noteLabel: sanitizeNoteLabel(noteLabel),
        noteText: sanitizeNoteText(noteText),
        updatedAt: new Date().toISOString(),
      };
      const updatedPages = [...currentPages];
      updatedPages[idx] = updatedPage;
      writeNotebookPagesSync(updatedPages);
      return updatedPage;
    },

    async deletePage(id) {
      const currentPages = readNotebookPagesSync();
      const updatedPages = currentPages.filter((item) => item.id !== id || item.source === 'default');
      writeNotebookPagesSync(updatedPages);
      return updatedPages;
    },

    async resetDefaults() {
      const defaults = cloneDefaultPages();
      writeNotebookPagesSync(defaults);
      return defaults;
    },
  };

  const ThemeStore = {
    async get() {
      try {
        const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (!raw) {
          return { themeId: DEFAULT_THEME_ID, updatedAt: null };
        }
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.themeId === 'string' && ALLOWED_THEME_IDS.has(parsed.themeId)) {
          return {
            themeId: parsed.themeId,
            updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
          };
        }
      } catch {
        // Ignore corrupted JSON or restricted storage; fall back cleanly to default theme
      }
      return { themeId: DEFAULT_THEME_ID, updatedAt: null };
    },

    async save(themeId) {
      if (typeof themeId !== 'string' || !ALLOWED_THEME_IDS.has(themeId)) {
        throw new Error('Unknown theme selection.');
      }

      const record = {
        themeId,
        updatedAt: new Date().toISOString(),
      };

      /*
       * TODO (Future Database Migration):
       * Upsert the owner's active theme on the `profiles` table (`profiles.theme_id`):
       *   await supabase.from('profiles').upsert({ id: profileId, theme_id: themeId, updated_at: record.updatedAt });
       * Note: Visitors can still preview/store their chosen theme locally in `profile_theme_v1`
       * while authenticated owners persist the canonical `profiles.theme_id` default.
       */
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(record));
        return { ...record, persisted: true };
      } catch {
        return { ...record, persisted: false };
      }
    },
  };

  /* ========================================================================
     Favorite Moments Adapter (window.MomentsStore)
     ======================================================================== */
  let defaultMomentsSeed = [];

  const normalizeMomentRecord = (item, index = 0) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    if (!isValidStoredUrl(item.imageUrl, true)) return null;

    const cleanCaption = typeof item.caption === 'string'
      ? item.caption.trim().slice(0, MAX_MOMENT_CAPTION_LENGTH)
      : '';
    if (!cleanCaption) return null;

    const cleanReaction = typeof item.reaction === 'string' && item.reaction.trim()
      ? item.reaction.trim().slice(0, 8)
      : '❤️';

    const source = ALLOWED_SOURCES.has(item.source) ? item.source : 'default';
    const updatedAt = typeof item.updatedAt === 'string' && item.updatedAt.trim()
      ? item.updatedAt.trim()
      : '';
    // Keep createdAt empty for built-in default samples (never fabricate fake dates);
    // for legacy custom moments missing createdAt, fall back cleanly to updatedAt.
    let createdAt = '';
    if (typeof item.createdAt === 'string' && item.createdAt.trim()) {
      createdAt = item.createdAt.trim();
    } else if (source !== 'default' && updatedAt) {
      createdAt = updatedAt;
    }

    return {
      id: typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `moment-${index + 1}`,
      imageUrl: item.imageUrl.trim(),
      caption: cleanCaption,
      reaction: cleanReaction,
      source,
      createdAt,
      updatedAt: updatedAt || (source !== 'default' ? new Date().toISOString() : ''),
    };
  };

  const cloneSeedMoments = (fallbackDefaults) => {
    const source = Array.isArray(fallbackDefaults) && fallbackDefaults.length > 0
      ? fallbackDefaults
      : defaultMomentsSeed;
    return source
      .map((item, idx) => normalizeMomentRecord(item, idx))
      .filter(Boolean)
      .map((item) => ({ ...item }));
  };

  const readMomentsSync = (fallbackDefaults) => {
    try {
      const raw = window.localStorage.getItem(MOMENTS_STORAGE_KEY);
      if (raw === null) {
        return cloneSeedMoments(fallbackDefaults);
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return cloneSeedMoments(fallbackDefaults);
      }

      // Preserve explicit empty gallery when user deleted all moments
      if (parsed.length === 0) {
        return [];
      }

      const normalized = parsed.map((item, idx) => normalizeMomentRecord(item, idx));
      if (normalized.some((item) => item === null)) {
        return cloneSeedMoments(fallbackDefaults);
      }

      return normalized;
    } catch {
      return cloneSeedMoments(fallbackDefaults);
    }
  };

  const writeMomentsSync = (moments) => {
    try {
      window.localStorage.setItem(MOMENTS_STORAGE_KEY, JSON.stringify(moments));
      return true;
    } catch {
      return false;
    }
  };

  const createMomentId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  };

  const MomentsStore = {
    initDefaults(seedArray) {
      defaultMomentsSeed = cloneSeedMoments(seedArray);
      return cloneSeedMoments();
    },

    async getAll(fallbackDefaults) {
      return readMomentsSync(fallbackDefaults);
    },

    async add({ file, caption, reaction }) {
      validateImageFile(file);
      const dataUrl = await compressImageFile(file, MAX_MOMENTS_WIDTH, MOMENTS_JPEG_QUALITY);
      const cleanCaption = typeof caption === 'string'
        ? caption.trim().slice(0, MAX_MOMENT_CAPTION_LENGTH)
        : '';
      const cleanReaction = typeof reaction === 'string' && reaction.trim()
        ? reaction.trim().slice(0, 8)
        : '❤️';

      const nowIso = new Date().toISOString();
      const moment = {
        id: createMomentId(),
        imageUrl: dataUrl,
        caption: cleanCaption || 'Memory moment',
        reaction: cleanReaction,
        source: 'local',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      /*
       * TODO (Future Database Migration):
       * 1. Upload resized Blob to object storage (e.g., Supabase Storage `moments` bucket):
       *      const { data } = await supabase.storage.from('moments').upload(path, blob);
       * 2. Resolve the public HTTPS CDN URL (`getPublicUrl(data.path)`).
       * 3. Insert row into `moments` table (`id`, `profile_id`, `image_url`, `caption`, `reaction`, `sort_order`, `created_at timestamptz default now()`, `updated_at`):
       *      await supabase.from('moments').insert({ ... });
       */
      const current = readMomentsSync();
      const updated = [...current, moment];
      const persisted = writeMomentsSync(updated);

      if (persisted) {
        return { moment, moments: updated, persisted: true };
      }

      return {
        moment,
        moments: updated,
        persisted: false,
        warning: 'Moment added for this session only (browser storage quota exceeded).',
      };
    },

    async update(id, { file, caption, reaction }) {
      const current = readMomentsSync();
      const idx = current.findIndex((item) => item.id === id);
      if (idx === -1) {
        throw new Error('Moment could not be found.');
      }

      const existing = current[idx];
      let nextImageUrl = existing.imageUrl;
      let nextSource = existing.source;

      if (file) {
        validateImageFile(file);
        nextImageUrl = await compressImageFile(file, MAX_MOMENTS_WIDTH, MOMENTS_JPEG_QUALITY);
        nextSource = 'local';
      }

      const cleanCaption = typeof caption === 'string'
        ? caption.trim().slice(0, MAX_MOMENT_CAPTION_LENGTH)
        : '';
      const cleanReaction = typeof reaction === 'string' && reaction.trim()
        ? reaction.trim().slice(0, 8)
        : existing.reaction;

      const nowIso = new Date().toISOString();
      // Preserve original createdAt when editing/updating; backfill legacy custom entries safely
      const preservedCreatedAt = (typeof existing.createdAt === 'string' && existing.createdAt.trim())
        ? existing.createdAt.trim()
        : (existing.source !== 'default'
          ? (existing.updatedAt || nowIso)
          : (file ? nowIso : ''));

      const updatedMoment = {
        ...existing,
        imageUrl: nextImageUrl,
        caption: cleanCaption || existing.caption,
        reaction: cleanReaction,
        source: nextSource,
        createdAt: preservedCreatedAt,
        updatedAt: nowIso,
      };

      /*
       * TODO (Future Database Migration):
       * If a new file is present, upload to Storage bucket and resolve public HTTPS URL;
       * then update the matching row in `moments` table by `id` (`caption`, `reaction`, `image_url`, `updated_at`).
       */
      const updated = current.map((item) => (item.id === id ? updatedMoment : item));
      const persisted = writeMomentsSync(updated);

      if (persisted) {
        return { moment: updatedMoment, moments: updated, persisted: true };
      }

      return {
        moment: updatedMoment,
        moments: updated,
        persisted: false,
        warning: 'Moment changes active for this session only (browser storage quota exceeded).',
      };
    },

    async remove(id) {
      /*
       * TODO (Future Database Migration):
       * Delete row from `moments` table by `id` (and remove orphaned object from Storage bucket if `source === 'remote'`).
       */
      const current = readMomentsSync();
      const updated = current.filter((item) => item.id !== id);
      const persisted = writeMomentsSync(updated);
      return { moments: updated, persisted };
    },

    async resetDefaults(fallbackDefaults) {
      try {
        window.localStorage.removeItem(MOMENTS_STORAGE_KEY);
      } catch {
        // Ignore restricted storage errors
      }
      return cloneSeedMoments(fallbackDefaults);
    },
  };

  /* ========================================================================
     Profile Identity & Flow's Note Adapter (window.ProfileStore)
     ======================================================================== */
  const LEGACY_DEFAULT_NAMES = new Set([
    'aeri / augustflow',
    'aeri/augustflow',
    'aeri / august flow',
  ]);
  const LEGACY_DEFAULT_HANDLES = new Set(['@augustflow', 'augustflow']);

  let defaultProfileSeed = {
    displayName: 'M&N Card',
    handle: '@mncard',
    welcomeBadge: '✨ Welcome to my corner',
    noteHeading: "Flow's note",
    noteSubtitle: 'welcome to my digital tambayan.',
    noteBio: 'cozy playlists, late-night games, and daily snaps.',
    tags: ['#music', '#stargirl', '#cozy vibes'],
    avatarUrl: 'assets/images/profile.jpg',
    avatarSource: 'default',
    updatedAt: null,
  };

  const normalizeHandle = (raw, fallback = '@mncard') => {
    if (typeof raw !== 'string') return fallback;
    const cleaned = raw.trim().replace(/^@+/, '').replace(/\s+/g, '').slice(0, MAX_HANDLE - 1);
    return cleaned ? `@${cleaned}` : fallback;
  };

  const normalizeTags = (raw, fallback = []) => {
    const arr = Array.isArray(raw)
      ? raw
      : typeof raw === 'string'
        ? raw.split(',')
        : null;
    if (!arr) return [...fallback];

    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (typeof item !== 'string') continue;
      const body = item.trim().replace(/^#+/, '').slice(0, MAX_TAG_LENGTH - 1);
      if (!body) continue;
      const key = body.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(`#${body}`);
      if (out.length >= MAX_TAGS_COUNT) break;
    }
    return out;
  };

  const normalizeProfileRecord = (raw, fallback = defaultProfileSeed) => {
    const base = { ...defaultProfileSeed, ...(fallback || {}) };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ...base, tags: [...(base.tags || [])] };
    }

    const displayName = typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim().slice(0, MAX_DISPLAY_NAME)
      : base.displayName;
    const handle = typeof raw.handle === 'string' && raw.handle.trim()
      ? normalizeHandle(raw.handle, base.handle)
      : base.handle;
    const welcomeBadge = typeof raw.welcomeBadge === 'string'
      ? raw.welcomeBadge.trim().slice(0, MAX_WELCOME_BADGE)
      : base.welcomeBadge;
    const noteHeading = typeof raw.noteHeading === 'string' && raw.noteHeading.trim()
      ? raw.noteHeading.trim().slice(0, MAX_NOTE_HEADING)
      : base.noteHeading;
    const noteSubtitle = typeof raw.noteSubtitle === 'string'
      ? raw.noteSubtitle.trim().slice(0, MAX_NOTE_SUBTITLE)
      : base.noteSubtitle;
    const noteBio = typeof raw.noteBio === 'string'
      ? raw.noteBio.trim().slice(0, MAX_NOTE_BIO)
      : base.noteBio;
    const tags = Array.isArray(raw.tags)
      ? normalizeTags(raw.tags, base.tags)
      : [...(base.tags || [])];

    const avatarSource = ALLOWED_SOURCES.has(raw.avatarSource)
      ? raw.avatarSource
      : base.avatarSource;
    let avatarUrl = base.avatarUrl;
    if (avatarSource === 'default') {
      avatarUrl = base.avatarUrl;
    } else if (isValidStoredUrl(raw.avatarUrl, true)) {
      avatarUrl = raw.avatarUrl.trim();
    } else {
      avatarUrl = base.avatarUrl;
    }

    return {
      displayName,
      handle,
      welcomeBadge,
      noteHeading,
      noteSubtitle,
      noteBio,
      tags,
      avatarUrl,
      avatarSource: avatarUrl === base.avatarUrl && avatarSource === 'default' ? 'default' : avatarSource,
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt : null,
    };
  };

  const readProfileSync = (fallbackDefaults) => {
    const base = normalizeProfileRecord(fallbackDefaults || defaultProfileSeed, defaultProfileSeed);
    try {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      let migrated = false;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rawName = typeof parsed.displayName === 'string' ? parsed.displayName.trim().toLowerCase() : '';
        if (LEGACY_DEFAULT_NAMES.has(rawName)) {
          parsed.displayName = 'M&N Card';
          migrated = true;
        }
        const rawHandle = typeof parsed.handle === 'string' ? parsed.handle.trim().toLowerCase() : '';
        if (LEGACY_DEFAULT_HANDLES.has(rawHandle)) {
          parsed.handle = '@mncard';
          migrated = true;
        }
      }
      const normalized = normalizeProfileRecord(parsed, base);
      if (migrated) {
        writeProfileSync(normalized);
      }
      return normalized;
    } catch {
      return base;
    }
  };

  const writeProfileSync = (record) => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  };

  const ProfileStore = {
    initDefaults(seed) {
      defaultProfileSeed = normalizeProfileRecord(seed, defaultProfileSeed);
      return { ...defaultProfileSeed, tags: [...defaultProfileSeed.tags] };
    },

    async get(fallbackDefaults) {
      return readProfileSync(fallbackDefaults);
    },

    async save(updates = {}, avatarFile = null) {
      const current = readProfileSync();
      let nextAvatarUrl = current.avatarUrl;
      let nextAvatarSource = current.avatarSource;

      if (avatarFile) {
        validateImageFile(avatarFile);
        nextAvatarUrl = await cropSquareImageFile(avatarFile, AVATAR_SIZE, AVATAR_JPEG_QUALITY);
        nextAvatarSource = 'local';
      } else if (updates.avatarSource === 'default') {
        nextAvatarUrl = defaultProfileSeed.avatarUrl;
        nextAvatarSource = 'default';
      }

      const nextRecord = normalizeProfileRecord(
        {
          ...current,
          displayName: typeof updates.displayName === 'string' ? updates.displayName : current.displayName,
          handle: typeof updates.handle === 'string' ? updates.handle : current.handle,
          welcomeBadge: typeof updates.welcomeBadge === 'string' ? updates.welcomeBadge : current.welcomeBadge,
          noteHeading: typeof updates.noteHeading === 'string' ? updates.noteHeading : current.noteHeading,
          noteSubtitle: typeof updates.noteSubtitle === 'string' ? updates.noteSubtitle : current.noteSubtitle,
          noteBio: typeof updates.noteBio === 'string' ? updates.noteBio : current.noteBio,
          tags: updates.tags !== undefined ? normalizeTags(updates.tags, []) : current.tags,
          avatarUrl: nextAvatarUrl,
          avatarSource: nextAvatarSource,
          updatedAt: new Date().toISOString(),
        },
        defaultProfileSeed
      );

      /*
       * TODO (Future Database Migration):
       * 1. If avatarFile is provided, upload the 400x400 Blob to Storage bucket (e.g., `avatars`).
       * 2. Resolve public HTTPS CDN URL (`getPublicUrl(data.path)`).
       * 3. Upsert `profiles` row (`display_name`, `handle`, `welcome_badge`, `note_heading`,
       *    `note_subtitle`, `note_bio`, `note_tags`, `avatar_url`, `updated_at`).
       */
      const persisted = writeProfileSync(nextRecord);
      if (persisted) {
        return { record: nextRecord, persisted: true };
      }

      return {
        record: nextRecord,
        persisted: false,
        warning: 'Profile changes active for this session only (browser storage quota exceeded).',
      };
    },

    async resetAvatar(fallbackAvatarUrl) {
      const current = readProfileSync();
      const targetUrl = typeof fallbackAvatarUrl === 'string' && fallbackAvatarUrl.trim()
        ? fallbackAvatarUrl.trim()
        : defaultProfileSeed.avatarUrl;
      const updated = {
        ...current,
        avatarUrl: targetUrl || null,
        avatarSource: 'default',
        updatedAt: new Date().toISOString(),
      };
      const persisted = writeProfileSync(updated);
      return { record: updated, persisted };
    },

    async resetDefaults(fallbackDefaults) {
      try {
        window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      } catch {
        // Ignore restricted storage errors
      }
      return normalizeProfileRecord(fallbackDefaults || defaultProfileSeed, defaultProfileSeed);
    },
  };

  /* ========================================================================
     Socials & Links Adapter (window.SocialsStore)
     ======================================================================== */
  let defaultSocialsSeed = [];

  const normalizeSocialRecord = (item, index = 0) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const platform = typeof item.platform === 'string' && ALLOWED_PLATFORMS.has(item.platform.toLowerCase())
      ? item.platform.toLowerCase()
      : 'website';
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, MAX_SOCIAL_LABEL) : '';
    const handle = typeof item.handle === 'string' ? item.handle.trim().slice(0, MAX_SOCIAL_HANDLE) : '';
    if (!label) return null;

    let safeUrl;
    try {
      safeUrl = normalizeAndValidateSocialUrl(item.url);
    } catch {
      return null;
    }

    return {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `social-${index + 1}`,
      platform,
      label,
      handle,
      url: safeUrl,
      sortOrder: Number.isFinite(Number(item.sortOrder)) ? Number(item.sortOrder) : index,
      updatedAt: typeof item.updatedAt === 'string' && item.updatedAt.trim()
        ? item.updatedAt
        : new Date().toISOString(),
    };
  };

  const sortAndNormalizeOrder = (list) =>
    [...list]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item, idx) => ({ ...item, sortOrder: idx }));

  const cloneSeedSocials = (fallbackDefaults) => {
    const src = Array.isArray(fallbackDefaults) && fallbackDefaults.length > 0
      ? fallbackDefaults
      : defaultSocialsSeed;
    return sortAndNormalizeOrder(
      src.map((item, idx) => normalizeSocialRecord(item, idx)).filter(Boolean)
    );
  };

  const readSocialsSync = (fallbackDefaults) => {
    try {
      const raw = window.localStorage.getItem(SOCIALS_STORAGE_KEY);
      if (raw === null) return cloneSeedSocials(fallbackDefaults);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneSeedSocials(fallbackDefaults);
      if (parsed.length === 0) return [];
      const normalized = parsed.map((item, idx) => normalizeSocialRecord(item, idx));
      if (normalized.some((item) => item === null)) {
        return cloneSeedSocials(fallbackDefaults);
      }
      return sortAndNormalizeOrder(normalized);
    } catch {
      return cloneSeedSocials(fallbackDefaults);
    }
  };

  const writeSocialsSync = (items) => {
    try {
      window.localStorage.setItem(SOCIALS_STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch {
      return false;
    }
  };

  const createSocialId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  };

  const SocialsStore = {
    initDefaults(seedArray) {
      defaultSocialsSeed = cloneSeedSocials(seedArray);
      return cloneSeedSocials();
    },

    validateUrl: normalizeAndValidateSocialUrl,

    async getAll(fallbackDefaults) {
      return readSocialsSync(fallbackDefaults);
    },

    async add({ platform, label, handle, url }) {
      const safeUrl = normalizeAndValidateSocialUrl(url);
      const cleanPlatform = typeof platform === 'string' && ALLOWED_PLATFORMS.has(platform.toLowerCase())
        ? platform.toLowerCase()
        : 'website';
      const cleanLabel = typeof label === 'string' ? label.trim().slice(0, MAX_SOCIAL_LABEL) : '';
      if (!cleanLabel) throw new Error('Please enter a label for this link.');
      const cleanHandle = typeof handle === 'string' ? handle.trim().slice(0, MAX_SOCIAL_HANDLE) : '';

      const current = readSocialsSync();
      const item = {
        id: createSocialId(),
        platform: cleanPlatform,
        label: cleanLabel,
        handle: cleanHandle,
        url: safeUrl,
        sortOrder: current.length,
        updatedAt: new Date().toISOString(),
      };

      /*
       * TODO (Future Database Migration):
       * Insert row into `socials` table scoped by `profile_id`
       * (`id`, `profile_id`, `platform`, `label`, `handle`, `url`, `sort_order`, `updated_at`).
       */
      const updated = sortAndNormalizeOrder([...current, item]);
      const persisted = writeSocialsSync(updated);
      return { item, items: updated, persisted };
    },

    async update(id, { platform, label, handle, url }) {
      const safeUrl = normalizeAndValidateSocialUrl(url);
      const cleanPlatform = typeof platform === 'string' && ALLOWED_PLATFORMS.has(platform.toLowerCase())
        ? platform.toLowerCase()
        : 'website';
      const cleanLabel = typeof label === 'string' ? label.trim().slice(0, MAX_SOCIAL_LABEL) : '';
      if (!cleanLabel) throw new Error('Please enter a label for this link.');
      const cleanHandle = typeof handle === 'string' ? handle.trim().slice(0, MAX_SOCIAL_HANDLE) : '';

      const current = readSocialsSync();
      const idx = current.findIndex((item) => item.id === id);
      if (idx === -1) throw new Error('Social link could not be found.');

      const updatedItem = {
        ...current[idx],
        platform: cleanPlatform,
        label: cleanLabel,
        handle: cleanHandle,
        url: safeUrl,
        updatedAt: new Date().toISOString(),
      };

      /*
       * TODO (Future Database Migration):
       * Update matching row in `socials` table by `id` (`platform`, `label`, `handle`, `url`, `updated_at`).
       */
      const updated = current.map((item) => (item.id === id ? updatedItem : item));
      const persisted = writeSocialsSync(updated);
      return { item: updatedItem, items: updated, persisted };
    },

    async remove(id) {
      /*
       * TODO (Future Database Migration):
       * Delete row from `socials` table by `id` and re-index `sort_order`.
       */
      const current = readSocialsSync();
      const updated = sortAndNormalizeOrder(current.filter((item) => item.id !== id));
      const persisted = writeSocialsSync(updated);
      return { items: updated, persisted };
    },

    async reorder(orderedIds) {
      const current = readSocialsSync();
      if (!Array.isArray(orderedIds)) return { items: current, persisted: false };
      const byId = new Map(current.map((item) => [item.id, item]));
      const next = [];
      orderedIds.forEach((id) => {
        const found = byId.get(id);
        if (found) {
          next.push(found);
          byId.delete(id);
        }
      });
      byId.forEach((remaining) => next.push(remaining));
      const normalized = next.map((item, idx) => ({
        ...item,
        sortOrder: idx,
        updatedAt: new Date().toISOString(),
      }));
      /*
       * TODO (Future Database Migration):
       * Batch upsert `sort_order` values on `socials` table scoped by `profile_id`.
       */
      const persisted = writeSocialsSync(normalized);
      return { items: normalized, persisted };
    },

    async resetDefaults(fallbackDefaults) {
      try {
        window.localStorage.removeItem(SOCIALS_STORAGE_KEY);
      } catch {
        // Ignore restricted storage errors
      }
      return cloneSeedSocials(fallbackDefaults);
    },
  };

  /* ========================================================================
     Multi-Source Audio Preferences Adapter (window.AudioStore)
     Supports Audius ("audius"), iTunes 30s ("itunes"), & Live Radio ("radio")
     ======================================================================== */
  const isHttpPage = () => {
    try {
      return window.location.protocol === 'http:';
    } catch {
      return false;
    }
  };

  const sanitizeAudioMediaUrl = (raw, { allowRelativeAssets = false } = {}) => {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().replace(/["'()\\\r\n]/g, '');
    if (!cleaned) return '';

    if (allowRelativeAssets && cleaned.startsWith('assets/')) {
      return cleaned;
    }

    try {
      const parsed = new URL(cleaned);
      const proto = parsed.protocol.toLowerCase();
      if (proto === 'https:') return parsed.href;
      if (proto === 'http:' && isHttpPage()) return parsed.href;
      return '';
    } catch {
      return '';
    }
  };

  const normalizeStoredTrack = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

    const rawSource = typeof raw.source === 'string' ? raw.source.toLowerCase() : 'audius';
    const source = ALLOWED_AUDIO_SOURCES.has(rawSource) ? rawSource : 'audius';

    let id = '';
    if (typeof raw.id === 'string' || typeof raw.id === 'number') {
      const str = String(raw.id).trim();
      if (str) {
        id = str.includes(':') ? str : `${source}:${str}`;
      }
    }
    if (!id) return null;

    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 140) : '';
    if (!title) return null;

    const artist = typeof raw.artist === 'string' && raw.artist.trim()
      ? raw.artist.trim().slice(0, 100)
      : source === 'radio'
        ? 'Live Radio'
        : source === 'itunes'
          ? 'iTunes Artist'
          : 'Unknown Artist';

    const isLive = Boolean(raw.isLive) || source === 'radio';
    const isPreview = !isLive && (Boolean(raw.isPreview) || source === 'itunes');

    const rawDur = Number(raw.duration);
    const duration = isLive
      ? 0
      : Number.isFinite(rawDur) && rawDur > 0
        ? rawDur
        : isPreview
          ? 30
          : 0;

    let streamUrl = sanitizeAudioMediaUrl(raw.streamUrl);
    if (!streamUrl && source === 'audius') {
      const rawAudiusId = id.startsWith('audius:') ? id.slice(7) : id;
      if (rawAudiusId) {
        streamUrl = `${AUDIUS_BASE}/tracks/${encodeURIComponent(rawAudiusId)}/stream?app_name=${AUDIUS_APP_NAME}`;
      }
    }
    if (!streamUrl) return null;

    const rawArt = typeof raw.artwork === 'string'
      ? raw.artwork
      : typeof raw.artworkUrl === 'string'
        ? raw.artworkUrl
        : '';
    const artwork = sanitizeAudioMediaUrl(rawArt, { allowRelativeAssets: true });

    return {
      id,
      source,
      title,
      artist,
      artwork,
      artworkUrl: artwork, // Alias kept for backward compatibility
      duration,
      streamUrl,
      isPreview,
      isLive,
    };
  };

  /*
   * TODO (Future Database Migration — `audio_preferences` table):
   * Swap these localStorage calls with Supabase/Firebase reads & upserts on:
   *   `audio_preferences` (`id`, `profile_id`, `default_track_json`, `last_source`,
   *                        `selected_track_id`, `is_muted`, `volume`, `updated_at`).
   * Keep normalized track objects (including `source`, `isPreview`, `isLive`) so
   * multi-source defaults restore consistently across devices.
   */
  const AudioStore = {
    ALLOWED_SOURCES: ['audius', 'itunes', 'radio'],
    DEFAULT_VOLUME: AUDIO_DEFAULT_VOLUME,
    sanitizeMediaUrl: sanitizeAudioMediaUrl,
    normalizeTrack: normalizeStoredTrack,

    getSelectedTrack() {
      try {
        const raw = window.localStorage.getItem(AUDIO_TRACK_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const normalized = normalizeStoredTrack(parsed);
        if (!normalized) {
          window.localStorage.removeItem(AUDIO_TRACK_STORAGE_KEY);
          return null;
        }
        return normalized;
      } catch {
        try {
          window.localStorage.removeItem(AUDIO_TRACK_STORAGE_KEY);
        } catch {
          // Ignore storage removal errors
        }
        return null;
      }
    },

    saveSelectedTrack(track) {
      const normalized = normalizeStoredTrack(track);
      if (!normalized) return false;
      try {
        window.localStorage.setItem(
          AUDIO_TRACK_STORAGE_KEY,
          JSON.stringify({
            id: normalized.id,
            source: normalized.source,
            title: normalized.title,
            artist: normalized.artist,
            artwork: normalized.artwork,
            duration: normalized.duration,
            streamUrl: normalized.streamUrl,
            isPreview: normalized.isPreview,
            isLive: normalized.isLive,
          })
        );
        window.localStorage.setItem(AUDIO_SOURCE_STORAGE_KEY, normalized.source);
        return true;
      } catch {
        return false;
      }
    },

    getLastSource() {
      try {
        const raw = window.localStorage.getItem(AUDIO_SOURCE_STORAGE_KEY);
        if (raw && ALLOWED_AUDIO_SOURCES.has(raw)) {
          return raw;
        }
      } catch {
        // Ignore restricted storage
      }
      const savedTrack = this.getSelectedTrack();
      return savedTrack?.source || 'audius';
    },

    saveLastSource(source) {
      if (!ALLOWED_AUDIO_SOURCES.has(source)) return false;
      try {
        window.localStorage.setItem(AUDIO_SOURCE_STORAGE_KEY, source);
        return true;
      } catch {
        return false;
      }
    },

    getLikedIds() {
      try {
        const raw = window.localStorage.getItem(AUDIO_LIKED_STORAGE_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          window.localStorage.removeItem(AUDIO_LIKED_STORAGE_KEY);
          return new Set();
        }
        const cleaned = parsed
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim());
        return new Set(cleaned);
      } catch {
        try {
          window.localStorage.removeItem(AUDIO_LIKED_STORAGE_KEY);
        } catch {
          // Ignore storage removal errors
        }
        return new Set();
      }
    },

    saveLikedIds(likedSet) {
      try {
        const arr = Array.from(likedSet || []).filter((id) => typeof id === 'string' && id.trim());
        window.localStorage.setItem(AUDIO_LIKED_STORAGE_KEY, JSON.stringify(arr));
        return true;
      } catch {
        return false;
      }
    },

    getVolume() {
      try {
        const raw = window.localStorage.getItem(AUDIO_VOLUME_STORAGE_KEY);
        if (raw === null) return AUDIO_DEFAULT_VOLUME;
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0 || num > 1) {
          window.localStorage.removeItem(AUDIO_VOLUME_STORAGE_KEY);
          return AUDIO_DEFAULT_VOLUME;
        }
        return num;
      } catch {
        return AUDIO_DEFAULT_VOLUME;
      }
    },

    saveVolume(volume) {
      try {
        const clamped = Math.min(1, Math.max(0, Number(volume)));
        if (!Number.isFinite(clamped)) return false;
        window.localStorage.setItem(AUDIO_VOLUME_STORAGE_KEY, String(Math.round(clamped * 100) / 100));
        return true;
      } catch {
        return false;
      }
    },

    getMuted() {
      try {
        return window.localStorage.getItem(AUDIO_MUTED_STORAGE_KEY) === 'true';
      } catch {
        return false;
      }
    },

    saveMuted(muted) {
      try {
        window.localStorage.setItem(AUDIO_MUTED_STORAGE_KEY, String(Boolean(muted)));
        return true;
      } catch {
        return false;
      }
    },
  };

  /* ========================================================================
     Profile Engagement Stats Adapter (window.StatsStore)
     Visits (with NFC/QR scan tracking), Followers & Likes toggles
     ======================================================================== */
  const cloneDefaultStats = () => ({ ...DEFAULT_STATS_RECORD });

  const sanitizeNonNegInt = (value, fallback) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return fallback;
    return Math.floor(num);
  };

  const normalizeStatsRecord = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return cloneDefaultStats();
    }

    const rawVisits = Number(raw.visits);
    const rawFollowers = Number(raw.followers);
    const rawLikes = Number(raw.likes);
    if (
      (raw.visits !== undefined && (!Number.isFinite(rawVisits) || rawVisits < 0)) ||
      (raw.followers !== undefined && (!Number.isFinite(rawFollowers) || rawFollowers < 0)) ||
      (raw.likes !== undefined && (!Number.isFinite(rawLikes) || rawLikes < 0))
    ) {
      return cloneDefaultStats();
    }

    const lastVisitRaw = Number(raw.lastVisitAt);
    return {
      visits: sanitizeNonNegInt(raw.visits, DEFAULT_STATS_RECORD.visits),
      followers: sanitizeNonNegInt(raw.followers, DEFAULT_STATS_RECORD.followers),
      likes: sanitizeNonNegInt(raw.likes, DEFAULT_STATS_RECORD.likes),
      hasFollowed: Boolean(raw.hasFollowed),
      hasLiked: Boolean(raw.hasLiked),
      lastVisitAt: Number.isFinite(lastVisitRaw) && lastVisitRaw > 0 ? Math.floor(lastVisitRaw) : null,
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt : null,
    };
  };

  const readStatsSync = () => {
    try {
      const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
      if (!raw) return cloneDefaultStats();
      const parsed = JSON.parse(raw);
      return normalizeStatsRecord(parsed);
    } catch {
      return cloneDefaultStats();
    }
  };

  const writeStatsSync = (record) => {
    try {
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  };

  const readSessionFlag = () => {
    try {
      return window.sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  };

  const writeSessionFlag = () => {
    try {
      window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');
    } catch {
      // Ignore restricted sessionStorage
    }
  };

  const StatsStore = {
    async get() {
      return readStatsSync();
    },

    async recordVisit({ force = false, cooldownMs = DEFAULT_VISIT_COOLDOWN_MS } = {}) {
      const current = readStatsSync();

      // TODO: Once Supabase Auth is connected, logged-in card owners editing
      // their own profile (`window.AppAuth?.isOwner === true`) will not inflate visit counts.
      if (window.AppAuth?.isOwner === true) {
        return { stats: current, incremented: false, isCardScan: false };
      }

      let isCardScan = false;
      let hasTestScan = false;
      try {
        const params = new URLSearchParams(window.location.search);
        const src = (params.get('src') || '').toLowerCase();
        isCardScan = src === 'card' || src === 'nfc' || src === 'qr';
        hasTestScan = params.get('scan') === '1';
        if (hasTestScan) {
          isCardScan = true;
          params.delete('scan');
          const qs = params.toString();
          const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
          window.history.replaceState(null, '', nextUrl);
        }
      } catch {
        // Ignore URL parsing issues
      }

      const now = Date.now();
      const sessionCounted = readSessionFlag();
      const cooldownPassed = !current.lastVisitAt || now - current.lastVisitAt >= cooldownMs;
      const shouldIncrement = force || hasTestScan || (!sessionCounted && cooldownPassed);

      if (!shouldIncrement) {
        return { stats: current, incremented: false, isCardScan };
      }

      /*
       * TODO (Future Database Migration):
       * Call a Supabase PostgreSQL RPC so real cross-device NFC/QR card scans
       * increment atomically and globally on the server:
       *   const { data } = await supabase.rpc('increment_profile_visit', { profile_slug });
       */
      const updated = {
        ...current,
        visits: current.visits + 1,
        lastVisitAt: now,
        updatedAt: new Date(now).toISOString(),
      };
      writeStatsSync(updated);
      writeSessionFlag();
      return { stats: updated, incremented: true, isCardScan };
    },

    async toggleFollow() {
      const current = readStatsSync();
      const nextFollowed = !current.hasFollowed;
      const nextCount = nextFollowed
        ? current.followers + 1
        : Math.max(0, current.followers - 1);

      /*
       * TODO (Future Database Migration):
       * Persist follow toggle via authenticated endpoint / RPC on `profiles.followers_count`.
       */
      const updated = {
        ...current,
        hasFollowed: nextFollowed,
        followers: nextCount,
        updatedAt: new Date().toISOString(),
      };
      writeStatsSync(updated);
      return updated;
    },

    async toggleLike() {
      const current = readStatsSync();
      const nextLiked = !current.hasLiked;
      const nextCount = nextLiked
        ? current.likes + 1
        : Math.max(0, current.likes - 1);

      /*
       * TODO (Future Database Migration):
       * Persist profile like toggle via endpoint / RPC on `profiles.likes_count`.
       */
      const updated = {
        ...current,
        hasLiked: nextLiked,
        likes: nextCount,
        updatedAt: new Date().toISOString(),
      };
      writeStatsSync(updated);
      return updated;
    },
  };

  /* ========================================================================
     Game Accounts Adapter (window.GamesStore)
     Supports 14 PH presets + custom + legacy v2.0 automatic migration
     ======================================================================== */
  const inferLegacyGameKey = (name) => {
    const n = String(name || '').toLowerCase();
    if (n.includes('mobile legends') || /\bmlbb\b|\bml\b/.test(n)) return 'mlbb';
    if (n.includes('roblox')) return 'roblox';
    if (n.includes('call of duty') || /\bcodm\b|\bcod\b/.test(n)) return 'codm';
    if (n.includes('wild rift')) return 'wildrift';
    if (n.includes('valorant')) return 'valorant';
    if (n.includes('genshin')) return 'genshin';
    if (n.includes('star rail') || /\bhsr\b/.test(n)) return 'hsr';
    if (n.includes('wuthering') || /\bwuwa\b/.test(n)) return 'wuwa';
    if (n.includes('honor of kings') || /\bhok\b/.test(n)) return 'hok';
    if (n.includes('pubg')) return 'pubgm';
    if (n.includes('free fire')) return 'freefire';
    if (n.includes('minecraft')) return 'minecraft';
    if (n.includes('steam') || n.includes('dota')) return 'steam';
    if (n.includes('clash of clans') || /\bcoc\b/.test(n)) return 'coc';
    return 'custom';
  };

  const deriveCustomShortCode = (name) => {
    const clean = String(name || '').trim();
    const paren = clean.match(/\(([^)]{1,4})\)/);
    if (paren && paren[1]) return paren[1].trim().toUpperCase().slice(0, 4);
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 3) return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
    if (words.length === 2) return (words[0][0] + words[1][0]).toUpperCase();
    return clean.slice(0, 3).toUpperCase() || 'GM';
  };

  const migrateLegacyGameRecord = (raw, idx) => {
    const rawName = typeof raw.game === 'string'
      ? raw.game.trim()
      : typeof raw.gameName === 'string'
        ? raw.gameName.trim()
        : '';
    const rawIgn = typeof raw.ign === 'string' ? raw.ign.trim() : '';
    const rawId = typeof raw.idNumber === 'string'
      ? raw.idNumber.trim()
      : typeof raw.gameId === 'string'
        ? raw.gameId.trim()
        : '';
    if (!rawName || !rawId) return null;

    const key = inferLegacyGameKey(rawName);
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `game-${idx + 1}`;
    const now = new Date().toISOString();

    if (key === 'mlbb') {
      const m = rawId.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const userId = m ? m[1].trim() : rawId;
      const serverId = m ? m[2].trim() : '';
      const pill = serverId ? `${userId} (${serverId})` : userId;
      return {
        id, gameKey: 'mlbb', gameName: 'Mobile Legends (MLBB)', shortCode: 'ML',
        fields: { ign: rawIgn || 'Player', userId, serverId },
        primaryMeta: rawIgn || 'Player', highlightPill: pill, copyValue: pill, copyLabel: 'Copy ID',
        sortOrder: idx, updatedAt: now,
      };
    }

    if (key === 'roblox') {
      const cleanUser = rawId.replace(/^@+/, '').trim();
      return {
        id, gameKey: 'roblox', gameName: 'Roblox', shortCode: 'RBX',
        fields: { displayName: rawIgn || cleanUser, username: cleanUser },
        primaryMeta: rawIgn || cleanUser, highlightPill: `@${cleanUser}`, copyValue: cleanUser, copyLabel: 'Copy @User',
        sortOrder: idx, updatedAt: now,
      };
    }

    if (key === 'codm') {
      return {
        id, gameKey: 'codm', gameName: 'Call of Duty: Mobile', shortCode: 'CODM',
        fields: { ign: rawIgn || 'Player', uid: rawId },
        primaryMeta: rawIgn || 'Player', highlightPill: rawId, copyValue: rawId, copyLabel: 'Copy UID',
        sortOrder: idx, updatedAt: now,
      };
    }

    return {
      id, gameKey: 'custom', gameName: rawName, shortCode: deriveCustomShortCode(rawName),
      fields: { customGameName: rawName, accountName: rawIgn || 'Player', idValue: rawId },
      primaryMeta: rawIgn || 'Player', highlightPill: rawId, copyValue: rawId, copyLabel: 'Copy ID',
      sortOrder: idx, updatedAt: now,
    };
  };

  const normalizeGameRecord = (raw, idx = 0) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

    if (typeof raw.gameKey !== 'string' || !raw.gameKey.trim()) {
      return migrateLegacyGameRecord(raw, idx);
    }

    const gameName = typeof raw.gameName === 'string' ? raw.gameName.trim().slice(0, 60) : '';
    const copyValue = typeof raw.copyValue === 'string' ? raw.copyValue.trim().slice(0, 80) : '';
    if (!gameName || !copyValue) return null;

    const cleanFields = {};
    if (raw.fields && typeof raw.fields === 'object' && !Array.isArray(raw.fields)) {
      Object.entries(raw.fields).forEach(([k, v]) => {
        if (typeof v === 'string') cleanFields[k] = v.trim().slice(0, 80);
      });
    }

    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `game-${Date.now().toString(36)}-${idx}`,
      gameKey: raw.gameKey.trim().toLowerCase(),
      gameName,
      shortCode: typeof raw.shortCode === 'string' && raw.shortCode.trim()
        ? raw.shortCode.trim().toUpperCase().slice(0, 4)
        : deriveCustomShortCode(gameName),
      fields: cleanFields,
      primaryMeta: typeof raw.primaryMeta === 'string' ? raw.primaryMeta.trim().slice(0, 80) : '',
      highlightPill: typeof raw.highlightPill === 'string' && raw.highlightPill.trim()
        ? raw.highlightPill.trim().slice(0, 80)
        : copyValue,
      copyValue,
      copyLabel: typeof raw.copyLabel === 'string' && raw.copyLabel.trim()
        ? raw.copyLabel.trim().slice(0, 20)
        : 'Copy ID',
      sortOrder: Number.isFinite(Number(raw.sortOrder)) ? Number(raw.sortOrder) : idx,
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt
        : new Date().toISOString(),
    };
  };

  const sortGamesOrder = (list) =>
    [...list]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item, idx) => ({ ...item, sortOrder: idx }));

  const createGameId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  };

  let defaultGamesSeed = [];

  const cloneSeedGames = (fallbackDefaults) => {
    const src = Array.isArray(fallbackDefaults) && fallbackDefaults.length > 0
      ? fallbackDefaults
      : defaultGamesSeed;
    return sortGamesOrder(src.map((item, idx) => normalizeGameRecord(item, idx)).filter(Boolean));
  };

  const readGamesSync = (fallbackDefaults) => {
    try {
      const raw = window.localStorage.getItem(GAMES_STORAGE_KEY);
      if (raw === null) return cloneSeedGames(fallbackDefaults);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneSeedGames(fallbackDefaults);
      if (parsed.length === 0) return [];
      const normalized = parsed.map((item, idx) => normalizeGameRecord(item, idx));
      if (normalized.some((item) => item === null)) return cloneSeedGames(fallbackDefaults);
      return sortGamesOrder(normalized);
    } catch {
      return cloneSeedGames(fallbackDefaults);
    }
  };

  const writeGamesSync = (items) => {
    try {
      window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch {
      return false;
    }
  };

  /*
   * TODO (Future Database Migration — `game_accounts` table):
   * Swap localStorage calls with Supabase CRUD scoped by `profile_id`:
   *   `game_accounts` (`id`, `profile_id`, `game_key`, `game_name`, `short_code`,
   *                    `fields_json`, `copy_value`, `copy_label`, `sort_order`, `updated_at`).
   */
  const GamesStore = {
    initDefaults(seedArray) {
      defaultGamesSeed = cloneSeedGames(seedArray);
      return cloneSeedGames();
    },

    async getAll(fallbackDefaults) {
      return readGamesSync(fallbackDefaults);
    },

    async add(record) {
      const current = readGamesSync();
      const item = normalizeGameRecord(
        { ...record, id: createGameId(), sortOrder: current.length, updatedAt: new Date().toISOString() },
        current.length
      );
      if (!item) throw new Error('Invalid game account record.');
      const updated = sortGamesOrder([...current, item]);
      const persisted = writeGamesSync(updated);
      return { item, items: updated, persisted };
    },

    async update(id, updates) {
      const current = readGamesSync();
      const idx = current.findIndex((item) => item.id === id);
      if (idx === -1) throw new Error('Game account could not be found.');
      const next = normalizeGameRecord(
        { ...current[idx], ...updates, id, sortOrder: current[idx].sortOrder, updatedAt: new Date().toISOString() },
        idx
      );
      if (!next) throw new Error('Invalid game account update.');
      const updated = current.map((item) => (item.id === id ? next : item));
      const persisted = writeGamesSync(updated);
      return { item: next, items: updated, persisted };
    },

    async remove(id) {
      const current = readGamesSync();
      const updated = sortGamesOrder(current.filter((item) => item.id !== id));
      const persisted = writeGamesSync(updated);
      return { items: updated, persisted };
    },

    async reorder(orderedIds) {
      const current = readGamesSync();
      if (!Array.isArray(orderedIds)) return { items: current, persisted: false };
      const byId = new Map(current.map((item) => [item.id, item]));
      const next = [];
      orderedIds.forEach((id) => {
        const found = byId.get(id);
        if (found) {
          next.push(found);
          byId.delete(id);
        }
      });
      byId.forEach((rem) => next.push(rem));
      const normalized = next.map((item, idx) => ({
        ...item,
        sortOrder: idx,
        updatedAt: new Date().toISOString(),
      }));
      const persisted = writeGamesSync(normalized);
      return { items: normalized, persisted };
    },

    async resetDefaults(fallbackDefaults) {
      try {
        window.localStorage.removeItem(GAMES_STORAGE_KEY);
      } catch {
        // Ignore restricted storage errors
      }
      return cloneSeedGames(fallbackDefaults);
    },
  };

  window.BannerStore = BannerStore;
  window.NotebookStore = NotebookStore;
  window.ThemeStore = ThemeStore;
  window.MomentsStore = MomentsStore;
  window.ProfileStore = ProfileStore;
  window.SocialsStore = SocialsStore;
  window.AudioStore = AudioStore;
  window.StatsStore = StatsStore;
  window.GamesStore = GamesStore;
})();
