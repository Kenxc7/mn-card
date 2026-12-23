(() => {
  'use strict';

  const formatCompactCount = (count) => {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (n >= 1000000) {
      const m = n / 1000000;
      return `${m >= 10 || Number.isInteger(m) ? Math.round(m) : m.toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (n >= 1000) {
      const k = n / 1000;
      return `${k >= 10 || Number.isInteger(k) ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K`;
    }
    return String(n);
  };

  const formatExact = (count) => Math.max(0, Math.floor(Number(count) || 0)).toLocaleString('en-US');

  const isReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.StatsStore;
    if (!store) return;

    const visitsWrap = document.querySelector('[data-stat="visits"]');
    const visitsCountEl = document.querySelector('[data-stat-count="visits"]');
    const visitsDeltaEl = document.querySelector('[data-stat-delta="visits"]');

    const followBtn = document.querySelector('[data-stat="followers"]');
    const followersCountEl = document.querySelector('[data-stat-count="followers"]');

    const likeBtn = document.querySelector('[data-stat="likes"]');
    const likesCountEl = document.querySelector('[data-stat-count="likes"]');

    if (!visitsCountEl && !followBtn && !likeBtn) return;

    let deltaTimerId = null;

    const renderStats = (stats) => {
      if (!stats) return;

      if (visitsCountEl) {
        visitsCountEl.textContent = formatCompactCount(stats.visits);
      }
      if (visitsWrap) {
        const exact = formatExact(stats.visits);
        visitsWrap.setAttribute('title', `${exact} Visits`);
        visitsWrap.setAttribute('aria-label', `${exact} Visits`);
      }

      if (followersCountEl) {
        followersCountEl.textContent = formatCompactCount(stats.followers);
      }
      if (followBtn) {
        const exact = formatExact(stats.followers);
        const pressed = Boolean(stats.hasFollowed);
        followBtn.setAttribute('aria-pressed', String(pressed));
        followBtn.setAttribute('title', `${exact} Followers`);
        followBtn.setAttribute(
          'aria-label',
          `${pressed ? 'Unfollow profile' : 'Follow profile'}, ${exact} Followers`
        );
      }

      if (likesCountEl) {
        likesCountEl.textContent = formatCompactCount(stats.likes);
      }
      if (likeBtn) {
        const exact = formatExact(stats.likes);
        const pressed = Boolean(stats.hasLiked);
        likeBtn.setAttribute('aria-pressed', String(pressed));
        likeBtn.setAttribute('title', `${exact} Likes`);
        likeBtn.setAttribute(
          'aria-label',
          `${pressed ? 'Unlike profile' : 'Like profile'}, ${exact} Likes`
        );
      }
    };

    const showVisitDelta = () => {
      if (!visitsDeltaEl) return;
      window.clearTimeout(deltaTimerId);
      visitsDeltaEl.hidden = false;
      visitsDeltaEl.classList.remove('is-visible');
      void visitsDeltaEl.offsetWidth;
      visitsDeltaEl.classList.add('is-visible');

      const holdMs = isReducedMotion() ? 1800 : 2500;
      deltaTimerId = window.setTimeout(() => {
        visitsDeltaEl.classList.remove('is-visible');
        visitsDeltaEl.hidden = true;
        deltaTimerId = null;
      }, holdMs);
    };

    // 1. Render initial state immediately
    const initial = await store.get();
    renderStats(initial);

    // 2. Record visit (respecting session + 30-min cooldown, ?scan=1 override, & owner hook)
    const visitResult = await store.recordVisit();
    if (visitResult && visitResult.stats) {
      renderStats(visitResult.stats);
      if (visitResult.incremented) {
        showVisitDelta();
      }
    }

    // 3. Interactive Followers capsule toggle
    followBtn?.addEventListener('click', async () => {
      if (followBtn.disabled) return;
      followBtn.disabled = true;
      followBtn.setAttribute('aria-busy', 'true');
      try {
        const next = await store.toggleFollow();
        renderStats(next);
      } finally {
        followBtn.disabled = false;
        followBtn.setAttribute('aria-busy', 'false');
      }
    });

    // 4. Interactive Likes capsule toggle (with gentle heart pop)
    likeBtn?.addEventListener('click', async () => {
      if (likeBtn.disabled) return;
      likeBtn.disabled = true;
      likeBtn.setAttribute('aria-busy', 'true');
      try {
        const next = await store.toggleLike();
        renderStats(next);
        if (next.hasLiked && !isReducedMotion()) {
          likeBtn.classList.remove('is-popping');
          void likeBtn.offsetWidth;
          likeBtn.classList.add('is-popping');
        }
      } finally {
        likeBtn.disabled = false;
        likeBtn.setAttribute('aria-busy', 'false');
      }
    });

    likeBtn?.addEventListener('animationend', () => {
      likeBtn.classList.remove('is-popping');
    });
  });
})();
