(() => {
  'use strict';

  /**
   * Data-driven Floating Dock items (sole primary navigation).
   * Standardized inline SVGs: stroke="currentColor", stroke-width="1.75", 100% fill box.
   */
  const DOCK_ITEMS = [
    {
      title: 'Home',
      href: '#home',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />' +
        '<path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />' +
        '</svg>',
    },
    {
      title: 'About',
      href: '#about',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="8" r="5" />' +
        '<path d="M20 21a8 8 0 0 0-16 0" />' +
        '</svg>',
    },
    {
      title: 'Socials',
      href: '#socials',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 17H7A5 5 0 0 1 7 7h2" />' +
        '<path d="M15 7h2a5 5 0 1 1 0 10h-2" />' +
        '<line x1="8" x2="16" y1="12" y2="12" />' +
        '</svg>',
    },
    {
      title: 'Moments',
      href: '#moments',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16" />' +
        '<path d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2" />' +
        '<circle cx="13" cy="7" r="1" fill="currentColor" />' +
        '<rect x="8" y="2" width="14" height="14" rx="2" />' +
        '</svg>',
    },
    {
      title: 'Games',
      href: '#games',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="6" x2="10" y1="11" y2="11" />' +
        '<line x1="8" x2="8" y1="9" y2="13" />' +
        '<line x1="15" x2="15.01" y1="12" y2="12" />' +
        '<line x1="18" x2="18.01" y1="10" y2="10" />' +
        '<path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />' +
        '</svg>',
    },
  ];

  const MOBILE_TABS = [
    {
      title: 'Home',
      href: '#home',
      sectionId: 'home',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />' +
        '<path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />' +
        '</svg>',
    },
    {
      title: 'Music',
      href: '#about',
      sectionId: 'about',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 18V5l12-2v13" />' +
        '<circle cx="6" cy="18" r="3" />' +
        '<circle cx="18" cy="16" r="3" />' +
        '</svg>',
    },
    {
      title: 'Socials',
      href: '#socials',
      sectionId: 'socials',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 17H7A5 5 0 0 1 7 7h2" />' +
        '<path d="M15 7h2a5 5 0 1 1 0 10h-2" />' +
        '<line x1="8" x2="16" y1="12" y2="12" />' +
        '</svg>',
    },
    {
      title: 'Moments',
      href: '#moments',
      sectionId: 'moments',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />' +
        '<circle cx="12" cy="13" r="3" />' +
        '</svg>',
    },
    {
      title: 'Games',
      href: '#games',
      sectionId: 'games',
      iconSvg:
        '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<line x1="6" x2="10" y1="11" y2="11" />' +
        '<line x1="8" x2="8" y1="9" y2="13" />' +
        '<line x1="15" x2="15.01" y1="12" y2="12" />' +
        '<line x1="18" x2="18.01" y1="10" y2="10" />' +
        '<path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />' +
        '</svg>',
    },
  ];

  /* Physics Constants (mass: 0.1, stiffness: 150, damping: 12) */
  const SPRING_MASS = 0.1;
  const SPRING_STIFFNESS = 150;
  const SPRING_DAMPING = 12;
  const REST_OUTER = 40;
  const PEAK_OUTER = 80;
  const MAX_DISTANCE = 150;
  const SETTLE_THRESHOLD = 0.1;
  const SUB_STEP_DT = 0.004;
  const MAX_FRAME_DT = 0.05;

  const initFloatingDock = () => {
    const mount = document.getElementById('floating-dock');
    if (!mount) return;

    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReducedMotion = () => reducedMotionQuery.matches;

    mount.textContent = '';

    /* ----------------------------------------------------------------------
       Build Desktop Dock DOM
       ---------------------------------------------------------------------- */
    const desktopBar = document.createElement('div');
    desktopBar.className = 'dock-desktop';

    const desktopStates = DOCK_ITEMS.map((item) => {
      const link = document.createElement('a');
      link.className = 'dock-item';
      link.href = item.href;
      link.setAttribute('aria-label', item.title);

      const tooltip = document.createElement('span');
      tooltip.className = 'dock-tooltip';
      tooltip.textContent = item.title;
      tooltip.setAttribute('aria-hidden', 'true');

      const iconWrap = document.createElement('span');
      iconWrap.className = 'dock-icon';
      iconWrap.innerHTML = item.iconSvg;

      link.appendChild(tooltip);
      link.appendChild(iconWrap);
      desktopBar.appendChild(link);

      return {
        el: link,
        iconEl: iconWrap,
        size: REST_OUTER,
        target: REST_OUTER,
        velocity: 0,
      };
    });

    /* Append desktop divider + live Theme Orb trigger at right end of dock */
    const desktopDivider = document.createElement('span');
    desktopDivider.className = 'dock-divider';
    desktopDivider.setAttribute('aria-hidden', 'true');
    desktopBar.appendChild(desktopDivider);

    const desktopThemeBtn = document.createElement('button');
    desktopThemeBtn.type = 'button';
    desktopThemeBtn.className = 'dock-item dock-theme-btn';
    desktopThemeBtn.dataset.role = 'theme-trigger';
    desktopThemeBtn.setAttribute('aria-label', 'Change site theme');
    desktopThemeBtn.setAttribute('aria-expanded', 'false');
    desktopThemeBtn.setAttribute('aria-controls', 'theme-picker-dialog');

    const desktopThemeTooltip = document.createElement('span');
    desktopThemeTooltip.className = 'dock-tooltip';
    desktopThemeTooltip.textContent = 'Themes';
    desktopThemeTooltip.setAttribute('aria-hidden', 'true');

    const desktopThemeOrb = document.createElement('span');
    desktopThemeOrb.className = 'dock-icon theme-orb-swatch';
    desktopThemeOrb.setAttribute('aria-hidden', 'true');

    desktopThemeBtn.appendChild(desktopThemeTooltip);
    desktopThemeBtn.appendChild(desktopThemeOrb);
    desktopBar.appendChild(desktopThemeBtn);

    desktopStates.push({
      el: desktopThemeBtn,
      iconEl: desktopThemeOrb,
      size: REST_OUTER,
      target: REST_OUTER,
      velocity: 0,
    });

    /* ----------------------------------------------------------------------
       Build Mobile Centered Glass Tab Pill DOM (5 Sections + Theme Orb)
       ---------------------------------------------------------------------- */
    const mobileWrap = document.createElement('div');
    mobileWrap.className = 'dock-mobile';

    const mobileIndicator = document.createElement('span');
    mobileIndicator.className = 'dock-mobile__indicator';
    mobileIndicator.setAttribute('aria-hidden', 'true');
    mobileWrap.appendChild(mobileIndicator);

    const mobileTooltip = document.createElement('span');
    mobileTooltip.className = 'dock-mobile__tooltip';
    mobileTooltip.setAttribute('aria-hidden', 'true');
    mobileWrap.appendChild(mobileTooltip);

    const mobileStates = [];

    const mobileTabs = MOBILE_TABS.map((item, index) => {
      const link = document.createElement('a');
      link.className = 'dock-mobile-link';
      link.href = item.href;
      link.dataset.sectionId = item.sectionId;
      link.setAttribute('aria-label', item.title);
      if (index === 0) {
        link.setAttribute('aria-current', 'location');
      }

      const iconWrap = document.createElement('span');
      iconWrap.className = 'dock-mobile-icon';
      iconWrap.innerHTML = item.iconSvg;

      link.appendChild(iconWrap);
      mobileWrap.appendChild(link);

      mobileStates.push({
        el: link,
        label: item.title,
        sectionId: item.sectionId,
        isTheme: false,
        scale: 1,
        vScale: 0,
        targetScale: 1,
        y: 0,
        vY: 0,
        targetY: 0,
      });
      return link;
    });

    const mobileDivider = document.createElement('span');
    mobileDivider.className = 'dock-mobile-divider';
    mobileDivider.setAttribute('aria-hidden', 'true');
    mobileWrap.appendChild(mobileDivider);

    const mobileThemeBtn = document.createElement('button');
    mobileThemeBtn.type = 'button';
    mobileThemeBtn.className = 'dock-mobile-theme-btn';
    mobileThemeBtn.dataset.role = 'theme-trigger';
    mobileThemeBtn.setAttribute('aria-label', 'Change site theme');
    mobileThemeBtn.setAttribute('aria-expanded', 'false');
    mobileThemeBtn.setAttribute('aria-controls', 'theme-picker-dialog');

    const mobileThemeOrb = document.createElement('span');
    mobileThemeOrb.className = 'theme-orb-swatch';
    mobileThemeOrb.setAttribute('aria-hidden', 'true');
    mobileThemeBtn.appendChild(mobileThemeOrb);
    mobileWrap.appendChild(mobileThemeBtn);

    mobileStates.push({
      el: mobileThemeBtn,
      label: 'Themes',
      sectionId: null,
      isTheme: true,
      scale: 1,
      vScale: 0,
      targetScale: 1,
      y: 0,
      vY: 0,
      targetY: 0,
    });

    mount.appendChild(desktopBar);
    mount.appendChild(mobileWrap);

    /* ----------------------------------------------------------------------
       Desktop Spring Animation Engine
       ---------------------------------------------------------------------- */
    let mouseX = Infinity;
    let rafId = null;
    let lastTimestamp = null;

    const applyItemDimensions = (state, outerSize) => {
      const safeOuter = Number.isFinite(outerSize) ? outerSize : REST_OUTER;
      const safeInner = safeOuter * 0.5;
      state.el.style.width = `${safeOuter.toFixed(2)}px`;
      state.el.style.height = `${safeOuter.toFixed(2)}px`;
      state.iconEl.style.width = `${safeInner.toFixed(2)}px`;
      state.iconEl.style.height = `${safeInner.toFixed(2)}px`;
    };

    const clearInlineDesktopSizes = () => {
      desktopStates.forEach((state) => {
        state.size = REST_OUTER;
        state.target = REST_OUTER;
        state.velocity = 0;
        state.el.style.width = '';
        state.el.style.height = '';
        state.iconEl.style.width = '';
        state.iconEl.style.height = '';
      });
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimestamp = null;
    };

    const computeTargets = () => {
      if (!Number.isFinite(mouseX) || isReducedMotion() || !desktopQuery.matches) {
        desktopStates.forEach((state) => {
          state.target = REST_OUTER;
        });
        return;
      }

      const rects = desktopStates.map((state) => state.el.getBoundingClientRect());
      desktopStates.forEach((state, i) => {
        const rect = rects[i];
        const center = rect.left + rect.width / 2;
        const distance = mouseX - center;
        const clamped = Math.min(MAX_DISTANCE, Math.abs(distance));
        const factor = 1 - clamped / MAX_DISTANCE;
        state.target = REST_OUTER + (PEAK_OUTER - REST_OUTER) * factor;
      });
    };

    const stepPhysics = (now) => {
      if (!desktopQuery.matches || isReducedMotion()) {
        stopLoop();
        clearInlineDesktopSizes();
        return;
      }

      if (lastTimestamp === null) {
        lastTimestamp = now;
      }

      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const frameDt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, MAX_FRAME_DT) : 0.016;

      let remaining = frameDt;
      while (remaining > 0) {
        const dt = Math.min(remaining, SUB_STEP_DT);
        remaining -= dt;

        desktopStates.forEach((state) => {
          if (!Number.isFinite(state.size) || !Number.isFinite(state.velocity)) {
            state.size = REST_OUTER;
            state.velocity = 0;
          }

          const force =
            -SPRING_STIFFNESS * (state.size - state.target) -
            SPRING_DAMPING * state.velocity;
          const accel = force / SPRING_MASS;
          state.velocity += accel * dt;
          state.size += state.velocity * dt;
        });
      }

      let allSettled = true;
      desktopStates.forEach((state) => {
        const dist = Math.abs(state.target - state.size);
        const speed = Math.abs(state.velocity);

        if (dist < SETTLE_THRESHOLD && speed < SETTLE_THRESHOLD) {
          state.size = state.target;
          state.velocity = 0;
          if (state.target === REST_OUTER) {
            state.el.style.width = '';
            state.el.style.height = '';
            state.iconEl.style.width = '';
            state.iconEl.style.height = '';
          } else {
            applyItemDimensions(state, state.size);
          }
        } else {
          allSettled = false;
          applyItemDimensions(state, state.size);
        }
      });

      if (allSettled) {
        stopLoop();
        return;
      }

      rafId = window.requestAnimationFrame(stepPhysics);
    };

    const startLoop = () => {
      if (rafId !== null || !desktopQuery.matches || isReducedMotion()) return;
      lastTimestamp = null;
      rafId = window.requestAnimationFrame(stepPhysics);
    };

    desktopBar.addEventListener('mousemove', (event) => {
      if (!desktopQuery.matches || isReducedMotion()) return;
      mouseX = event.clientX;
      computeTargets();
      startLoop();
    });

    desktopBar.addEventListener('mouseleave', () => {
      mouseX = Infinity;
      computeTargets();
      startLoop();
    });

    /* ----------------------------------------------------------------------
       Mobile GPU Spring Wave, Tap Bounce, Sliding Indicator & Scroll-Spy
       ---------------------------------------------------------------------- */
    const MOBILE_MASS = 0.7;
    const MOBILE_STIFFNESS = 320;
    const MOBILE_DAMPING = 22;
    const MOBILE_WAVE_RADIUS = 95;
    const MOBILE_CANCEL_Y = 90;
    const MOBILE_SCRUB_HOLD_MS = 160;
    const MOBILE_SCRUB_DIST_PX = 8;

    let mobileRafId = null;
    let mobileLastTs = null;
    let activeSectionId = 'home';
    let scrubPointerId = null;
    let scrubStartX = 0;
    let scrubHoldTimer = null;
    let isScrubbing = false;
    let isScrubCancelled = false;
    let scrubTargetIdx = -1;
    let suppressNextClickUntil = 0;
    const bounceTimers = [];

    const clearBounceTimers = () => {
      while (bounceTimers.length) {
        window.clearTimeout(bounceTimers.pop());
      }
    };

    const triggerHapticTick = () => {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(8);
        }
      } catch {
        // Silently ignored on unsupported browsers (e.g., iOS Safari)
      }
    };

    const scrollToSectionId = (sectionId) => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      const behavior = isReducedMotion() ? 'auto' : 'smooth';
      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior });
      } else {
        target.scrollIntoView({ behavior, block: 'start' });
      }
    };

    const positionMobileIndicator = () => {
      if (desktopQuery.matches) return;
      const activeLink = mobileTabs.find((l) => l.dataset.sectionId === activeSectionId) || mobileTabs[0];
      if (!activeLink) return;
      const x = activeLink.offsetLeft;
      mobileIndicator.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      mobileIndicator.style.opacity = '1';
    };

    const hideMobileTooltip = () => {
      mobileTooltip.classList.remove('is-visible');
    };

    const updateMobileTooltip = (idx) => {
      if (idx < 0 || idx >= mobileStates.length || isReducedMotion()) {
        hideMobileTooltip();
        return;
      }
      const st = mobileStates[idx];
      mobileTooltip.textContent = st.label;
      mobileTooltip.classList.add('is-visible');

      const wrapRect = mobileWrap.getBoundingClientRect();
      const btnRect = st.el.getBoundingClientRect();
      const tipW = mobileTooltip.offsetWidth || 64;
      const margin = 10;
      const desiredCenterScreenX = btnRect.left + btnRect.width / 2;
      const clampedScreenX = Math.min(
        window.innerWidth - margin - tipW / 2,
        Math.max(margin + tipW / 2, desiredCenterScreenX)
      );
      const localX = clampedScreenX - wrapRect.left;
      mobileTooltip.style.transform = `translate3d(${localX.toFixed(1)}px, 0, 0) translateX(-50%)`;
    };

    const stopMobileLoop = () => {
      if (mobileRafId !== null) {
        window.cancelAnimationFrame(mobileRafId);
        mobileRafId = null;
      }
      mobileLastTs = null;
    };

    const resetMobileTransforms = () => {
      clearBounceTimers();
      mobileStates.forEach((st) => {
        st.scale = 1;
        st.vScale = 0;
        st.targetScale = 1;
        st.y = 0;
        st.vY = 0;
        st.targetY = 0;
        st.el.style.transform = '';
        st.el.style.zIndex = '';
      });
    };

    const cancelActiveScrub = () => {
      window.clearTimeout(scrubHoldTimer);
      scrubHoldTimer = null;
      isScrubbing = false;
      isScrubCancelled = false;
      scrubTargetIdx = -1;
      scrubPointerId = null;
      hideMobileTooltip();
      mobileStates.forEach((st) => {
        st.targetScale = 1;
        st.targetY = 0;
      });
      if (!desktopQuery.matches && !isReducedMotion()) startMobileLoop();
      else {
        stopMobileLoop();
        resetMobileTransforms();
      }
    };

    const stepMobilePhysics = (now) => {
      if (desktopQuery.matches || isReducedMotion()) {
        stopMobileLoop();
        resetMobileTransforms();
        return;
      }

      if (mobileLastTs === null) mobileLastTs = now;
      const rawDt = (now - mobileLastTs) / 1000;
      mobileLastTs = now;
      const frameDt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, MAX_FRAME_DT) : 0.016;

      let rem = frameDt;
      while (rem > 0) {
        const dt = Math.min(rem, SUB_STEP_DT);
        rem -= dt;
        mobileStates.forEach((st) => {
          if (!Number.isFinite(st.scale) || !Number.isFinite(st.vScale)) {
            st.scale = 1; st.vScale = 0;
          }
          if (!Number.isFinite(st.y) || !Number.isFinite(st.vY)) {
            st.y = 0; st.vY = 0;
          }
          const aScale = (-MOBILE_STIFFNESS * (st.scale - st.targetScale) - MOBILE_DAMPING * st.vScale) / MOBILE_MASS;
          st.vScale += aScale * dt;
          st.scale += st.vScale * dt;

          const aY = (-MOBILE_STIFFNESS * (st.y - st.targetY) - MOBILE_DAMPING * st.vY) / MOBILE_MASS;
          st.vY += aY * dt;
          st.y += st.vY * dt;
        });
      }

      let allSettled = true;
      mobileStates.forEach((st) => {
        const ds = Math.abs(st.targetScale - st.scale);
        const vs = Math.abs(st.vScale);
        const dy = Math.abs(st.targetY - st.y);
        const vy = Math.abs(st.vY);
        if (ds < 0.002 && vs < 0.005 && dy < 0.05 && vy < 0.1) {
          st.scale = st.targetScale;
          st.vScale = 0;
          st.y = st.targetY;
          st.vY = 0;
          if (st.targetScale === 1 && st.targetY === 0) {
            st.el.style.transform = '';
            st.el.style.zIndex = '';
          } else {
            st.el.style.transform = `translate3d(0, ${st.y.toFixed(2)}px, 0) scale(${st.scale.toFixed(3)})`;
            st.el.style.zIndex = st.scale > 1.05 ? '4' : '';
          }
        } else {
          allSettled = false;
          st.el.style.transform = `translate3d(0, ${st.y.toFixed(2)}px, 0) scale(${st.scale.toFixed(3)})`;
          st.el.style.zIndex = st.scale > 1.05 ? '4' : '';
        }
      });

      if (allSettled) {
        stopMobileLoop();
        return;
      }
      mobileRafId = window.requestAnimationFrame(stepMobilePhysics);
    };

    const startMobileLoop = () => {
      if (mobileRafId !== null || desktopQuery.matches || isReducedMotion()) return;
      mobileLastTs = null;
      mobileRafId = window.requestAnimationFrame(stepMobilePhysics);
    };

    const applyScrubWave = (clientX, clientY) => {
      const wrapRect = mobileWrap.getBoundingClientRect();
      if (clientY < wrapRect.top - MOBILE_CANCEL_Y || clientY > wrapRect.bottom + MOBILE_CANCEL_Y) {
        isScrubCancelled = true;
        scrubTargetIdx = -1;
        hideMobileTooltip();
        mobileStates.forEach((st) => {
          st.targetScale = 1;
          st.targetY = 0;
        });
        startMobileLoop();
        return;
      }

      isScrubCancelled = false;
      let nearestIdx = -1;
      let nearestDist = Infinity;

      mobileStates.forEach((st, idx) => {
        const rect = st.el.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const dist = Math.abs(clientX - center);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = idx;
        }
        const t = Math.max(0, 1 - dist / MOBILE_WAVE_RADIUS);
        const wave = 0.5 - 0.5 * Math.cos(t * Math.PI); // Smooth cosine bell
        const peakS = st.isTheme ? 1.18 : 1.28;
        const peakY = st.isTheme ? -4 : -6;
        st.targetScale = 1 + (peakS - 1) * wave;
        st.targetY = peakY * wave;
      });

      if (nearestIdx !== scrubTargetIdx) {
        scrubTargetIdx = nearestIdx;
        if (nearestIdx >= 0) triggerHapticTick();
      }
      updateMobileTooltip(nearestIdx);
      startMobileLoop();
    };

    const triggerTapBounce = (idx) => {
      if (desktopQuery.matches || isReducedMotion() || idx < 0 || idx >= mobileStates.length) return;
      clearBounceTimers();
      const target = mobileStates[idx];
      target.targetScale = target.isTheme ? 1.18 : 1.24;
      target.targetY = target.isTheme ? -4 : -5;
      startMobileLoop();

      bounceTimers.push(window.setTimeout(() => {
        target.targetScale = 1;
        target.targetY = 0;
        startMobileLoop();
      }, 110));

      // Gentle neighbor ripple (skip jumping wildly across divider to/from Theme Orb)
      if (!target.isTheme) {
        [idx - 1, idx + 1].forEach((nIdx) => {
          const nb = mobileStates[nIdx];
          if (!nb || nb.isTheme) return;
          bounceTimers.push(window.setTimeout(() => {
            nb.targetScale = 1.12;
            nb.targetY = -2;
            startMobileLoop();
            bounceTimers.push(window.setTimeout(() => {
              nb.targetScale = 1;
              nb.targetY = 0;
              startMobileLoop();
            }, 95));
          }, 40));
        });
      }
    };

    mobileWrap.addEventListener('pointerdown', (event) => {
      if (desktopQuery.matches || isReducedMotion()) return;
      if (event.button !== undefined && event.button !== 0) return;

      scrubPointerId = event.pointerId;
      scrubStartX = event.clientX;
      isScrubbing = false;
      isScrubCancelled = false;
      scrubTargetIdx = -1;

      try {
        mobileWrap.setPointerCapture?.(event.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }

      window.clearTimeout(scrubHoldTimer);
      scrubHoldTimer = window.setTimeout(() => {
        if (scrubPointerId !== null) {
          isScrubbing = true;
          applyScrubWave(event.clientX, event.clientY);
        }
      }, MOBILE_SCRUB_HOLD_MS);
    });

    mobileWrap.addEventListener('pointermove', (event) => {
      if (scrubPointerId !== event.pointerId || desktopQuery.matches || isReducedMotion()) return;
      if (!isScrubbing && Math.abs(event.clientX - scrubStartX) > MOBILE_SCRUB_DIST_PX) {
        window.clearTimeout(scrubHoldTimer);
        isScrubbing = true;
      }
      if (isScrubbing) {
        applyScrubWave(event.clientX, event.clientY);
      }
    });

    const endMobilePointer = (event, cancelled = false) => {
      if (scrubPointerId !== event.pointerId) return;
      window.clearTimeout(scrubHoldTimer);
      scrubHoldTimer = null;

      const wasScrubbing = isScrubbing;
      const wasCancelled = cancelled || isScrubCancelled;
      const finalIdx = scrubTargetIdx;

      try {
        mobileWrap.releasePointerCapture?.(event.pointerId);
      } catch {
        // Ignore release errors
      }

      scrubPointerId = null;
      isScrubbing = false;
      isScrubCancelled = false;
      scrubTargetIdx = -1;
      hideMobileTooltip();

      mobileStates.forEach((st) => {
        st.targetScale = 1;
        st.targetY = 0;
      });
      startMobileLoop();

      if (wasScrubbing && !wasCancelled && finalIdx >= 0 && finalIdx < mobileStates.length) {
        suppressNextClickUntil = Date.now() + 350;
        const chosen = mobileStates[finalIdx];
        if (chosen.isTheme) {
          chosen.el.click();
        } else if (chosen.sectionId) {
          setActiveTab(chosen.sectionId);
          scrollToSectionId(chosen.sectionId);
        }
      }
    };

    mobileWrap.addEventListener('pointerup', (event) => endMobilePointer(event, false));
    mobileWrap.addEventListener('pointercancel', (event) => endMobilePointer(event, true));

    mobileStates.forEach((st, idx) => {
      st.el.addEventListener('click', (event) => {
        if (event.isTrusted && Date.now() < suppressNextClickUntil) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        triggerTapBounce(idx);
      });
    });

    const setActiveTab = (sectionId) => {
      activeSectionId = sectionId;
      mobileTabs.forEach((link) => {
        if (link.dataset.sectionId === sectionId) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
      window.requestAnimationFrame(positionMobileIndicator);
    };

    const setDockHidden = (hidden) => {
      const nextHidden = Boolean(hidden);
      mobileWrap.classList.toggle('dock-hidden', nextHidden);
      if (nextHidden) cancelActiveScrub();
    };

    window.requestAnimationFrame(positionMobileIndicator);

    window.ProfileDock = {
      close: () => setDockHidden(true),
      open: () => setDockHidden(false),
      setHidden: setDockHidden,
    };

    document.addEventListener('profile:close-dock', () => {
      setDockHidden(true);
    });

    document.addEventListener('profile:open-dock', () => {
      setDockHidden(false);
    });

    const observedSections = MOBILE_TABS
      .map((item) => document.getElementById(item.sectionId))
      .filter(Boolean);

    if (typeof IntersectionObserver === 'function' && observedSections.length) {
      const ratios = new Map();
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
          });

          if (window.scrollY < 48) {
            setActiveTab('home');
            return;
          }

          let bestId = null;
          let bestRatio = 0;
          ratios.forEach((ratio, id) => {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestId = id;
            }
          });

          if (bestId) {
            setActiveTab(bestId);
          }
        },
        {
          rootMargin: '-18% 0px -38% 0px',
          threshold: [0.1, 0.35, 0.65],
        }
      );

      observedSections.forEach((sec) => observer.observe(sec));
    }

    const handleDockLinkClick = (event) => {
      const anyLink = event.target.closest('a');
      if (!anyLink) return;

      const hash = anyLink.getAttribute('href');
      if (hash && hash.startsWith('#') && hash.length >= 2) {
        const sectionId = hash.slice(1);
        const target = document.getElementById(sectionId);
        if (target) {
          event.preventDefault();
          setActiveTab(sectionId);
          const behavior = isReducedMotion() ? 'auto' : 'smooth';

          if (hash === '#home') {
            window.scrollTo({ top: 0, behavior });
          } else {
            target.scrollIntoView({ behavior, block: 'start' });
          }
        }
      }
    };

    mount.addEventListener('click', handleDockLinkClick);

    /* ----------------------------------------------------------------------
       Viewport Resize, Tab Visibility & Reduced Motion Guards
       ---------------------------------------------------------------------- */
    const handleEnvironmentChange = () => {
      mouseX = Infinity;
      stopLoop();
      clearInlineDesktopSizes();
      cancelActiveScrub();
      stopMobileLoop();
      resetMobileTransforms();
      if (desktopQuery.matches) {
        setDockHidden(false);
      } else {
        window.requestAnimationFrame(positionMobileIndicator);
      }
    };

    desktopQuery.addEventListener?.('change', handleEnvironmentChange);
    reducedMotionQuery.addEventListener?.('change', handleEnvironmentChange);
    window.addEventListener('resize', () => {
      if (!desktopQuery.matches) {
        mouseX = Infinity;
        stopLoop();
        clearInlineDesktopSizes();
        window.requestAnimationFrame(positionMobileIndicator);
      } else {
        cancelActiveScrub();
        stopMobileLoop();
        resetMobileTransforms();
        setDockHidden(false);
      }
    });
    window.addEventListener('orientationchange', () => {
      window.requestAnimationFrame(positionMobileIndicator);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        mouseX = Infinity;
        stopLoop();
        clearInlineDesktopSizes();
        cancelActiveScrub();
        stopMobileLoop();
        resetMobileTransforms();
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFloatingDock);
  } else {
    initFloatingDock();
  }
})();
