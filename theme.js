(() => {
  'use strict';

  const THEMES = [
    {
      id: 'pastel-aura',
      name: 'Pastel Aura',
      mood: 'Airy White',
      gradient: 'linear-gradient(135deg, #FFD6C6 0%, #CCDFDF 52%, #D9C4EC 100%)',
    },
    {
      id: 'midnight-velvet',
      name: 'Midnight Velvet',
      mood: 'Dark Mode',
      gradient: 'linear-gradient(135deg, #7C54BA 0%, #16161E 60%, #D9A88F 100%)',
    },
    {
      id: 'matcha-cream',
      name: 'Matcha Cream',
      mood: 'Cozy Cafe',
      gradient: 'linear-gradient(135deg, #9BBC94 0%, #F2E9D8 100%)',
    },
    {
      id: 'rose-quartz',
      name: 'Rose Quartz',
      mood: 'Dreamy Blush',
      gradient: 'linear-gradient(135deg, #F5B8CC 0%, #FCE8DE 55%, #D6BEE8 100%)',
    },
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const THEME_MAP = new Map(THEMES.map((item) => [item.id, item]));

  const createCheckSvg = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const poly = document.createElementNS(SVG_NS, 'polyline');
    poly.setAttribute('points', '20 6 9 17 4 12');
    svg.appendChild(poly);
    return svg;
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.ThemeStore;
    const dialogEl = document.getElementById('theme-picker-dialog');
    const backdropEl = document.getElementById('theme-picker-backdrop');
    const closeBtn = document.getElementById('close-theme-picker-btn');
    const gridEl = document.getElementById('theme-picker-grid');

    if (!dialogEl || !gridEl) return;

    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersReducedMotion = () => reducedMotionQuery.matches;

    let activeThemeId = THEME_MAP.has(document.documentElement.dataset.theme)
      ? document.documentElement.dataset.theme
      : 'pastel-aura';
    let isDialogOpen = false;
    let closeHideTimerId = null;
    let switchTransitionTimerId = null;
    let lastTriggerEl = null;

    const getTriggers = () => Array.from(document.querySelectorAll('[data-role="theme-trigger"]'));

    const syncTriggerAttributes = () => {
      const activeTheme = THEME_MAP.get(activeThemeId) || THEMES[0];
      getTriggers().forEach((trigger) => {
        trigger.setAttribute('aria-expanded', String(isDialogOpen));
        trigger.setAttribute('aria-label', `Change site theme (current: ${activeTheme.name})`);
      });
    };

    const syncOptionStates = () => {
      gridEl.querySelectorAll('.theme-option').forEach((btn) => {
        const isSelected = btn.dataset.themeId === activeThemeId;
        btn.setAttribute('aria-pressed', String(isSelected));
      });
    };

    const applyThemeToDom = (themeId, animate = false) => {
      const validId = THEME_MAP.has(themeId) ? themeId : 'pastel-aura';
      activeThemeId = validId;

      if (animate && !prefersReducedMotion()) {
        window.clearTimeout(switchTransitionTimerId);
        document.documentElement.classList.add('is-theme-switching');
        switchTransitionTimerId = window.setTimeout(() => {
          document.documentElement.classList.remove('is-theme-switching');
          switchTransitionTimerId = null;
        }, 280);
      } else {
        document.documentElement.classList.remove('is-theme-switching');
      }

      document.documentElement.dataset.theme = validId;
      syncOptionStates();
      syncTriggerAttributes();
    };

    const renderThemeGrid = () => {
      gridEl.textContent = '';
      const fragment = document.createDocumentFragment();

      THEMES.forEach((theme) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'theme-option';
        btn.dataset.themeId = theme.id;
        btn.setAttribute('aria-pressed', String(theme.id === activeThemeId));

        const top = document.createElement('span');
        top.className = 'theme-option__top';

        const swatch = document.createElement('span');
        swatch.className = 'theme-option__swatch';
        swatch.style.background = theme.gradient;
        swatch.setAttribute('aria-hidden', 'true');

        const check = document.createElement('span');
        check.className = 'theme-option__check';
        check.setAttribute('aria-hidden', 'true');
        check.appendChild(createCheckSvg());

        top.appendChild(swatch);
        top.appendChild(check);

        const meta = document.createElement('span');
        meta.className = 'theme-option__meta';

        const name = document.createElement('span');
        name.className = 'theme-option__name';
        name.textContent = theme.name;

        const mood = document.createElement('span');
        mood.className = 'theme-option__mood';
        mood.textContent = theme.mood;

        meta.appendChild(name);
        meta.appendChild(mood);

        btn.appendChild(top);
        btn.appendChild(meta);
        fragment.appendChild(btn);
      });

      gridEl.appendChild(fragment);
    };

    const syncDialogModalAttr = () => {
      dialogEl.setAttribute('aria-modal', desktopQuery.matches ? 'false' : 'true');
    };

    const syncBodyScrollLock = () => {
      const anyMobileSheetOpen = Boolean(
        !desktopQuery.matches &&
        (
          isDialogOpen ||
          document.querySelector('.add-game-dialog.is-open') ||
          document.querySelector('.song-search-dialog.is-open') ||
          document.querySelector('.add-photo-dialog.is-open') ||
          document.querySelector('.moment-modal.is-open') ||
          document.querySelector('.profile-modal.is-open') ||
          document.querySelector('.social-modal.is-open')
        )
      );
      document.body.classList.toggle('has-sheet-open', anyMobileSheetOpen);
      window.ProfileDock?.setHidden?.(anyMobileSheetOpen);
    };

    const positionDesktopPopover = () => {
      if (!desktopQuery.matches) {
        dialogEl.style.left = '';
        return;
      }

      const desktopTrigger = document.querySelector('.dock-desktop [data-role="theme-trigger"]');
      if (!desktopTrigger) {
        dialogEl.style.left = '';
        return;
      }

      const rect = desktopTrigger.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const halfWidth = 140;
      const safeX = Math.min(window.innerWidth - halfWidth - 16, Math.max(halfWidth + 16, centerX));
      dialogEl.style.left = `${Math.round(safeX)}px`;
    };

    const setDialogOpen = (open, restoreFocus = false, triggerSource = null) => {
      if (closeHideTimerId !== null) {
        window.clearTimeout(closeHideTimerId);
        closeHideTimerId = null;
      }

      if (triggerSource) {
        lastTriggerEl = triggerSource;
      }

      isDialogOpen = Boolean(open);
      syncTriggerAttributes();
      syncDialogModalAttr();

      if (isDialogOpen) {
        window.ProfileDock?.close?.();
        document.dispatchEvent(new CustomEvent('profile:close-dock'));
        document.dispatchEvent(new CustomEvent('profile:close-games-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-song-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-photo-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-moment-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));

        syncBodyScrollLock();
        positionDesktopPopover();

        dialogEl.hidden = false;
        if (backdropEl) {
          backdropEl.hidden = false;
        }
        dialogEl.classList.remove('is-open');
        backdropEl?.classList.remove('is-open');
        void dialogEl.offsetHeight;
        dialogEl.classList.add('is-open');
        backdropEl?.classList.add('is-open');

        const activeBtn = gridEl.querySelector(`.theme-option[data-theme-id="${activeThemeId}"]`);
        (activeBtn || closeBtn)?.focus?.({ preventScroll: true });
      } else {
        dialogEl.classList.remove('is-open');
        backdropEl?.classList.remove('is-open');
        syncBodyScrollLock();

        const delayMs = desktopQuery.matches || prefersReducedMotion() ? 0 : 280;
        closeHideTimerId = window.setTimeout(() => {
          dialogEl.hidden = true;
          dialogEl.style.left = '';
          if (backdropEl) {
            backdropEl.hidden = true;
          }
          closeHideTimerId = null;
        }, delayMs);

        if (restoreFocus && lastTriggerEl && lastTriggerEl.isConnected) {
          lastTriggerEl.focus({ preventScroll: true });
        }
      }
    };

    /* Dock Trigger Delegation (supports Desktop & Mobile Dock orbs) */
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-role="theme-trigger"]');
      if (trigger) {
        event.preventDefault();
        setDialogOpen(!isDialogOpen, false, trigger);
        return;
      }

      if (!isDialogOpen) return;
      if (dialogEl.contains(event.target)) return;
      if (desktopQuery.matches) {
        setDialogOpen(false);
      }
    });

    gridEl.addEventListener('click', async (event) => {
      const option = event.target.closest('.theme-option');
      if (!option) return;

      const nextId = option.dataset.themeId;
      if (!THEME_MAP.has(nextId)) return;

      const theme = THEME_MAP.get(nextId);
      applyThemeToDom(nextId, true);

      if (store && typeof store.save === 'function') {
        try {
          await store.save(nextId);
        } catch {
          // Continue cleanly with in-session theme
        }
      }

      window.ProfileUI?.showToast?.(`Theme: ${theme.name}`);
    });

    closeBtn?.addEventListener('click', () => {
      setDialogOpen(false, true);
    });

    backdropEl?.addEventListener('click', () => {
      setDialogOpen(false, true);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isDialogOpen) {
        setDialogOpen(false, true);
      }
    });

    document.addEventListener('profile:close-theme-sheet', () => {
      if (isDialogOpen) {
        setDialogOpen(false, false);
      }
    });

    const handleViewportChange = () => {
      if (!isDialogOpen) return;
      syncDialogModalAttr();
      syncBodyScrollLock();
      positionDesktopPopover();
    };

    desktopQuery.addEventListener?.('change', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);

    renderThemeGrid();

    if (store && typeof store.get === 'function') {
      const record = await store.get();
      applyThemeToDom(record?.themeId || 'pastel-aura', false);
    } else {
      applyThemeToDom(activeThemeId, false);
    }
  });
})();
