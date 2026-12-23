(() => {
  'use strict';

  const curtain = document.getElementById('mn-curtain');
  const curtainLogoFrame = curtain?.querySelector('.mn-curtain__logo-frame');
  const curtainLogoImg = curtain?.querySelector('.mn-curtain__logo');
  const curtainWordmark = curtain?.querySelector('.mn-wordmark');

  const syncCurtainLogo = () => {
    if (!curtainLogoImg || !curtainLogoFrame) return;
    if (curtainLogoImg.complete) {
      if (curtainLogoImg.naturalWidth > 0) {
        curtainLogoFrame.hidden = false;
        if (curtainWordmark) curtainWordmark.hidden = true;
      } else {
        curtainLogoFrame.hidden = true;
        if (curtainWordmark) curtainWordmark.hidden = false;
      }
    }
  };
  syncCurtainLogo();
  const topProgress = document.getElementById('mn-top-progress');
  const topBar = topProgress?.querySelector('.mn-top-progress__bar');
  const netPill = document.getElementById('mn-network-pill');
  const netText = document.getElementById('mn-network-text');
  const netRetry = document.getElementById('mn-network-retry');
  const netDismiss = document.getElementById('mn-network-dismiss');

  let activeTasks = 0;
  let progressValue = 0;
  let trickleTimer = null;
  let hideBarTimer = null;
  let curtainDone = false;
  let retryHandler = null;

  const setBarScale = (val) => {
    progressValue = val;
    if (topBar) topBar.style.transform = `scaleX(${val})`;
  };

  const dismissCurtain = () => {
    if (curtainDone || !curtain) return;
    curtainDone = true;
    curtain.classList.add('is-leaving');
    window.setTimeout(() => {
      curtain.hidden = true;
      curtain.remove();
    }, 420);
  };

  const start = () => {
    activeTasks += 1;
    if (!topProgress || !topBar) return;
    window.clearTimeout(hideBarTimer);
    if (activeTasks === 1) {
      topProgress.classList.add('is-active');
      setBarScale(0.18);
      window.clearInterval(trickleTimer);
      trickleTimer = window.setInterval(() => {
        if (progressValue < 0.78) {
          setBarScale(Math.min(0.78, progressValue + (0.78 - progressValue) * 0.22));
        }
      }, 160);
    }
  };

  const done = () => {
    activeTasks = Math.max(0, activeTasks - 1);
    if (activeTasks > 0 || !topProgress || !topBar) return;
    window.clearInterval(trickleTimer);
    setBarScale(1);
    hideBarTimer = window.setTimeout(() => {
      topProgress.classList.remove('is-active');
      window.setTimeout(() => {
        if (activeTasks === 0) setBarScale(0);
      }, 220);
    }, 260);
  };

  const trackDelayed = (promise, thresholdMs = 150) => {
    let started = false;
    const timer = window.setTimeout(() => {
      started = true;
      start();
    }, thresholdMs);
    return Promise.resolve(promise).finally(() => {
      window.clearTimeout(timer);
      if (started) done();
    });
  };

  const showSlowBanner = (message, onRetry) => {
    if (!netPill || !netText) return;
    netText.textContent = message || (navigator.onLine ? 'Slow connection' : 'Offline · Showing saved view');
    if (typeof onRetry === 'function') retryHandler = onRetry;
    if (netRetry) netRetry.hidden = typeof retryHandler !== 'function';
    netPill.hidden = false;
  };

  const hideSlowBanner = () => {
    if (netPill) netPill.hidden = true;
  };

  const bindImages = (root = document) => {
    const imgs = root.querySelectorAll(
      '.hero-banner__img, .avatar-frame img, .moment-card__media img, .sheet-photo-frame img'
    );
    imgs.forEach((img) => {
      const box = img.closest('.hero-banner, .avatar-frame, .moment-card__media, .sheet-photo-frame');
      if (img.dataset.mnBound === 'true') return;
      img.dataset.mnBound = 'true';
      img.classList.add('media-blur-up');

      const finish = (ok) => {
        if (box) box.classList.remove('is-loading');
        if (ok) img.classList.add('is-loaded');
      };

      if (img.complete) {
        finish(img.naturalWidth > 0);
        return;
      }

      if (box) box.classList.add('is-loading');
      img.addEventListener('load', () => finish(img.naturalWidth > 0), { once: true });
      img.addEventListener('error', () => finish(false), { once: true });
    });
  };

  netRetry?.addEventListener('click', () => {
    if (typeof retryHandler === 'function') {
      retryHandler();
    }
  });

  netDismiss?.addEventListener('click', hideSlowBanner);

  window.addEventListener('offline', () => {
    showSlowBanner('Offline · Showing saved view', retryHandler);
  });

  window.addEventListener('online', () => {
    hideSlowBanner();
  });

  window.AppLoader = {
    start,
    done,
    trackDelayed,
    bindImages,
    showSlowBanner,
    hideSlowBanner,
    dismissCurtain,
  };

  /* Hard 2.5s safety timeout + immediate DOMContentLoaded non-blocking clear */
  window.setTimeout(dismissCurtain, 2500);

  const onReady = () => {
    bindImages(document);
    if (!navigator.onLine) {
      showSlowBanner('Offline · Showing saved view', retryHandler);
    }
    window.requestAnimationFrame(dismissCurtain);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady, { once: true });
  } else {
    onReady();
  }
})();
