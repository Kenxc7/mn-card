(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_LABEL_LEN = 24;
  const MAX_HANDLE_LEN = 40;
  const MAX_URL_LEN = 200;

  const createSvgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };

  const QUICK_PICK_KEYS = ['instagram', 'tiktok', 'facebook', 'youtube', 'github'];

  /* 14 Built-In Inline SVG Platform Brand Marks (Zero CDN Dependencies) */
  const PLATFORM_MAP = {
    instagram: {
      name: 'Instagram',
      urlHint: 'instagram.com/username',
      hint: 'https://instagram.com/username',
      handlePlaceholder: '@yourusername',
      aliases: ['ig', 'insta', 'gram'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('rect', { x: '2', y: '2', width: '20', height: '20', rx: '5', ry: '5' }));
        svg.appendChild(createSvgEl('circle', { cx: '12', cy: '12', r: '4' }));
        svg.appendChild(createSvgEl('circle', { cx: '17.5', cy: '6.5', r: '1.1', fill: 'currentColor', stroke: 'none' }));
        return svg;
      },
    },
    tiktok: {
      name: 'TikTok',
      urlHint: 'tiktok.com/@username',
      hint: 'https://tiktok.com/@username',
      handlePlaceholder: '@yourusername',
      aliases: ['tt', 'tok', 'douyin'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.16z' }));
        return svg;
      },
    },
    facebook: {
      name: 'Facebook',
      urlHint: 'facebook.com/username',
      hint: 'https://facebook.com/username',
      handlePlaceholder: 'Your Name or @page',
      aliases: ['fb', 'meta', 'page'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8.2v3h2.5V21h2.8Z' }));
        return svg;
      },
    },
    x: {
      name: 'Twitter / X',
      urlHint: 'x.com/username',
      hint: 'https://x.com/username',
      handlePlaceholder: '@yourhandle',
      aliases: ['tw', 'twitter', 'tweet', 'x'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' }));
        return svg;
      },
    },
    youtube: {
      name: 'YouTube',
      urlHint: 'youtube.com/@channel',
      hint: 'https://youtube.com/@channel',
      handlePlaceholder: 'Channel Name',
      aliases: ['yt', 'video', 'channel'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.8 12 4.8 12 4.8s-5.93 0-7.64.44A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.44 7.64.44 7.64.44s5.93 0 7.64-.44a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.2V8.8l5.2 3.2-5.2 3.2Z' }));
        return svg;
      },
    },
    pinterest: {
      name: 'Pinterest',
      urlHint: 'pinterest.com/username',
      hint: 'https://pinterest.com/username',
      handlePlaceholder: '@yourusername',
      aliases: ['pin', 'board'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M12 2C6.477 2 2 6.477 2 12c0 4.237 2.636 7.855 6.356 9.312-.088-.791-.167-2.005.035-2.868.181-.78 1.172-4.97 1.172-4.97s-.299-.6-.299-1.486c0-1.39.806-2.428 1.81-2.428.852 0 1.264.64 1.264 1.408 0 .858-.546 2.14-.828 3.33-.236.995.5 1.807 1.48 1.807 1.778 0 3.144-1.874 3.144-4.58 0-2.393-1.72-4.068-4.176-4.068-2.845 0-4.516 2.135-4.516 4.34 0 .859.331 1.781.745 2.281a.3.3 0 0 1 .069.288l-.278 1.133c-.044.183-.145.223-.335.134-1.249-.581-2.03-2.407-2.03-3.874 0-3.154 2.292-6.052 6.608-6.052 3.469 0 6.165 2.473 6.165 5.776 0 3.447-2.173 6.22-5.19 6.22-1.013 0-1.965-.525-2.291-1.148l-.623 2.378c-.226.869-.835 1.958-1.244 2.621.937.29 1.931.446 2.962.446 5.523 0 10-4.477 10-10S17.523 2 12 2z' }));
        return svg;
      },
    },
    spotify: {
      name: 'Spotify',
      urlHint: 'open.spotify.com/user/...',
      hint: 'https://open.spotify.com/user/username',
      handlePlaceholder: 'Playlist or Profile',
      aliases: ['sp', 'music', 'playlist'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M12 2C6.477 2 2 6.484 2 12s4.477 10 10 10 10-4.484 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.563.387-.857.207-2.35-1.434-5.305-1.76-8.786-.963-.335.077-.67-.133-.746-.47-.077-.334.132-.67.47-.745 3.809-.871 7.077-.496 9.713 1.115.293.18.386.563.206.856zm1.224-2.723c-.226.367-.706.482-1.073.257-2.687-1.652-6.785-2.131-9.965-1.166-.413.127-.848-.106-.973-.517-.125-.413.108-.848.52-.973 3.632-1.102 8.147-.568 11.234 1.328.366.226.48.707.257 1.071zm.105-2.835C14.692 8.95 9.375 8.775 6.297 9.71c-.493.15-1.016-.128-1.166-.62-.149-.493.129-1.016.621-1.166 3.532-1.073 9.404-.865 13.115 1.338.445.264.59.838.327 1.282-.264.443-.838.588-1.281.322z' }));
        return svg;
      },
    },
    github: {
      name: 'GitHub',
      urlHint: 'github.com/username',
      hint: 'https://github.com/username',
      handlePlaceholder: '@username',
      aliases: ['gh', 'git', 'code', 'dev'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z' }));
        return svg;
      },
    },
    linkedin: {
      name: 'LinkedIn',
      urlHint: 'linkedin.com/in/username',
      hint: 'https://linkedin.com/in/username',
      handlePlaceholder: 'Full Name',
      aliases: ['li', 'in', 'work', 'resume'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z' }));
        return svg;
      },
    },
    threads: {
      name: 'Threads',
      urlHint: 'threads.net/@username',
      hint: 'https://threads.net/@username',
      handlePlaceholder: '@yourusername',
      aliases: ['th', 'meta'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('circle', { cx: '12', cy: '12', r: '3.8' }));
        svg.appendChild(createSvgEl('path', { d: 'M15.8 8.5v4.6a2.7 2.7 0 0 0 5.4 0v-.9a9.2 9.2 0 1 0-3.6 7.3' }));
        return svg;
      },
    },
    discord: {
      name: 'Discord',
      urlHint: 'discord.com/users/...',
      hint: 'https://discord.com/users/yourid',
      handlePlaceholder: '@discordhandle',
      aliases: ['dc', 'disc', 'server', 'chat'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.11 13.11 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z' }));
        return svg;
      },
    },
    twitch: {
      name: 'Twitch',
      urlHint: 'twitch.tv/username',
      hint: 'https://twitch.tv/username',
      handlePlaceholder: '@streamername',
      aliases: ['tv', 'stream', 'live'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0 1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z' }));
        return svg;
      },
    },
    telegram: {
      name: 'Telegram',
      urlHint: 't.me/username',
      hint: 'https://t.me/username',
      handlePlaceholder: '@yourusername',
      aliases: ['tg', 'tele', 'chat'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('path', { d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z' }));
        return svg;
      },
    },
    website: {
      name: 'Website / Email',
      urlHint: 'https://yourwebsite.com',
      hint: 'https://yourwebsite.com',
      handlePlaceholder: 'yourwebsite.com or email',
      aliases: ['web', 'site', 'link', 'url', 'mail', 'email', 'custom'],
      buildIcon: () => {
        const svg = createSvgEl('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
        svg.appendChild(createSvgEl('circle', { cx: '12', cy: '12', r: '9' }));
        svg.appendChild(createSvgEl('line', { x1: '3', y1: '12', x2: '21', y2: '12' }));
        svg.appendChild(createSvgEl('path', { d: 'M12 3a15 15 0 0 1 0 18' }));
        svg.appendChild(createSvgEl('path', { d: 'M12 3a15 15 0 0 0 0 18' }));
        return svg;
      },
    },
  };

  const PLATFORM_KEYS = Object.keys(PLATFORM_MAP);

  const createPlatformBadgeEl = (platformKey, sizeClass = 'is-md') => {
    const key = PLATFORM_MAP[platformKey] ? platformKey : 'website';
    const badge = document.createElement('span');
    badge.className = `social-platform-badge ${sizeClass}`;
    badge.dataset.platform = key;
    badge.setAttribute('aria-hidden', 'true');
    badge.appendChild(PLATFORM_MAP[key].buildIcon());
    return badge;
  };

  const createCheckSvg = () => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.4',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      class: 'social-select-option__check',
    });
    svg.appendChild(createSvgEl('polyline', { points: '20 6 9 17 4 12' }));
    return svg;
  };

  const detectPlatformFromCard = (label, href) => {
    const l = String(label || '').toLowerCase();
    const h = String(href || '').toLowerCase();
    if (l.includes('instagram') || h.includes('instagram.com')) return 'instagram';
    if (l.includes('pinterest') || h.includes('pinterest.com')) return 'pinterest';
    if (l.includes('tiktok') || h.includes('tiktok.com')) return 'tiktok';
    if (l.includes('twitter') || l.includes('/x') || h.includes('x.com') || h.includes('twitter.com')) return 'x';
    if (l.includes('spotify') || h.includes('spotify.com')) return 'spotify';
    if (l.includes('github') || h.includes('github.com')) return 'github';
    if (l.includes('facebook') || h.includes('facebook.com')) return 'facebook';
    if (l.includes('youtube') || h.includes('youtube.com')) return 'youtube';
    if (l.includes('linkedin') || h.includes('linkedin.com')) return 'linkedin';
    if (l.includes('threads') || h.includes('threads.net')) return 'threads';
    if (l.includes('discord') || h.includes('discord.')) return 'discord';
    if (l.includes('twitch') || h.includes('twitch.tv')) return 'twitch';
    if (l.includes('telegram') || h.includes('t.me')) return 'telegram';
    return 'website';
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
    if (kind === 'up') {
      svg.appendChild(createSvgEl('path', { d: 'm18 15-6-6-6 6' }));
    } else if (kind === 'down') {
      svg.appendChild(createSvgEl('path', { d: 'm6 9 6 6 6-6' }));
    } else if (kind === 'edit') {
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

  const showToast = (message) => {
    const toast = document.getElementById('toast');
    if (!toast) return;
    window.clearTimeout(window.__profileToastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.__profileToastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2800);
  };

  const desktopQuery = window.matchMedia('(min-width: 768px)');

  const hasAnyMobileSheetOpen = () =>
    Boolean(
      !desktopQuery.matches &&
        document.querySelector(
          '.add-game-dialog.is-open, .song-search-dialog.is-open, .add-photo-dialog.is-open, .theme-picker-dialog.is-open, .moment-modal.is-open, .profile-modal.is-open, .social-modal.is-open'
        )
    );

  const syncBodyScrollLock = () => {
    const anyMobileSheetOpen = hasAnyMobileSheetOpen();
    document.body.classList.toggle('has-sheet-open', anyMobileSheetOpen);
    window.ProfileDock?.setHidden?.(anyMobileSheetOpen);
  };

  const closeOtherOverlays = () => {
    window.ProfileDock?.close?.();
    document.dispatchEvent(new CustomEvent('profile:close-dock'));
    document.dispatchEvent(new CustomEvent('profile:close-games-sheet'));
    document.dispatchEvent(new CustomEvent('profile:close-song-sheet'));
    document.dispatchEvent(new CustomEvent('profile:close-photo-sheet'));
    document.dispatchEvent(new CustomEvent('profile:close-theme-sheet'));
    document.dispatchEvent(new CustomEvent('profile:close-moment-sheet'));
    document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.SocialsStore;
    const sectionEl = document.getElementById('socials');
    const gridEl = document.getElementById('socials-grid') || sectionEl?.querySelector('.socials-grid');
    const emptyEl = document.getElementById('socials-empty');
    const emptyAddBtn = document.getElementById('empty-add-social-btn');
    const editToggleBtn = document.getElementById('toggle-edit-socials-btn');
    const editToggleLabel = document.getElementById('toggle-edit-socials-label');
    const addHeaderBtn = document.getElementById('open-add-social-btn');

    const modalBackdrop = document.getElementById('social-modal-backdrop');
    const modalEl = document.getElementById('social-modal');
    const modalTitleEl = document.getElementById('social-modal-title');
    const closeModalBtn = document.getElementById('close-social-modal-btn');
    const formEl = document.getElementById('social-form');

    const quickPicksEl = document.getElementById('social-quick-picks');
    const comboboxEl = document.getElementById('social-select-combobox');
    const selectTriggerEl = document.getElementById('social-select-trigger');
    const triggerContentEl = document.getElementById('social-trigger-content');
    const selectMenuEl = document.getElementById('social-select-menu');
    const selectSearchEl = document.getElementById('social-select-search');
    const selectListboxEl = document.getElementById('social-select-listbox');

    const labelInput = document.getElementById('social-label-input');
    const labelErrorEl = document.getElementById('social-label-error');
    const handleInput = document.getElementById('social-handle-input');
    const urlInput = document.getElementById('social-url-input');
    const urlErrorEl = document.getElementById('social-url-error');
    const removeBtn = document.getElementById('social-remove-btn');
    const cancelBtn = document.getElementById('social-cancel-btn');
    const submitBtn = document.getElementById('social-submit-btn');

    if (!store || !sectionEl || !gridEl) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReducedMotion = () => reducedMotionQuery.matches;

    let selectedPlatform = 'instagram';
    let isDropdownOpen = false;
    let filteredKeys = [...PLATFORM_KEYS];
    let highlightedIndex = 0;

    /* Extract initial seed from the 6 HTML cards so defaults stay intact */
    const seedSocials = Array.from(gridEl.querySelectorAll('.social-mini-card')).map((card, idx) => {
      const label = card.querySelector('.social-name')?.textContent.trim() || 'Link';
      const handle = card.querySelector('.social-handle')?.textContent.trim() || '';
      const url = card.getAttribute('href') || 'https://example.com';
      return {
        id: `social-${idx + 1}`,
        platform: detectPlatformFromCard(label, url),
        label,
        handle,
        url,
        sortOrder: idx,
        updatedAt: new Date().toISOString(),
      };
    });

    store.initDefaults(seedSocials);
    let socials = await store.getAll(seedSocials);
    let isEditing = false;
    let isModalOpen = false;
    let isBusy = false;
    let modalMode = 'add';
    let editingSocialId = null;
    let modalTriggerEl = null;
    let modalCloseTimerId = null;
    let labelTouchedManually = false;
    let modalRemoveTimerId = null;
    const inlineDeleteTimers = new Map();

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

    const clearAllInlineDeleteConfirms = () => {
      inlineDeleteTimers.forEach((timerId) => window.clearTimeout(timerId));
      inlineDeleteTimers.clear();
    };

    const updateEditControlsState = () => {
      const isEmpty = socials.length === 0;
      if (emptyEl) emptyEl.hidden = !isEmpty;
      gridEl.hidden = isEmpty;

      if (isEmpty && isEditing) {
        isEditing = false;
      }

      sectionEl.classList.toggle('is-editing', isEditing);
      if (editToggleBtn) {
        editToggleBtn.disabled = isEmpty;
        editToggleBtn.setAttribute('aria-pressed', String(isEditing));
      }
      if (editToggleLabel) {
        editToggleLabel.textContent = isEditing ? 'Done' : 'Edit';
      }
    };

    const renderQuickPicks = () => {
      if (!quickPicksEl) return;
      quickPicksEl.textContent = '';
      QUICK_PICK_KEYS.forEach((key) => {
        const entry = PLATFORM_MAP[key];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'social-quick-pick-btn';
        btn.dataset.platform = key;
        const active = selectedPlatform === key;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
        btn.appendChild(createPlatformBadgeEl(key, 'is-sm'));
        const txt = document.createElement('span');
        txt.textContent = entry.name;
        btn.appendChild(txt);
        btn.addEventListener('click', () => {
          setSelectedPlatform(key, { syncFields: true });
        });
        quickPicksEl.appendChild(btn);
      });
    };

    const renderTriggerContent = () => {
      if (!triggerContentEl) return;
      triggerContentEl.textContent = '';
      const entry = PLATFORM_MAP[selectedPlatform] || PLATFORM_MAP.website;
      triggerContentEl.appendChild(createPlatformBadgeEl(selectedPlatform, 'is-md'));
      const textWrap = document.createElement('span');
      textWrap.className = 'social-select-trigger__text';
      const nameEl = document.createElement('span');
      nameEl.className = 'social-select-trigger__name';
      nameEl.textContent = entry.name;
      const hintEl = document.createElement('span');
      hintEl.className = 'social-select-trigger__hint';
      hintEl.textContent = entry.urlHint;
      textWrap.appendChild(nameEl);
      textWrap.appendChild(hintEl);
      triggerContentEl.appendChild(textWrap);
    };

    const updateListboxHighlight = () => {
      if (!selectListboxEl) return;
      const opts = Array.from(selectListboxEl.querySelectorAll('.social-select-option'));
      opts.forEach((opt, i) => {
        const isHl = i === highlightedIndex;
        opt.classList.toggle('is-highlighted', isHl);
        if (isHl) {
          opt.scrollIntoView?.({ block: 'nearest' });
        }
      });
    };

    const renderListboxOptions = (query = '') => {
      if (!selectListboxEl) return;
      selectListboxEl.textContent = '';
      const q = String(query || '').trim().toLowerCase();

      filteredKeys = q
        ? PLATFORM_KEYS.filter((key) => {
            const entry = PLATFORM_MAP[key];
            return (
              key.includes(q) ||
              entry.name.toLowerCase().includes(q) ||
              entry.urlHint.toLowerCase().includes(q) ||
              entry.aliases.some((a) => a.includes(q))
            );
          })
        : [...PLATFORM_KEYS];

      if (filteredKeys.length === 0) {
        const li = document.createElement('li');
        li.setAttribute('role', 'presentation');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'social-select-option social-select-empty';
        btn.appendChild(createPlatformBadgeEl('website', 'is-lg'));
        const meta = document.createElement('span');
        meta.className = 'social-select-option__meta';
        const nameEl = document.createElement('span');
        nameEl.className = 'social-select-option__name';
        nameEl.textContent = 'No platform found';
        const hintEl = document.createElement('span');
        hintEl.className = 'social-select-option__hint';
        hintEl.textContent = 'Use Website / Custom';
        meta.appendChild(nameEl);
        meta.appendChild(hintEl);
        btn.appendChild(meta);
        btn.addEventListener('click', () => {
          setSelectedPlatform('website', { syncFields: true });
          closeDropdown(true);
        });
        li.appendChild(btn);
        selectListboxEl.appendChild(li);
        highlightedIndex = 0;
        return;
      }

      const selIdx = filteredKeys.indexOf(selectedPlatform);
      highlightedIndex = selIdx >= 0 ? selIdx : 0;

      filteredKeys.forEach((key, idx) => {
        const entry = PLATFORM_MAP[key];
        const li = document.createElement('li');
        li.setAttribute('role', 'presentation');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'social-select-option';
        btn.setAttribute('role', 'option');
        const isSelected = key === selectedPlatform;
        btn.setAttribute('aria-selected', String(isSelected));
        btn.classList.toggle('is-highlighted', idx === highlightedIndex);

        btn.appendChild(createPlatformBadgeEl(key, 'is-lg'));

        const meta = document.createElement('span');
        meta.className = 'social-select-option__meta';
        const nameEl = document.createElement('span');
        nameEl.className = 'social-select-option__name';
        nameEl.textContent = entry.name;
        const hintEl = document.createElement('span');
        hintEl.className = 'social-select-option__hint';
        hintEl.textContent = entry.urlHint;
        meta.appendChild(nameEl);
        meta.appendChild(hintEl);
        btn.appendChild(meta);

        if (isSelected) {
          btn.appendChild(createCheckSvg());
        }

        btn.addEventListener('mouseenter', () => {
          highlightedIndex = idx;
          updateListboxHighlight();
        });
        btn.addEventListener('click', () => {
          setSelectedPlatform(key, { syncFields: true });
          closeDropdown(true);
        });

        li.appendChild(btn);
        selectListboxEl.appendChild(li);
      });
    };

    const closeDropdown = (restoreFocus = false) => {
      if (!isDropdownOpen) return;
      isDropdownOpen = false;
      selectTriggerEl?.setAttribute('aria-expanded', 'false');
      if (selectMenuEl) selectMenuEl.hidden = true;
      if (selectSearchEl) selectSearchEl.value = '';
      if (restoreFocus) {
        selectTriggerEl?.focus?.({ preventScroll: true });
      }
    };

    const openDropdown = () => {
      if (!selectMenuEl || !selectTriggerEl || isBusy) return;
      isDropdownOpen = true;
      selectTriggerEl.setAttribute('aria-expanded', 'true');
      selectMenuEl.hidden = false;
      if (selectSearchEl) selectSearchEl.value = '';
      renderListboxOptions('');
      window.requestAnimationFrame(() => {
        if (!isDropdownOpen) return;
        selectMenuEl.scrollIntoView?.({
          block: 'nearest',
          behavior: isReducedMotion() ? 'auto' : 'smooth',
        });
        selectSearchEl?.focus?.({ preventScroll: true });
      });
    };

    const setSelectedPlatform = (platformKey, { syncFields = true } = {}) => {
      const key = PLATFORM_MAP[platformKey] ? platformKey : 'website';
      selectedPlatform = key;
      const entry = PLATFORM_MAP[key];
      renderTriggerContent();
      renderQuickPicks();
      if (syncFields) {
        if (urlInput) urlInput.placeholder = entry.hint;
        if (handleInput) handleInput.placeholder = entry.handlePlaceholder;
        if (!labelTouchedManually && labelInput) {
          labelInput.value = entry.name;
        }
      }
    };

    const moveItem = async (id, delta) => {
      const idx = socials.findIndex((item) => item.id === id);
      const targetIdx = idx + delta;
      if (idx === -1 || targetIdx < 0 || targetIdx >= socials.length) return;
      const ordered = [...socials];
      const [moved] = ordered.splice(idx, 1);
      ordered.splice(targetIdx, 0, moved);
      const result = await store.reorder(ordered.map((i) => i.id));
      socials = result.items;
      renderSocials();
    };

    const handleDeleteSocial = async (id, label) => {
      const result = await store.remove(id);
      socials = result.items;
      renderSocials();
      showToast(`Removed ${label || 'link'}.`);
    };

    const renderSocials = () => {
      clearAllInlineDeleteConfirms();
      gridEl.textContent = '';
      updateEditControlsState();

      if (socials.length === 0) return;

      socials.forEach((item, index) => {
        const entry = PLATFORM_MAP[item.platform] || PLATFORM_MAP.website;

        const main = document.createElement('span');
        main.className = 'social-main';

        const iconChip = createPlatformBadgeEl(item.platform, 'social-icon-chip');

        const info = document.createElement('span');
        info.className = 'social-info';

        const nameEl = document.createElement('span');
        nameEl.className = 'social-name';
        nameEl.textContent = item.label;

        const handleEl = document.createElement('span');
        handleEl.className = 'social-handle';
        handleEl.textContent = item.handle || (item.url.startsWith('mailto:') ? item.url.slice(7) : item.url.replace(/^https?:\/\//i, ''));

        info.appendChild(nameEl);
        info.appendChild(handleEl);
        main.appendChild(iconChip);
        main.appendChild(info);

        if (!isEditing) {
          const link = document.createElement('a');
          link.className = 'social-mini-card';
          link.dataset.socialId = item.id;
          link.setAttribute('href', item.url);

          const isMailto = item.url.toLowerCase().startsWith('mailto:');
          if (!isMailto) {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
          }
          link.setAttribute(
            'aria-label',
            isMailto
              ? `Email ${item.label} (${item.handle || item.url.slice(7)})`
              : `${item.label}${item.handle ? ` (${item.handle})` : ''} — opens in a new tab`
          );

          link.appendChild(main);
          gridEl.appendChild(link);
          return;
        }

        // Edit Mode Card (div to avoid nested buttons inside <a> and prevent accidental navigation)
        const card = document.createElement('div');
        card.className = 'social-mini-card is-editing-item';
        card.dataset.socialId = item.id;

        const actions = document.createElement('div');
        actions.className = 'social-edit-actions';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'social-act-btn';
        upBtn.setAttribute('aria-label', `Move ${item.label} earlier`);
        upBtn.disabled = index === 0;
        upBtn.appendChild(buildSmallIcon('up'));
        upBtn.addEventListener('click', () => moveItem(item.id, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'social-act-btn';
        downBtn.setAttribute('aria-label', `Move ${item.label} later`);
        downBtn.disabled = index === socials.length - 1;
        downBtn.appendChild(buildSmallIcon('down'));
        downBtn.addEventListener('click', () => moveItem(item.id, 1));

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'social-act-btn';
        editBtn.setAttribute('aria-label', `Edit ${item.label}`);
        editBtn.appendChild(buildSmallIcon('edit'));
        editBtn.addEventListener('click', () => openModal({ mode: 'edit', item, trigger: editBtn }));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'social-act-btn social-act-btn--delete';
        delBtn.setAttribute('aria-label', `Remove ${item.label}`);
        delBtn.appendChild(buildSmallIcon('trash'));
        delBtn.addEventListener('click', async () => {
          if (!delBtn.classList.contains('is-confirming')) {
            delBtn.classList.add('is-confirming');
            delBtn.textContent = 'Confirm?';
            const timerId = window.setTimeout(() => clearInlineDeleteConfirm(delBtn), 3000);
            inlineDeleteTimers.set(delBtn, timerId);
            return;
          }
          clearInlineDeleteConfirm(delBtn);
          await handleDeleteSocial(item.id, item.label);
        });

        actions.appendChild(upBtn);
        actions.appendChild(downBtn);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);

        card.appendChild(main);
        card.appendChild(actions);
        gridEl.appendChild(card);
      });

      if (isEditing) {
        const addSlot = document.createElement('button');
        addSlot.type = 'button';
        addSlot.className = 'social-add-slot';
        addSlot.setAttribute('aria-label', 'Add a new social link');
        addSlot.appendChild(buildSmallIcon('plus'));
        const addLabel = document.createElement('span');
        addLabel.textContent = 'Add Link';
        addSlot.appendChild(addLabel);
        addSlot.addEventListener('click', () => openModal({ mode: 'add', trigger: addSlot }));
        gridEl.appendChild(addSlot);
      }
    };

    const clearModalRemoveConfirm = () => {
      window.clearTimeout(modalRemoveTimerId);
      modalRemoveTimerId = null;
      if (removeBtn) {
        removeBtn.classList.remove('is-confirming');
        removeBtn.textContent = 'Remove';
      }
    };

    const setBusy = (busy) => {
      isBusy = Boolean(busy);
      if (submitBtn) {
        submitBtn.disabled = isBusy;
        submitBtn.setAttribute('aria-busy', String(isBusy));
        submitBtn.textContent = isBusy
          ? 'Saving...'
          : (modalMode === 'edit' ? 'Save Link' : 'Add Link');
      }
      if (cancelBtn) cancelBtn.disabled = isBusy;
      if (removeBtn) removeBtn.disabled = isBusy;
      if (selectTriggerEl) selectTriggerEl.disabled = isBusy;
    };

    const closeModal = (restoreFocus = false) => {
      if (!modalEl || !isModalOpen) return;
      closeDropdown(false);
      window.clearTimeout(modalCloseTimerId);
      clearModalRemoveConfirm();
      isModalOpen = false;
      modalEl.classList.remove('is-open');
      modalBackdrop?.classList.remove('is-open');
      syncBodyScrollLock();

      const delay = isReducedMotion() ? 0 : 280;
      modalCloseTimerId = window.setTimeout(() => {
        modalEl.hidden = true;
        if (modalBackdrop) modalBackdrop.hidden = true;
        modalCloseTimerId = null;
      }, delay);

      if (restoreFocus && modalTriggerEl && modalTriggerEl.isConnected) {
        modalTriggerEl.focus({ preventScroll: true });
      }
    };

    const openModal = ({ mode = 'add', item = null, trigger = null } = {}) => {
      if (!modalEl) return;
      closeOtherOverlays();
      window.clearTimeout(modalCloseTimerId);
      clearModalRemoveConfirm();

      modalMode = mode === 'edit' && item ? 'edit' : 'add';
      editingSocialId = modalMode === 'edit' ? item.id : null;
      modalTriggerEl = trigger || addHeaderBtn;
      labelTouchedManually = modalMode === 'edit';

      if (labelErrorEl) labelErrorEl.textContent = '';
      if (urlErrorEl) urlErrorEl.textContent = '';

      if (modalTitleEl) {
        modalTitleEl.textContent = modalMode === 'edit' ? 'Edit Link' : 'Add Link';
      }

      if (modalMode === 'edit' && item) {
        const key = PLATFORM_MAP[item.platform] ? item.platform : 'website';
        setSelectedPlatform(key, { syncFields: false });
        if (urlInput) {
          urlInput.placeholder = PLATFORM_MAP[key].hint;
          urlInput.value = item.url || '';
        }
        if (handleInput) {
          handleInput.placeholder = PLATFORM_MAP[key].handlePlaceholder;
          handleInput.value = item.handle || '';
        }
        if (labelInput) labelInput.value = item.label || '';
        if (removeBtn) removeBtn.hidden = false;
      } else {
        const defaultKey = 'instagram';
        setSelectedPlatform(defaultKey, { syncFields: true });
        if (handleInput) handleInput.value = '';
        if (urlInput) urlInput.value = '';
        if (removeBtn) removeBtn.hidden = true;
      }
      closeDropdown(false);

      setBusy(false);

      modalEl.hidden = false;
      if (modalBackdrop) modalBackdrop.hidden = false;
      void modalEl.offsetHeight;
      isModalOpen = true;
      modalEl.classList.add('is-open');
      modalBackdrop?.classList.add('is-open');
      syncBodyScrollLock();

      window.setTimeout(() => {
        if (!isModalOpen) return;
        (modalMode === 'edit' ? labelInput : handleInput)?.focus({ preventScroll: true });
      }, isReducedMotion() ? 0 : 90);
    };

    // Initial render (binds stored social links)
    renderSocials();

    // Header & empty triggers
    editToggleBtn?.addEventListener('click', () => {
      if (socials.length === 0) return;
      isEditing = !isEditing;
      renderSocials();
    });

    addHeaderBtn?.addEventListener('click', () => {
      openModal({ mode: 'add', trigger: addHeaderBtn });
    });

    emptyAddBtn?.addEventListener('click', () => {
      openModal({ mode: 'add', trigger: emptyAddBtn });
    });

    selectTriggerEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isDropdownOpen) closeDropdown(false);
      else openDropdown();
    });

    selectTriggerEl?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isDropdownOpen) openDropdown();
      }
    });

    selectSearchEl?.addEventListener('input', () => {
      renderListboxOptions(selectSearchEl.value);
    });

    const handleDropdownKeydown = (e) => {
      if (!isDropdownOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown(true);
        return;
      }
      if (filteredKeys.length === 0) {
        if (e.key === 'Enter') {
          e.preventDefault();
          setSelectedPlatform('website', { syncFields: true });
          closeDropdown(true);
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlightedIndex = (highlightedIndex + 1) % filteredKeys.length;
        updateListboxHighlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlightedIndex = (highlightedIndex - 1 + filteredKeys.length) % filteredKeys.length;
        updateListboxHighlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosenKey = filteredKeys[highlightedIndex] || filteredKeys[0];
        setSelectedPlatform(chosenKey, { syncFields: true });
        closeDropdown(true);
      }
    };

    selectSearchEl?.addEventListener('keydown', handleDropdownKeydown);
    selectListboxEl?.addEventListener('keydown', handleDropdownKeydown);

    modalEl?.addEventListener('click', (e) => {
      if (isDropdownOpen && comboboxEl && !comboboxEl.contains(e.target)) {
        closeDropdown(false);
      }
    });

    labelInput?.addEventListener('input', () => {
      labelTouchedManually = true;
      if (labelErrorEl) labelErrorEl.textContent = '';
    });

    urlInput?.addEventListener('input', () => {
      if (urlErrorEl) urlErrorEl.textContent = '';
    });

    urlInput?.addEventListener('blur', () => {
      const raw = (urlInput.value || '').trim();
      if (!raw) return;
      const lower = raw.toLowerCase();
      if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
        return;
      }
      if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) && /^[^\s]+\.[^\s]+/.test(raw)) {
        urlInput.value = `https://${raw}`;
      }
    });

    closeModalBtn?.addEventListener('click', () => closeModal(true));
    cancelBtn?.addEventListener('click', () => closeModal(true));
    modalBackdrop?.addEventListener('click', () => closeModal(true));

    document.addEventListener('profile:close-social-sheet', () => closeModal(false));

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (isDropdownOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown(true);
        return;
      }
      if (isModalOpen && !isBusy) {
        e.preventDefault();
        closeModal(true);
      } else if (isEditing && !isModalOpen) {
        isEditing = false;
        renderSocials();
      }
    });

    removeBtn?.addEventListener('click', async () => {
      if (isBusy || !editingSocialId) return;
      if (!removeBtn.classList.contains('is-confirming')) {
        removeBtn.classList.add('is-confirming');
        removeBtn.textContent = 'Confirm?';
        modalRemoveTimerId = window.setTimeout(clearModalRemoveConfirm, 3000);
        return;
      }

      clearModalRemoveConfirm();
      const target = socials.find((s) => s.id === editingSocialId);
      setBusy(true);
      try {
        await handleDeleteSocial(editingSocialId, target?.label);
        closeModal(true);
      } finally {
        setBusy(false);
      }
    });

    formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isBusy) return;
      if (labelErrorEl) labelErrorEl.textContent = '';
      if (urlErrorEl) urlErrorEl.textContent = '';

      const platform = selectedPlatform || 'website';
      const label = (labelInput?.value || '').trim().slice(0, MAX_LABEL_LEN);
      const handle = (handleInput?.value || '').trim().slice(0, MAX_HANDLE_LEN);
      const rawUrl = (urlInput?.value || '').trim().slice(0, MAX_URL_LEN);

      if (!label) {
        if (labelErrorEl) labelErrorEl.textContent = 'Please enter a label for this link.';
        labelInput?.focus();
        return;
      }

      let safeUrl;
      try {
        safeUrl = store.validateUrl(rawUrl);
      } catch (err) {
        if (urlErrorEl) {
          urlErrorEl.textContent = err?.message || 'Please enter a valid https://, http://, or mailto: link';
        }
        urlInput?.focus();
        return;
      }

      setBusy(true);
      try {
        let result;
        if (modalMode === 'edit' && editingSocialId) {
          result = await store.update(editingSocialId, { platform, label, handle, url: safeUrl });
          showToast('Link updated!');
        } else {
          result = await store.add({ platform, label, handle, url: safeUrl });
          showToast('Link added!');
        }
        socials = result.items;
        renderSocials();
        closeModal(true);
      } catch (err) {
        if (urlErrorEl) {
          urlErrorEl.textContent = err?.message || 'Could not save this link.';
        } else {
          showToast(err?.message || 'Could not save this link.');
        }
      } finally {
        setBusy(false);
      }
    });
  });
})();
