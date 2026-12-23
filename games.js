(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const createSvgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };

  const buildSmallIcon = (kind) => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    if (kind === 'up') svg.appendChild(createSvgEl('path', { d: 'm18 15-6-6-6 6' }));
    else if (kind === 'down') svg.appendChild(createSvgEl('path', { d: 'm6 9 6 6 6-6' }));
    else if (kind === 'check') svg.appendChild(createSvgEl('path', { d: 'M20 6 9 17l-5-5' }));
    else if (kind === 'edit') {
      svg.appendChild(createSvgEl('path', { d: 'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z' }));
      svg.appendChild(createSvgEl('path', { d: 'm15 5 4 4' }));
    } else if (kind === 'trash') {
      svg.appendChild(createSvgEl('path', { d: 'M3 6h18' }));
      svg.appendChild(createSvgEl('path', { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' }));
      svg.appendChild(createSvgEl('path', { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }));
    } else {
      svg.appendChild(createSvgEl('path', { d: 'M12 5v14' }));
      svg.appendChild(createSvgEl('path', { d: 'M5 12h14' }));
    }
    return svg;
  };

  /**
   * Reusable rounded squircle logo badge with automatic colored letter fallback
   * if `preset.logo` is null (Custom Game) or fails to load.
   */
  const createGameBadgeEl = (preset, customShortCode, sizeClass = '') => {
    const safePreset = preset || GAME_PRESETS.custom;
    const badge = document.createElement('span');
    badge.className = sizeClass ? `game-badge ${sizeClass}` : 'game-badge';
    badge.style.backgroundColor = safePreset.badgeBg || '#F3EFE9';
    badge.style.color = safePreset.badgeFg || '#1A1A1A';
    badge.setAttribute('aria-hidden', 'true');

    const fallbackText = customShortCode || safePreset.shortCode || 'GM';

    if (safePreset.logo) {
      const img = document.createElement('img');
      img.className = 'game-badge__img';
      img.src = safePreset.logo;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        img.remove();
        badge.textContent = fallbackText;
      });
      badge.appendChild(img);
    } else {
      badge.textContent = fallbackText;
    }

    return badge;
  };

  const deriveCustomCode = (name) => {
    const clean = String(name || '').trim();
    const paren = clean.match(/\(([^)]{1,4})\)/);
    if (paren && paren[1]) return paren[1].trim().toUpperCase().slice(0, 4);
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 3) return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
    if (words.length === 2) return (words[0][0] + words[1][0]).toUpperCase();
    return clean.slice(0, 3).toUpperCase() || 'GM';
  };

  const validateRiotId = (val) => {
    const s = String(val || '').trim();
    const parts = s.split('#');
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      return 'Include Name#TAG (e.g. Natsuo#PH01).';
    }
    return '';
  };

  /* 14 Popular PH Game Presets (with local normalized logos) + Custom Game Fallback */
  const GAME_PRESETS = {
    mlbb: {
      key: 'mlbb', name: 'Mobile Legends (MLBB)', chipLabel: 'MLBB', shortCode: 'ML',
      logo: 'assets/images/games/mlbb.jpg', formatHint: 'IGN · User ID · Server ID', aliases: ['ml', 'mobile legends', 'mlbb'],
      badgeBg: '#FEF3C7', badgeFg: '#92400E', copyLabel: 'Copy ID', pairKeys: ['userId', 'serverId'],
      fields: [
        { id: 'ign', label: 'In-Game Name (IGN)', type: 'text', required: true, maxLength: 40, placeholder: 'AugustFlow.' },
        { id: 'userId', label: 'User ID', type: 'text', required: true, maxLength: 24, placeholder: '482910384' },
        { id: 'serverId', label: 'Server / Zone ID', type: 'text', required: false, maxLength: 12, placeholder: '3029' },
      ],
      formatDisplay: (f) => ({
        primaryMeta: f.ign || 'Player',
        highlightPill: f.serverId ? `${f.userId} (${f.serverId})` : f.userId,
      }),
      getCopyValue: (f) => (f.serverId ? `${f.userId} (${f.serverId})` : f.userId),
    },
    roblox: {
      key: 'roblox', name: 'Roblox', chipLabel: 'Roblox', shortCode: 'RBX',
      logo: 'assets/images/games/roblox.jpg', formatHint: 'Display Name · @Username', aliases: ['rbx', 'robl'],
      badgeBg: '#E2E8F0', badgeFg: '#1E293B', copyLabel: 'Copy @User',
      fields: [
        { id: 'displayName', label: 'Display Name', type: 'text', required: true, maxLength: 40, placeholder: 'Natsuo' },
        { id: 'username', label: 'Username', type: 'text', required: true, maxLength: 40, placeholder: 'natsuo_playz', hint: 'Exact @username so friends can find you' },
      ],
      normalize: (f) => ({ ...f, username: (f.username || '').trim().replace(/^@+/, '').replace(/\s+/g, '') }),
      formatDisplay: (f) => ({ primaryMeta: f.displayName || 'Player', highlightPill: f.username ? `@${f.username.replace(/^@+/, '')}` : '@' }),
      getCopyValue: (f) => (f.username || '').trim().replace(/^@+/, ''),
    },
    codm: {
      key: 'codm', name: 'Call of Duty: Mobile', chipLabel: 'CODM', shortCode: 'CODM',
      logo: 'assets/images/games/codm.jpg', formatHint: 'IGN · Player UID', aliases: ['cod', 'call of duty'],
      badgeBg: '#EBF7EE', badgeFg: '#1E7E34', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'IGN', type: 'text', required: true, maxLength: 40, placeholder: 'AeriFlow' },
        { id: 'uid', label: 'Player UID', type: 'text', required: true, maxLength: 30, placeholder: '6948201735281' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.ign || 'Player', highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    valorant: {
      key: 'valorant', name: 'Valorant', chipLabel: 'Valorant', shortCode: 'VAL',
      logo: 'assets/images/games/valorant.jpg', formatHint: 'Riot ID (Name#TAG) · Rank', aliases: ['valo', 'val'],
      badgeBg: '#FEE2E2', badgeFg: '#991B1B', copyLabel: 'Copy Riot ID',
      fields: [
        { id: 'riotId', label: 'Riot ID (Name#TAG)', type: 'text', required: true, maxLength: 48, placeholder: 'Natsuo#PH01', validate: validateRiotId },
        { id: 'rankRegion', label: 'Region / Rank (Optional)', type: 'text', required: false, maxLength: 40, placeholder: 'APAC • Ascendant' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.rankRegion || 'Riot ID', highlightPill: f.riotId }),
      getCopyValue: (f) => f.riotId,
    },
    wildrift: {
      key: 'wildrift', name: 'League of Legends: Wild Rift', chipLabel: 'Wild Rift', shortCode: 'WR',
      logo: 'assets/images/games/wildrift.jpg', formatHint: 'Riot ID · Main Role', aliases: ['lol', 'wr', 'wild rift', 'league'],
      badgeBg: '#DBEAFE', badgeFg: '#1E40AF', copyLabel: 'Copy Riot ID',
      fields: [
        { id: 'riotId', label: 'Riot ID (Name#TAG)', type: 'text', required: true, maxLength: 48, placeholder: 'Natsuo#2026', validate: validateRiotId },
        { id: 'role', label: 'Main Role (Optional)', type: 'select', required: false, options: ['', 'Baron', 'Jungle', 'Mid', 'Dragon', 'Support'] },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.role || 'Riot ID', highlightPill: f.riotId }),
      getCopyValue: (f) => f.riotId,
    },
    genshin: {
      key: 'genshin', name: 'Genshin Impact', chipLabel: 'Genshin', shortCode: 'GI',
      logo: 'assets/images/games/genshin.jpg', formatHint: 'IGN · UID · Server', aliases: ['gi', 'genshin'],
      badgeBg: '#EEF2FF', badgeFg: '#3730A3', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'In-Game Name', type: 'text', required: true, maxLength: 40, placeholder: 'Traveler' },
        { id: 'uid', label: 'UID', type: 'text', required: true, maxLength: 20, placeholder: '812345678' },
        { id: 'server', label: 'Server', type: 'select', required: true, defaultValue: 'Asia', options: ['Asia', 'America', 'Europe', 'TW, HK, MO'] },
      ],
      formatDisplay: (f) => ({ primaryMeta: `${f.ign || 'Traveler'} • ${f.server || 'Asia'}`, highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    hsr: {
      key: 'hsr', name: 'Honkai: Star Rail', chipLabel: 'HSR', shortCode: 'HSR',
      logo: 'assets/images/games/hsr.jpg', formatHint: 'Trailblazer · UID · Server', aliases: ['honkai', 'star rail', 'hsr'],
      badgeBg: '#EDE9FE', badgeFg: '#5B21B6', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'Trailblazer Name', type: 'text', required: true, maxLength: 40, placeholder: 'Stelle' },
        { id: 'uid', label: 'UID', type: 'text', required: true, maxLength: 20, placeholder: '801234567' },
        { id: 'server', label: 'Server', type: 'select', required: true, defaultValue: 'Asia', options: ['Asia', 'America', 'Europe', 'TW, HK, MO'] },
      ],
      formatDisplay: (f) => ({ primaryMeta: `${f.ign || 'Trailblazer'} • ${f.server || 'Asia'}`, highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    wuwa: {
      key: 'wuwa', name: 'Wuthering Waves', chipLabel: 'WuWa', shortCode: 'WW',
      logo: 'assets/images/games/wuwa.jpg', formatHint: 'Rover · UID · Server', aliases: ['wuwa', 'wuthering'],
      badgeBg: '#ECFEFF', badgeFg: '#155E75', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'Rover Name', type: 'text', required: true, maxLength: 40, placeholder: 'Rover' },
        { id: 'uid', label: 'UID', type: 'text', required: true, maxLength: 20, placeholder: '901234567' },
        { id: 'server', label: 'Server', type: 'select', required: true, defaultValue: 'SEA', options: ['SEA', 'Asia', 'America', 'Europe'] },
      ],
      formatDisplay: (f) => ({ primaryMeta: `${f.ign || 'Rover'} • ${f.server || 'SEA'}`, highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    hok: {
      key: 'hok', name: 'Honor of Kings', chipLabel: 'HOK', shortCode: 'HOK',
      logo: 'assets/images/games/hok.jpg', formatHint: 'IGN · Player ID', aliases: ['hok', 'honor'],
      badgeBg: '#FFEDD5', badgeFg: '#9A3412', copyLabel: 'Copy ID',
      fields: [
        { id: 'ign', label: 'IGN', type: 'text', required: true, maxLength: 40, placeholder: 'Natsuo' },
        { id: 'playerId', label: 'Player ID', type: 'text', required: true, maxLength: 24, placeholder: '90482173' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.ign || 'Player', highlightPill: f.playerId }),
      getCopyValue: (f) => f.playerId,
    },
    pubgm: {
      key: 'pubgm', name: 'PUBG Mobile', chipLabel: 'PUBG', shortCode: 'PUBG',
      logo: 'assets/images/games/pubgm.jpg', formatHint: 'IGN · Player UID', aliases: ['pubg', 'pubgm'],
      badgeBg: '#FEF9C3', badgeFg: '#854D0E', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'IGN', type: 'text', required: true, maxLength: 40, placeholder: 'NatsuoPH' },
        { id: 'uid', label: 'Player UID', type: 'text', required: true, maxLength: 24, placeholder: '5192837461' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.ign || 'Player', highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    freefire: {
      key: 'freefire', name: 'Free Fire', chipLabel: 'FF', shortCode: 'FF',
      logo: 'assets/images/games/freefire.jpg', formatHint: 'IGN · Player UID', aliases: ['ff', 'free fire', 'freefire'],
      badgeBg: '#FCE7F3', badgeFg: '#9D174D', copyLabel: 'Copy UID',
      fields: [
        { id: 'ign', label: 'IGN', type: 'text', required: true, maxLength: 40, placeholder: 'Natsuo' },
        { id: 'uid', label: 'Player UID', type: 'text', required: true, maxLength: 24, placeholder: '2847193051' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.ign || 'Player', highlightPill: f.uid }),
      getCopyValue: (f) => f.uid,
    },
    minecraft: {
      key: 'minecraft', name: 'Minecraft', chipLabel: 'MC', shortCode: 'MC',
      logo: 'assets/images/games/minecraft.jpg', formatHint: 'Gamertag · Edition', aliases: ['mc', 'minecraft'],
      badgeBg: '#DCFCE7', badgeFg: '#166534', copyLabel: 'Copy Tag',
      fields: [
        { id: 'gamertag', label: 'Gamertag / Username', type: 'text', required: true, maxLength: 40, placeholder: 'NatsuoCraft' },
        { id: 'edition', label: 'Edition', type: 'select', required: true, defaultValue: 'Bedrock', options: ['Bedrock', 'Java'] },
      ],
      formatDisplay: (f) => ({ primaryMeta: `${f.edition || 'Bedrock'} Edition`, highlightPill: f.gamertag }),
      getCopyValue: (f) => f.gamertag,
    },
    steam: {
      key: 'steam', name: 'Steam / Dota 2', chipLabel: 'Steam', shortCode: 'STM',
      logo: 'assets/images/games/steam.jpg', formatHint: 'Persona · Friend Code', aliases: ['dota', 'steam', 'dota2'],
      badgeBg: '#E0E7FF', badgeFg: '#1E3A8A', copyLabel: 'Copy Code',
      fields: [
        { id: 'persona', label: 'Persona Name', type: 'text', required: true, maxLength: 40, placeholder: 'Natsuo' },
        { id: 'friendCode', label: 'Friend Code', type: 'text', required: true, maxLength: 24, placeholder: '109283746' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.persona || 'Player', highlightPill: f.friendCode }),
      getCopyValue: (f) => f.friendCode,
    },
    coc: {
      key: 'coc', name: 'Clash of Clans', chipLabel: 'COC', shortCode: 'COC',
      logo: 'assets/images/games/coc.jpg', formatHint: 'Village · #Player Tag', aliases: ['coc', 'clash'],
      badgeBg: '#F3E8FF', badgeFg: '#6B21A8', copyLabel: 'Copy Tag',
      fields: [
        { id: 'village', label: 'Village Name', type: 'text', required: true, maxLength: 40, placeholder: 'Natsuo Base' },
        { id: 'playerTag', label: 'Player Tag', type: 'text', required: true, maxLength: 24, placeholder: '#2PP09Q8L' },
      ],
      normalize: (f) => {
        const tag = (f.playerTag || '').trim().replace(/^#+/, '').toUpperCase();
        return { ...f, playerTag: tag ? `#${tag}` : '' };
      },
      formatDisplay: (f) => {
        const tag = (f.playerTag || '').trim().replace(/^#+/, '').toUpperCase();
        return { primaryMeta: f.village || 'Village', highlightPill: tag ? `#${tag}` : '#TAG' };
      },
      getCopyValue: (f) => {
        const tag = (f.playerTag || '').trim().replace(/^#+/, '').toUpperCase();
        return tag ? `#${tag}` : '';
      },
    },
    custom: {
      key: 'custom', name: 'Other / Custom Game', chipLabel: 'Other', shortCode: 'GM',
      logo: null, formatHint: 'Custom Game · IGN · ID', aliases: ['other', 'custom'],
      badgeBg: '#F3EFE9', badgeFg: '#1A1A1A', copyLabel: 'Copy ID',
      fields: [
        { id: 'customGameName', label: 'Game Name', type: 'text', required: true, maxLength: 50, placeholder: 'e.g. Rules of Survival, Farlight 84' },
        { id: 'accountName', label: 'Account / IGN', type: 'text', required: true, maxLength: 40, placeholder: 'Your IGN' },
        { id: 'idValue', label: 'ID / Username / Tag', type: 'text', required: true, maxLength: 50, placeholder: '123456789' },
      ],
      formatDisplay: (f) => ({ primaryMeta: f.accountName || 'Player', highlightPill: f.idValue }),
      getCopyValue: (f) => f.idValue,
    },
  };

  const QUICK_CHIP_KEYS = ['mlbb', 'roblox', 'codm', 'valorant', 'genshin', 'hok'];

  const DEFAULT_SEED_GAMES = [
    {
      id: 'default-ml', gameKey: 'mlbb', gameName: 'Mobile Legends (MLBB)', shortCode: 'ML',
      fields: { ign: 'AugustFlow.', userId: '482910384', serverId: '3029' },
      primaryMeta: 'AugustFlow.', highlightPill: '482910384 (3029)', copyValue: '482910384 (3029)', copyLabel: 'Copy ID',
      sortOrder: 0,
    },
    {
      id: 'default-cod', gameKey: 'codm', gameName: 'Call of Duty: Mobile', shortCode: 'CODM',
      fields: { ign: 'AeriFlow', uid: '6948201735281' },
      primaryMeta: 'AeriFlow', highlightPill: '6948201735281', copyValue: '6948201735281', copyLabel: 'Copy UID',
      sortOrder: 1,
    },
    {
      id: 'default-ros', gameKey: 'custom', gameName: 'Rules of Survival (RoS)', shortCode: 'ROS',
      fields: { customGameName: 'Rules of Survival (RoS)', accountName: 'August.', idValue: '104928371' },
      primaryMeta: 'August.', highlightPill: '104928371', copyValue: '104928371', copyLabel: 'Copy ID',
      sortOrder: 2,
    },
  ];

  const notify = (message, duration = 2600) => {
    if (window.ProfileUI && typeof window.ProfileUI.showToast === 'function') {
      window.ProfileUI.showToast(message, duration);
      return;
    }
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(window.__gamesToastTimer);
    window.__gamesToastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration);
  };

  const copyText = async (text) => {
    if (window.ProfileUI && typeof window.ProfileUI.copyText === 'function') {
      return window.ProfileUI.copyText(text);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.GamesStore;
    const sectionEl = document.getElementById('games');
    const listEl = document.getElementById('game-list');
    const emptyEl = document.getElementById('games-empty');
    const emptyAddBtn = document.getElementById('empty-add-game-btn');
    const editBtn = document.getElementById('toggle-edit-games-btn');
    const openBtn = document.getElementById('open-add-game-btn');
    const closeBtn = document.getElementById('close-add-game-btn');
    const dialogEl = document.getElementById('add-game-dialog');
    const backdropEl = document.getElementById('add-game-backdrop');
    const titleEl = document.getElementById('add-game-title');
    const formEl = document.getElementById('add-game-form');
    const quickChipsEl = document.getElementById('game-quick-chips');
    const selectWrap = document.getElementById('game-select-wrap');
    const selectTrigger = document.getElementById('game-select-trigger');
    const triggerContent = document.getElementById('game-trigger-content');
    const selectMenu = document.getElementById('game-select-menu');
    const selectSearch = document.getElementById('game-select-search');
    const selectListbox = document.getElementById('game-select-listbox');
    const dynamicFieldsEl = document.getElementById('game-dynamic-fields');
    const previewMetaEl = document.getElementById('game-preview-meta');
    const previewPillEl = document.getElementById('game-preview-pill');
    const previewCopyEl = document.getElementById('game-preview-copy');
    const removeBtn = document.getElementById('game-remove-btn');
    const cancelBtn = document.getElementById('game-cancel-btn');
    const submitBtn = document.getElementById('game-submit-btn');

    if (!store || !listEl || !openBtn || !dialogEl || !formEl) return;

    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const copyResetTimers = new WeakMap();
    const inlineDeleteTimers = new Map();

    store.initDefaults(DEFAULT_SEED_GAMES);
    let games = await store.getAll(DEFAULT_SEED_GAMES);
    let isDialogOpen = false;
    let isEditing = false;
    let modalMode = 'add';
    let editingGameId = null;
    let activePresetKey = 'mlbb';
    let currentFieldEls = {};
    let closeHideTimerId = null;
    let modalRemoveTimerId = null;
    let modalTriggerEl = null;
    let isDropdownOpen = false;
    let filteredPresetKeys = Object.keys(GAME_PRESETS);
    let highlightedOptionIdx = 0;

    /* Custom Searchable Frosted-Glass Game Dropdown Helpers */
    const renderTriggerContent = (shortCodeOverride) => {
      if (!triggerContent) return;
      const preset = GAME_PRESETS[activePresetKey] || GAME_PRESETS.custom;
      triggerContent.textContent = '';
      triggerContent.appendChild(createGameBadgeEl(preset, shortCodeOverride, 'game-badge--trigger'));
      const nameSpan = document.createElement('span');
      nameSpan.className = 'game-select-trigger__name';
      nameSpan.textContent = preset.name;
      triggerContent.appendChild(nameSpan);
    };

    const getMatchingPresets = (query) => {
      const q = String(query || '').trim().toLowerCase();
      const all = Object.values(GAME_PRESETS);
      if (!q) return { items: all, noMatch: false };
      const matches = all.filter((p) => {
        if (p.name.toLowerCase().includes(q)) return true;
        if (p.shortCode.toLowerCase().includes(q)) return true;
        if (p.key.toLowerCase().includes(q)) return true;
        return Array.isArray(p.aliases) && p.aliases.some((a) => a.toLowerCase().includes(q));
      });
      if (matches.length === 0) {
        return { items: [GAME_PRESETS.custom], noMatch: true };
      }
      return { items: matches, noMatch: false };
    };

    const syncHighlightOption = () => {
      if (!selectListbox) return;
      const opts = Array.from(selectListbox.querySelectorAll('.game-select-option'));
      opts.forEach((btn, idx) => {
        const isHi = idx === highlightedOptionIdx;
        btn.classList.toggle('is-highlighted', isHi);
        if (isHi) btn.scrollIntoView({ block: 'nearest' });
      });
    };

    const renderDropdownOptions = (query = '') => {
      if (!selectListbox) return;
      selectListbox.textContent = '';
      const { items, noMatch } = getMatchingPresets(query);
      filteredPresetKeys = items.map((p) => p.key);

      if (noMatch) {
        const note = document.createElement('li');
        note.className = 'game-select-empty-note';
        note.setAttribute('role', 'presentation');
        note.textContent = 'No preset found — use Other / Custom Game';
        selectListbox.appendChild(note);
      }

      const activeIdx = filteredPresetKeys.indexOf(activePresetKey);
      highlightedOptionIdx = activeIdx >= 0 ? activeIdx : 0;

      items.forEach((preset, idx) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'presentation');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'game-select-option';
        btn.setAttribute('role', 'option');
        btn.dataset.presetKey = preset.key;
        const isSelected = preset.key === activePresetKey;
        btn.setAttribute('aria-selected', String(isSelected));
        if (idx === highlightedOptionIdx) btn.classList.add('is-highlighted');

        btn.appendChild(createGameBadgeEl(preset, null, 'game-badge--option'));

        const meta = document.createElement('span');
        meta.className = 'game-select-option__meta';
        const nm = document.createElement('span');
        nm.className = 'game-select-option__name';
        nm.textContent = preset.name;
        const hint = document.createElement('span');
        hint.className = 'game-select-option__hint';
        hint.textContent = preset.formatHint || '';
        meta.appendChild(nm);
        meta.appendChild(hint);
        btn.appendChild(meta);

        const check = buildSmallIcon('check');
        check.setAttribute('class', 'game-select-option__check');
        btn.appendChild(check);

        btn.addEventListener('mouseenter', () => {
          highlightedOptionIdx = idx;
          syncHighlightOption();
        });
        btn.addEventListener('click', () => {
          applyPresetToForm(preset.key, {});
          setDropdownOpen(false, true);
        });

        li.appendChild(btn);
        selectListbox.appendChild(li);
      });
    };

    const setDropdownOpen = (open, restoreFocus = false) => {
      if (!selectMenu || !selectTrigger) return;
      isDropdownOpen = Boolean(open);
      selectTrigger.setAttribute('aria-expanded', String(isDropdownOpen));
      selectMenu.hidden = !isDropdownOpen;

      if (isDropdownOpen) {
        if (selectSearch) selectSearch.value = '';
        renderDropdownOptions('');
        window.setTimeout(() => {
          selectSearch?.focus({ preventScroll: true });
        }, 20);
      } else if (restoreFocus) {
        selectTrigger.focus({ preventScroll: true });
      }
    };

    const renderQuickChips = () => {
      if (!quickChipsEl) return;
      quickChipsEl.textContent = '';
      QUICK_CHIP_KEYS.forEach((key) => {
        const preset = GAME_PRESETS[key];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'game-quick-chip';
        btn.appendChild(createGameBadgeEl(preset, null, 'game-badge--chip'));
        const lbl = document.createElement('span');
        lbl.textContent = preset.chipLabel;
        btn.appendChild(lbl);
        const active = activePresetKey === key;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        btn.addEventListener('click', () => {
          setDropdownOpen(false, false);
          applyPresetToForm(key, {});
        });
        quickChipsEl.appendChild(btn);
      });
    };

    const readFormValues = () => {
      const vals = {};
      Object.entries(currentFieldEls).forEach(([id, el]) => {
        vals[id] = el.value.trim();
      });
      return vals;
    };

    const updatePreviewStrip = () => {
      const preset = GAME_PRESETS[activePresetKey] || GAME_PRESETS.custom;
      const raw = readFormValues();
      const normalized = preset.normalize ? preset.normalize(raw) : raw;
      const disp = preset.formatDisplay(normalized);
      if (activePresetKey === 'custom') {
        renderTriggerContent(deriveCustomCode(normalized.customGameName));
      }
      if (previewMetaEl) previewMetaEl.textContent = disp.primaryMeta || 'Player';
      if (previewPillEl) previewPillEl.textContent = disp.highlightPill || '—';
      if (previewCopyEl) previewCopyEl.textContent = preset.copyLabel;
    };

    const buildFieldNode = (field, initialVal, errorMap) => {
      const wrap = document.createElement('div');
      wrap.className = 'form-field';

      const inputId = `game-dyn-${field.id}`;
      const label = document.createElement('label');
      label.className = 'form-label';
      label.setAttribute('for', inputId);
      label.textContent = field.label;
      wrap.appendChild(label);

      let control;
      if (field.type === 'select') {
        control = document.createElement('select');
        control.className = 'form-input form-select';
        (field.options || []).forEach((optVal) => {
          const opt = document.createElement('option');
          opt.value = optVal;
          opt.textContent = optVal || 'None';
          control.appendChild(opt);
        });
        control.value = initialVal !== undefined ? initialVal : (field.defaultValue || '');
      } else {
        control = document.createElement('input');
        control.type = 'text';
        control.className = 'form-input';
        control.placeholder = field.placeholder || '';
        control.maxLength = field.maxLength || 50;
        control.autocomplete = 'off';
        control.value = initialVal || '';
      }
      control.id = inputId;
      control.required = Boolean(field.required);
      wrap.appendChild(control);

      if (field.hint) {
        const hint = document.createElement('p');
        hint.className = 'game-field-hint';
        hint.textContent = field.hint;
        wrap.appendChild(hint);
      }

      const errEl = document.createElement('p');
      errEl.className = 'field-error';
      errEl.setAttribute('aria-live', 'polite');
      wrap.appendChild(errEl);

      control.addEventListener('input', () => {
        control.removeAttribute('aria-invalid');
        errEl.textContent = '';
        updatePreviewStrip();
      });
      control.addEventListener('change', () => {
        control.removeAttribute('aria-invalid');
        errEl.textContent = '';
        updatePreviewStrip();
      });

      currentFieldEls[field.id] = control;
      errorMap[field.id] = errEl;
      return wrap;
    };

    let currentErrorEls = {};

    const applyPresetToForm = (presetKey, initialFields = {}) => {
      const preset = GAME_PRESETS[presetKey] || GAME_PRESETS.custom;
      activePresetKey = preset.key;
      renderTriggerContent(activePresetKey === 'custom' ? deriveCustomCode(initialFields.customGameName) : null);
      renderQuickChips();

      currentFieldEls = {};
      currentErrorEls = {};
      if (!dynamicFieldsEl) return;
      dynamicFieldsEl.textContent = '';

      const pairSet = new Set(preset.pairKeys || []);
      let pairRow = null;

      preset.fields.forEach((field) => {
        const node = buildFieldNode(field, initialFields[field.id], currentErrorEls);
        if (pairSet.has(field.id)) {
          if (!pairRow) {
            pairRow = document.createElement('div');
            pairRow.className = 'game-fields-pair';
            dynamicFieldsEl.appendChild(pairRow);
          }
          pairRow.appendChild(node);
        } else {
          dynamicFieldsEl.appendChild(node);
        }
      });

      updatePreviewStrip();
    };

    const syncEditModeUI = () => {
      const empty = games.length === 0;
      if (emptyEl) emptyEl.hidden = !empty;
      listEl.hidden = empty;
      if (empty && isEditing) isEditing = false;
      sectionEl?.classList.toggle('is-editing', isEditing);
      listEl.classList.toggle('is-editing', isEditing);
      if (editBtn) {
        editBtn.disabled = empty;
        editBtn.setAttribute('aria-pressed', String(isEditing));
        editBtn.textContent = isEditing ? 'Done' : 'Edit';
      }
    };

    const clearInlineDeleteConfirm = (btn) => {
      const t = inlineDeleteTimers.get(btn);
      if (t) {
        window.clearTimeout(t);
        inlineDeleteTimers.delete(btn);
      }
      if (btn && btn.isConnected) {
        btn.classList.remove('is-confirming');
        btn.textContent = '';
        btn.appendChild(buildSmallIcon('trash'));
      }
    };

    const clearAllInlineConfirms = () => {
      inlineDeleteTimers.forEach((id) => window.clearTimeout(id));
      inlineDeleteTimers.clear();
    };

    const syncDialogModalAttr = () => {
      dialogEl.setAttribute('aria-modal', desktopQuery.matches ? 'false' : 'true');
    };

    const syncBodyScrollLock = () => {
      const anyMobileSheetOpen = Boolean(
        !desktopQuery.matches &&
        (
          isDialogOpen ||
          document.querySelector('.song-search-dialog.is-open') ||
          document.querySelector('.add-photo-dialog.is-open') ||
          document.querySelector('.theme-picker-dialog.is-open') ||
          document.querySelector('.moment-modal.is-open') ||
          document.querySelector('.profile-modal.is-open') ||
          document.querySelector('.social-modal.is-open')
        )
      );
      document.body.classList.toggle('has-sheet-open', anyMobileSheetOpen);
      window.ProfileDock?.setHidden?.(anyMobileSheetOpen);
    };

    const clearModalRemoveConfirm = () => {
      window.clearTimeout(modalRemoveTimerId);
      modalRemoveTimerId = null;
      if (removeBtn) {
        removeBtn.classList.remove('is-confirming');
        removeBtn.textContent = 'Remove';
      }
    };

    const closeDialog = (restoreFocus = false) => {
      if (!isDialogOpen) return;
      window.clearTimeout(closeHideTimerId);
      clearModalRemoveConfirm();
      setDropdownOpen(false, false);
      isDialogOpen = false;
      openBtn.setAttribute('aria-expanded', 'false');
      syncDialogModalAttr();
      syncBodyScrollLock();
      dialogEl.classList.remove('is-open');
      backdropEl?.classList.remove('is-open');

      const delay = reducedMotionQuery.matches ? 0 : 280;
      closeHideTimerId = window.setTimeout(() => {
        if (!isDialogOpen) {
          dialogEl.hidden = true;
          if (backdropEl) backdropEl.hidden = true;
        }
        closeHideTimerId = null;
      }, delay);

      if (restoreFocus && modalTriggerEl && modalTriggerEl.isConnected) {
        modalTriggerEl.focus({ preventScroll: true });
      }
    };

    const openDialog = ({ mode = 'add', entry = null, trigger = null } = {}) => {
      window.clearTimeout(closeHideTimerId);
      clearModalRemoveConfirm();

      modalMode = mode === 'edit' && entry ? 'edit' : 'add';
      editingGameId = modalMode === 'edit' ? entry.id : null;
      modalTriggerEl = trigger || openBtn;

      if (titleEl) {
        titleEl.textContent = modalMode === 'edit' ? 'Edit Game Account' : 'Add Game Account';
      }
      if (submitBtn) {
        submitBtn.textContent = modalMode === 'edit' ? 'Save Changes' : 'Save Game';
      }
      if (removeBtn) {
        removeBtn.hidden = modalMode !== 'edit';
      }

      if (modalMode === 'edit' && entry) {
        const key = GAME_PRESETS[entry.gameKey] ? entry.gameKey : 'custom';
        const prefill = key === 'custom'
          ? { customGameName: entry.gameName, ...(entry.fields || {}) }
          : { ...(entry.fields || {}) };
        applyPresetToForm(key, prefill);
      } else {
        applyPresetToForm('mlbb', {});
      }

      // Close sibling overlays cleanly
      window.ProfileDock?.close?.();
      document.dispatchEvent(new CustomEvent('profile:close-dock'));
      document.dispatchEvent(new CustomEvent('profile:close-song-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-photo-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-theme-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-moment-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));

      dialogEl.hidden = false;
      if (backdropEl) backdropEl.hidden = false;
      void dialogEl.offsetHeight;
      isDialogOpen = true;
      openBtn.setAttribute('aria-expanded', 'true');
      syncDialogModalAttr();
      dialogEl.classList.add('is-open');
      backdropEl?.classList.add('is-open');
      syncBodyScrollLock();

      window.setTimeout(() => {
        const firstInput = Object.values(currentFieldEls)[0];
        firstInput?.focus({ preventScroll: true });
      }, reducedMotionQuery.matches ? 0 : 80);
    };

    const moveGame = async (id, delta) => {
      const idx = games.findIndex((g) => g.id === id);
      const nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= games.length) return;
      const ordered = [...games];
      const [moved] = ordered.splice(idx, 1);
      ordered.splice(nextIdx, 0, moved);
      const res = await store.reorder(ordered.map((g) => g.id));
      games = res.items;
      renderGames();
    };

    const deleteGame = async (id, name) => {
      const res = await store.remove(id);
      games = res.items;
      renderGames();
      notify(`Removed ${name || 'game'}`);
    };

    const renderGames = () => {
      clearAllInlineConfirms();
      listEl.textContent = '';
      syncEditModeUI();
      if (games.length === 0) return;

      const fragment = document.createDocumentFragment();

      games.forEach((entry, index) => {
        const preset = GAME_PRESETS[entry.gameKey] || GAME_PRESETS.custom;
        const row = document.createElement('li');
        row.className = 'game-row';
        row.dataset.gameId = entry.id;

        const main = document.createElement('div');
        main.className = 'game-row-main';

        const badge = createGameBadgeEl(preset, entry.shortCode || preset.shortCode, '');

        const info = document.createElement('div');
        info.className = 'game-info';

        const nameEl = document.createElement('span');
        nameEl.className = 'game-name';
        nameEl.textContent = entry.gameName;

        const metaEl = document.createElement('div');
        metaEl.className = 'game-meta';

        const ignEl = document.createElement('span');
        ignEl.className = 'game-ign';
        ignEl.textContent = entry.primaryMeta;

        const idEl = document.createElement('span');
        idEl.className = 'game-id';
        idEl.textContent = entry.highlightPill;

        if (entry.primaryMeta) metaEl.appendChild(ignEl);
        metaEl.appendChild(idEl);
        info.appendChild(nameEl);
        info.appendChild(metaEl);

        main.appendChild(badge);
        main.appendChild(info);

        const actions = document.createElement('div');
        actions.className = 'game-actions';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-copy-id';
        const copyLabel = entry.copyLabel || preset.copyLabel;
        copyBtn.textContent = copyLabel;
        copyBtn.setAttribute('aria-label', `${copyLabel} for ${entry.gameName}`);

        copyBtn.addEventListener('click', async () => {
          const copied = await copyText(entry.copyValue);
          if (!copied) {
            notify(`Unable to auto-copy — ${entry.copyValue}`, 3200);
            return;
          }
          const existingTimer = copyResetTimers.get(copyBtn);
          if (existingTimer) window.clearTimeout(existingTimer);

          copyBtn.classList.add('is-copied');
          copyBtn.textContent = '✓ Copied';
          notify(`Copied ${entry.gameName}!`);

          const t = window.setTimeout(() => {
            copyBtn.classList.remove('is-copied');
            copyBtn.textContent = copyLabel;
            copyResetTimers.delete(copyBtn);
          }, 2000);
          copyResetTimers.set(copyBtn, t);
        });

        // Edit Mode Action Group (↑ / ↓ / Edit / Delete 2-step)
        const editActions = document.createElement('div');
        editActions.className = 'game-edit-actions';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'social-act-btn';
        upBtn.setAttribute('aria-label', `Move ${entry.gameName} up`);
        upBtn.disabled = index === 0;
        upBtn.appendChild(buildSmallIcon('up'));
        upBtn.addEventListener('click', () => moveGame(entry.id, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'social-act-btn';
        downBtn.setAttribute('aria-label', `Move ${entry.gameName} down`);
        downBtn.disabled = index === games.length - 1;
        downBtn.appendChild(buildSmallIcon('down'));
        downBtn.addEventListener('click', () => moveGame(entry.id, 1));

        const editRowBtn = document.createElement('button');
        editRowBtn.type = 'button';
        editRowBtn.className = 'social-act-btn';
        editRowBtn.setAttribute('aria-label', `Edit ${entry.gameName}`);
        editRowBtn.appendChild(buildSmallIcon('edit'));
        editRowBtn.addEventListener('click', () => openDialog({ mode: 'edit', entry, trigger: editRowBtn }));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'social-act-btn social-act-btn--delete';
        delBtn.setAttribute('aria-label', `Remove ${entry.gameName}`);
        delBtn.appendChild(buildSmallIcon('trash'));
        delBtn.addEventListener('click', async () => {
          if (!delBtn.classList.contains('is-confirming')) {
            delBtn.classList.add('is-confirming');
            delBtn.textContent = 'Confirm?';
            const tid = window.setTimeout(() => clearInlineDeleteConfirm(delBtn), 3000);
            inlineDeleteTimers.set(delBtn, tid);
            return;
          }
          clearInlineDeleteConfirm(delBtn);
          await deleteGame(entry.id, entry.gameName);
        });

        editActions.appendChild(upBtn);
        editActions.appendChild(downBtn);
        editActions.appendChild(editRowBtn);
        editActions.appendChild(delBtn);

        actions.appendChild(copyBtn);
        actions.appendChild(editActions);

        row.appendChild(main);
        row.appendChild(actions);
        fragment.appendChild(row);
      });

      if (isEditing) {
        const slotLi = document.createElement('li');
        const addSlot = document.createElement('button');
        addSlot.type = 'button';
        addSlot.className = 'game-add-slot';
        addSlot.setAttribute('aria-label', 'Add a new game account');
        addSlot.appendChild(buildSmallIcon('plus'));
        const addLabel = document.createElement('span');
        addLabel.textContent = 'Add Game';
        addSlot.appendChild(addLabel);
        addSlot.addEventListener('click', () => openDialog({ mode: 'add', trigger: addSlot }));
        slotLi.appendChild(addSlot);
        fragment.appendChild(slotLi);
      }

      listEl.appendChild(fragment);
    };

    /* Event Wiring — Custom Searchable Combobox */
    selectTrigger?.addEventListener('click', (event) => {
      event.stopPropagation();
      setDropdownOpen(!isDropdownOpen, false);
    });

    selectTrigger?.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        if (!isDropdownOpen) {
          event.preventDefault();
          setDropdownOpen(true, false);
        }
      }
    });

    const handleDropdownKey = (event) => {
      if (!isDropdownOpen) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (filteredPresetKeys.length) {
          highlightedOptionIdx = (highlightedOptionIdx + 1) % filteredPresetKeys.length;
          syncHighlightOption();
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (filteredPresetKeys.length) {
          highlightedOptionIdx = (highlightedOptionIdx - 1 + filteredPresetKeys.length) % filteredPresetKeys.length;
          syncHighlightOption();
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const chosenKey = filteredPresetKeys[highlightedOptionIdx];
        if (chosenKey) {
          applyPresetToForm(chosenKey, {});
          setDropdownOpen(false, true);
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setDropdownOpen(false, true);
      }
    };

    selectSearch?.addEventListener('input', () => {
      renderDropdownOptions(selectSearch.value);
    });
    selectSearch?.addEventListener('keydown', handleDropdownKey);
    selectListbox?.addEventListener('keydown', handleDropdownKey);

    dialogEl.addEventListener('click', (event) => {
      if (isDropdownOpen && selectWrap && !selectWrap.contains(event.target)) {
        setDropdownOpen(false, false);
      }
    });

    editBtn?.addEventListener('click', () => {
      if (games.length === 0) return;
      isEditing = !isEditing;
      renderGames();
    });

    openBtn.addEventListener('click', () => openDialog({ mode: 'add', trigger: openBtn }));
    emptyAddBtn?.addEventListener('click', () => openDialog({ mode: 'add', trigger: emptyAddBtn }));
    closeBtn?.addEventListener('click', () => closeDialog(true));
    cancelBtn?.addEventListener('click', () => closeDialog(true));
    backdropEl?.addEventListener('click', () => closeDialog(true));

    document.addEventListener('profile:close-games-sheet', () => closeDialog(false));

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (isDropdownOpen) {
        event.preventDefault();
        setDropdownOpen(false, true);
        return;
      }
      if (isDialogOpen) {
        event.preventDefault();
        closeDialog(true);
      } else if (isEditing) {
        isEditing = false;
        renderGames();
      }
    });

    desktopQuery.addEventListener?.('change', () => {
      if (isDialogOpen) {
        syncDialogModalAttr();
        syncBodyScrollLock();
      }
    });

    removeBtn?.addEventListener('click', async () => {
      if (modalMode !== 'edit' || !editingGameId) return;
      if (!removeBtn.classList.contains('is-confirming')) {
        removeBtn.classList.add('is-confirming');
        removeBtn.textContent = 'Confirm?';
        modalRemoveTimerId = window.setTimeout(clearModalRemoveConfirm, 3000);
        return;
      }
      clearModalRemoveConfirm();
      const target = games.find((g) => g.id === editingGameId);
      await deleteGame(editingGameId, target?.gameName);
      closeDialog(true);
    });

    formEl.addEventListener('submit', async (event) => {
      event.preventDefault();
      const preset = GAME_PRESETS[activePresetKey] || GAME_PRESETS.custom;
      const raw = readFormValues();
      const normalized = preset.normalize ? preset.normalize(raw) : raw;

      let firstInvalid = null;
      preset.fields.forEach((field) => {
        const el = currentFieldEls[field.id];
        const errEl = currentErrorEls[field.id];
        const val = normalized[field.id] || '';
        let msg = '';
        if (field.required && !val) {
          msg = `Please enter ${field.label}.`;
        } else if (val && typeof field.validate === 'function') {
          msg = field.validate(val) || '';
        }
        if (msg) {
          el?.setAttribute('aria-invalid', 'true');
          if (errEl) errEl.textContent = msg;
          firstInvalid = firstInvalid || el;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const disp = preset.formatDisplay(normalized);
      const copyValue = preset.getCopyValue(normalized);
      const gameName = activePresetKey === 'custom'
        ? normalized.customGameName
        : preset.name;
      const shortCode = activePresetKey === 'custom'
        ? deriveCustomCode(gameName)
        : preset.shortCode;

      const payload = {
        gameKey: activePresetKey,
        gameName,
        shortCode,
        fields: normalized,
        primaryMeta: disp.primaryMeta,
        highlightPill: disp.highlightPill,
        copyValue,
        copyLabel: preset.copyLabel,
      };

      if (modalMode === 'edit' && editingGameId) {
        const res = await store.update(editingGameId, payload);
        games = res.items;
        notify(`Updated ${gameName}!`);
      } else {
        const res = await store.add(payload);
        games = res.items;
        notify(`Added ${gameName}!`);
      }

      renderGames();
      closeDialog(true);
    });

    renderGames();
  });
})();
