(() => {
  'use strict';

  const AUDIUS_BASE = 'https://api.audius.co/v1';
  const APP_NAME = 'profile_hub';
  const ITUNES_BASE = 'https://itunes.apple.com/search';
  const RADIO_MIRRORS = [
    'https://de1.api.radio-browser.info',
    'https://nl1.api.radio-browser.info',
    'https://at1.api.radio-browser.info',
  ];

  const DEFAULT_QUERY_BY_SOURCE = {
    audius: { query: 'lofi rnb', mode: 'search' },
    itunes: { query: 'opm chill', mode: 'search' },
    radio: { query: 'lofi', mode: 'tag' },
  };

  const SOURCE_META = {
    audius: {
      label: 'Audius',
      placeholder: 'Search lofi, r&b, chill...',
      footer: 'Full-length tracks via Audius',
      chips: [
        { label: 'Lofi', query: 'lofi', mode: 'search' },
        { label: 'R&B', query: 'rnb', mode: 'search' },
        { label: 'Ambient', query: 'ambient', mode: 'search' },
        { label: 'Indie', query: 'indie', mode: 'search' },
      ],
    },
    itunes: {
      label: 'iTunes',
      placeholder: 'Search OPM, pop, SZA, K-Pop...',
      footer: '30-second song previews via iTunes Search',
      chips: [
        { label: 'OPM', query: 'opm', mode: 'search' },
        { label: 'Pop', query: 'pop hits', mode: 'search' },
        { label: 'R&B', query: 'r&b', mode: 'search' },
        { label: 'K-Pop', query: 'kpop', mode: 'search' },
      ],
    },
    radio: {
      label: 'Radio Browser',
      placeholder: 'Search lofi radio, jazz, chill...',
      footer: '24/7 live streams via Radio Browser',
      chips: [
        { label: 'Lofi', query: 'lofi', mode: 'tag' },
        { label: 'Jazz', query: 'jazz', mode: 'tag' },
        { label: 'R&B', query: 'rnb', mode: 'tag' },
        { label: 'Pop', query: 'pop', mode: 'tag' },
      ],
    },
  };

  const DEFAULT_LIMIT = 6;
  const RADIO_FETCH_LIMIT = 8;
  const SEARCH_DEBOUNCE_MS = 350;
  const UNMUTED_VOLUME = 0.85;
  const WAVEFORM_BAR_COUNT = 44;
  const MAX_QUEUE_LENGTH = 10;
  const FALLBACK_ARTWORK = 'assets/images/album-art.jpg';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const formatTime = (totalSeconds) => {
    const safeSeconds = Number.isFinite(totalSeconds) && totalSeconds > 0
      ? Math.floor(totalSeconds)
      : 0;
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  };

  const safeMediaUrl = (raw, allowRelativeAssets = false) => {
    if (window.AudioStore?.sanitizeMediaUrl) {
      return window.AudioStore.sanitizeMediaUrl(raw, { allowRelativeAssets });
    }
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().replace(/["'()\\\r\n]/g, '');
    if (!cleaned) return '';
    if (allowRelativeAssets && cleaned.startsWith('assets/')) return cleaned;
    try {
      const parsed = new URL(cleaned);
      const proto = parsed.protocol.toLowerCase();
      if (proto === 'https:') return parsed.href;
      if (proto === 'http:' && window.location.protocol === 'http:') return parsed.href;
      return '';
    } catch {
      return '';
    }
  };

  const buildAudiusStreamUrl = (rawId) =>
    `${AUDIUS_BASE}/tracks/${encodeURIComponent(rawId)}/stream?app_name=${APP_NAME}`;

  const hashTrackId = (id) => {
    const str = String(id || 'flow_default');
    let hash = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  };

  const generateWaveformHeights = (trackId, count = WAVEFORM_BAR_COUNT, isLive = false) => {
    const heights = [];
    if (isLive) {
      for (let i = 0; i < count; i += 1) {
        const wave = 0.5 + 0.35 * Math.sin(i * 0.65);
        heights.push(Math.round(34 + 34 * wave));
      }
      return heights;
    }
    let seed = hashTrackId(trackId);
    for (let i = 0; i < count; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const rand = (seed >>> 16) / 65536;
      const pos = i / Math.max(1, count - 1);
      const envelope = 0.62 + 0.38 * Math.sin(pos * Math.PI);
      const wave = 0.72 + 0.28 * Math.sin(i * 0.72 + (seed % 7));
      const pct = Math.round(22 + 78 * Math.min(1, rand * 0.65 + envelope * wave * 0.35));
      heights.push(pct);
    }
    return heights;
  };

  /* ------------------------------------------------------------------------
     Normalized Track Builders (Namespaced IDs across all 3 providers)
     ------------------------------------------------------------------------ */
  const normalizeAudiusTrack = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const rawId = typeof raw.id === 'string' || typeof raw.id === 'number'
      ? String(raw.id).trim()
      : '';
    const cleanRawId = rawId.startsWith('audius:') ? rawId.slice(7) : rawId;
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (!cleanRawId || !title) return null;

    const artist =
      (raw.user && typeof raw.user.name === 'string' && raw.user.name.trim()) ||
      (raw.user && typeof raw.user.handle === 'string' && raw.user.handle.trim()) ||
      (typeof raw.artist === 'string' && raw.artist.trim()) ||
      'Unknown Artist';

    const durationRaw = Number(raw.duration);
    const duration = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : 0;

    const artSource = raw.artwork && typeof raw.artwork === 'object' ? raw.artwork : null;
    const candidateArt =
      (artSource && (artSource['480x480'] || artSource['150x150'] || artSource['1000x1000'])) ||
      raw.artwork ||
      raw.artworkUrl ||
      '';
    const artwork = safeMediaUrl(typeof candidateArt === 'string' ? candidateArt : '', true);

    return {
      id: `audius:${cleanRawId}`,
      source: 'audius',
      title,
      artist,
      artwork,
      artworkUrl: artwork,
      duration,
      streamUrl: buildAudiusStreamUrl(cleanRawId),
      isPreview: false,
      isLive: false,
    };
  };

  const normalizeItunesTrack = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const rawId = raw.trackId !== undefined && raw.trackId !== null ? String(raw.trackId).trim() : '';
    const title = typeof raw.trackName === 'string' ? raw.trackName.trim() : '';
    const streamUrl = safeMediaUrl(raw.previewUrl);
    if (!rawId || !title || !streamUrl) return null;

    const artist = typeof raw.artistName === 'string' && raw.artistName.trim()
      ? raw.artistName.trim()
      : 'iTunes Artist';

    let rawArt = typeof raw.artworkUrl100 === 'string' ? raw.artworkUrl100 : '';
    if (rawArt && rawArt.includes('100x100bb')) {
      rawArt = rawArt.replace('100x100bb', '300x300bb');
    }
    const artwork = safeMediaUrl(rawArt, false);

    return {
      id: `itunes:${rawId}`,
      source: 'itunes',
      title,
      artist,
      artwork,
      artworkUrl: artwork,
      duration: 30,
      streamUrl,
      isPreview: true,
      isLive: false,
    };
  };

  const isPlaylistWrapperUrl = (url) => /\.(pls|m3u8?|asx)(\?|#|$)/i.test(url);

  const normalizeRadioStation = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const uuid = typeof raw.stationuuid === 'string' ? raw.stationuuid.trim() : '';
    const title = typeof raw.name === 'string' ? raw.name.trim() : '';
    const resolved = safeMediaUrl(raw.url_resolved);
    const fallbackUrl = safeMediaUrl(raw.url);
    const streamUrl = resolved || fallbackUrl;
    if (!uuid || !title || !streamUrl) return null;

    const country = typeof raw.country === 'string' ? raw.country.trim() : '';
    const firstTag = typeof raw.tags === 'string'
      ? raw.tags.split(',').map((t) => t.trim()).find(Boolean) || ''
      : '';
    const artist = [country, firstTag].filter(Boolean).join(' · ') || 'Live Radio';
    const artwork = safeMediaUrl(raw.favicon, false);

    return {
      id: `radio:${uuid}`,
      source: 'radio',
      title,
      artist,
      artwork,
      artworkUrl: artwork,
      duration: 0,
      streamUrl,
      isPreview: false,
      isLive: true,
      _isWrapper: isPlaylistWrapperUrl(streamUrl),
    };
  };

  /* ------------------------------------------------------------------------
     Storage Wrapper (routes through window.AudioStore)
     ------------------------------------------------------------------------ */
  const store = {
    getMuted: () => (window.AudioStore ? window.AudioStore.getMuted() : false),
    saveMuted: (val) => window.AudioStore?.saveMuted(val),
    getVolume: () => (window.AudioStore ? window.AudioStore.getVolume() : UNMUTED_VOLUME),
    saveVolume: (val) => window.AudioStore?.saveVolume(val),
    getLikedIds: () => (window.AudioStore ? window.AudioStore.getLikedIds() : new Set()),
    saveLikedIds: (set) => window.AudioStore?.saveLikedIds(set),
    getSelectedTrack: () => (window.AudioStore ? window.AudioStore.getSelectedTrack() : null),
    saveSelectedTrack: (track) => window.AudioStore?.saveSelectedTrack(track),
    getLastSource: () => (window.AudioStore ? window.AudioStore.getLastSource() : 'audius'),
    saveLastSource: (src) => window.AudioStore?.saveLastSource(src),
  };

  /* ------------------------------------------------------------------------
     Timeout + JSONP Helpers
     ------------------------------------------------------------------------ */
  const fetchWithTimeout = async (url, { timeoutMs = 6000, signal, headers } = {}) => {
    const controller = new AbortController();
    const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        window.clearTimeout(timerId);
        throw new DOMException('Aborted', 'AbortError');
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: headers || { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      window.clearTimeout(timerId);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  };

  let jsonpSeq = 0;
  const fetchJsonp = (url, { timeoutMs = 8000, signal } = {}) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }

      jsonpSeq += 1;
      const cbName = `__mnItunesCb_${Date.now()}_${jsonpSeq}`;
      const script = document.createElement('script');
      let settled = false;
      let timerId = null;

      const cleanup = () => {
        window.clearTimeout(timerId);
        signal?.removeEventListener('abort', onAbort);
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete window[cbName];
        } catch {
          window[cbName] = undefined;
        }
      };

      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new DOMException('Aborted', 'AbortError'));
      };

      window[cbName] = (payload) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(payload);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('JSONP request failed'));
      };

      timerId = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('JSONP request timed out'));
      }, timeoutMs);

      signal?.addEventListener('abort', onAbort, { once: true });
      const sep = url.includes('?') ? '&' : '?';
      script.src = `${url}${sep}callback=${encodeURIComponent(cbName)}`;
      script.async = true;
      document.head.appendChild(script);
    });

  /* ------------------------------------------------------------------------
     3 Provider Adapters
     ------------------------------------------------------------------------ */
  const fetchAudiusTracks = async (query, limit = DEFAULT_LIMIT, signal) => {
    const url = `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(query)}&app_name=${APP_NAME}`;
    const payload = await fetchWithTimeout(url, { timeoutMs: 7000, signal });
    const list = Array.isArray(payload?.data) ? payload.data : [];
    const seen = new Set();
    const tracks = [];
    for (let i = 0; i < list.length && tracks.length < limit; i += 1) {
      const norm = normalizeAudiusTrack(list[i]);
      if (norm && !seen.has(norm.id)) {
        seen.add(norm.id);
        tracks.push(norm);
      }
    }
    return tracks;
  };

  const fetchItunesTracks = async (query, limit = DEFAULT_LIMIT, signal) => {
    const url = `${ITUNES_BASE}?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
    let payload;
    try {
      payload = await fetchWithTimeout(url, { timeoutMs: 6000, signal });
    } catch (err) {
      if (signal?.aborted) throw err;
      // Automatic JSONP fallback if CORS or fetch blocked
      payload = await fetchJsonp(url, { timeoutMs: 8000, signal });
    }

    const list = Array.isArray(payload?.results) ? payload.results : [];
    const seen = new Set();
    const tracks = [];
    for (let i = 0; i < list.length && tracks.length < limit; i += 1) {
      const norm = normalizeItunesTrack(list[i]);
      if (norm && !seen.has(norm.id)) {
        seen.add(norm.id);
        tracks.push(norm);
      }
    }
    return tracks;
  };

  const fetchRadioStations = async (query, mode = 'search', limit = DEFAULT_LIMIT, signal) => {
    const paramKey = mode === 'tag' ? 'tag' : 'name';
    const path = `/json/stations/search?${paramKey}=${encodeURIComponent(query)}&limit=${RADIO_FETCH_LIMIT}&hidebroken=true&order=clickcount&reverse=true&is_https=true`;
    let lastError = null;

    for (let m = 0; m < RADIO_MIRRORS.length; m += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const mirror = RADIO_MIRRORS[m];
      try {
        const payload = await fetchWithTimeout(`${mirror}${path}`, { timeoutMs: 5000, signal });
        const list = Array.isArray(payload) ? payload : [];
        const seen = new Set();
        const direct = [];
        const wrappers = [];

        for (let i = 0; i < list.length; i += 1) {
          const norm = normalizeRadioStation(list[i]);
          if (!norm || seen.has(norm.id)) continue;
          seen.add(norm.id);
          const { _isWrapper, ...clean } = norm;
          if (_isWrapper) wrappers.push(clean);
          else direct.push(clean);
        }

        const combined = direct.length >= limit
          ? direct.slice(0, limit)
          : [...direct, ...wrappers].slice(0, limit);
        if (combined.length > 0 || m === RADIO_MIRRORS.length - 1) {
          return combined;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
        lastError = err;
      }
    }

    throw lastError || new Error('All Radio Browser mirrors failed');
  };

  const createMusicFallbackSvg = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M9 18V5l12-2v13');
    const c1 = document.createElementNS(SVG_NS, 'circle');
    c1.setAttribute('cx', '6');
    c1.setAttribute('cy', '18');
    c1.setAttribute('r', '3');
    const c2 = document.createElementNS(SVG_NS, 'circle');
    c2.setAttribute('cx', '18');
    c2.setAttribute('cy', '16');
    c2.setAttribute('r', '3');
    svg.appendChild(path);
    svg.appendChild(c1);
    svg.appendChild(c2);
    return svg;
  };

  const createActiveEqBars = () => {
    const wrap = document.createElement('span');
    wrap.className = 'eq-bars';
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i += 1) {
      wrap.appendChild(document.createElement('span'));
    }
    return wrap;
  };

  const notify = (message, duration) => {
    if (window.ProfileUI && typeof window.ProfileUI.showToast === 'function') {
      window.ProfileUI.showToast(message, duration);
      return;
    }
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(window.__musicToastTimer);
    window.__musicToastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, duration || 2600);
  };

  document.addEventListener('DOMContentLoaded', () => {
    const toggleButtons = Array.from(document.querySelectorAll('[data-audio-toggle]'));
    const muteButtons = Array.from(document.querySelectorAll('[data-audio-mute]'));
    const prevBtn = document.querySelector('[data-audio-prev]');
    const nextBtn = document.querySelector('[data-audio-next]');
    const shuffleBtn = document.querySelector('[data-audio-shuffle]');
    const repeatBtn = document.querySelector('[data-audio-repeat]');
    const likeBtn = document.querySelector('[data-audio-like]');
    const volumeSlider = document.querySelector('[data-audio-volume]');

    const nowPlayingCard = document.querySelector('.now-playing-card');
    const flowPlayer = document.querySelector('.flow-player');
    const glowA = document.querySelector('.flow-player__glow-a');
    const glowB = document.querySelector('.flow-player__glow-b');
    const artWrap = document.querySelector('.flow-player__art-wrap');
    const artA = document.querySelector('[data-flow-art-a]');
    const artB = document.querySelector('[data-flow-art-b]');
    const flowMetaEl = document.querySelector('[data-flow-meta]');
    const waveformScrubber = document.querySelector('[data-waveform-scrubber]');
    const elapsedEl = document.querySelector('[data-flow-elapsed]');
    const remainingEl = document.querySelector('[data-flow-remaining]');
    const queueSummaryEl = document.querySelector('[data-queue-summary]');
    const queueTrackEl = document.querySelector('[data-queue-track]');
    const queueLensEl = document.querySelector('[data-queue-lens]');

    const progressTrack = document.querySelector('.audio-progress');
    const progressFill = document.querySelector('.audio-progress-fill');
    const progressThumb = document.querySelector('.audio-progress-thumb');
    const timeReadout = document.querySelector('[data-audio-time]');
    const statusLabel = document.querySelector('[data-audio-status-label]');
    const heroSourceBadge = document.querySelector('[data-hero-source-badge]');
    const flowSourceBadge = document.querySelector('[data-flow-source-badge]');
    const titleEls = Array.from(document.querySelectorAll('[data-track-title]'));
    const artistEls = Array.from(document.querySelectorAll('[data-track-artist]'));

    const inlineErrorEl = document.getElementById('music-inline-error');
    const inlineRetryBtn = document.getElementById('music-inline-retry-btn');

    const openSearchBtn = document.getElementById('open-song-search-btn');
    const closeSearchBtn = document.getElementById('close-song-search-btn');
    const searchDialogEl = document.getElementById('song-search-dialog');
    const searchBackdropEl = document.getElementById('song-search-backdrop');
    const searchInput = document.getElementById('song-search-input');
    const searchResultsEl = document.getElementById('song-search-results');
    const searchPanelEl = document.getElementById('song-search-panel');
    const searchFooterEl = document.getElementById('song-search-footer');
    const moodChipsEl = document.getElementById('song-mood-chips');
    const tabButtons = Array.from(document.querySelectorAll('[data-source-tab]'));

    if (!toggleButtons.length) return;

    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const hoverPointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const initialVolume = store.getVolume();
    const initialMuted = store.getMuted();
    const initialSource = store.getLastSource();

    /* Single shared HTML5 Audio instance across all 3 sources */
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = initialVolume;
    audio.muted = initialMuted;

    /* Per-tab in-memory query cache & search query memory */
    const tabCache = new Map();
    const tabSearchInputs = {
      audius: '',
      itunes: '',
      radio: '',
    };
    const tabActiveChip = {
      audius: '',
      itunes: '',
      radio: '',
    };

    const state = {
      playlist: [],
      trackIndex: -1,
      currentTrack: null,
      activeTab: SOURCE_META[initialSource] ? initialSource : 'audius',
      displayedResults: [],
      isPlaying: false,
      isBuffering: false,
      isMuted: initialMuted,
      volume: initialVolume,
      lastNonZeroVolume: initialVolume > 0 ? initialVolume : UNMUTED_VOLUME,
      isShuffle: false,
      repeatMode: 'off',
      likedIds: store.getLikedIds(),
      isLoadingInitial: true,
      initialError: false,
      isSearchOpen: false,
      isSearchLoading: false,
      searchError: false,
      searchErrorSource: 'audius',
      closeHideTimerId: null,
      debounceTimerId: null,
      activeAbortController: null,
      activeRequestId: 0,
      isSeeking: false,
      liveWasPaused: false,
      activeGlowLayer: 'a',
      activeArtLayer: 'a',
      lastVisualTrackId: null,
      artRequestId: 0,
      glowRequestId: 0,
      metaAnimTimerId: null,
    };

    /* Waveform Bars */
    const waveformBars = [];
    if (waveformScrubber) {
      for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
        const bar = document.createElement('span');
        bar.className = 'flow-waveform__bar';
        bar.setAttribute('aria-hidden', 'true');
        waveformScrubber.appendChild(bar);
        waveformBars.push(bar);
      }
    }

    const applyWaveformPattern = (trackId, isLive = false) => {
      if (!waveformBars.length) return;
      const heights = generateWaveformHeights(trackId, waveformBars.length, isLive);
      waveformBars.forEach((bar, idx) => {
        bar.style.height = `${heights[idx]}%`;
      });
    };

    applyWaveformPattern('default', false);

    const isCurrentTrackLive = () => Boolean(state.currentTrack && state.currentTrack.isLive);

    const getEffectiveDuration = () => {
      if (isCurrentTrackLive()) return 0;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        return audio.duration;
      }
      return state.currentTrack?.duration || 0;
    };

    const getCurrentTime = () =>
      Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : 0;

    const getArtUrl = (track) => track?.artwork || track?.artworkUrl || '';

    const swapAmbientGlow = (track) => {
      if (!glowA || !glowB) return;
      const reqId = ++state.glowRequestId;
      const targetLayer = state.activeGlowLayer === 'a' ? glowB : glowA;
      const prevLayer = state.activeGlowLayer === 'a' ? glowA : glowB;
      const nextKey = state.activeGlowLayer === 'a' ? 'b' : 'a';

      const activateFallback = () => {
        if (reqId !== state.glowRequestId) return;
        targetLayer.classList.add('is-fallback');
        targetLayer.style.backgroundImage = '';
        targetLayer.classList.add('is-active');
        prevLayer.classList.remove('is-active');
        state.activeGlowLayer = nextKey;
      };

      const artUrl = getArtUrl(track);
      if (!track || !artUrl) {
        activateFallback();
        return;
      }

      const probe = new Image();
      probe.onload = () => {
        if (reqId !== state.glowRequestId) return;
        targetLayer.classList.remove('is-fallback');
        targetLayer.style.backgroundImage = `url("${artUrl}")`;
        targetLayer.classList.add('is-active');
        prevLayer.classList.remove('is-active');
        state.activeGlowLayer = nextKey;
      };
      probe.onerror = activateFallback;
      probe.src = artUrl;
    };

    const setArtwork = (track) => {
      if (!artWrap || !artA || !artB) return;
      const reqId = ++state.artRequestId;
      const nextArt = state.activeArtLayer === 'a' ? artB : artA;
      const currArt = state.activeArtLayer === 'a' ? artA : artB;
      const nextKey = state.activeArtLayer === 'a' ? 'b' : 'a';

      if (!track) {
        artWrap.classList.remove('is-broken');
        currArt.src = FALLBACK_ARTWORK;
        currArt.alt = 'Album artwork placeholder';
        currArt.removeAttribute('aria-hidden');
        currArt.classList.add('is-active');
        nextArt.classList.remove('is-active');
        nextArt.setAttribute('aria-hidden', 'true');
        swapAmbientGlow(null);
        return;
      }

      swapAmbientGlow(track);
      const artUrl = getArtUrl(track);

      if (!artUrl) {
        artWrap.classList.add('is-broken');
        currArt.classList.remove('is-active');
        nextArt.classList.remove('is-active');
        return;
      }

      const commitNextArt = () => {
        if (reqId !== state.artRequestId) return;
        artWrap.classList.remove('is-broken');
        nextArt.alt = track.isLive
          ? `Station logo for ${track.title}`
          : `Album artwork for ${track.title}`;
        nextArt.removeAttribute('aria-hidden');
        nextArt.classList.add('is-active');
        currArt.classList.remove('is-active');
        currArt.setAttribute('aria-hidden', 'true');
        state.activeArtLayer = nextKey;
      };

      const failNextArt = () => {
        if (reqId !== state.artRequestId) return;
        artWrap.classList.add('is-broken');
        currArt.classList.remove('is-active');
        nextArt.classList.remove('is-active');
      };

      nextArt.onload = commitNextArt;
      nextArt.onerror = failNextArt;
      nextArt.src = artUrl;

      if (nextArt.complete) {
        if (nextArt.naturalWidth > 0) commitNextArt();
        else failNextArt();
      }
    };

    const moveQueueLens = (targetEl) => {
      if (!queueLensEl) return;
      if (!targetEl) {
        queueLensEl.hidden = true;
        return;
      }
      queueLensEl.hidden = false;
      queueLensEl.style.width = `${targetEl.offsetWidth}px`;
      queueLensEl.style.height = `${targetEl.offsetHeight}px`;
      queueLensEl.style.transform = `translate3d(${targetEl.offsetLeft}px, ${targetEl.offsetTop}px, 0)`;
    };

    const syncQueueActive = ({ scrollIntoView = false } = {}) => {
      if (!queueTrackEl) return;
      const thumbs = queueTrackEl.querySelectorAll('.flow-queue__thumb');
      let activeThumb = null;
      thumbs.forEach((btn) => {
        const isCurrent = Boolean(state.currentTrack && btn.dataset.trackId === state.currentTrack.id);
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-selected', String(isCurrent));
        if (isCurrent) activeThumb = btn;
      });
      window.requestAnimationFrame(() => moveQueueLens(activeThumb));
      if (scrollIntoView && activeThumb) {
        activeThumb.scrollIntoView({
          behavior: reducedMotionQuery.matches ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      }
    };

    const renderQueue = () => {
      if (queueSummaryEl) {
        if (!state.playlist.length && state.isLoadingInitial) {
          queueSummaryEl.textContent = 'Loading tracks...';
        } else {
          const count = state.playlist.length;
          const allLive = count > 0 && state.playlist.every((item) => item.isLive);
          if (allLive) {
            queueSummaryEl.textContent = `${count} ${count === 1 ? 'station' : 'stations'} · Live`;
          } else {
            const totalSeconds = state.playlist.reduce((sum, item) => sum + (item.isLive ? 0 : (item.duration || 0)), 0);
            const mins = totalSeconds > 0 ? Math.max(1, Math.round(totalSeconds / 60)) : 0;
            queueSummaryEl.textContent = `${count} ${count === 1 ? 'track' : 'tracks'} · ${mins} min`;
          }
        }
      }

      if (!queueTrackEl) return;
      queueTrackEl.textContent = '';
      if (queueLensEl) {
        queueLensEl.hidden = true;
        queueTrackEl.appendChild(queueLensEl);
      }

      state.playlist.forEach((track, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flow-queue__thumb has-fallback';
        btn.dataset.queueIndex = String(idx);
        btn.dataset.trackId = track.id;
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-label', track.isLive ? `Listen to ${track.title}` : `Play ${track.title} by ${track.artist}`);

        const artUrl = getArtUrl(track);
        if (artUrl) {
          const img = document.createElement('img');
          img.src = artUrl;
          img.alt = '';
          img.loading = 'lazy';
          img.addEventListener('error', () => btn.classList.add('is-broken'));
          btn.appendChild(img);
        } else {
          btn.classList.add('is-broken');
        }

        const fallbackIcon = document.createElement('span');
        fallbackIcon.className = 'fallback-icon';
        fallbackIcon.appendChild(createMusicFallbackSvg());
        btn.appendChild(fallbackIcon);

        btn.addEventListener('click', () => {
          state.trackIndex = idx;
          loadTrack(track, { autoplay: true, persist: true });
        });

        btn.addEventListener('mouseenter', () => {
          if (hoverPointerQuery.matches) moveQueueLens(btn);
        });

        btn.addEventListener('focus', () => {
          if (hoverPointerQuery.matches) moveQueueLens(btn);
        });

        queueTrackEl.appendChild(btn);
      });

      syncQueueActive({ scrollIntoView: false });
    };

    const syncUI = () => {
      const track = state.currentTrack;
      const isLive = Boolean(track && track.isLive);
      const isPreview = Boolean(track && track.isPreview && !isLive);
      const effectivelyMuted = state.isMuted || state.volume === 0;
      const eqActive = state.isPlaying && !effectivelyMuted;
      const effectiveDuration = getEffectiveDuration();
      const currentTime = isLive ? 0 : getCurrentTime();
      const ratio = isLive
        ? (state.isPlaying ? 1 : 0)
        : (effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0);
      const percent = `${(ratio * 100).toFixed(2)}%`;

      nowPlayingCard?.classList.toggle('is-playing', eqActive);
      nowPlayingCard?.classList.toggle('is-muted', effectivelyMuted);
      nowPlayingCard?.classList.toggle('is-buffering', state.isBuffering && !effectivelyMuted);
      nowPlayingCard?.classList.toggle('is-live', isLive);
      flowPlayer?.classList.toggle('is-playing', eqActive);
      flowPlayer?.classList.toggle('is-muted', effectivelyMuted);
      flowPlayer?.classList.toggle('is-buffering', state.isBuffering && !effectivelyMuted);
      flowPlayer?.classList.toggle('is-playlist-loading', state.isLoadingInitial);
      flowPlayer?.classList.toggle('is-live', isLive);

      let displayTitle = 'Loading chill playlist...';
      let displayArtist = 'Audius';

      if (track) {
        displayTitle = track.title;
        displayArtist = track.artist;
      } else if (state.initialError) {
        displayTitle = 'Online tracks unavailable';
        displayArtist = 'Tap Retry to reload';
      }

      titleEls.forEach((el) => { el.textContent = displayTitle; });
      artistEls.forEach((el) => { el.textContent = displayArtist; });

      if (heroSourceBadge) {
        if (isLive) {
          heroSourceBadge.hidden = false;
          heroSourceBadge.className = 'hero-source-badge is-live';
          heroSourceBadge.textContent = 'LIVE';
        } else if (isPreview) {
          heroSourceBadge.hidden = false;
          heroSourceBadge.className = 'hero-source-badge is-preview';
          heroSourceBadge.textContent = '30s';
        } else {
          heroSourceBadge.hidden = true;
          heroSourceBadge.textContent = '';
        }
      }

      if (flowSourceBadge) {
        if (isLive) {
          flowSourceBadge.hidden = false;
          flowSourceBadge.className = 'flow-source-badge is-live';
          flowSourceBadge.textContent = 'LIVE';
        } else if (isPreview) {
          flowSourceBadge.hidden = false;
          flowSourceBadge.className = 'flow-source-badge is-preview';
          flowSourceBadge.textContent = '30s preview';
        } else {
          flowSourceBadge.hidden = true;
          flowSourceBadge.textContent = '';
        }
      }

      toggleButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(state.isPlaying));
        btn.setAttribute(
          'aria-label',
          track
            ? `${state.isPlaying ? 'Pause' : 'Play'} ${track.title}${isLive ? ' live stream' : ` by ${track.artist}`}`
            : `${state.isPlaying ? 'Pause' : 'Play'} audio`
        );
      });

      muteButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(effectivelyMuted));
        btn.setAttribute('aria-label', effectivelyMuted ? 'Unmute audio' : 'Mute audio');
      });

      if (volumeSlider) {
        const sliderVol = state.isMuted ? 0 : state.volume;
        volumeSlider.value = String(sliderVol);
        volumeSlider.style.setProperty('--vol-pct', `${Math.round(sliderVol * 100)}%`);
      }

      if (likeBtn) {
        const isLiked = Boolean(track && state.likedIds.has(track.id));
        likeBtn.setAttribute('aria-pressed', String(isLiked));
        likeBtn.setAttribute(
          'aria-label',
          track ? `${isLiked ? 'Unlike' : 'Like'} ${track.title}` : 'Like current track'
        );
      }

      if (shuffleBtn) {
        shuffleBtn.setAttribute('aria-pressed', String(state.isShuffle));
        shuffleBtn.setAttribute('aria-label', state.isShuffle ? 'Shuffle on' : 'Shuffle playlist');
      }

      if (repeatBtn) {
        repeatBtn.disabled = isLive;
        repeatBtn.setAttribute('aria-disabled', String(isLive));
        repeatBtn.dataset.repeatMode = isLive ? 'off' : state.repeatMode;
        repeatBtn.setAttribute('aria-pressed', String(!isLive && state.repeatMode !== 'off'));
        repeatBtn.setAttribute(
          'aria-label',
          isLive ? 'Repeat unavailable for live radio' : `Repeat mode: ${state.repeatMode}`
        );
      }

      if (statusLabel) {
        if (effectivelyMuted) {
          statusLabel.textContent = 'Muted';
        } else if (state.isBuffering) {
          statusLabel.textContent = 'Buffering...';
        } else if (isLive && state.isPlaying) {
          statusLabel.textContent = 'On Air';
        } else if (state.isPlaying) {
          statusLabel.textContent = 'Listening Online';
        } else {
          statusLabel.textContent = 'Paused';
        }
      }

      if (progressFill) progressFill.style.width = percent;
      if (progressThumb) progressThumb.style.left = percent;

      if (waveformBars.length) {
        waveformBars.forEach((bar, idx) => {
          const played = !isLive && ratio > 0 && (idx + 0.5) / waveformBars.length <= ratio;
          bar.classList.toggle('is-played', played);
        });
      }

      const valueText = isLive
        ? 'Live stream'
        : `${formatTime(currentTime)} of ${formatTime(effectiveDuration)}`;
      [progressTrack, waveformScrubber].forEach((scrubber) => {
        if (!scrubber) return;
        scrubber.setAttribute('aria-disabled', String(isLive));
        scrubber.setAttribute('aria-valuemax', isLive ? '100' : String(Math.max(1, Math.round(effectiveDuration))));
        scrubber.setAttribute('aria-valuenow', isLive ? '100' : String(Math.round(currentTime)));
        scrubber.setAttribute('aria-valuetext', valueText);
      });

      if (timeReadout) {
        timeReadout.textContent = isLive
          ? 'LIVE • 24/7'
          : `${formatTime(currentTime)} / ${formatTime(effectiveDuration)}`;
      }

      if (elapsedEl) {
        elapsedEl.textContent = isLive ? 'LIVE STREAM' : formatTime(currentTime);
      }

      if (remainingEl) {
        if (isLive) {
          remainingEl.textContent = '24/7';
        } else if (effectiveDuration > 0) {
          const rem = Math.max(0, Math.round(effectiveDuration - currentTime));
          remainingEl.textContent = `-${formatTime(rem)}`;
        } else {
          remainingEl.textContent = '0:00';
        }
      }

      if (inlineErrorEl) {
        inlineErrorEl.hidden = !state.initialError;
      }

      if (state.isSearchOpen) {
        syncActiveSearchRows();
      }
    };

    const syncActiveSearchRows = () => {
      if (!searchResultsEl) return;
      const rows = searchResultsEl.querySelectorAll('.song-result-row');
      rows.forEach((row) => {
        const isCurrent = Boolean(state.currentTrack && row.dataset.trackId === state.currentTrack.id);
        row.classList.toggle('is-active', isCurrent);
        row.classList.toggle('is-playing', isCurrent && state.isPlaying);
        row.classList.toggle('is-muted', isCurrent && state.isMuted);
        row.setAttribute('aria-selected', String(isCurrent));
      });
    };

    const loadTrack = async (track, { autoplay = false, persist = false } = {}) => {
      if (!track) return;

      const isSameTrack = Boolean(state.lastVisualTrackId && state.lastVisualTrackId === track.id);
      const isSameSrc = state.currentTrack && state.currentTrack.id === track.id && audio.src;
      state.currentTrack = track;
      state.liveWasPaused = false;

      if (!isSameTrack) {
        if (flowMetaEl && state.lastVisualTrackId !== null && !reducedMotionQuery.matches) {
          window.clearTimeout(state.metaAnimTimerId);
          flowMetaEl.classList.add('is-updating');
          void flowMetaEl.offsetHeight;
          state.metaAnimTimerId = window.setTimeout(() => {
            flowMetaEl.classList.remove('is-updating');
          }, 30);
        }
        state.lastVisualTrackId = track.id;
        setArtwork(track);
        applyWaveformPattern(track.id, Boolean(track.isLive));
      }

      if (persist) {
        store.saveSelectedTrack(track);
      }

      if (!isSameSrc || track.isLive) {
        audio.pause();
        state.isPlaying = false;
        state.isBuffering = autoplay;
        audio.src = track.streamUrl;
        audio.load();
      }

      syncUI();
      syncQueueActive({ scrollIntoView: true });

      if (autoplay) {
        try {
          await audio.play();
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          state.isPlaying = false;
          state.isBuffering = false;
          syncUI();
          notify(track.isLive ? 'Unable to tune into this radio stream' : 'Unable to start audio stream right now');
        }
      }
    };

    const togglePlayback = async () => {
      if (!state.currentTrack) {
        if (state.playlist.length > 0) {
          await loadTrack(state.playlist[0], { autoplay: true, persist: false });
          return;
        }
        notify('Loading online tracks...');
        await loadDefaultPlaylist({ autoplayOnSuccess: true });
        return;
      }

      if (state.isPlaying) {
        if (state.currentTrack.isLive) {
          state.liveWasPaused = true;
        }
        audio.pause();
        return;
      }

      // On pause -> resume of a live radio stream, reload fresh live edge
      if (state.currentTrack.isLive && (state.liveWasPaused || !audio.src)) {
        state.liveWasPaused = false;
        audio.src = state.currentTrack.streamUrl;
        audio.load();
      } else if (!audio.src) {
        audio.src = state.currentTrack.streamUrl;
      }

      state.isBuffering = true;
      syncUI();

      try {
        await audio.play();
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        state.isPlaying = false;
        state.isBuffering = false;
        syncUI();
        notify('Unable to play this audio right now');
      }
    };

    const toggleMute = () => {
      const currentlyMuted = state.isMuted || state.volume === 0;
      if (currentlyMuted) {
        state.isMuted = false;
        if (state.volume === 0) {
          state.volume = state.lastNonZeroVolume || UNMUTED_VOLUME;
          audio.volume = state.volume;
          store.saveVolume(state.volume);
        }
        audio.muted = false;
      } else {
        if (state.volume > 0) {
          state.lastNonZeroVolume = state.volume;
        }
        state.isMuted = true;
        audio.muted = true;
      }
      store.saveMuted(state.isMuted);
      syncUI();
    };

    const toggleLike = () => {
      const track = state.currentTrack;
      if (!track) return;
      if (state.likedIds.has(track.id)) {
        state.likedIds.delete(track.id);
      } else {
        state.likedIds.add(track.id);
      }
      store.saveLikedIds(state.likedIds);
      syncUI();
    };

    const toggleShuffle = () => {
      state.isShuffle = !state.isShuffle;
      syncUI();
    };

    const cycleRepeatMode = () => {
      if (isCurrentTrackLive()) return;
      const order = ['off', 'all', 'one'];
      const nextIdx = (order.indexOf(state.repeatMode) + 1) % order.length;
      state.repeatMode = order[nextIdx];
      syncUI();
    };

    const pickShuffledIndex = (currentIdx, length) => {
      if (length <= 1) return 0;
      let candidate = Math.floor(Math.random() * length);
      if (candidate === currentIdx) {
        candidate = (currentIdx + 1 + Math.floor(Math.random() * (length - 1))) % length;
      }
      return candidate;
    };

    const stepTrack = async (delta, autoplay = state.isPlaying) => {
      if (!state.playlist.length) {
        if (state.initialError) {
          await loadDefaultPlaylist({ autoplayOnSuccess: autoplay });
        }
        return;
      }

      const currentIdx = state.trackIndex >= 0
        ? state.trackIndex
        : state.playlist.findIndex((t) => state.currentTrack && t.id === state.currentTrack.id);
      const baseIdx = currentIdx >= 0 ? currentIdx : 0;

      const nextIdx = state.isShuffle && state.playlist.length > 1
        ? pickShuffledIndex(baseIdx, state.playlist.length)
        : (baseIdx + delta + state.playlist.length) % state.playlist.length;

      state.trackIndex = nextIdx;
      await loadTrack(state.playlist[nextIdx], { autoplay, persist: true });
    };

    /* ----------------------------------------------------------------------
       3-Source Tabs, Mood Chips & Search Results UI (Strict textContent ONLY)
       ---------------------------------------------------------------------- */
    const renderMoodChips = (source) => {
      if (!moodChipsEl) return;
      moodChipsEl.textContent = '';
      const meta = SOURCE_META[source] || SOURCE_META.audius;
      meta.chips.forEach((chip) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'song-mood-chip';
        btn.textContent = chip.label;
        const isActive = tabActiveChip[source] === chip.label;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
        btn.addEventListener('click', () => {
          tabActiveChip[source] = chip.label;
          tabSearchInputs[source] = chip.query;
          if (searchInput) searchInput.value = chip.query;
          renderMoodChips(source);
          executeSearch(chip.query, { source, mode: chip.mode });
        });
        moodChipsEl.appendChild(btn);
      });
    };

    const syncTabUI = (source, { focusTab = false } = {}) => {
      const meta = SOURCE_META[source] || SOURCE_META.audius;
      tabButtons.forEach((btn) => {
        const isActive = btn.dataset.sourceTab === source;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
        btn.setAttribute('tabindex', isActive ? '0' : '-1');
        if (isActive) {
          searchPanelEl?.setAttribute('aria-labelledby', btn.id);
          if (focusTab) btn.focus();
        }
      });

      if (searchInput) {
        searchInput.placeholder = meta.placeholder;
        searchInput.value = tabSearchInputs[source] || '';
      }
      if (searchFooterEl) {
        searchFooterEl.textContent = meta.footer;
      }
      renderMoodChips(source);
    };

    const renderSkeleton = () => {
      if (!searchResultsEl) return;
      searchResultsEl.textContent = '';

      const statusNote = document.createElement('p');
      statusNote.style.position = 'absolute';
      statusNote.style.width = '1px';
      statusNote.style.height = '1px';
      statusNote.style.overflow = 'hidden';
      statusNote.style.clipPath = 'inset(50%)';
      statusNote.textContent = 'Searching tracks...';
      searchResultsEl.appendChild(statusNote);

      for (let i = 0; i < 4; i += 1) {
        const row = document.createElement('div');
        row.className = 'song-skeleton-row';
        row.setAttribute('aria-hidden', 'true');

        const thumb = document.createElement('span');
        thumb.className = 'song-skeleton-thumb';

        const lines = document.createElement('div');
        lines.className = 'song-skeleton-lines';
        const l1 = document.createElement('span');
        l1.className = 'song-skeleton-line';
        const l2 = document.createElement('span');
        l2.className = 'song-skeleton-line is-short';
        const dur = document.createElement('span');
        dur.className = 'song-skeleton-dur';

        lines.appendChild(l1);
        lines.appendChild(l2);
        row.appendChild(thumb);
        row.appendChild(lines);
        row.appendChild(dur);
        searchResultsEl.appendChild(row);
      }
    };

    const renderOfflineError = (source, onRetry) => {
      if (!searchResultsEl) return;
      searchResultsEl.textContent = '';
      const label = SOURCE_META[source]?.label || 'audio source';

      const box = document.createElement('div');
      box.className = 'song-search-status';

      const msg = document.createElement('p');
      msg.textContent = `Unable to load tracks from ${label} right now`;

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'music-retry-btn';
      retryBtn.textContent = 'Retry';
      retryBtn.addEventListener('click', onRetry);

      box.appendChild(msg);
      box.appendChild(retryBtn);
      searchResultsEl.appendChild(box);
    };

    const renderTrackList = (tracks, source) => {
      if (!searchResultsEl) return;
      searchResultsEl.textContent = '';

      if (!tracks || tracks.length === 0) {
        const emptyBox = document.createElement('div');
        emptyBox.className = 'song-search-status';
        const emptyText = document.createElement('p');
        emptyText.textContent = source === 'radio'
          ? 'No live stations found — try another genre or mood.'
          : 'No tracks found — try another artist or vibe.';
        emptyBox.appendChild(emptyText);
        searchResultsEl.appendChild(emptyBox);
        return;
      }

      const list = document.createElement('ul');
      list.className = 'song-results-list';
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', `${SOURCE_META[source]?.label || 'Audio'} results`);

      tracks.forEach((track) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'song-result-row';
        btn.dataset.trackId = track.id;
        btn.setAttribute('role', 'option');

        const isCurrent = Boolean(state.currentTrack && state.currentTrack.id === track.id);
        btn.classList.toggle('is-active', isCurrent);
        btn.classList.toggle('is-playing', isCurrent && state.isPlaying);
        btn.classList.toggle('is-muted', isCurrent && state.isMuted);
        btn.setAttribute('aria-selected', String(isCurrent));

        const thumbWrap = document.createElement('span');
        thumbWrap.className = 'song-result-thumb has-fallback';
        thumbWrap.setAttribute('aria-hidden', 'true');

        const artUrl = getArtUrl(track);
        if (artUrl) {
          const img = document.createElement('img');
          img.src = artUrl;
          img.alt = '';
          img.loading = 'lazy';
          img.addEventListener('error', () => thumbWrap.classList.add('is-broken'));
          thumbWrap.appendChild(img);
        } else {
          thumbWrap.classList.add('is-broken');
        }

        const fallbackIcon = document.createElement('span');
        fallbackIcon.className = 'fallback-icon';
        fallbackIcon.appendChild(createMusicFallbackSvg());
        thumbWrap.appendChild(fallbackIcon);

        const meta = document.createElement('span');
        meta.className = 'song-result-meta';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'song-result-title';
        titleSpan.textContent = track.title;

        const artistSpan = document.createElement('span');
        artistSpan.className = 'song-result-artist';
        artistSpan.textContent = track.artist;

        meta.appendChild(titleSpan);
        meta.appendChild(artistSpan);

        const right = document.createElement('span');
        right.className = 'song-result-right';

        if (isCurrent) {
          right.appendChild(createActiveEqBars());
        }

        if (track.isLive) {
          const liveBadge = document.createElement('span');
          liveBadge.className = 'song-result-badge is-live';
          liveBadge.textContent = 'LIVE';
          right.appendChild(liveBadge);
        } else if (track.isPreview) {
          const previewBadge = document.createElement('span');
          previewBadge.className = 'song-result-badge is-preview';
          previewBadge.textContent = '30s';
          right.appendChild(previewBadge);

          const durSpan = document.createElement('span');
          durSpan.className = 'song-result-duration';
          durSpan.textContent = formatTime(track.duration);
          right.appendChild(durSpan);
        } else {
          const durSpan = document.createElement('span');
          durSpan.className = 'song-result-duration';
          durSpan.textContent = formatTime(track.duration);
          right.appendChild(durSpan);
        }

        btn.appendChild(thumbWrap);
        btn.appendChild(meta);
        btn.appendChild(right);

        btn.addEventListener('click', () => {
          selectTrackFromSearch(track, tracks);
        });

        li.appendChild(btn);
        list.appendChild(li);
      });

      searchResultsEl.appendChild(list);
    };

    const renderSearchState = () => {
      if (state.isSearchLoading) {
        renderSkeleton();
        return;
      }

      if (state.searchError) {
        const q = (tabSearchInputs[state.activeTab] || '').trim();
        renderOfflineError(state.searchErrorSource, () => {
          if (q) executeSearch(q, { source: state.activeTab, force: true });
          else loadTabDefaults(state.activeTab, { force: true });
        });
        return;
      }

      renderTrackList(state.displayedResults, state.activeTab);
    };

    const selectTrackFromSearch = async (track, resultList) => {
      const sourceList = Array.isArray(resultList) && resultList.length > 0 ? resultList : [track];
      const normalizedList = sourceList.slice(0, MAX_QUEUE_LENGTH);
      const matchIdx = normalizedList.findIndex((item) => item.id === track.id);
      if (matchIdx >= 0) {
        state.playlist = normalizedList;
        state.trackIndex = matchIdx;
      } else {
        state.playlist = [track, ...normalizedList].slice(0, MAX_QUEUE_LENGTH);
        state.trackIndex = 0;
      }

      store.saveLastSource(track.source);
      renderQueue();
      setSearchDialogOpen(false, true);
      await loadTrack(track, { autoplay: true, persist: true });
    };

    const fetchBySource = async (source, query, mode, signal) => {
      if (source === 'itunes') {
        return fetchItunesTracks(query, DEFAULT_LIMIT, signal);
      }
      if (source === 'radio') {
        return fetchRadioStations(query, mode || 'search', DEFAULT_LIMIT, signal);
      }
      return fetchAudiusTracks(query, DEFAULT_LIMIT, signal);
    };

    const executeSearch = async (rawQuery, { source = state.activeTab, mode = 'search', force = false } = {}) => {
      const query = String(rawQuery || '').trim();
      if (!query) {
        await loadTabDefaults(source, { force });
        return;
      }

      const cacheKey = `${source}:${mode}:${query.toLowerCase()}`;
      if (!force && tabCache.has(cacheKey)) {
        if (state.activeAbortController) {
          state.activeAbortController.abort();
          state.activeAbortController = null;
        }
        state.isSearchLoading = false;
        state.searchError = false;
        state.displayedResults = tabCache.get(cacheKey);
        renderSearchState();
        return;
      }

      if (state.activeAbortController) {
        state.activeAbortController.abort();
      }
      const controller = new AbortController();
      state.activeAbortController = controller;
      const reqId = ++state.activeRequestId;

      state.isSearchLoading = true;
      state.searchError = false;
      state.searchErrorSource = source;
      renderSearchState();

      try {
        const promise = fetchBySource(source, query, mode, controller.signal);
        const results = await (window.AppLoader
          ? window.AppLoader.trackDelayed(promise, 150)
          : promise);
        if (controller.signal.aborted || reqId !== state.activeRequestId || source !== state.activeTab) return;

        tabCache.set(cacheKey, results);
        state.activeAbortController = null;
        state.isSearchLoading = false;
        state.searchError = false;
        state.displayedResults = results;
        renderSearchState();
      } catch (err) {
        if (controller.signal.aborted || reqId !== state.activeRequestId || (err && err.name === 'AbortError')) return;
        state.activeAbortController = null;
        state.isSearchLoading = false;
        state.searchError = true;
        state.searchErrorSource = source;
        renderSearchState();
      }
    };

    const loadTabDefaults = async (source, { force = false } = {}) => {
      const def = DEFAULT_QUERY_BY_SOURCE[source] || DEFAULT_QUERY_BY_SOURCE.audius;
      if (source === 'audius' && !force && state.playlist.length > 0 && state.playlist.every((t) => t.source === 'audius')) {
        state.isSearchLoading = false;
        state.searchError = false;
        state.displayedResults = state.playlist;
        renderSearchState();
        return;
      }
      await executeSearch(def.query, { source, mode: def.mode, force });
    };

    const switchSourceTab = (nextSource, { focusTab = false } = {}) => {
      if (!SOURCE_META[nextSource]) return;
      window.clearTimeout(state.debounceTimerId);
      state.activeTab = nextSource;
      syncTabUI(nextSource, { focusTab });

      const currentQuery = (tabSearchInputs[nextSource] || '').trim();
      if (currentQuery) {
        const chipObj = SOURCE_META[nextSource].chips.find((c) => c.label === tabActiveChip[nextSource]);
        executeSearch(currentQuery, { source: nextSource, mode: chipObj?.mode || 'search' });
      } else {
        loadTabDefaults(nextSource);
      }
    };

    const loadDefaultPlaylist = async ({ autoplayOnSuccess = false } = {}) => {
      state.isLoadingInitial = true;
      state.initialError = false;
      syncUI();

      const retryPlaylist = () => loadDefaultPlaylist({ autoplayOnSuccess: state.isPlaying });
      const slowTimerId = window.setTimeout(() => {
        window.AppLoader?.showSlowBanner('Slow connection', retryPlaylist);
      }, 7000);

      try {
        const fetchPromise = fetchAudiusTracks(DEFAULT_QUERY_BY_SOURCE.audius.query, DEFAULT_LIMIT);
        const tracks = await (window.AppLoader
          ? window.AppLoader.trackDelayed(fetchPromise, 150)
          : fetchPromise);
        window.clearTimeout(slowTimerId);
        if (!tracks.length) {
          throw new Error('Empty track list');
        }

        tabCache.set(`audius:search:${DEFAULT_QUERY_BY_SOURCE.audius.query}`, tracks);

        const saved = state.currentTrack;
        if (saved && saved.source !== 'audius') {
          state.playlist = [saved];
          state.trackIndex = 0;
        } else if (saved) {
          const matchIdx = tracks.findIndex((t) => t.id === saved.id);
          if (matchIdx >= 0) {
            state.playlist = tracks;
            state.trackIndex = matchIdx;
          } else {
            state.playlist = [saved, ...tracks].slice(0, MAX_QUEUE_LENGTH);
            state.trackIndex = 0;
          }
        } else {
          state.playlist = tracks;
          state.trackIndex = 0;
          await loadTrack(tracks[0], { autoplay: autoplayOnSuccess, persist: false });
        }

        state.initialError = false;
        state.isLoadingInitial = false;
        window.AppLoader?.hideSlowBanner();
        renderQueue();
        syncUI();

        if (state.isSearchOpen && state.activeTab === 'audius' && !(tabSearchInputs.audius || '').trim()) {
          state.isSearchLoading = false;
          state.searchError = false;
          state.displayedResults = tracks;
          renderSearchState();
        }
      } catch {
        window.clearTimeout(slowTimerId);
        state.isLoadingInitial = false;
        state.initialError = true;
        window.AppLoader?.showSlowBanner(
          navigator.onLine ? 'Slow connection' : 'Offline · Showing saved view',
          retryPlaylist
        );
        renderQueue();
        syncUI();
      }
    };

    /* ----------------------------------------------------------------------
       Search Popover / Mobile Bottom Sheet Lifecycle
       ---------------------------------------------------------------------- */
    const syncDialogModalAttr = () => {
      searchDialogEl?.setAttribute('aria-modal', desktopQuery.matches ? 'false' : 'true');
    };

    const syncBodyScrollLock = () => {
      const anyMobileSheetOpen = Boolean(
        !desktopQuery.matches &&
        (
          state.isSearchOpen ||
          document.querySelector('.add-game-dialog.is-open') ||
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

    const closeMobileDock = () => {
      window.ProfileDock?.close?.();
      document.dispatchEvent(new CustomEvent('profile:close-dock'));
    };

    const syncDialogPlacement = () => {
      if (!searchDialogEl || !flowPlayer || !desktopQuery.matches) {
        searchDialogEl?.classList.remove('open-upward');
        return;
      }
      const noteRect = flowPlayer.closest('.note-card')?.getBoundingClientRect();
      if (!noteRect) return;
      const spaceBelow = window.innerHeight - noteRect.bottom;
      const shouldOpenUpward = spaceBelow < 420 && noteRect.top >= 360;
      searchDialogEl.classList.toggle('open-upward', shouldOpenUpward);
    };

    const setSearchDialogOpen = (open, restoreFocus = false) => {
      if (!searchDialogEl || !openSearchBtn) return;

      if (state.closeHideTimerId !== null) {
        window.clearTimeout(state.closeHideTimerId);
        state.closeHideTimerId = null;
      }

      state.isSearchOpen = Boolean(open);
      openSearchBtn.setAttribute('aria-expanded', String(state.isSearchOpen));
      syncDialogModalAttr();

      if (state.isSearchOpen) {
        closeMobileDock();
        document.dispatchEvent(new CustomEvent('profile:close-games-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-photo-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-theme-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-moment-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));
        syncBodyScrollLock();
        syncDialogPlacement();
        searchDialogEl.hidden = false;
        if (searchBackdropEl) searchBackdropEl.hidden = false;
        searchDialogEl.classList.remove('is-open');
        searchBackdropEl?.classList.remove('is-open');
        void searchDialogEl.offsetHeight;
        searchDialogEl.classList.add('is-open');
        searchBackdropEl?.classList.add('is-open');

        syncTabUI(state.activeTab, { focusTab: false });
        const q = (tabSearchInputs[state.activeTab] || '').trim();
        if (q) {
          const chipObj = SOURCE_META[state.activeTab].chips.find((c) => c.label === tabActiveChip[state.activeTab]);
          executeSearch(q, { source: state.activeTab, mode: chipObj?.mode || 'search' });
        } else {
          loadTabDefaults(state.activeTab);
        }

        try {
          searchInput?.focus({ preventScroll: true });
        } catch {
          searchInput?.focus();
        }
      } else {
        syncBodyScrollLock();
        searchDialogEl.classList.remove('is-open');
        searchBackdropEl?.classList.remove('is-open');

        if (desktopQuery.matches || reducedMotionQuery.matches) {
          searchDialogEl.hidden = true;
          if (searchBackdropEl) searchBackdropEl.hidden = true;
        } else {
          state.closeHideTimerId = window.setTimeout(() => {
            if (!state.isSearchOpen) {
              searchDialogEl.hidden = true;
              if (searchBackdropEl) searchBackdropEl.hidden = true;
            }
            state.closeHideTimerId = null;
          }, 310);
        }

        if (restoreFocus) {
          openSearchBtn.focus();
        }
      }
    };

    /* ----------------------------------------------------------------------
       Event Wiring
       ---------------------------------------------------------------------- */
    toggleButtons.forEach((btn) => btn.addEventListener('click', togglePlayback));
    muteButtons.forEach((btn) => btn.addEventListener('click', toggleMute));
    prevBtn?.addEventListener('click', () => stepTrack(-1));
    nextBtn?.addEventListener('click', () => stepTrack(1));
    likeBtn?.addEventListener('click', toggleLike);
    shuffleBtn?.addEventListener('click', toggleShuffle);
    repeatBtn?.addEventListener('click', cycleRepeatMode);
    inlineRetryBtn?.addEventListener('click', () => loadDefaultPlaylist({ autoplayOnSuccess: false }));

    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.sourceTab;
        if (src && src !== state.activeTab) {
          switchSourceTab(src, { focusTab: false });
        }
      });

      btn.addEventListener('keydown', (event) => {
        let nextIdx = -1;
        if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
        else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
        else if (event.key === 'Home') nextIdx = 0;
        else if (event.key === 'End') nextIdx = tabButtons.length - 1;
        if (nextIdx >= 0) {
          event.preventDefault();
          const targetSource = tabButtons[nextIdx].dataset.sourceTab;
          switchSourceTab(targetSource, { focusTab: true });
        }
      });
    });

    volumeSlider?.addEventListener('input', () => {
      const nextVal = Math.min(1, Math.max(0, Number(volumeSlider.value)));
      state.volume = Math.round(nextVal * 100) / 100;
      if (state.volume > 0) {
        state.lastNonZeroVolume = state.volume;
        state.isMuted = false;
      } else {
        state.isMuted = true;
      }
      audio.volume = state.volume;
      audio.muted = state.isMuted;
      store.saveVolume(state.volume);
      store.saveMuted(state.isMuted);
      syncUI();
    });

    queueTrackEl?.addEventListener('mouseleave', () => {
      if (hoverPointerQuery.matches) syncQueueActive({ scrollIntoView: false });
    });

    queueTrackEl?.addEventListener('focusout', (event) => {
      if (!hoverPointerQuery.matches) return;
      if (!queueTrackEl.contains(event.relatedTarget)) {
        syncQueueActive({ scrollIntoView: false });
      }
    });

    openSearchBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      setSearchDialogOpen(!state.isSearchOpen, false);
    });

    closeSearchBtn?.addEventListener('click', () => {
      setSearchDialogOpen(false, true);
    });

    searchBackdropEl?.addEventListener('click', () => {
      setSearchDialogOpen(false, false);
    });

    document.addEventListener('click', (event) => {
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      const clickedInsideDialog =
        path.includes(searchDialogEl) ||
        path.includes(openSearchBtn) ||
        searchDialogEl?.contains(event.target) ||
        openSearchBtn?.contains(event.target);

      if (state.isSearchOpen && searchDialogEl && !clickedInsideDialog) {
        setSearchDialogOpen(false, false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.isSearchOpen) {
        event.preventDefault();
        setSearchDialogOpen(false, true);
      }
    });

    const handleViewportChange = () => {
      if (state.isSearchOpen) {
        syncDialogModalAttr();
        syncBodyScrollLock();
        syncDialogPlacement();
        searchDialogEl?.classList.add('is-open');
        searchBackdropEl?.classList.add('is-open');
      } else {
        syncBodyScrollLock();
      }
      syncQueueActive({ scrollIntoView: false });
    };

    desktopQuery.addEventListener?.('change', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);

    if (typeof ResizeObserver === 'function' && queueTrackEl) {
      const queueResizeObserver = new ResizeObserver(() => {
        syncQueueActive({ scrollIntoView: false });
      });
      queueResizeObserver.observe(queueTrackEl);
    }

    document.addEventListener('profile:close-song-sheet', () => {
      if (state.isSearchOpen) {
        setSearchDialogOpen(false, false);
      }
    });

    searchInput?.addEventListener('input', () => {
      window.clearTimeout(state.debounceTimerId);
      const val = searchInput.value;
      const src = state.activeTab;
      tabSearchInputs[src] = val;
      tabActiveChip[src] = '';
      renderMoodChips(src);

      if (!val.trim()) {
        loadTabDefaults(src);
        return;
      }
      state.debounceTimerId = window.setTimeout(() => {
        executeSearch(val, { source: src, mode: 'search' });
      }, SEARCH_DEBOUNCE_MS);
    });

    /* Progress & Waveform Scrubber Seek (Disabled automatically in Live Radio mode) */
    const seekToClientX = (scrubberEl, clientX) => {
      if (!scrubberEl || isCurrentTrackLive()) return;
      const effectiveDuration = getEffectiveDuration();
      if (effectiveDuration <= 0) return;
      const rect = scrubberEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      try {
        audio.currentTime = ratio * effectiveDuration;
      } catch {
        // Ignore if metadata not seekable yet
      }
      syncUI();
    };

    const bindScrubber = (scrubberEl) => {
      if (!scrubberEl) return;
      let activeSeek = false;

      scrubberEl.addEventListener('pointerdown', (event) => {
        if (isCurrentTrackLive()) return;
        activeSeek = true;
        state.isSeeking = true;
        scrubberEl.setPointerCapture?.(event.pointerId);
        seekToClientX(scrubberEl, event.clientX);
      });

      scrubberEl.addEventListener('pointermove', (event) => {
        if (!activeSeek || isCurrentTrackLive()) return;
        seekToClientX(scrubberEl, event.clientX);
      });

      const endSeek = () => {
        activeSeek = false;
        state.isSeeking = false;
      };
      scrubberEl.addEventListener('pointerup', endSeek);
      scrubberEl.addEventListener('pointercancel', endSeek);

      scrubberEl.addEventListener('keydown', (event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          togglePlayback();
          return;
        }
        if (isCurrentTrackLive()) return;
        const step = 5;
        const max = getEffectiveDuration();
        if (max <= 0) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          event.preventDefault();
          audio.currentTime = Math.min(max, getCurrentTime() + step);
          syncUI();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          event.preventDefault();
          audio.currentTime = Math.max(0, getCurrentTime() - step);
          syncUI();
        } else if (event.key === 'Home') {
          event.preventDefault();
          audio.currentTime = 0;
          syncUI();
        } else if (event.key === 'End') {
          event.preventDefault();
          audio.currentTime = max;
          syncUI();
        }
      });
    };

    bindScrubber(progressTrack);
    bindScrubber(waveformScrubber);

    /* Native HTML5 Audio Lifecycle Sync (150ms buffering debounce + 7s stall retry) */
    let bufferDebounceTimer = null;
    let bufferSlowTimer = null;

    const retryCurrentStream = async () => {
      const track = state.currentTrack;
      if (!track) {
        loadDefaultPlaylist({ autoplayOnSuccess: true });
        return;
      }
      const resumeTime = !track.isLive && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      await loadTrack(track, { autoplay: true, persist: false });
      if (resumeTime > 0 && !track.isLive) {
        try {
          audio.currentTime = resumeTime;
        } catch {
          // Ignore seek before metadata ready
        }
      }
      window.AppLoader?.hideSlowBanner();
    };

    const scheduleBufferingStart = () => {
      window.clearTimeout(bufferDebounceTimer);
      bufferDebounceTimer = window.setTimeout(() => {
        if (!state.isBuffering) {
          state.isBuffering = true;
          syncUI();
        }
        window.clearTimeout(bufferSlowTimer);
        bufferSlowTimer = window.setTimeout(() => {
          if (state.isBuffering) {
            window.AppLoader?.showSlowBanner('Slow connection', retryCurrentStream);
          }
        }, 7000);
      }, 150);
    };

    const clearBufferingState = () => {
      window.clearTimeout(bufferDebounceTimer);
      window.clearTimeout(bufferSlowTimer);
      if (state.isBuffering) {
        state.isBuffering = false;
      }
      window.AppLoader?.hideSlowBanner();
      syncUI();
    };

    audio.addEventListener('loadstart', () => {
      if (state.isPlaying) {
        scheduleBufferingStart();
      }
    });

    audio.addEventListener('play', () => {
      state.isPlaying = true;
      syncUI();
    });

    audio.addEventListener('playing', () => {
      state.isPlaying = true;
      clearBufferingState();
    });

    audio.addEventListener('waiting', scheduleBufferingStart);
    audio.addEventListener('stalled', scheduleBufferingStart);
    audio.addEventListener('canplay', clearBufferingState);
    audio.addEventListener('canplaythrough', clearBufferingState);

    audio.addEventListener('pause', () => {
      state.isPlaying = false;
      clearBufferingState();
    });

    audio.addEventListener('ended', async () => {
      state.isBuffering = false;
      if (isCurrentTrackLive()) {
        // Live radio drop: pause cleanly without showing 0:00 finished state
        state.isPlaying = false;
        syncUI();
        return;
      }

      if (state.repeatMode === 'one') {
        audio.currentTime = 0;
        try {
          await audio.play();
        } catch {
          state.isPlaying = false;
          syncUI();
        }
        return;
      }

      if (state.playlist.length > 1) {
        const currentIdx = state.trackIndex >= 0
          ? state.trackIndex
          : state.playlist.findIndex((t) => state.currentTrack && t.id === state.currentTrack.id);
        if (state.isShuffle || state.repeatMode === 'all' || currentIdx < state.playlist.length - 1) {
          stepTrack(1, true);
          return;
        }
      }

      state.isPlaying = false;
      audio.currentTime = 0;
      syncUI();
    });

    audio.addEventListener('timeupdate', syncUI);
    audio.addEventListener('loadedmetadata', () => {
      if (state.currentTrack && !state.currentTrack.isLive && Number.isFinite(audio.duration) && audio.duration > 0) {
        state.currentTrack.duration = Math.round(audio.duration * 10) / 10;
      }
      syncUI();
    });
    audio.addEventListener('durationchange', syncUI);
    audio.addEventListener('volumechange', () => {
      state.isMuted = audio.muted;
      if (Number.isFinite(audio.volume)) {
        state.volume = Math.round(audio.volume * 100) / 100;
      }
      syncUI();
    });
    audio.addEventListener('error', () => {
      window.clearTimeout(bufferDebounceTimer);
      window.clearTimeout(bufferSlowTimer);
      const wasPlaying = state.isPlaying;
      state.isBuffering = false;
      if (wasPlaying) {
        state.isPlaying = false;
        window.AppLoader?.showSlowBanner(
          navigator.onLine ? 'Slow connection' : 'Offline · Showing saved view',
          retryCurrentStream
        );
      }
      syncUI();
    });

    /* Boot: Restore Saved Track + Last Source Tab + Fetch Top 6 Default Audius Tracks */
    syncTabUI(state.activeTab, { focusTab: false });
    const initialSaved = store.getSelectedTrack();
    if (initialSaved) {
      loadTrack(initialSaved, { autoplay: false, persist: false });
    } else {
      syncUI();
    }

    loadDefaultPlaylist({ autoplayOnSuccess: false });
  });
})();
