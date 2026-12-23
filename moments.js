(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MAX_CAPTION_LEN = 40;

  const DESKTOP_SPEED_PX_PER_SEC = 60;
  const MOBILE_SPEED_PX_PER_SEC = 44;
  const START_DELAY_MS = 100;
  const INTERACTION_RESUME_DELAY_MS = 500;
  const DRAG_THRESHOLD_PX = 6;
  const MAX_DT_MS = 50;
  const MAX_CYCLES = 8;

  const createSvgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };

  const createFallbackCameraIcon = () => {
    const span = document.createElement('span');
    span.className = 'fallback-icon';
    span.setAttribute('aria-hidden', 'true');
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    svg.appendChild(createSvgEl('rect', { x: '3', y: '4', width: '18', height: '16', rx: '3' }));
    svg.appendChild(createSvgEl('circle', { cx: '8.5', cy: '9.5', r: '1.5' }));
    svg.appendChild(createSvgEl('path', { d: 'm21 15-5-5L5 20' }));
    span.appendChild(svg);
    return span;
  };

  const createPencilSvg = () => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.appendChild(createSvgEl('path', { d: 'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z' }));
    svg.appendChild(createSvgEl('path', { d: 'm15 5 4 4' }));
    return svg;
  };

  const createTrashSvg = () => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.appendChild(createSvgEl('path', { d: 'M3 6h18' }));
    svg.appendChild(createSvgEl('path', { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' }));
    svg.appendChild(createSvgEl('path', { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }));
    return svg;
  };

  const createPlusSvg = () => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.appendChild(createSvgEl('path', { d: 'M12 5v14' }));
    svg.appendChild(createSvgEl('path', { d: 'M5 12h14' }));
    return svg;
  };

  const createZoomSvg = () => {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.appendChild(createSvgEl('circle', { cx: '11', cy: '11', r: '7' }));
    svg.appendChild(createSvgEl('line', { x1: '21', y1: '21', x2: '16.2', y2: '16.2' }));
    return svg;
  };

  const formatMomentDate = (iso, prefix = '') => {
    if (typeof iso !== 'string' || !iso.trim()) return '';
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    try {
      const formatted = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(parsed);
      return prefix ? `${prefix} ${formatted}` : formatted;
    } catch {
      return '';
    }
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const sectionEl = document.getElementById('moments');
    const viewport = document.getElementById('moments-viewport') || sectionEl?.querySelector('.moments-viewport');
    const track = document.getElementById('moments-track') || viewport?.querySelector('.moments-track');
    const emptyEl = document.getElementById('moments-empty');

    const editToggleBtn = document.getElementById('toggle-edit-moments-btn');
    const editToggleLabel = editToggleBtn?.querySelector('.moments-edit-toggle__label');
    const editStatusEl = document.getElementById('moments-edit-status');
    const addHeaderBtn = document.getElementById('open-add-moment-btn');
    const emptyAddBtn = document.getElementById('empty-add-moment-btn');

    const modalBackdrop = document.getElementById('moment-modal-backdrop');
    const modalEl = document.getElementById('moment-modal');
    const modalTitleEl = document.getElementById('moment-modal-title');
    const modalCloseBtn = document.getElementById('close-moment-modal-btn');
    const formEl = document.getElementById('moment-form');
    const fileInput = document.getElementById('moment-file-input');
    const previewImg = document.getElementById('moment-preview-img');
    const replacePhotoBtn = document.getElementById('moment-replace-photo-btn');
    const adjustPhotoBtn = document.getElementById('moment-adjust-photo-btn');
    const choosePhotoBtn = document.getElementById('moment-choose-photo-btn');

    const MOMENT_CROP_OPTIONS = {
      title: 'Adjust Moment Photo',
      mask: 'rect',
      outputMaxWidth: 1000,
      outputQuality: 0.84,
      defaultPresetId: 'classic',
      aspectPresets: [
        { id: 'classic', label: 'Classic 4:3', ratio: 4 / 3 },
        { id: 'wide', label: 'Wide 16:9', ratio: 16 / 9 },
        { id: 'portrait', label: 'Portrait 4:5', ratio: 4 / 5 },
        { id: 'square', label: 'Square 1:1', ratio: 1 },
      ],
    };
    const fileErrorEl = document.getElementById('moment-file-error');
    const captionInput = document.getElementById('moment-caption-input');
    const captionErrorEl = document.getElementById('moment-caption-error');
    const emojiRow = document.getElementById('moment-emoji-row');
    const removeBtn = document.getElementById('moment-remove-btn');
    const cancelBtn = document.getElementById('moment-cancel-btn');
    const submitBtn = document.getElementById('moment-submit-btn');

    if (!sectionEl || !viewport || !track) return;

    const store = window.MomentsStore;
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const desktopQuery = window.matchMedia('(min-width: 768px)');

    /* Extract canonical initial seed cards from HTML so local image paths persist cleanly */
    const seedMoments = Array.from(track.querySelectorAll('.moment-card')).map((card, index) => {
      const img = card.querySelector('img');
      const pill = card.querySelector('.reaction-pill');
      const cap = card.querySelector('.moment-card__caption');
      return {
        id: card.dataset.momentId || `moment-${index + 1}`,
        imageUrl: img?.getAttribute('src') || '',
        caption: cap?.textContent?.trim() || `Moment ${index + 1}`,
        reaction: pill?.textContent?.trim() || '❤️',
        source: 'default',
        createdAt: '',
        updatedAt: '',
      };
    }).filter((item) => item.imageUrl);

    if (store && typeof store.initDefaults === 'function') {
      store.initDefaults(seedMoments);
    }

    let moments = store && typeof store.getAll === 'function'
      ? await store.getAll(seedMoments)
      : seedMoments.map((item) => ({ ...item }));

    const activeReactions = new Set();
    let isEditing = false;
    let isReducedMotion = reducedMotionQuery.matches;
    let isStarted = false;
    let isHovered = false;
    let isFocused = false;
    let isOffscreen = false;
    let isTabHidden = document.hidden;
    let isDragging = false;
    let resumeAt = 0;
    let momentumVelocity = 0;

    // v2.33.1 Edit Mode smooth scroll state (edge-hover + mouse drag + wheel; NO arrows)
    const EDIT_EDGE_ZONE_PX = 56;
    const EDIT_EDGE_MAX_SPEED_PX_SEC = 235;
    const EDIT_DRAG_THRESHOLD_PX = 5;
    let edgeScrollRafId = null;
    let edgeScrollDir = 0;
    let edgeScrollSpeed = 0;
    let edgeScrollLastTime = 0;
    let edgeScrollFloatPos = 0;
    let editDragPointerId = null;
    let editDragStartX = 0;
    let editDragStartScrollLeft = 0;
    let isEditDragging = false;
    let editSuppressClick = false;
    let editSuppressTimerId = null;

    let offset = 0;
    let loopWidth = 0;
    let baseCycleCount = 0;
    let totalCycles = 1;
    let rafId = null;
    let lastFrameTime = 0;

    let isModalOpen = false;
    let isLightboxOpen = false;
    let lightboxIndex = 0;
    let lightboxTriggerEl = null;
    let lightboxCloseTimerId = null;
    let lightboxTouchStartX = 0;
    let lightboxTouchStartY = 0;
    let lightboxTouchActive = false;

    const lightboxEl = document.getElementById('moment-lightbox');
    const lightboxCloseBtn = document.getElementById('lightbox-close-btn');
    const lightboxPrevBtn = document.getElementById('lightbox-prev-btn');
    const lightboxNextBtn = document.getElementById('lightbox-next-btn');
    const lightboxStageEl = document.getElementById('lightbox-stage');
    const lightboxImgEl = document.getElementById('lightbox-img');
    const lightboxEmojiEl = document.getElementById('lightbox-emoji');
    const lightboxCaptionEl = document.getElementById('lightbox-caption');
    const lightboxDateWrapEl = document.getElementById('lightbox-date-wrap');
    const lightboxDateEl = document.getElementById('lightbox-date');
    const lightboxDesktopCounterEl = document.getElementById('lightbox-desktop-counter');
    const lightboxCounterTextEl = document.getElementById('lightbox-counter-text');
    const lightboxMobileCounterEl = document.getElementById('lightbox-mobile-counter');

    let modalMode = 'add';
    let editingMomentId = null;
    let selectedFile = null;
    let previewObjectUrl = null;
    let selectedEmoji = '❤️';
    let isBusy = false;
    let modalCloseTimerId = null;
    let modalTriggerEl = null;
    let removeConfirmTimerId = null;
    let cardConfirmId = null;
    let cardConfirmTimerId = null;

    const showToast = (msg, duration = 2600) => {
      window.ProfileUI?.showToast?.(msg, duration);
    };

    const revokePreviewObjectUrl = () => {
      if (previewObjectUrl) {
        try {
          URL.revokeObjectURL(previewObjectUrl);
        } catch {
          // Ignore revoke issues
        }
        previewObjectUrl = null;
      }
    };

    const applyParityClass = (card, logicalIndex) => {
      const isNarrow = logicalIndex % 2 === 0;
      card.classList.toggle('moment-card--narrow', isNarrow);
      card.classList.toggle('moment-card--wide', !isNarrow);
    };

    const bindMediaFallbacks = (root) => {
      root.querySelectorAll('.has-fallback').forEach((container) => {
        const img = container.querySelector('img');
        if (!img || container.dataset.fallbackBound === 'true') return;
        container.dataset.fallbackBound = 'true';

        const markBroken = () => container.classList.add('is-broken');
        const markLoaded = () => container.classList.remove('is-broken');

        img.addEventListener('error', markBroken);
        img.addEventListener('load', () => {
          if (img.naturalWidth > 0) {
            markLoaded();
          } else {
            markBroken();
          }
        });

        if (img.complete && img.naturalWidth === 0) {
          markBroken();
        }
      });
    };

    /**
     * Builds one Moment card element using strict .textContent for user strings.
     */
    const createMomentCardElement = (moment, logicalIndex, { editable = false, clone = false } = {}) => {
      const fig = document.createElement('figure');
      fig.className = 'moment-card';
      fig.dataset.momentId = moment.id;
      applyParityClass(fig, logicalIndex);

      if (clone) {
        fig.setAttribute('aria-hidden', 'true');
        fig.dataset.momentClone = 'true';
      }

      const media = document.createElement('div');
      media.className = 'moment-card__media has-fallback';
      if (!editable && !clone) {
        media.setAttribute('role', 'button');
        media.setAttribute('tabindex', '0');
        media.setAttribute('aria-label', `View full photo: ${moment.caption}`);
      }

      const img = document.createElement('img');
      img.src = moment.imageUrl;
      img.alt = moment.caption;
      img.width = 480;
      img.height = 360;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;

      const fallback = createFallbackCameraIcon();

      if (!editable) {
        const zoomHint = document.createElement('span');
        zoomHint.className = 'moment-card__zoom-hint';
        zoomHint.setAttribute('aria-hidden', 'true');
        zoomHint.appendChild(createZoomSvg());
        media.appendChild(zoomHint);
      }

      const reactionBtn = document.createElement('button');
      reactionBtn.type = 'button';
      reactionBtn.className = 'reaction-pill';
      reactionBtn.dataset.momentId = moment.id;
      const isLiked = activeReactions.has(moment.id);
      reactionBtn.setAttribute('aria-pressed', String(isLiked));
      reactionBtn.setAttribute('aria-label', `React with ${moment.reaction} to ${moment.caption}`);
      reactionBtn.textContent = moment.reaction;
      if (clone) {
        reactionBtn.setAttribute('tabindex', '-1');
        reactionBtn.setAttribute('aria-hidden', 'true');
      }

      media.appendChild(img);
      media.appendChild(fallback);
      media.appendChild(reactionBtn);

      if (editable) {
        const editBar = document.createElement('div');
        editBar.className = 'moment-card__edit-bar';

        const editChip = document.createElement('button');
        editChip.type = 'button';
        editChip.className = 'moment-chip-btn moment-chip-btn--edit';
        editChip.dataset.action = 'edit-moment';
        editChip.dataset.momentId = moment.id;
        editChip.setAttribute('aria-label', `Edit ${moment.caption}`);
        editChip.appendChild(createPencilSvg());
        const editText = document.createElement('span');
        editText.textContent = 'Edit';
        editChip.appendChild(editText);

        const delChip = document.createElement('button');
        delChip.type = 'button';
        delChip.className = 'moment-chip-btn moment-chip-btn--delete';
        delChip.dataset.action = 'delete-moment';
        delChip.dataset.momentId = moment.id;
        const isConfirming = cardConfirmId === moment.id;
        if (isConfirming) {
          delChip.classList.add('is-confirming');
          delChip.textContent = 'Confirm?';
          delChip.setAttribute('aria-label', `Confirm removing ${moment.caption}`);
        } else {
          delChip.setAttribute('aria-label', `Remove ${moment.caption}`);
          delChip.appendChild(createTrashSvg());
        }

        editBar.appendChild(editChip);
        editBar.appendChild(delChip);
        media.appendChild(editBar);
      }

      const cap = document.createElement('figcaption');
      cap.className = 'moment-card__caption';
      cap.textContent = moment.caption;

      fig.appendChild(media);
      fig.appendChild(cap);
      return fig;
    };

    const wrapOffset = (value) => {
      if (loopWidth <= 0) return 0;
      return ((value % loopWidth) + loopWidth) % loopWidth;
    };

    const applyTransform = () => {
      if (isEditing || loopWidth <= 0) {
        track.style.transform = '';
        return;
      }
      track.style.transform = `translate3d(${-offset}px, 0, 0)`;
    };

    const measureLoopWidth = () => {
      const cards = track.querySelectorAll('.moment-card');
      if (baseCycleCount <= 0 || cards.length <= baseCycleCount) return 0;
      const firstRect = cards[0].getBoundingClientRect();
      const nextCycleRect = cards[baseCycleCount].getBoundingClientRect();
      return Math.max(0, nextCycleRect.left - firstRect.left);
    };

    const appendCycle = (templateMoments, offsetParityStart) => {
      const fragment = document.createDocumentFragment();
      templateMoments.forEach((item, idx) => {
        fragment.appendChild(
          createMomentCardElement(item, offsetParityStart + idx, { editable: false, clone: true })
        );
      });
      track.appendChild(fragment);
    };

    const ensureEnoughCycles = () => {
      if (isEditing || moments.length < 2) {
        loopWidth = 0;
        return;
      }

      const N = moments.length;
      const cycleItems = N % 2 === 1 ? [...moments, ...moments] : [...moments];

      loopWidth = measureLoopWidth();
      const viewportWidth = viewport.getBoundingClientRect().width;
      const targetWidth = Math.max(viewportWidth * 2.5, loopWidth + viewportWidth);

      while (
        loopWidth > 0 &&
        viewportWidth > 0 &&
        totalCycles * loopWidth < targetWidth &&
        totalCycles < MAX_CYCLES
      ) {
        appendCycle(cycleItems, 0);
        totalCycles += 1;
      }
      bindMediaFallbacks(track);
    };

    /**
     * Rebuilds the parity-safe 40% / 80% infinite carousel from an array of moments.
     */
    const renderCarousel = (list) => {
      track.textContent = '';
      track.classList.remove('moments-track--single');
      loopWidth = 0;
      baseCycleCount = 0;
      totalCycles = 1;

      const N = list.length;
      if (N === 0) return;

      if (N === 1) {
        track.classList.add('moments-track--single');
        track.appendChild(createMomentCardElement(list[0], 1, { editable: false, clone: false }));
        offset = 0;
        applyTransform();
        bindMediaFallbacks(track);
        return;
      }

      const fragment = document.createDocumentFragment();
      // Pass 1: original focusable items
      list.forEach((item, idx) => {
        fragment.appendChild(createMomentCardElement(item, idx, { editable: false, clone: false }));
      });

      // Odd parity (3, 5...): pair with an inverted-width clone pass so seam stays narrow -> wide
      if (N % 2 === 1) {
        list.forEach((item, idx) => {
          fragment.appendChild(createMomentCardElement(item, N + idx, { editable: false, clone: true }));
        });
        baseCycleCount = N * 2;
      } else {
        baseCycleCount = N;
      }

      // Always append at least Cycle 2 for sub-pixel loopWidth measurement
      const cycleItems = N % 2 === 1 ? [...list, ...list] : [...list];
      cycleItems.forEach((item, idx) => {
        fragment.appendChild(createMomentCardElement(item, idx, { editable: false, clone: true }));
      });
      totalCycles = 2;

      track.appendChild(fragment);
      ensureEnoughCycles();
      offset = wrapOffset(offset);
      applyTransform();
    };

    /**
     * Renders unique editable cards + dashed "+ Add" card inside horizontal scroll Edit Mode.
     */
    const renderEditTrack = (list) => {
      track.textContent = '';
      track.classList.remove('moments-track--single');
      loopWidth = 0;
      baseCycleCount = list.length;
      totalCycles = 1;
      offset = 0;
      momentumVelocity = 0;
      track.style.transform = '';

      const fragment = document.createDocumentFragment();
      list.forEach((item, idx) => {
        fragment.appendChild(createMomentCardElement(item, idx, { editable: true, clone: false }));
      });

      const addSlot = document.createElement('button');
      addSlot.type = 'button';
      addSlot.className = 'moment-add-slot';
      addSlot.dataset.action = 'add-slot';
      addSlot.setAttribute('aria-label', 'Add a new moment photo');
      addSlot.appendChild(createPlusSvg());
      const addLabel = document.createElement('span');
      addLabel.textContent = 'Add';
      addSlot.appendChild(addLabel);
      fragment.appendChild(addSlot);

      track.appendChild(fragment);
      bindMediaFallbacks(track);
    };

    const syncEditHeaderUI = () => {
      const hasMoments = moments.length > 0;
      if (!hasMoments && isEditing) {
        isEditing = false;
      }

      sectionEl.classList.toggle('is-editing', isEditing);
      if (editToggleBtn) {
        editToggleBtn.disabled = !hasMoments;
        editToggleBtn.setAttribute('aria-pressed', String(isEditing));
      }
      if (editToggleLabel) {
        editToggleLabel.textContent = isEditing ? 'Done' : 'Edit';
      }
      if (editStatusEl) {
        editStatusEl.hidden = !isEditing;
      }
    };

    const renderView = () => {
      syncEditHeaderUI();

      if (moments.length === 0) {
        viewport.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        track.textContent = '';
        loopWidth = 0;
        offset = 0;
        return;
      }

      viewport.hidden = false;
      if (emptyEl) emptyEl.hidden = true;

      if (isEditing) {
        const savedScroll = viewport.scrollLeft;
        renderEditTrack(moments);
        viewport.scrollLeft = savedScroll;
      } else {
        renderCarousel(moments);
      }
      window.AppLoader?.bindImages?.(track);
    };

    const stopEdgeScroll = () => {
      if (edgeScrollRafId !== null) {
        window.cancelAnimationFrame(edgeScrollRafId);
        edgeScrollRafId = null;
      }
      edgeScrollDir = 0;
      edgeScrollSpeed = 0;
      edgeScrollLastTime = 0;
      viewport.classList.remove('is-edge-scrolling');
    };

    const stepEdgeScroll = (now) => {
      if (
        !isEditing ||
        isReducedMotion ||
        isModalOpen ||
        isLightboxOpen ||
        isEditDragging ||
        isTabHidden ||
        edgeScrollDir === 0 ||
        edgeScrollSpeed <= 0
      ) {
        stopEdgeScroll();
        return;
      }
      const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      if (maxScroll <= 1) {
        stopEdgeScroll();
        return;
      }
      if (!edgeScrollLastTime) edgeScrollLastTime = now;
      const dt = Math.min(MAX_DT_MS, Math.max(0, now - edgeScrollLastTime));
      edgeScrollLastTime = now;

      edgeScrollFloatPos = Math.max(
        0,
        Math.min(maxScroll, edgeScrollFloatPos + (edgeScrollDir * edgeScrollSpeed * dt) / 1000)
      );
      viewport.scrollLeft = edgeScrollFloatPos;

      if ((edgeScrollDir < 0 && edgeScrollFloatPos <= 0) || (edgeScrollDir > 0 && edgeScrollFloatPos >= maxScroll)) {
        stopEdgeScroll();
        return;
      }
      edgeScrollRafId = window.requestAnimationFrame(stepEdgeScroll);
    };

    const updateEdgeScroll = (dir, speed) => {
      if (dir === 0 || speed <= 1) {
        stopEdgeScroll();
        return;
      }
      edgeScrollDir = dir;
      edgeScrollSpeed = Math.min(EDIT_EDGE_MAX_SPEED_PX_SEC, speed);
      if (edgeScrollRafId === null) {
        edgeScrollFloatPos = viewport.scrollLeft;
        edgeScrollLastTime = 0;
        viewport.classList.add('is-edge-scrolling');
        edgeScrollRafId = window.requestAnimationFrame(stepEdgeScroll);
      }
    };

    const resetEditDragState = (pointerId) => {
      if (pointerId !== null && pointerId !== undefined) {
        try {
          if (viewport.hasPointerCapture?.(pointerId)) {
            viewport.releasePointerCapture(pointerId);
          }
        } catch {
          // Optional release
        }
      }
      editDragPointerId = null;
      isEditDragging = false;
      viewport.classList.remove('is-edit-dragging');
    };

    const setEditingMode = (nextEditing) => {
      const canEdit = moments.length > 0;
      const target = canEdit ? Boolean(nextEditing) : false;
      const wasEditing = isEditing;
      stopEdgeScroll();
      resetEditDragState(editDragPointerId);
      isEditing = target;
      cardConfirmId = null;
      window.clearTimeout(cardConfirmTimerId);
      momentumVelocity = 0;
      offset = 0;
      track.style.transform = '';
      renderView();
      if (isEditing && !wasEditing) {
        viewport.scrollLeft = 0;
      } else if (!isEditing) {
        viewport.scrollLeft = 0;
      }
    };

    /* ======================================================================
       Auto-Scroll Animation Loop
       ====================================================================== */
    const canAutoScroll = (now) => (
      isStarted &&
      !isEditing &&
      !isModalOpen &&
      !isLightboxOpen &&
      !isReducedMotion &&
      !isHovered &&
      !isFocused &&
      !isOffscreen &&
      !isTabHidden &&
      !isDragging &&
      Math.abs(momentumVelocity) < 0.02 &&
      now >= resumeAt &&
      loopWidth > 0
    );

    const step = (now) => {
      if (!lastFrameTime) lastFrameTime = now;
      const dt = Math.min(MAX_DT_MS, Math.max(0, now - lastFrameTime));
      lastFrameTime = now;

      if (!isDragging && !isEditing && !isModalOpen && !isLightboxOpen) {
        if (Math.abs(momentumVelocity) >= 0.02 && !isReducedMotion && loopWidth > 0) {
          offset = wrapOffset(offset + momentumVelocity * dt);
          applyTransform();
          momentumVelocity *= Math.pow(0.92, dt / 16.67);
          if (Math.abs(momentumVelocity) < 0.02) {
            momentumVelocity = 0;
            resumeAt = Math.max(resumeAt, now + INTERACTION_RESUME_DELAY_MS);
          }
        } else if (canAutoScroll(now)) {
          const speedPxPerSec = desktopQuery.matches
            ? DESKTOP_SPEED_PX_PER_SEC
            : MOBILE_SPEED_PX_PER_SEC;
          offset = wrapOffset(offset + (speedPxPerSec * dt) / 1000);
          applyTransform();
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    /* ======================================================================
       Pointer Drag & Touch Swipe (Disabled cleanly in Edit Mode)
       ====================================================================== */
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let startOffset = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let dragVelocity = 0;
    let dragLock = null;
    let suppressClick = false;
    let suppressTimerId = null;

    const resetDragState = (pointerId) => {
      if (pointerId !== null) {
        try {
          if (viewport.hasPointerCapture(pointerId)) {
            viewport.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore capture cleanup errors
        }
      }
      activePointerId = null;
      dragLock = null;
      isDragging = false;
      viewport.classList.remove('is-dragging');
    };

    viewport.addEventListener('pointerdown', (e) => {
      if (isEditing || loopWidth <= 0) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      window.clearTimeout(suppressTimerId);
      suppressClick = false;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startOffset = offset;
      lastPointerX = e.clientX;
      lastPointerTime = performance.now();
      dragVelocity = 0;
      dragLock = null;
      momentumVelocity = 0;
    });

    viewport.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId || isEditing) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!dragLock) {
        if (Math.abs(dx) <= DRAG_THRESHOLD_PX && Math.abs(dy) <= DRAG_THRESHOLD_PX) {
          return;
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          dragLock = 'horizontal';
          isDragging = true;
          suppressClick = true;
          viewport.classList.add('is-dragging');
          try {
            viewport.setPointerCapture(e.pointerId);
          } catch {
            // Optional capture
          }
        } else {
          dragLock = 'vertical';
          activePointerId = null;
          return;
        }
      }

      if (dragLock !== 'horizontal') return;
      e.preventDefault();

      const now = performance.now();
      const dt = Math.max(4, now - lastPointerTime);
      const instantVx = -(e.clientX - lastPointerX) / dt;
      dragVelocity = dragVelocity * 0.65 + instantVx * 0.35;
      lastPointerX = e.clientX;
      lastPointerTime = now;

      offset = wrapOffset(startOffset - dx);
      applyTransform();
    });

    const handlePointerFinish = (e) => {
      if (e.pointerId !== activePointerId) return;
      const wasHorizontalDrag = dragLock === 'horizontal';
      const releaseVelocity = dragVelocity;
      const pointerId = e.pointerId;

      resetDragState(pointerId);

      if (wasHorizontalDrag) {
        const now = performance.now();
        if (!isReducedMotion && Math.abs(releaseVelocity) > 0.06) {
          momentumVelocity = Math.max(-1.5, Math.min(1.5, releaseVelocity));
        } else {
          momentumVelocity = 0;
        }
        resumeAt = now + INTERACTION_RESUME_DELAY_MS;
        suppressTimerId = window.setTimeout(() => {
          suppressClick = false;
        }, 60);
      } else {
        suppressClick = false;
      }
    };

    viewport.addEventListener('pointerup', handlePointerFinish);
    viewport.addEventListener('pointercancel', handlePointerFinish);

    /* ======================================================================
       v2.33.1 Edit Mode Scroll Interactions (NO Arrows):
       1. Native touch/trackpad swipe (overflow-x: auto + touch-action: pan-x pan-y)
       2. Desktop invisible 56px edge-hover auto-scroll (pauses over buttons)
       3. Desktop mouse click-and-drag
       4. Smart mouse wheel assist (releases to page scroll at boundaries)
       ====================================================================== */
    viewport.addEventListener('pointerdown', (e) => {
      if (!isEditing || e.pointerType !== 'mouse' || e.button !== 0) return;
      stopEdgeScroll();
      if (e.target.closest('button, a, .reaction-pill, .moment-chip-btn, .moment-add-slot')) return;
      window.clearTimeout(editSuppressTimerId);
      editSuppressClick = false;
      editDragPointerId = e.pointerId;
      editDragStartX = e.clientX;
      editDragStartScrollLeft = viewport.scrollLeft;
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!isEditing) return;

      // Desktop mouse click-and-drag
      if (editDragPointerId !== null && e.pointerId === editDragPointerId && e.pointerType === 'mouse') {
        const dx = e.clientX - editDragStartX;
        if (!isEditDragging && Math.abs(dx) > EDIT_DRAG_THRESHOLD_PX) {
          isEditDragging = true;
          editSuppressClick = true;
          viewport.classList.add('is-edit-dragging');
          try {
            viewport.setPointerCapture(e.pointerId);
          } catch {
            // Optional capture
          }
        }
        if (isEditDragging) {
          e.preventDefault();
          viewport.scrollLeft = editDragStartScrollLeft - dx;
        }
        return;
      }

      // Desktop invisible edge-hover auto-scroll (never fights touch/reduced-motion/buttons)
      if (!finePointerQuery.matches || e.pointerType !== 'mouse' || isReducedMotion || isModalOpen || isLightboxOpen) {
        stopEdgeScroll();
        return;
      }
      if (document.body.classList.contains('crop-modal-open')) {
        stopEdgeScroll();
        return;
      }
      if (viewport.scrollWidth <= viewport.clientWidth + 2) {
        stopEdgeScroll();
        return;
      }
      if (e.target.closest('button, a, .reaction-pill, .moment-chip-btn, .moment-add-slot')) {
        stopEdgeScroll();
        return;
      }

      const rect = viewport.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      if (localX >= 0 && localX < EDIT_EDGE_ZONE_PX && viewport.scrollLeft > 0) {
        const depth = (EDIT_EDGE_ZONE_PX - localX) / EDIT_EDGE_ZONE_PX;
        updateEdgeScroll(-1, depth * EDIT_EDGE_MAX_SPEED_PX_SEC);
      } else if (
        localX <= rect.width &&
        localX > rect.width - EDIT_EDGE_ZONE_PX &&
        viewport.scrollLeft < viewport.scrollWidth - viewport.clientWidth - 1
      ) {
        const depth = (localX - (rect.width - EDIT_EDGE_ZONE_PX)) / EDIT_EDGE_ZONE_PX;
        updateEdgeScroll(1, depth * EDIT_EDGE_MAX_SPEED_PX_SEC);
      } else {
        stopEdgeScroll();
      }
    });

    const handleEditPointerFinish = (e) => {
      if (editDragPointerId === null || e.pointerId !== editDragPointerId) return;
      const wasDrag = isEditDragging;
      resetEditDragState(e.pointerId);
      if (wasDrag) {
        window.clearTimeout(editSuppressTimerId);
        editSuppressTimerId = window.setTimeout(() => {
          editSuppressClick = false;
        }, 60);
      } else {
        editSuppressClick = false;
      }
    };

    viewport.addEventListener('pointerup', handleEditPointerFinish);
    viewport.addEventListener('pointercancel', handleEditPointerFinish);

    viewport.addEventListener('wheel', (e) => {
      if (!isEditing) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const maxScroll = viewport.scrollWidth - viewport.clientWidth;
      if (maxScroll <= 1) return;
      const canLeft = viewport.scrollLeft > 0;
      const canRight = viewport.scrollLeft < maxScroll - 1;
      if ((e.deltaY < 0 && canLeft) || (e.deltaY > 0 && canRight)) {
        e.preventDefault();
        stopEdgeScroll();
        viewport.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    /* ======================================================================
       Modal Lifecycle & Mutual Exclusion (Desktop Dialog / Mobile Bottom Sheet)
       ====================================================================== */
    const syncBodyScrollLock = () => {
      const anyMobileSheetOpen = Boolean(
        isLightboxOpen ||
        document.body.classList.contains('notebook-focus-open') ||
        (
          !desktopQuery.matches &&
          (
            isModalOpen ||
            document.querySelector('.add-game-dialog.is-open') ||
            document.querySelector('.song-search-dialog.is-open') ||
            document.querySelector('.add-photo-dialog.is-open') ||
            document.querySelector('.theme-picker-dialog.is-open') ||
            document.querySelector('.profile-modal.is-open') ||
            document.querySelector('.social-modal.is-open') ||
            document.querySelector('.notebook-note-modal.is-open')
          )
        )
      );
      document.body.classList.toggle('has-sheet-open', anyMobileSheetOpen);
      window.ProfileDock?.setHidden?.(anyMobileSheetOpen);
    };

    /* ======================================================================
       v2.33 Full-View Photo Lightbox (#moment-lightbox)
       ====================================================================== */
    const syncLightboxMobileClass = () => {
      if (!lightboxEl) return false;
      const w = lightboxEl.getBoundingClientRect().width
        || document.documentElement.clientWidth
        || window.innerWidth;
      const isMobile = w < 768;
      lightboxEl.classList.toggle('is-mobile-lightbox', isMobile);
      return isMobile;
    };

    const preloadLightboxAdjacent = (idx) => {
      if (moments.length <= 1 || typeof Image === 'undefined') return;
      const prev = moments[(idx - 1 + moments.length) % moments.length];
      const next = moments[(idx + 1) % moments.length];
      [prev, next].forEach((m) => {
        if (m?.imageUrl) {
          const pre = new Image();
          pre.src = m.imageUrl;
        }
      });
    };

    const renderLightboxSlide = (idx, animate = false) => {
      if (!moments.length || !lightboxEl) return;
      const safeIdx = ((idx % moments.length) + moments.length) % moments.length;
      lightboxIndex = safeIdx;
      const item = moments[safeIdx];
      const isMobile = lightboxEl.classList.contains('is-mobile-lightbox');
      const hasMultiple = moments.length > 1;
      const counterStr = `${safeIdx + 1} / ${moments.length}`;

      const apply = () => {
        if (lightboxImgEl) {
          lightboxImgEl.src = item.imageUrl;
          lightboxImgEl.alt = item.caption || 'Moment photo';
        }
        if (lightboxEmojiEl) lightboxEmojiEl.textContent = item.reaction || '❤️';
        if (lightboxCaptionEl) lightboxCaptionEl.textContent = item.caption || '';

        const dateText = formatMomentDate(item.createdAt, isMobile ? 'Added' : '');
        if (lightboxDateWrapEl && lightboxDateEl) {
          if (dateText) {
            lightboxDateEl.textContent = dateText;
            lightboxDateWrapEl.hidden = false;
          } else {
            lightboxDateEl.textContent = '';
            lightboxDateWrapEl.hidden = true;
          }
        }

        if (lightboxCounterTextEl) lightboxCounterTextEl.textContent = counterStr;
        if (lightboxDesktopCounterEl) lightboxDesktopCounterEl.hidden = !hasMultiple;
        if (lightboxMobileCounterEl) {
          lightboxMobileCounterEl.textContent = counterStr;
          lightboxMobileCounterEl.hidden = !hasMultiple;
        }
        if (lightboxPrevBtn) lightboxPrevBtn.hidden = !hasMultiple;
        if (lightboxNextBtn) lightboxNextBtn.hidden = !hasMultiple;
        preloadLightboxAdjacent(safeIdx);
      };

      if (animate && !isReducedMotion && lightboxStageEl) {
        lightboxStageEl.classList.add('is-switching');
        window.setTimeout(() => {
          apply();
          lightboxStageEl.classList.remove('is-switching');
        }, 120);
      } else {
        apply();
      }
    };

    const openLightbox = (momentId, triggerEl = null) => {
      if (!lightboxEl || isEditing || moments.length === 0) return;
      const canonicalIdx = moments.findIndex((item) => item.id === momentId);
      if (canonicalIdx === -1) return;

      window.clearTimeout(lightboxCloseTimerId);
      lightboxTriggerEl = triggerEl || document.activeElement;
      isLightboxOpen = true;
      momentumVelocity = 0;

      lightboxEl.hidden = false;
      syncLightboxMobileClass();
      renderLightboxSlide(canonicalIdx, false);
      document.body.classList.add('moment-lightbox-open');
      syncBodyScrollLock();

      void lightboxEl.offsetHeight;
      lightboxEl.classList.add('is-open');
      lightboxCloseBtn?.focus?.({ preventScroll: true });
    };

    const closeLightbox = () => {
      if (!lightboxEl || !isLightboxOpen) return;
      isLightboxOpen = false;
      lightboxEl.classList.remove('is-open');
      document.body.classList.remove('moment-lightbox-open');
      syncBodyScrollLock();

      const delay = isReducedMotion ? 0 : 240;
      window.clearTimeout(lightboxCloseTimerId);
      lightboxCloseTimerId = window.setTimeout(() => {
        if (!isLightboxOpen) {
          lightboxEl.hidden = true;
          lightboxEl.classList.remove('is-mobile-lightbox');
        }
        lightboxCloseTimerId = null;
      }, delay);

      if (lightboxTriggerEl && lightboxTriggerEl.isConnected) {
        try {
          lightboxTriggerEl.focus({ preventScroll: true });
        } catch {
          // Ignore focus restore error
        }
      }
      lightboxTriggerEl = null;
      resumeAt = performance.now() + INTERACTION_RESUME_DELAY_MS;
    };

    const stepLightbox = (delta) => {
      if (!isLightboxOpen || moments.length <= 1) return;
      renderLightboxSlide(lightboxIndex + delta, true);
    };

    lightboxCloseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeLightbox();
    });

    lightboxPrevBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLightbox(-1);
    });

    lightboxNextBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLightbox(1);
    });

    lightboxEl?.addEventListener('click', (e) => {
      if (e.target === lightboxEl) {
        closeLightbox();
      }
    });

    lightboxEl?.addEventListener('touchstart', (e) => {
      if (!isLightboxOpen || e.touches.length !== 1) return;
      lightboxTouchActive = true;
      lightboxTouchStartX = e.touches[0].clientX;
      lightboxTouchStartY = e.touches[0].clientY;
    }, { passive: true });

    lightboxEl?.addEventListener('touchend', (e) => {
      if (!lightboxTouchActive || !e.changedTouches.length) return;
      lightboxTouchActive = false;
      const dx = e.changedTouches[0].clientX - lightboxTouchStartX;
      const dy = e.changedTouches[0].clientY - lightboxTouchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    const setEmojiSelection = (emoji) => {
      selectedEmoji = emoji || '❤️';
      if (!emojiRow) return;
      const buttons = Array.from(emojiRow.querySelectorAll('.moment-emoji-btn'));
      let matched = false;
      buttons.forEach((btn) => {
        const isMatch = btn.dataset.emoji === selectedEmoji;
        if (isMatch) matched = true;
        btn.setAttribute('aria-pressed', String(isMatch));
      });
      if (!matched && buttons[0]) {
        selectedEmoji = buttons[0].dataset.emoji || '❤️';
        buttons[0].setAttribute('aria-pressed', 'true');
      }
    };

    const setModalPhotoPreview = (src) => {
      if (src) {
        if (previewImg) {
          previewImg.src = src;
          previewImg.hidden = false;
        }
        if (replacePhotoBtn) replacePhotoBtn.hidden = false;
        if (adjustPhotoBtn) adjustPhotoBtn.hidden = false;
        if (choosePhotoBtn) choosePhotoBtn.hidden = true;
      } else {
        if (previewImg) {
          previewImg.removeAttribute('src');
          previewImg.hidden = true;
        }
        if (replacePhotoBtn) replacePhotoBtn.hidden = true;
        if (adjustPhotoBtn) adjustPhotoBtn.hidden = true;
        if (choosePhotoBtn) choosePhotoBtn.hidden = false;
      }
    };

    const setModalBusy = (busy) => {
      isBusy = Boolean(busy);
      if (submitBtn) {
        submitBtn.disabled = isBusy;
        submitBtn.setAttribute('aria-busy', String(isBusy));
        submitBtn.textContent = isBusy
          ? 'Saving...'
          : (modalMode === 'edit' ? 'Save Changes' : 'Add Moment');
      }
      if (cancelBtn) cancelBtn.disabled = isBusy;
      if (removeBtn) removeBtn.disabled = isBusy;
      if (replacePhotoBtn) replacePhotoBtn.disabled = isBusy;
      if (adjustPhotoBtn) adjustPhotoBtn.disabled = isBusy;
      if (choosePhotoBtn) choosePhotoBtn.disabled = isBusy;
    };

    const clearRemoveConfirm = () => {
      window.clearTimeout(removeConfirmTimerId);
      removeConfirmTimerId = null;
      if (removeBtn) {
        removeBtn.classList.remove('is-confirming');
        removeBtn.textContent = 'Remove';
      }
    };

    const closeMomentModal = (restoreFocus = false) => {
      if (!modalEl) return;
      window.clearTimeout(modalCloseTimerId);
      clearRemoveConfirm();

      isModalOpen = false;
      addHeaderBtn?.setAttribute('aria-expanded', 'false');
      modalEl.classList.remove('is-open');
      modalBackdrop?.classList.remove('is-open');
      syncBodyScrollLock();

      const delay = isReducedMotion ? 0 : 280;
      modalCloseTimerId = window.setTimeout(() => {
        modalEl.hidden = true;
        if (modalBackdrop) modalBackdrop.hidden = true;
        revokePreviewObjectUrl();
        selectedFile = null;
        if (fileInput) fileInput.value = '';
        modalCloseTimerId = null;
      }, delay);

      if (restoreFocus && modalTriggerEl && modalTriggerEl.isConnected) {
        modalTriggerEl.focus({ preventScroll: true });
      }
    };

    const openMomentModal = ({ mode = 'add', moment = null, trigger = null } = {}) => {
      if (!modalEl) return;
      window.clearTimeout(modalCloseTimerId);
      clearRemoveConfirm();
      revokePreviewObjectUrl();

      modalMode = mode === 'edit' && moment ? 'edit' : 'add';
      editingMomentId = modalMode === 'edit' ? moment.id : null;
      selectedFile = null;
      modalTriggerEl = trigger || addHeaderBtn;

      if (fileInput) fileInput.value = '';
      if (fileErrorEl) fileErrorEl.textContent = '';
      if (captionErrorEl) captionErrorEl.textContent = '';

      if (modalTitleEl) {
        modalTitleEl.textContent = modalMode === 'edit' ? 'Edit Moment' : 'Add Moment';
      }

      if (modalMode === 'edit' && moment) {
        setModalPhotoPreview(moment.imageUrl);
        if (captionInput) captionInput.value = moment.caption || '';
        setEmojiSelection(moment.reaction || '❤️');
        if (removeBtn) removeBtn.hidden = false;
      } else {
        setModalPhotoPreview('');
        if (captionInput) captionInput.value = '';
        setEmojiSelection('❤️');
        if (removeBtn) removeBtn.hidden = true;
      }

      setModalBusy(false);
      stopEdgeScroll();

      isModalOpen = true;
      addHeaderBtn?.setAttribute('aria-expanded', String(modalMode === 'add'));

      // Close sibling popovers/sheets cleanly before opening
      window.ProfileDock?.close?.();
      document.dispatchEvent(new CustomEvent('profile:close-dock'));
      document.dispatchEvent(new CustomEvent('profile:close-games-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-song-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-photo-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-theme-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-profile-sheet'));
      document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));
      syncBodyScrollLock();

      modalEl.hidden = false;
      if (modalBackdrop) modalBackdrop.hidden = false;
      modalEl.classList.remove('is-open');
      modalBackdrop?.classList.remove('is-open');
      void modalEl.offsetHeight;
      modalEl.classList.add('is-open');
      modalBackdrop?.classList.add('is-open');

      if (modalMode === 'edit') {
        captionInput?.focus?.({ preventScroll: true });
      } else {
        choosePhotoBtn?.focus?.({ preventScroll: true });
      }
    };

    /* ======================================================================
       Header Controls, Card Overlay Actions & Delegated Reactions
       ====================================================================== */
    editToggleBtn?.addEventListener('click', () => {
      if (moments.length === 0) return;
      setEditingMode(!isEditing);
    });

    addHeaderBtn?.addEventListener('click', () => {
      openMomentModal({ mode: 'add', trigger: addHeaderBtn });
    });

    emptyAddBtn?.addEventListener('click', () => {
      openMomentModal({ mode: 'add', trigger: emptyAddBtn });
    });

    track.addEventListener('click', async (e) => {
      if (suppressClick || editSuppressClick) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const addSlot = e.target.closest('[data-action="add-slot"]');
      if (addSlot) {
        openMomentModal({ mode: 'add', trigger: addSlot });
        return;
      }

      const editBtn = e.target.closest('[data-action="edit-moment"]');
      if (editBtn) {
        const moment = moments.find((item) => item.id === editBtn.dataset.momentId);
        if (moment) {
          openMomentModal({ mode: 'edit', moment, trigger: editBtn });
        }
        return;
      }

      const delBtn = e.target.closest('[data-action="delete-moment"]');
      if (delBtn) {
        const targetId = delBtn.dataset.momentId;
        if (!targetId) return;

        if (cardConfirmId !== targetId) {
          cardConfirmId = targetId;
          window.clearTimeout(cardConfirmTimerId);
          renderView();
          cardConfirmTimerId = window.setTimeout(() => {
            if (cardConfirmId === targetId) {
              cardConfirmId = null;
              renderView();
            }
          }, 3000);
          return;
        }

        cardConfirmId = null;
        window.clearTimeout(cardConfirmTimerId);
        if (store && typeof store.remove === 'function') {
          const res = await store.remove(targetId);
          moments = res.moments;
        } else {
          moments = moments.filter((item) => item.id !== targetId);
        }
        activeReactions.delete(targetId);
        renderView();
        showToast('Moment removed');
        return;
      }

      const pill = e.target.closest('.reaction-pill');
      if (!pill) {
        const mediaEl = e.target.closest('.moment-card__media');
        if (mediaEl && !isEditing && !isDragging) {
          const cardEl = mediaEl.closest('.moment-card');
          const targetId = cardEl?.dataset.momentId;
          if (targetId) {
            const origTrigger = track.querySelector(`.moment-card:not([data-moment-clone="true"])[data-moment-id="${targetId}"] .moment-card__media`) || mediaEl;
            openLightbox(targetId, origTrigger);
          }
        }
        return;
      }

      const momentId = pill.dataset.momentId || pill.closest('.moment-card')?.dataset.momentId;
      const nextPressed = pill.getAttribute('aria-pressed') !== 'true';
      if (momentId) {
        if (nextPressed) {
          activeReactions.add(momentId);
        } else {
          activeReactions.delete(momentId);
        }
      }

      const matchingPills = momentId
        ? Array.from(track.querySelectorAll('.reaction-pill')).filter(
            (btn) => (btn.dataset.momentId || btn.closest('.moment-card')?.dataset.momentId) === momentId
          )
        : [pill];

      matchingPills.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(nextPressed));
        if (isReducedMotion) return;
        btn.classList.remove('is-bouncing');
        void btn.offsetWidth;
        btn.classList.add('is-bouncing');
      });
    });

    track.addEventListener('keydown', (e) => {
      if (isEditing || isLightboxOpen) return;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const mediaEl = e.target.closest('.moment-card__media');
      if (!mediaEl || e.target.closest('.reaction-pill')) return;
      const cardEl = mediaEl.closest('.moment-card');
      const targetId = cardEl?.dataset.momentId;
      if (!targetId) return;
      e.preventDefault();
      openLightbox(targetId, mediaEl);
    });

    track.addEventListener('animationend', (e) => {
      const pill = e.target.closest('.reaction-pill');
      if (pill) {
        pill.classList.remove('is-bouncing');
      }
    });

    /* ======================================================================
       Modal Form Inputs, Submit & Remove Handlers
       ====================================================================== */
    choosePhotoBtn?.addEventListener('click', () => {
      if (!isBusy) fileInput?.click();
    });

    replacePhotoBtn?.addEventListener('click', () => {
      if (!isBusy) fileInput?.click();
    });

    adjustPhotoBtn?.addEventListener('click', async () => {
      if (isBusy || !window.ImageCropper) return;
      const source = selectedFile || previewImg?.getAttribute('src');
      if (!source) return;
      const cropped = await window.ImageCropper.open(source, MOMENT_CROP_OPTIONS);
      if (!cropped) return;

      if (fileErrorEl) fileErrorEl.textContent = '';
      selectedFile = cropped;
      revokePreviewObjectUrl();
      previewObjectUrl = URL.createObjectURL(cropped);
      setModalPhotoPreview(previewObjectUrl);
    });

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0] || null;
      fileInput.value = '';
      if (!file) return;

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        const msg = 'Please select a JPG, PNG, or WebP image.';
        if (fileErrorEl) fileErrorEl.textContent = msg;
        showToast(msg, 3000);
        return;
      }

      const readyFile = window.ImageCropper
        ? await window.ImageCropper.open(file, MOMENT_CROP_OPTIONS)
        : file;
      if (!readyFile) return;

      if (fileErrorEl) fileErrorEl.textContent = '';
      selectedFile = readyFile;
      revokePreviewObjectUrl();
      previewObjectUrl = URL.createObjectURL(readyFile);
      setModalPhotoPreview(previewObjectUrl);
    });

    emojiRow?.addEventListener('click', (e) => {
      const btn = e.target.closest('.moment-emoji-btn');
      if (!btn || isBusy) return;
      setEmojiSelection(btn.dataset.emoji);
    });

    modalCloseBtn?.addEventListener('click', () => {
      if (!isBusy) closeMomentModal(true);
    });

    cancelBtn?.addEventListener('click', () => {
      if (!isBusy) closeMomentModal(true);
    });

    modalBackdrop?.addEventListener('click', () => {
      if (!isBusy) closeMomentModal(true);
    });

    removeBtn?.addEventListener('click', async () => {
      if (isBusy || modalMode !== 'edit' || !editingMomentId) return;

      if (!removeBtn.classList.contains('is-confirming')) {
        removeBtn.classList.add('is-confirming');
        removeBtn.textContent = 'Confirm?';
        window.clearTimeout(removeConfirmTimerId);
        removeConfirmTimerId = window.setTimeout(clearRemoveConfirm, 3000);
        return;
      }

      clearRemoveConfirm();
      const targetId = editingMomentId;
      if (store && typeof store.remove === 'function') {
        const res = await store.remove(targetId);
        moments = res.moments;
      } else {
        moments = moments.filter((item) => item.id !== targetId);
      }
      activeReactions.delete(targetId);
      closeMomentModal(true);
      renderView();
      showToast('Moment removed');
    });

    formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isBusy) return;

      if (modalMode === 'add' && !selectedFile) {
        const msg = 'Please choose a photo first.';
        if (fileErrorEl) fileErrorEl.textContent = msg;
        showToast(msg, 2800);
        choosePhotoBtn?.focus?.();
        return;
      }

      const rawCaption = (captionInput?.value || '').trim().slice(0, MAX_CAPTION_LEN);

      setModalBusy(true);
      try {
        let result;
        if (modalMode === 'edit' && editingMomentId) {
          const p = store.update(editingMomentId, {
            file: selectedFile,
            caption: rawCaption,
            reaction: selectedEmoji,
          });
          result = await (window.AppLoader ? window.AppLoader.trackDelayed(p, 150) : p);
        } else {
          const p = store.add({
            file: selectedFile,
            caption: rawCaption,
            reaction: selectedEmoji,
          });
          result = await (window.AppLoader ? window.AppLoader.trackDelayed(p, 150) : p);
        }

        moments = result.moments;
        const savedMoment = result.moment;
        const wasAddMode = modalMode === 'add';

        closeMomentModal(false);
        renderView();

        if (wasAddMode && isEditing && savedMoment) {
          const addedCard = Array.from(track.querySelectorAll('.moment-card')).find(
            (card) => card.dataset.momentId === savedMoment.id
          );
          addedCard?.scrollIntoView?.({
            behavior: isReducedMotion ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
          });
        } else if (wasAddMode && !isEditing && loopWidth > 0 && savedMoment) {
          const addedCard = Array.from(track.querySelectorAll('.moment-card')).find(
            (card) => card.dataset.momentId === savedMoment.id
          );
          if (addedCard) {
            const firstRect = track.querySelector('.moment-card')?.getBoundingClientRect();
            const addedRect = addedCard.getBoundingClientRect();
            const vpWidth = viewport.getBoundingClientRect().width;
            if (firstRect) {
              const cardLeft = addedRect.left - firstRect.left;
              offset = wrapOffset(cardLeft - vpWidth * 0.2);
              applyTransform();
            }
          }
          resumeAt = performance.now() + INTERACTION_RESUME_DELAY_MS;
        }

        if (result.warning) {
          showToast(result.warning, 3400);
        } else {
          showToast(wasAddMode ? 'Moment added!' : 'Moment updated!');
        }
      } catch (err) {
        const message = err instanceof Error && err.message
          ? err.message
          : 'Unable to save moment.';
        if (fileErrorEl) fileErrorEl.textContent = message;
        showToast(message, 3200);
      } finally {
        setModalBusy(false);
      }
    });

    /* ======================================================================
       Pause / Resume, Escape, Resize & Reduced Motion Listeners
       ====================================================================== */
    document.addEventListener('keydown', (e) => {
      if (isLightboxOpen && !document.body.classList.contains('crop-modal-open')) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepLightbox(1);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepLightbox(-1);
          return;
        }
      }
      if (e.key !== 'Escape') return;
      if (document.body.classList.contains('crop-modal-open')) return;
      if (isModalOpen) {
        if (!isBusy) closeMomentModal(true);
        return;
      }
      const higherModalOpen = Boolean(
        document.querySelector(
          '.profile-modal.is-open, .social-modal.is-open, .add-game-dialog.is-open, .notebook-note-modal.is-open'
        )
      );
      if (higherModalOpen) return;
      if (isLightboxOpen) {
        e.preventDefault();
        closeLightbox();
        return;
      }
      if (isEditing) {
        setEditingMode(false);
        editToggleBtn?.focus?.({ preventScroll: true });
      }
    });

    document.addEventListener('profile:close-moment-sheet', () => {
      if (isModalOpen && !isBusy) {
        closeMomentModal(false);
      }
    });

    viewport.addEventListener('pointerenter', () => {
      if (finePointerQuery.matches) {
        isHovered = true;
      }
    });

    viewport.addEventListener('pointerleave', () => {
      isHovered = false;
      stopEdgeScroll();
    });

    viewport.addEventListener('focusin', () => {
      isFocused = true;
    });

    viewport.addEventListener('focusout', (e) => {
      if (!e.relatedTarget || !viewport.contains(e.relatedTarget)) {
        isFocused = false;
      }
    });

    document.addEventListener('visibilitychange', () => {
      isTabHidden = document.hidden;
      if (isTabHidden) stopEdgeScroll();
      lastFrameTime = performance.now();
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isOffscreen = !entry.isIntersecting;
          });
        },
        { threshold: 0.01 }
      );
      observer.observe(viewport);
    }

    const handleReducedMotionChange = (e) => {
      isReducedMotion = e.matches;
      if (isReducedMotion) {
        momentumVelocity = 0;
        stopEdgeScroll();
      }
    };

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(handleReducedMotionChange);
    }

    const handleViewportResize = () => {
      if (isLightboxOpen) {
        syncLightboxMobileClass();
        renderLightboxSlide(lightboxIndex, false);
      }
      if (isModalOpen) {
        syncBodyScrollLock();
      }
      if (isEditing) {
        if (viewport.scrollWidth <= viewport.clientWidth + 2) {
          stopEdgeScroll();
        }
        return;
      }
      if (moments.length < 2) return;
      const prevLoopWidth = loopWidth;
      const progress = prevLoopWidth > 0 ? offset / prevLoopWidth : 0;
      ensureEnoughCycles();
      offset = loopWidth > 0 ? wrapOffset(progress * loopWidth) : 0;
      applyTransform();
    };

    desktopQuery.addEventListener?.('change', handleViewportResize);
    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(handleViewportResize);
      resizeObserver.observe(viewport);
    }

    /* ======================================================================
       Initial Render & Delayed Auto-Scroll Start (startDelay: 100ms)
       ====================================================================== */
    renderView();

    window.setTimeout(() => {
      isStarted = true;
      lastFrameTime = performance.now();
      if (!rafId) {
        rafId = window.requestAnimationFrame(step);
      }
    }, START_DELAY_MS);
  });
})();
