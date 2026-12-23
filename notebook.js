(() => {
  'use strict';

  const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SWIPE_THRESHOLD_PX = 40;
  const FLIP_DURATION_MS = 720;
  const FOCUS_ZOOM_DUR_MS = 760;
  const FOCUS_COVER_DUR_MS = 1200;
  const FOCUS_PAGE_DUR_MS = 1100;
  const FOCUS_REVERSE_STEP_MS = 260;
  const FOCUS_MAX_STAGGER_STEPS = 4;
  // Switch to 'handle' if you ever prefer "@HANDLE • DIARY" on the closed cover
  const COVER_OWNER_MODE = 'displayName';

  const formatDiaryEyebrow = (profile) => {
    if (COVER_OWNER_MODE === 'handle') {
      const h = String(profile?.handle || '').trim().replace(/^@+/, '');
      if (!h || h.toLowerCase() === 'mncard') return 'M&N DIARY';
      const clipped = h.length > 14 ? h.slice(0, 14) : h;
      return `@${clipped.toUpperCase()} • DIARY`;
    }

    const rawName = String(profile?.displayName || '').trim();
    const lowerName = rawName.toLowerCase();
    if (!rawName || lowerName === 'm&n card' || lowerName === 'm&n') {
      return 'M&N DIARY';
    }

    const firstToken = rawName.split(/[\s/|]+/).find(Boolean) || '';
    let cleanToken = firstToken.replace(/[^\p{L}\p{N}'-]+/gu, '');

    if (!/[\p{L}\p{N}]/u.test(cleanToken)) {
      const handleFallback = String(profile?.handle || '')
        .trim()
        .replace(/^@+/, '')
        .replace(/[^\p{L}\p{N}'-]+/gu, '');
      if (!handleFallback || handleFallback.toLowerCase() === 'mncard') {
        return 'M&N DIARY';
      }
      cleanToken = handleFallback;
    }

    const upper = cleanToken.toUpperCase();
    return upper.endsWith('S') ? `${upper}' DIARY` : `${upper}'S DIARY`;
  };

  const formatCoverAriaLabel = (eyebrow) => {
    if (!eyebrow || eyebrow === 'M&N DIARY') return 'Open Memory Book';
    const possessive = eyebrow.replace(/\s+DIARY$/, '');
    const nice = possessive.charAt(0).toUpperCase() + possessive.slice(1).toLowerCase();
    return `Open ${nice} Memory Book`;
  };

  const notify = (message, duration) => {
    if (window.ProfileUI && typeof window.ProfileUI.showToast === 'function') {
      window.ProfileUI.showToast(message, duration);
    }
  };

  const createSvgIcon = (paths, attrs = {}) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', attrs.strokeWidth || '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    paths.forEach(([tag, tagAttrs]) => {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(tagAttrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.appendChild(el);
    });
    return svg;
  };

  const createFallbackPhotoSvg = () =>
    createSvgIcon([
      ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '3' }],
      ['circle', { cx: '8.5', cy: '9.5', r: '1.5' }],
      ['path', { d: 'm21 15-5-5L5 20' }],
    ], { strokeWidth: '1.6' });

  const createTrashSvg = () =>
    createSvgIcon([
      ['path', { d: 'M3 6h18' }],
      ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }],
      ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }],
    ], { strokeWidth: '1.85' });

  const createEmblemSvg = () =>
    createSvgIcon([
      ['path', { d: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2Z' }],
    ], { strokeWidth: '1.7' });

  const createPencilSvg = () =>
    createSvgIcon([
      ['path', { d: 'M12 20h9' }],
      ['path', { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z' }],
    ], { strokeWidth: '1.85' });

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.NotebookStore;
    const bookEl = document.getElementById('notebook-3d');
    const stageEl = bookEl?.closest('.notebook-stage');
    const sceneEl = bookEl?.closest('.notebook-scene');
    const actionsEl = stageEl?.querySelector('.notebook-actions');
    const countEl = document.getElementById('notebook-page-count');
    const liveStatusEl = document.getElementById('notebook-live-status');
    const coverBtn = document.getElementById('notebook-toggle-cover-btn');
    const prevBtn = document.getElementById('notebook-prev-btn');
    const nextBtn = document.getElementById('notebook-next-btn');
    const openTriggers = Array.from(document.querySelectorAll('[data-open-add-photo]'));

    const focusOverlayEl = document.getElementById('notebook-focus-overlay');
    const focusCloseBtn = document.getElementById('notebook-focus-close-btn');
    const focusBookSlotEl = document.getElementById('notebook-focus-book-slot');
    const focusControlsSlotEl = document.getElementById('notebook-focus-controls-slot');

    const dialogEl = document.getElementById('add-photo-dialog');
    const backdropEl = document.getElementById('add-photo-backdrop');
    const closeDialogBtn = document.getElementById('close-add-photo-btn');
    const formEl = document.getElementById('add-photo-form');
    const fileInput = document.getElementById('notebook-file-input');
    const pickFileBtn = document.getElementById('notebook-pick-file-btn');
    const fileNameEl = document.getElementById('notebook-file-name');
    const previewWrap = document.getElementById('notebook-preview-wrap');
    const previewImg = document.getElementById('notebook-preview-img');
    const previewMetaEl = document.getElementById('notebook-preview-meta');
    const replaceBtn = document.getElementById('notebook-replace-btn');
    const adjustBtn = document.getElementById('notebook-adjust-btn');
    const fileErrorEl = document.getElementById('notebook-file-error');
    const captionInput = document.getElementById('notebook-caption-input');
    const addNoteLabelInput = document.getElementById('notebook-add-note-label');
    const addNoteTextInput = document.getElementById('notebook-add-note-text');
    const saveBtn = document.getElementById('notebook-save-btn');

    const noteBackdropEl = document.getElementById('notebook-note-backdrop');
    const noteModalEl = document.getElementById('notebook-note-modal');
    const noteModalTitleEl = document.getElementById('notebook-note-modal-title');
    const noteCloseBtn = document.getElementById('close-notebook-note-btn');
    const noteFormEl = document.getElementById('notebook-note-form');
    const noteLabelInput = document.getElementById('notebook-note-label');
    const noteTextInput = document.getElementById('notebook-note-text');
    const noteCounterEl = document.getElementById('notebook-note-counter');
    const noteClearBtn = document.getElementById('notebook-note-clear-btn');
    const noteCancelBtn = document.getElementById('notebook-note-cancel-btn');
    const noteSaveBtn = document.getElementById('notebook-note-save-btn');

    if (!store || !bookEl) return;

    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let pages = [];
    let leaves = [];
    let spread = 0;
    let isDialogOpen = false;
    let isFocusOpen = false;
    let isFocusAnimating = false;
    let animRunId = 0;
    let bookSpacerEl = null;
    let controlsSpacerEl = null;
    let focusLastEl = null;
    let isNoteModalOpen = false;
    let isSavingNote = false;
    let editingNotePageId = null;
    let editingNotePageNumber = 1;
    let noteCloseTimerId = null;
    let noteTriggerEl = null;
    let isSaving = false;
    let pendingFile = null;
    let previewObjectUrl = null;
    let closeHideTimerId = null;
    let settleTimerId = null;
    let errorHighlightTimerId = null;
    let lastOpenedTrigger = openTriggers[0] || null;
    let currentCoverEyebrow = 'M&N DIARY';

    const applyCoverEyebrow = (profile) => {
      currentCoverEyebrow = formatDiaryEyebrow(profile);
      const ariaLabel = formatCoverAriaLabel(currentCoverEyebrow);
      bookEl.querySelectorAll('[data-notebook-eyebrow]').forEach((el) => {
        el.textContent = currentCoverEyebrow;
      });
      const coverFront = bookEl.querySelector('.notebook-cover-sheet .sheet-front');
      if (coverFront) {
        coverFront.setAttribute('aria-label', ariaLabel);
      }
    };

    const formatBytes = (bytes) => {
      if (!Number.isFinite(bytes) || bytes <= 0) return '';
      if (bytes < 1024) return `${bytes} B`;
      const kb = bytes / 1024;
      if (kb < 1024) return `${Math.round(kb)} KB`;
      return `${(kb / 1024).toFixed(1)} MB`;
    };

    const isCropperOpen = () => {
      if (document.body.classList.contains('crop-modal-open')) return true;
      const cropModal = document.getElementById('crop-modal');
      return Boolean(cropModal && !cropModal.hidden && cropModal.classList.contains('is-open'));
    };

    const isEventInsideCropper = (event) => {
      const cropModal = document.getElementById('crop-modal');
      const cropBackdrop = document.getElementById('crop-modal-backdrop');
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (cropModal && (path.includes(cropModal) || cropModal.contains(event.target))) return true;
      if (cropBackdrop && (path.includes(cropBackdrop) || cropBackdrop.contains(event.target))) return true;
      return false;
    };

    const updatePageCount = () => {
      if (!countEl) return;
      const n = pages.length;
      countEl.textContent = `${n} ${n === 1 ? 'Page' : 'Pages'}`;
    };

    const revokePreview = () => {
      if (previewObjectUrl) {
        try {
          URL.revokeObjectURL(previewObjectUrl);
        } catch {
          // Ignore revoke failure
        }
        previewObjectUrl = null;
      }
      if (previewWrap) previewWrap.hidden = true;
      if (previewImg) previewImg.removeAttribute('src');
    };

    const updateControls = () => {
      const isOpen = spread > 0;
      if (coverBtn) {
        coverBtn.setAttribute('aria-pressed', String(isOpen));
        coverBtn.setAttribute('aria-label', isOpen ? 'Close notebook cover' : 'Open notebook cover');
      }
      if (prevBtn) {
        prevBtn.disabled = spread <= 0;
      }
      if (nextBtn) {
        nextBtn.disabled = spread >= pages.length;
      }
      if (liveStatusEl) {
        if (spread === 0) {
          liveStatusEl.textContent = 'Memory Book closed';
        } else {
          const activePage = pages[spread - 1];
          liveStatusEl.textContent = activePage
            ? `Page ${spread} of ${pages.length}: ${activePage.caption}`
            : `Page ${spread} of ${pages.length}`;
        }
      }
    };

    const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

    const createSheenEl = () => {
      const sheen = document.createElement('span');
      sheen.className = 'sheet-sheen';
      sheen.setAttribute('aria-hidden', 'true');
      return sheen;
    };

    const triggerLeafSheen = (leaf, direction = 'fwd') => {
      if (!leaf || reducedMotionQuery.matches) return;
      leaf.classList.remove('is-sheening-fwd', 'is-sheening-rev');
      void leaf.offsetWidth;
      leaf.classList.add(direction === 'rev' ? 'is-sheening-rev' : 'is-sheening-fwd');
      const dur = leaf.classList.contains('notebook-cover-sheet') ? FOCUS_COVER_DUR_MS : FOCUS_PAGE_DUR_MS;
      window.setTimeout(() => {
        leaf.classList.remove('is-sheening-fwd', 'is-sheening-rev');
      }, dur + 40);
    };

    const applySpreadState = (targetSpread, { animate = true } = {}) => {
      const clamped = Math.max(0, Math.min(pages.length, targetSpread));
      const prevSpread = spread;
      spread = clamped;

      bookEl.classList.toggle('is-closed', spread === 0);
      bookEl.classList.toggle('is-open', spread > 0);

      const totalLeaves = leaves.length;
      const minCross = Math.min(prevSpread, spread);
      const maxCross = Math.max(prevSpread, spread);
      const isForward = spread > prevSpread;
      const shouldAnimateTurn = animate && !reducedMotionQuery.matches && prevSpread !== spread;

      if (settleTimerId !== null) {
        window.clearTimeout(settleTimerId);
        settleTimerId = null;
      }

      leaves.forEach((leaf, i) => {
        const isFlipped = i < spread;
        const isCrossing = shouldAnimateTurn && i >= minCross && i < maxCross;
        const stackIdx = isFlipped
          ? Math.min(3, (spread - 1) - i)
          : Math.min(3, i - spread);

        leaf.style.setProperty('--stack-index', String(Math.max(0, stackIdx)));
        leaf.classList.toggle('is-flipped', isFlipped);

        if (isCrossing) {
          leaf.style.zIndex = String(isForward ? 50 + i : 50 + (totalLeaves - i));
          if (isFocusOpen || isFocusAnimating) {
            triggerLeafSheen(leaf, isForward ? 'fwd' : 'rev');
          }
        } else {
          leaf.style.zIndex = String(isFlipped ? i + 1 : totalLeaves - i);
        }
      });

      if (shouldAnimateTurn) {
        const turnDur = (isFocusOpen || isFocusAnimating) ? FOCUS_COVER_DUR_MS : FLIP_DURATION_MS;
        settleTimerId = window.setTimeout(() => {
          leaves.forEach((leaf, i) => {
            const isFlipped = i < spread;
            leaf.style.zIndex = String(isFlipped ? i + 1 : totalLeaves - i);
          });
          settleTimerId = null;
        }, turnDur);
      }

      updateControls();
    };

    const goToSpread = (nextSpread, options) => {
      if (reducedMotionQuery.matches && nextSpread !== spread) {
        bookEl.classList.add('is-crossfading');
        applySpreadState(nextSpread, { animate: false });
        window.requestAnimationFrame(() => {
          window.setTimeout(() => bookEl.classList.remove('is-crossfading'), 60);
        });
        return;
      }
      applySpreadState(nextSpread, options);
    };

    const populateLeftNotePage = (backEl, targetPage, targetPageNumber) => {
      backEl.textContent = '';
      if (!targetPage) {
        delete backEl.dataset.notePageId;
        const blank = document.createElement('div');
        blank.className = 'sheet-endpaper';
        backEl.appendChild(blank);
        return;
      }

      backEl.dataset.notePageId = targetPage.id;
      const pageNumStr = String(targetPageNumber).padStart(2, '0');
      const paper = document.createElement('div');
      paper.className = 'sheet-endpaper';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'notebook-note-edit-btn';
      editBtn.setAttribute('data-role', 'notebook-controls');
      editBtn.setAttribute('aria-label', `Edit diary note for page ${pageNumStr}`);
      editBtn.title = `Edit note for page ${pageNumStr}`;
      editBtn.appendChild(createPencilSvg());

      const stopAll = (event) => {
        event.preventDefault();
        event.stopPropagation();
      };
      editBtn.addEventListener('pointerdown', stopAll);
      editBtn.addEventListener('pointerup', stopAll);
      editBtn.addEventListener('click', (event) => {
        stopAll(event);
        openNoteModal(targetPage.id, targetPageNumber, editBtn);
      });

      const content = document.createElement('div');
      content.className = 'notebook-note-content';

      const labelText = typeof targetPage.noteLabel === 'string' ? targetPage.noteLabel.trim() : '';
      const bodyText = typeof targetPage.noteText === 'string' ? targetPage.noteText : '';

      if (labelText) {
        const stamp = document.createElement('span');
        stamp.className = 'sheet-endpaper-stamp';
        stamp.textContent = labelText;
        content.appendChild(stamp);
      }

      if (bodyText) {
        const noteP = document.createElement('p');
        noteP.className = 'sheet-memo-note';
        noteP.textContent = bodyText;
        content.appendChild(noteP);
      }

      paper.appendChild(editBtn);
      paper.appendChild(content);
      backEl.appendChild(paper);
    };

    const updateNotePageDom = (updatedPage) => {
      if (!updatedPage) return;
      const idx = pages.findIndex((item) => item.id === updatedPage.id);
      if (idx === -1) return;
      pages[idx] = updatedPage;
      const backEl = bookEl.querySelector(`.sheet-back[data-note-page-id="${updatedPage.id}"]`);
      if (backEl) {
        populateLeftNotePage(backEl, updatedPage, idx + 1);
      }
    };

    const buildCoverLeaf = () => {
      const leaf = document.createElement('div');
      leaf.className = 'notebook-sheet notebook-cover-sheet';

      const front = document.createElement('div');
      front.className = 'sheet-front';
      front.setAttribute('role', 'button');
      front.setAttribute('tabindex', '0');
      front.setAttribute('aria-label', formatCoverAriaLabel(currentCoverEyebrow));

      const topRow = document.createElement('div');
      topRow.className = 'cover-top-row';
      const emblem = document.createElement('span');
      emblem.className = 'cover-emblem';
      emblem.appendChild(createEmblemSvg());
      topRow.appendChild(emblem);

      const titleBlock = document.createElement('div');
      titleBlock.className = 'cover-title-block';
      const kicker = document.createElement('span');
      kicker.className = 'cover-kicker notebook-cover__eyebrow';
      kicker.setAttribute('data-notebook-eyebrow', '');
      kicker.textContent = currentCoverEyebrow;
      const title = document.createElement('span');
      title.className = 'cover-title';
      title.textContent = 'Memory Book';
      titleBlock.appendChild(kicker);
      titleBlock.appendChild(title);

      front.appendChild(topRow);
      front.appendChild(titleBlock);
      front.appendChild(createSheenEl());

      front.addEventListener('click', () => {
        if (justSwiped) return;
        if (!isFocusOpen && focusOverlayEl) {
          openFocusMode(1);
        } else {
          goToSpread(1);
        }
      });

      front.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          if (!isFocusOpen && focusOverlayEl) {
            openFocusMode(1);
          } else {
            goToSpread(1);
          }
        }
      });

      const back = document.createElement('div');
      back.className = 'sheet-back';
      back.setAttribute('role', 'button');
      back.setAttribute('tabindex', '-1');
      back.setAttribute('aria-label', 'Previous page or close Memory Book');

      // Leaf 0's left page faces Photo pages[0] (Page 01)
      populateLeftNotePage(back, pages[0] || null, 1);
      back.appendChild(createSheenEl());

      back.addEventListener('click', () => {
        if (justSwiped) return;
        if (isFocusOpen) {
          closeFocusMode();
        } else {
          goToSpread(0);
        }
      });

      leaf.appendChild(front);
      leaf.appendChild(back);
      return leaf;
    };

    const buildPageLeaf = (page, pageIndex) => {
      const pageNumber = pageIndex + 1;
      const leaf = document.createElement('div');
      leaf.className = 'notebook-sheet';
      leaf.dataset.pageId = page.id;

      /* Front Face (Right-hand Photo Page at spread === pageNumber) */
      const front = document.createElement('div');
      front.className = 'sheet-front';

      const layout = document.createElement('div');
      layout.className = 'sheet-photo-layout';

      const photoFrame = document.createElement('div');
      photoFrame.className = 'sheet-photo-frame has-fallback';

      const img = document.createElement('img');
      img.src = page.imageUrl;
      img.alt = page.caption;
      img.loading = pageIndex === 0 ? 'eager' : 'lazy';
      img.draggable = false;
      img.addEventListener('error', () => photoFrame.classList.add('is-broken'));
      img.addEventListener('load', () => {
        if (img.naturalWidth > 0) photoFrame.classList.remove('is-broken');
        else photoFrame.classList.add('is-broken');
      });

      const fallbackIcon = document.createElement('span');
      fallbackIcon.className = 'fallback-icon';
      fallbackIcon.appendChild(createFallbackPhotoSvg());

      photoFrame.appendChild(img);
      photoFrame.appendChild(fallbackIcon);

      if (page.source !== 'default') {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'sheet-delete-btn';
        delBtn.setAttribute('aria-label', `Remove ${page.caption}`);
        delBtn.appendChild(createTrashSvg());

        delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          pages = await store.deletePage(page.id);
          const nextSpread = Math.min(spread, pages.length);
          renderBook(nextSpread, { animate: false });
          notify('Photo removed from Memory Book');
        });

        photoFrame.appendChild(delBtn);
      }

      const footer = document.createElement('div');
      footer.className = 'sheet-photo-footer';

      const captionEl = document.createElement('span');
      captionEl.className = 'sheet-photo-caption';
      captionEl.textContent = page.caption;

      const numEl = document.createElement('span');
      numEl.className = 'sheet-page-num';
      numEl.textContent = String(pageNumber).padStart(2, '0');

      footer.appendChild(captionEl);
      footer.appendChild(numEl);

      layout.appendChild(photoFrame);
      layout.appendChild(footer);
      front.appendChild(layout);
      front.appendChild(createSheenEl());

      front.addEventListener('click', () => {
        if (justSwiped) return;
        if (pageNumber < pages.length) {
          goToSpread(pageNumber + 1);
        }
      });

      /* Back Face (Left-hand ruled diary page facing the NEXT photo pages[pageIndex + 1]) */
      const back = document.createElement('div');
      back.className = 'sheet-back';
      back.setAttribute('role', 'button');
      back.setAttribute('tabindex', '-1');
      back.setAttribute('aria-label', 'Previous page or close Memory Book');

      const facingPage = pages[pageIndex + 1] || null;
      populateLeftNotePage(back, facingPage, pageIndex + 2);
      back.appendChild(createSheenEl());

      back.addEventListener('click', () => {
        if (justSwiped) return;
        goToSpread(pageNumber);
      });

      leaf.appendChild(front);
      leaf.appendChild(back);
      return leaf;
    };

    const renderBook = (targetSpread = spread, options = { animate: false }) => {
      bookEl.textContent = '';
      leaves = [
        buildCoverLeaf(),
        ...pages.map((page, idx) => buildPageLeaf(page, idx)),
      ];
      leaves.forEach((leaf) => bookEl.appendChild(leaf));
      window.AppLoader?.bindImages?.(bookEl);
      updatePageCount();
      applySpreadState(targetSpread, options);
    };

    /* ----------------------------------------------------------------------
       Pointer / Touch Swipe Gesture & Keyboard Navigation
       ---------------------------------------------------------------------- */
    let pointerActive = false;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let justSwiped = false;
    let swipeResetTimerId = null;

    bookEl.addEventListener('pointerdown', (event) => {
      if (event.target.closest('.sheet-delete-btn, .notebook-note-edit-btn')) return;
      pointerActive = true;
      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
    });

    bookEl.addEventListener('pointerup', (event) => {
      if (!pointerActive) return;
      pointerActive = false;
      const dx = event.clientX - pointerStartX;
      const dy = event.clientY - pointerStartY;
      if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
        justSwiped = true;
        window.clearTimeout(swipeResetTimerId);
        swipeResetTimerId = window.setTimeout(() => {
          justSwiped = false;
        }, 80);

        if (dx < 0) {
          goToSpread(spread + 1);
        } else {
          goToSpread(spread - 1);
        }
      }
    });

    bookEl.addEventListener('pointercancel', () => {
      pointerActive = false;
    });

    /* ----------------------------------------------------------------------
       v2.31 Focus Mode: Single-Node FLIP Zoom, Option 1 Open & Reverse Close
       ---------------------------------------------------------------------- */
    const syncFocusMobileClass = () => {
      if (!focusOverlayEl) return false;
      const w = focusOverlayEl.getBoundingClientRect().width
        || document.documentElement.clientWidth
        || window.innerWidth;
      const isMobileFocus = w < 768;
      focusOverlayEl.classList.toggle('is-mobile-focus', isMobileFocus);
      return isMobileFocus;
    };

    const removeSpacers = () => {
      if (bookSpacerEl && bookSpacerEl.parentNode) {
        bookSpacerEl.parentNode.removeChild(bookSpacerEl);
      }
      if (controlsSpacerEl && controlsSpacerEl.parentNode) {
        controlsSpacerEl.parentNode.removeChild(controlsSpacerEl);
      }
      bookSpacerEl = null;
      controlsSpacerEl = null;
    };

    const restoreFocusNodesToCard = () => {
      if (focusBookSlotEl) {
        focusBookSlotEl.style.transition = '';
        focusBookSlotEl.style.transform = '';
        focusBookSlotEl.classList.remove('is-tilted-open', 'is-tilted-close');
      }
      leaves.forEach((leaf) => leaf.classList.remove('is-sheening-fwd', 'is-sheening-rev'));

      if (sceneEl && bookEl.parentNode !== sceneEl) {
        sceneEl.insertBefore(bookEl, bookSpacerEl && bookSpacerEl.parentNode === sceneEl ? bookSpacerEl : null);
      }
      if (stageEl && actionsEl && actionsEl.parentNode !== stageEl) {
        stageEl.insertBefore(actionsEl, controlsSpacerEl && controlsSpacerEl.parentNode === stageEl ? controlsSpacerEl : null);
      }
      removeSpacers();
    };

    const openFocusMode = async (targetSpread = 1) => {
      if (!focusOverlayEl || !focusBookSlotEl || !sceneEl) {
        goToSpread(targetSpread);
        return;
      }
      if (isFocusAnimating) return;
      if (isFocusOpen) {
        goToSpread(targetSpread, { animate: true });
        return;
      }

      animRunId += 1;
      const runId = animRunId;
      isFocusAnimating = true;
      focusLastEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      // Measure resting Row 2 closed cover geometry BEFORE moving live DOM node
      const startRect = bookEl.getBoundingClientRect();
      const actionsRect = actionsEl ? actionsEl.getBoundingClientRect() : null;

      // Insert invisible fixed-size spacers so Row 2 Bento card never collapses behind blur
      bookSpacerEl = document.createElement('div');
      bookSpacerEl.className = 'notebook-spacer';
      bookSpacerEl.style.width = `${Math.round(startRect.width)}px`;
      bookSpacerEl.style.height = `${Math.round(startRect.height)}px`;
      sceneEl.insertBefore(bookSpacerEl, bookEl);

      if (stageEl && actionsEl && actionsRect) {
        controlsSpacerEl = document.createElement('div');
        controlsSpacerEl.className = 'notebook-spacer';
        controlsSpacerEl.style.width = `${Math.round(actionsRect.width)}px`;
        controlsSpacerEl.style.height = `${Math.round(actionsRect.height)}px`;
        stageEl.insertBefore(controlsSpacerEl, actionsEl);
      }

      // Mount live nodes into centered overlay slot (zero duplicate IDs or listeners)
      focusOverlayEl.hidden = false;
      syncFocusMobileClass();
      focusBookSlotEl.appendChild(bookEl);
      if (focusControlsSlotEl && actionsEl) {
        focusControlsSlotEl.appendChild(actionsEl);
      }
      applySpreadState(0, { animate: false });

      document.body.classList.add('notebook-focus-open');
      window.ProfileDock?.setHidden?.(true);

      // Reduced-motion path: calm instant fade without 3D tilt or slow-mo delays
      if (reducedMotionQuery.matches) {
        isFocusOpen = true;
        focusOverlayEl.classList.add('is-visible');
        applySpreadState(targetSpread, { animate: false });
        isFocusAnimating = false;
        focusCloseBtn?.focus({ preventScroll: true });
        return;
      }

      // Compute exact FLIP delta from Row 2 slot to viewport center
      const endRect = bookEl.getBoundingClientRect();
      const dx = (startRect.left + startRect.width / 2) - (endRect.left + endRect.width / 2);
      const dy = (startRect.top + startRect.height / 2) - (endRect.top + endRect.height / 2);
      const sx = endRect.width > 0 ? startRect.width / endRect.width : 1;
      const sy = endRect.height > 0 ? startRect.height / endRect.height : 1;

      focusBookSlotEl.style.transition = 'none';
      focusBookSlotEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      void focusBookSlotEl.offsetHeight;

      // Glide to center with subtle 3D presentation tilt + blurred backdrop fade-in
      focusBookSlotEl.style.transition = '';
      focusBookSlotEl.style.transform = '';
      focusBookSlotEl.classList.add('is-tilted-open');
      focusOverlayEl.classList.add('is-visible');

      // Option 1: Slow-mo direct unfold to Page 01 (no cascade through later pages!)
      await sleep(220);
      if (runId !== animRunId) return;
      applySpreadState(targetSpread, { animate: true });

      // Smoothly level flat facing viewer during final portion of cover unfold
      await sleep(580);
      if (runId !== animRunId) return;
      focusBookSlotEl.classList.remove('is-tilted-open');

      await sleep(680);
      if (runId !== animRunId) return;
      isFocusOpen = true;
      isFocusAnimating = false;
      focusCloseBtn?.focus({ preventScroll: true });
    };

    const closeFocusMode = async () => {
      if (!focusOverlayEl || (!isFocusOpen && !isFocusAnimating) || (isFocusAnimating && isFocusOpen)) return;
      if (!isFocusOpen) return;

      animRunId += 1;
      const runId = animRunId;
      isFocusAnimating = true;

      if (reducedMotionQuery.matches) {
        applySpreadState(0, { animate: false });
        focusOverlayEl.classList.remove('is-visible');
        await sleep(160);
        if (runId !== animRunId) return;
        restoreFocusNodesToCard();
        focusOverlayEl.hidden = true;
        focusOverlayEl.classList.remove('is-mobile-focus');
        document.body.classList.remove('notebook-focus-open');
        isFocusOpen = false;
        isFocusAnimating = false;
        syncBodyScrollLock();
        focusLastEl?.focus?.({ preventScroll: true });
        focusLastEl = null;
        return;
      }

      // Gently re-enter subtle 3D perspective for Reverse Close Flip
      focusBookSlotEl?.classList.add('is-tilted-close');

      // Reverse flip open pages descending back toward Page 01 (cap stagger at 4 steps)
      if (spread > 1) {
        if (spread > 1 + FOCUS_MAX_STAGGER_STEPS) {
          applySpreadState(1 + FOCUS_MAX_STAGGER_STEPS, { animate: false });
        }
        while (spread > 1) {
          if (runId !== animRunId) return;
          applySpreadState(spread - 1, { animate: true });
          await sleep(FOCUS_REVERSE_STEP_MS);
        }
        await sleep(Math.max(0, FOCUS_PAGE_DUR_MS - FOCUS_REVERSE_STEP_MS - 180));
        if (runId !== animRunId) return;
      }

      // Slow-mo fold front cover shut
      if (spread > 0) {
        applySpreadState(0, { animate: true });
        await sleep(FOCUS_COVER_DUR_MS - 180);
        if (runId !== animRunId) return;
      }

      // FLIP return glide back into Row 2 slot while unblurring/fading overlay
      const targetRect = bookSpacerEl ? bookSpacerEl.getBoundingClientRect() : null;
      const curRect = bookEl.getBoundingClientRect();
      focusBookSlotEl?.classList.remove('is-tilted-close');

      if (targetRect && focusBookSlotEl && curRect.width > 0 && curRect.height > 0) {
        const dx = (targetRect.left + targetRect.width / 2) - (curRect.left + curRect.width / 2);
        const dy = (targetRect.top + targetRect.height / 2) - (curRect.top + curRect.height / 2);
        const sx = targetRect.width / curRect.width;
        const sy = targetRect.height / curRect.height;
        focusBookSlotEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      }

      focusOverlayEl.classList.remove('is-visible');
      await sleep(FOCUS_ZOOM_DUR_MS);
      if (runId !== animRunId) return;

      restoreFocusNodesToCard();
      focusOverlayEl.hidden = true;
      focusOverlayEl.classList.remove('is-mobile-focus');
      document.body.classList.remove('notebook-focus-open');
      isFocusOpen = false;
      isFocusAnimating = false;
      syncBodyScrollLock();

      if (focusLastEl && focusLastEl.isConnected) {
        try {
          focusLastEl.focus({ preventScroll: true });
        } catch {
          // Ignore focus restore failure
        }
      }
      focusLastEl = null;
    };

    focusCloseBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      closeFocusMode();
    });

    focusOverlayEl?.addEventListener('click', (event) => {
      if (event.target === focusOverlayEl) {
        closeFocusMode();
      }
    });

    bookEl.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (isFocusOpen) goToSpread(spread + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (isFocusOpen) {
          if (spread <= 1) closeFocusMode();
          else goToSpread(spread - 1);
        }
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!isFocusOpen) openFocusMode(1);
        else closeFocusMode();
      }
    });

    coverBtn?.addEventListener('click', () => {
      if (!isFocusOpen) {
        openFocusMode(1);
      } else {
        closeFocusMode();
      }
    });

    prevBtn?.addEventListener('click', () => {
      if (!isFocusOpen) return;
      if (spread <= 1) closeFocusMode();
      else goToSpread(spread - 1);
    });

    nextBtn?.addEventListener('click', () => {
      if (!isFocusOpen) {
        openFocusMode(1);
      } else {
        goToSpread(spread + 1);
      }
    });

    /* ----------------------------------------------------------------------
       Add Photo Popover / Mobile Bottom Sheet Lifecycle
       ---------------------------------------------------------------------- */
    const syncDialogModalAttr = () => {
      dialogEl?.setAttribute('aria-modal', desktopQuery.matches ? 'false' : 'true');
    };

    const syncBodyScrollLock = () => {
      const anyMobileSheetOpen = Boolean(
        isFocusOpen ||
        (
          !desktopQuery.matches &&
          (
            isDialogOpen ||
            isNoteModalOpen ||
            document.querySelector('.add-game-dialog.is-open') ||
            document.querySelector('.song-search-dialog.is-open') ||
            document.querySelector('.theme-picker-dialog.is-open') ||
            document.querySelector('.moment-modal.is-open') ||
            document.querySelector('.profile-modal.is-open') ||
            document.querySelector('.social-modal.is-open') ||
            document.querySelector('.notebook-note-modal.is-open')
          )
        )
      );
      document.body.classList.toggle('has-sheet-open', anyMobileSheetOpen);
      window.ProfileDock?.setHidden?.(anyMobileSheetOpen);
    };

    const syncNoteModalMobileClass = () => {
      if (!noteModalEl) return false;
      const bWidth = noteBackdropEl ? noteBackdropEl.getBoundingClientRect().width : 0;
      const mWidth = noteModalEl.getBoundingClientRect().width;
      const hostWidth = bWidth || mWidth || document.documentElement.clientWidth || window.innerWidth;
      const isMobileSheet = hostWidth < 768;
      noteModalEl.classList.toggle('is-mobile-sheet', isMobileSheet);
      noteBackdropEl?.classList.toggle('is-mobile-sheet', isMobileSheet);
      return isMobileSheet;
    };

    const updateNoteCounter = () => {
      if (!noteCounterEl || !noteTextInput) return;
      noteCounterEl.textContent = `${noteTextInput.value.length} / 220`;
    };

    const setNoteSaving = (busy) => {
      isSavingNote = Boolean(busy);
      if (noteSaveBtn) {
        noteSaveBtn.disabled = isSavingNote;
        noteSaveBtn.setAttribute('aria-busy', String(isSavingNote));
        noteSaveBtn.textContent = isSavingNote ? 'Saving...' : 'Save Note';
      }
      if (noteCancelBtn) noteCancelBtn.disabled = isSavingNote;
      if (noteClearBtn) noteClearBtn.disabled = isSavingNote;
      if (noteCloseBtn) noteCloseBtn.disabled = isSavingNote;
    };

    const closeNoteModal = (restoreFocus = true) => {
      if (!noteModalEl || !isNoteModalOpen || isSavingNote) return;
      isNoteModalOpen = false;
      noteModalEl.classList.remove('is-open');
      noteBackdropEl?.classList.remove('is-open');
      syncBodyScrollLock();

      window.clearTimeout(noteCloseTimerId);
      const delay = reducedMotionQuery.matches ? 0 : 240;
      noteCloseTimerId = window.setTimeout(() => {
        if (!isNoteModalOpen) {
          noteModalEl.hidden = true;
          noteModalEl.classList.remove('is-mobile-sheet');
          if (noteBackdropEl) {
            noteBackdropEl.hidden = true;
            noteBackdropEl.classList.remove('is-mobile-sheet');
          }
        }
        noteCloseTimerId = null;
      }, delay);

      if (restoreFocus && noteTriggerEl && noteTriggerEl.isConnected) {
        try {
          noteTriggerEl.focus({ preventScroll: true });
        } catch {
          // Ignore focus restore error
        }
      }
      noteTriggerEl = null;
    };

    const openNoteModal = (pageId, pageNumber, triggerEl) => {
      if (!noteModalEl || isSavingNote) return;
      const page = pages.find((item) => item.id === pageId);
      if (!page) return;

      window.clearTimeout(noteCloseTimerId);
      editingNotePageId = page.id;
      editingNotePageNumber = pageNumber;
      noteTriggerEl = triggerEl || null;

      if (noteModalTitleEl) {
        noteModalTitleEl.textContent = `Edit Diary Note • Page ${String(pageNumber).padStart(2, '0')}`;
      }
      if (noteLabelInput) noteLabelInput.value = page.noteLabel || '';
      if (noteTextInput) noteTextInput.value = page.noteText || '';
      updateNoteCounter();
      setNoteSaving(false);

      noteModalEl.hidden = false;
      if (noteBackdropEl) noteBackdropEl.hidden = false;
      const isMobileHost = syncNoteModalMobileClass();
      isNoteModalOpen = true;
      document.body.classList.toggle('has-sheet-open', isMobileHost || !desktopQuery.matches);
      window.ProfileDock?.setHidden?.(isMobileHost || !desktopQuery.matches);
      void noteModalEl.offsetHeight;
      noteModalEl.classList.add('is-open');
      noteBackdropEl?.classList.add('is-open');

      window.setTimeout(() => {
        if (isNoteModalOpen) noteTextInput?.focus({ preventScroll: true });
      }, reducedMotionQuery.matches ? 0 : 80);
    };

    noteModalEl?.addEventListener('click', (event) => {
      event.stopPropagation();
    });

    noteBackdropEl?.addEventListener('click', (event) => {
      if (event.target === noteBackdropEl && !isSavingNote) {
        closeNoteModal(false);
      }
    });

    noteCloseBtn?.addEventListener('click', () => closeNoteModal(true));
    noteCancelBtn?.addEventListener('click', () => closeNoteModal(true));
    noteClearBtn?.addEventListener('click', () => {
      if (isSavingNote) return;
      if (noteLabelInput) noteLabelInput.value = '';
      if (noteTextInput) noteTextInput.value = '';
      updateNoteCounter();
      noteTextInput?.focus({ preventScroll: true });
    });
    noteTextInput?.addEventListener('input', updateNoteCounter);

    noteFormEl?.addEventListener('submit', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isSavingNote || !editingNotePageId) return;

      setNoteSaving(true);
      try {
        const updatedPage = await store.updatePageNote(editingNotePageId, {
          noteLabel: noteLabelInput?.value || '',
          noteText: noteTextInput?.value || '',
        });
        if (updatedPage) {
          updateNotePageDom(updatedPage);
        }
        setNoteSaving(false);
        closeNoteModal(true);
        notify('Diary note saved');
      } catch (err) {
        console.error('[MemoryBook]', err);
        setNoteSaving(false);
        notify("Couldn't save diary note — please try again", 3000);
      }
    });

    const clearErrorHighlight = () => {
      if (errorHighlightTimerId !== null) {
        window.clearTimeout(errorHighlightTimerId);
        errorHighlightTimerId = null;
      }
      pickFileBtn?.classList.remove('is-error-highlight');
    };

    const setFileError = (msg) => {
      if (fileErrorEl) fileErrorEl.textContent = msg || '';
    };

    const syncSaveButtonState = () => {
      if (!saveBtn) return;
      if (isSaving) {
        saveBtn.disabled = true;
        saveBtn.setAttribute('aria-busy', 'true');
        saveBtn.setAttribute('aria-disabled', 'true');
        saveBtn.classList.remove('is-empty-disabled');
        saveBtn.textContent = 'Saving...';
      } else if (!pendingFile) {
        saveBtn.disabled = false;
        saveBtn.setAttribute('aria-busy', 'false');
        saveBtn.setAttribute('aria-disabled', 'true');
        saveBtn.classList.add('is-empty-disabled');
        saveBtn.textContent = '+ Add to Notebook';
      } else {
        saveBtn.disabled = false;
        saveBtn.setAttribute('aria-busy', 'false');
        saveBtn.setAttribute('aria-disabled', 'false');
        saveBtn.classList.remove('is-empty-disabled');
        saveBtn.textContent = '+ Add to Notebook';
      }
    };

    const triggerEmptyPhotoValidation = () => {
      setFileError('Please select a photo first');
      clearErrorHighlight();
      if (pickFileBtn) {
        pickFileBtn.hidden = false;
        pickFileBtn.classList.add('is-error-highlight');
        pickFileBtn.focus();
        errorHighlightTimerId = window.setTimeout(() => {
          pickFileBtn.classList.remove('is-error-highlight');
          errorHighlightTimerId = null;
        }, 2000);
      }
    };

    const applyPendingFile = (file) => {
      pendingFile = file;
      setFileError('');
      clearErrorHighlight();

      const sizeLabel = formatBytes(file.size);
      const label = sizeLabel ? `${file.name} • ${sizeLabel}` : file.name;
      if (fileNameEl) fileNameEl.textContent = file.name;
      if (previewMetaEl) previewMetaEl.textContent = label;

      revokePreview();
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && previewImg && previewWrap) {
        previewObjectUrl = URL.createObjectURL(file);
        previewImg.src = previewObjectUrl;
        previewWrap.hidden = false;
        if (pickFileBtn) pickFileBtn.hidden = true;
      } else if (pickFileBtn) {
        pickFileBtn.hidden = false;
      }

      syncSaveButtonState();
    };

    const resetForm = () => {
      pendingFile = null;
      revokePreview();
      if (fileInput) fileInput.value = '';
      if (fileNameEl) fileNameEl.textContent = 'Select an image...';
      if (previewMetaEl) previewMetaEl.textContent = '';
      if (pickFileBtn) pickFileBtn.hidden = false;
      if (captionInput) captionInput.value = '';
      if (addNoteLabelInput) addNoteLabelInput.value = '';
      if (addNoteTextInput) addNoteTextInput.value = '';
      setFileError('');
      clearErrorHighlight();
      syncSaveButtonState();
    };

    const setDialogOpen = (open, restoreFocus = false) => {
      if (!dialogEl) return;
      if (!open && isSaving) return;

      if (closeHideTimerId !== null) {
        window.clearTimeout(closeHideTimerId);
        closeHideTimerId = null;
      }

      isDialogOpen = Boolean(open);
      openTriggers.forEach((btn) => btn.setAttribute('aria-expanded', String(isDialogOpen)));
      syncDialogModalAttr();

      if (isDialogOpen) {
        window.ProfileDock?.close?.();
        document.dispatchEvent(new CustomEvent('profile:close-dock'));
        document.dispatchEvent(new CustomEvent('profile:close-games-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-song-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-theme-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-moment-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
        document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));
        syncBodyScrollLock();
        syncSaveButtonState();

        dialogEl.hidden = false;
        if (backdropEl) backdropEl.hidden = false;
        dialogEl.classList.remove('is-open');
        backdropEl?.classList.remove('is-open');
        void dialogEl.offsetHeight;
        dialogEl.classList.add('is-open');
        backdropEl?.classList.add('is-open');

        const focusTarget = pendingFile && replaceBtn ? replaceBtn : pickFileBtn;
        try {
          focusTarget?.focus({ preventScroll: true });
        } catch {
          focusTarget?.focus();
        }
      } else {
        syncBodyScrollLock();
        dialogEl.classList.remove('is-open');
        backdropEl?.classList.remove('is-open');
        setFileError('');
        clearErrorHighlight();

        if (desktopQuery.matches || reducedMotionQuery.matches) {
          dialogEl.hidden = true;
          if (backdropEl) backdropEl.hidden = true;
        } else {
          closeHideTimerId = window.setTimeout(() => {
            if (!isDialogOpen) {
              dialogEl.hidden = true;
              if (backdropEl) backdropEl.hidden = true;
            }
            closeHideTimerId = null;
          }, 310);
        }

        if (restoreFocus && lastOpenedTrigger) {
          lastOpenedTrigger.focus();
        }
      }
    };

    // Stop clicks inside the modal panel from bubbling to scrim or document close listeners
    dialogEl?.addEventListener('click', (event) => {
      event.stopPropagation();
    });

    openTriggers.forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        lastOpenedTrigger = btn;
        setDialogOpen(!isDialogOpen, false);
      });
    });

    closeDialogBtn?.addEventListener('click', () => {
      if (!isSaving) setDialogOpen(false, true);
    });

    backdropEl?.addEventListener('click', (event) => {
      if (event.target === backdropEl && !isCropperOpen() && !isSaving) {
        setDialogOpen(false, false);
      }
    });

    document.addEventListener('click', (event) => {
      if (!isDialogOpen || !dialogEl || isSaving || isCropperOpen()) return;
      if (isEventInsideCropper(event)) return;
      if (isFocusOpen && focusOverlayEl && event.target === focusOverlayEl) {
        setDialogOpen(false, false);
        return;
      }
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      const insideDialog = path.includes(dialogEl) || dialogEl.contains(event.target);
      const insideTrigger = openTriggers.some((btn) => path.includes(btn) || btn.contains(event.target));
      if (!insideDialog && !insideTrigger) {
        setDialogOpen(false, false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isNoteModalOpen && !isCropperOpen() && !isSavingNote) {
        event.preventDefault();
        closeNoteModal(true);
        return;
      }
      if (event.key === 'Escape' && isDialogOpen && !isCropperOpen() && !isSaving) {
        event.preventDefault();
        setDialogOpen(false, true);
        return;
      }
      if (event.key === 'Escape' && isFocusOpen && !isCropperOpen() && !isNoteModalOpen && !isDialogOpen && !document.body.classList.contains('moment-lightbox-open')) {
        event.preventDefault();
        closeFocusMode();
        return;
      }
      if (isFocusOpen && !isCropperOpen() && !isNoteModalOpen && !isDialogOpen && !event.target.closest?.('input, textarea')) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          goToSpread(spread + 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          if (spread <= 1) closeFocusMode();
          else goToSpread(spread - 1);
        }
      }
    });

    document.addEventListener('profile:close-photo-sheet', () => {
      if (isDialogOpen && !isSaving && !isCropperOpen()) setDialogOpen(false, false);
    });

    const handleViewportChange = () => {
      if (isFocusOpen || isFocusAnimating) {
        syncFocusMobileClass();
      }
      if (isNoteModalOpen) {
        syncNoteModalMobileClass();
      }
      if (isDialogOpen) {
        syncDialogModalAttr();
        syncBodyScrollLock();
        dialogEl?.classList.add('is-open');
        backdropEl?.classList.add('is-open');
      } else {
        syncBodyScrollLock();
      }
    };

    desktopQuery.addEventListener?.('change', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);

    pickFileBtn?.addEventListener('click', () => {
      if (!isSaving) fileInput?.click();
    });

    replaceBtn?.addEventListener('click', () => {
      if (!isSaving) fileInput?.click();
    });

    const NOTEBOOK_CROP_OPTIONS = {
      title: 'Adjust Notebook Photo',
      mask: 'rect',
      outputMaxWidth: 900,
      outputQuality: 0.84,
      defaultPresetId: 'page',
      aspectPresets: [
        { id: 'page', label: 'Page 3:4', ratio: 3 / 4 },
        { id: 'portrait', label: 'Portrait 4:5', ratio: 4 / 5 },
        { id: 'square', label: 'Square 1:1', ratio: 1 },
        { id: 'classic', label: 'Classic 4:3', ratio: 4 / 3 },
      ],
    };

    adjustBtn?.addEventListener('click', async () => {
      if (isSaving || !pendingFile || !window.ImageCropper) return;
      const cropped = await window.ImageCropper.open(pendingFile, NOTEBOOK_CROP_OPTIONS);
      if (!cropped) return;
      applyPendingFile(cropped);
    });

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;

      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        const msg = 'Unsupported file type. Choose a JPG, PNG, or WebP photo.';
        setFileError(msg);
        notify(msg, 3000);
        if (!pendingFile && pickFileBtn) {
          pickFileBtn.classList.add('is-error-highlight');
          window.clearTimeout(errorHighlightTimerId);
          errorHighlightTimerId = window.setTimeout(() => {
            pickFileBtn.classList.remove('is-error-highlight');
            errorHighlightTimerId = null;
          }, 2000);
        }
        return;
      }

      const readyFile = window.ImageCropper
        ? await window.ImageCropper.open(file, NOTEBOOK_CROP_OPTIONS)
        : file;
      if (!readyFile) return;

      applyPendingFile(readyFile);
    });

    const handleSave = async () => {
      if (isSaving) return;
      if (!pendingFile) {
        triggerEmptyPhotoValidation();
        return;
      }

      isSaving = true;
      syncSaveButtonState();

      try {
        const addPromise = store.addPage(
          pendingFile,
          captionInput?.value || '',
          {
            noteLabel: addNoteLabelInput?.value || '',
            noteText: addNoteTextInput?.value || '',
          }
        );
        const result = await (window.AppLoader
          ? window.AppLoader.trackDelayed(addPromise, 150)
          : addPromise);
        pages = result.pages;
        isSaving = false;
        resetForm();
        setDialogOpen(false, false);

        const targetSpread = pages.length;
        if (isFocusOpen) {
          renderBook(spread, { animate: false });
          window.requestAnimationFrame(() => {
            goToSpread(targetSpread, { animate: true });
          });
        } else {
          renderBook(0, { animate: false });
          window.requestAnimationFrame(() => {
            openFocusMode(targetSpread);
          });
        }

        if (result.persisted) {
          notify('Photo added to Memory Book');
        } else {
          notify(result.warning || 'Photo previewing for this session only', 3200);
        }
      } catch (err) {
        console.error('[MemoryBook]', err);
        const msg = "Couldn't add photo — please try again";
        setFileError(msg);
        notify(msg, 3200);
      } finally {
        isSaving = false;
        syncSaveButtonState();
      }
    };

    saveBtn?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      handleSave();
    });

    formEl?.addEventListener('submit', (event) => {
      event.preventDefault();
      event.stopPropagation();
      handleSave();
    });

    syncSaveButtonState();

    /* Subscribe to live profile changes (Edit Profile & future Supabase ?u=slug switches) */
    window.addEventListener('mn:profile-updated', (event) => {
      applyCoverEyebrow(event.detail);
    });

    /* Boot: Read active profile eyebrow + Default / Saved Notebook Pages */
    if (window.ProfileStore && typeof window.ProfileStore.get === 'function') {
      try {
        const initialProfile = await window.ProfileStore.get();
        applyCoverEyebrow(initialProfile);
      } catch {
        // Keep safe default "M&N DIARY" eyebrow
      }
    }
    pages = await store.getPages();
    renderBook(0, { animate: false });
  });
})();
