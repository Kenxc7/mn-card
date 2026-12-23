(() => {
  'use strict';

  const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3;
  const SNAP_ZERO_DEG = 1.0;

  const notify = (message, duration = 2800) => {
    if (window.ProfileUI && typeof window.ProfileUI.showToast === 'function') {
      window.ProfileUI.showToast(message, duration);
      return;
    }
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(window.__cropperToastTimer);
    window.__cropperToastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, duration);
  };

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

  const formatAngle = (deg) => {
    const rounded = Math.round(deg * 2) / 2;
    if (rounded === 0) return '0°';
    return `${rounded > 0 ? '+' : ''}${rounded}°`;
  };

  const isRemoteCrossOrigin = (src) => {
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) return false;
    try {
      const parsed = new URL(src, window.location.href);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      return parsed.origin !== window.location.origin;
    } catch {
      return false;
    }
  };

  const readFileAsDataUrl = (blob) =>
    new Promise((resolve) => {
      if (typeof FileReader !== 'function') {
        resolve({ srcUrl: URL.createObjectURL(blob), createdObjectUrl: null, usedObjectUrl: true });
        return;
      }
      try {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
            resolve({ srcUrl: reader.result, createdObjectUrl: null, usedObjectUrl: false });
          } else {
            const objUrl = URL.createObjectURL(blob);
            resolve({ srcUrl: objUrl, createdObjectUrl: objUrl, usedObjectUrl: true });
          }
        };
        reader.onerror = () => {
          try {
            const objUrl = URL.createObjectURL(blob);
            resolve({ srcUrl: objUrl, createdObjectUrl: objUrl, usedObjectUrl: true });
          } catch (err) {
            resolve({ srcUrl: '', createdObjectUrl: null, usedObjectUrl: false, error: err });
          }
        };
        reader.readAsDataURL(blob);
      } catch {
        try {
          const objUrl = URL.createObjectURL(blob);
          resolve({ srcUrl: objUrl, createdObjectUrl: objUrl, usedObjectUrl: true });
        } catch (err) {
          resolve({ srcUrl: '', createdObjectUrl: null, usedObjectUrl: false, error: err });
        }
      }
    });

  const loadHtmlImage = (src) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      const remote = isRemoteCrossOrigin(src);
      if (remote) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve(img);
        } else {
          const err = new Error('Image has zero dimensions');
          err.isRemote = remote;
          reject(err);
        }
      };
      img.onerror = (event) => {
        const err = new Error(remote ? 'Unable to load remote image (CORS or network error)' : 'Unable to load local image');
        err.isRemote = remote;
        err.event = event;
        reject(err);
      };
      img.src = src;
    });

  const testCanvasReadable = (img) => {
    try {
      const probe = document.createElement('canvas');
      probe.width = 2;
      probe.height = 2;
      const pctx = probe.getContext('2d');
      pctx.drawImage(img, 0, 0, 2, 2);
      probe.toDataURL('image/jpeg', 0.5);
      return { ok: true, securityError: false, error: null };
    } catch (err) {
      return {
        ok: false,
        securityError: err?.name === 'SecurityError',
        error: err,
      };
    }
  };

  const isReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let domReady = false;
  let modalBackdrop;
  let modalEl;
  let titleEl;
  let closeBtn;
  let stageEl;
  let canvas;
  let ctx;
  let presetsWrapEl;
  let presetsEl;
  let hintEl;
  let stageResizeObserver = null;
  let zoomSlider;
  let zoomValueEl;
  let angleSlider;
  let angleValueEl;
  let rotLeftBtn;
  let rotRightBtn;
  let flipBtn;
  let resetBtn;
  let cancelBtn;
  let applyBtn;

  const session = {
    open: false,
    openToken: 0,
    busy: false,
    resolve: null,
    img: null,
    objectUrl: null,
    options: null,
    lastFocusEl: null,
    closeTimerId: null,
    rafId: null,
    isInteracting: false,
    // Transform state
    ratio: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotate90: 0,
    straighten: 0,
    flipX: false,
    // Stage & crop geometry (CSS px)
    stageW: 0,
    stageH: 0,
    cropW: 1,
    cropH: 1,
    // Gesture tracking
    pointers: new Map(),
    dragLastX: 0,
    dragLastY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    lastTapTime: 0,
  };

  const getTheta = () => ((session.rotate90 + session.straighten) * Math.PI) / 180;

  const computeCoverMetrics = () => {
    const img = session.img;
    if (!img) return { theta: 0, needW: 1, needH: 1, minCoverScale: 1, totalScale: 1 };
    const theta = getTheta();
    const absCos = Math.abs(Math.cos(theta));
    const absSin = Math.abs(Math.sin(theta));
    const needW = session.cropW * absCos + session.cropH * absSin;
    const needH = session.cropW * absSin + session.cropH * absCos;
    const minCoverScale = Math.max(needW / img.naturalWidth, needH / img.naturalHeight);
    const totalScale = minCoverScale * session.zoom;
    return { theta, needW, needH, minCoverScale, totalScale };
  };

  /**
   * Exact rotated pan clamping: rotates (panX, panY) by -theta into image-local
   * space, clamps against scaled image bounds minus rotated crop box extent,
   * and rotates back by +theta. Zero blank triangles at any rotation/angle!
   */
  const clampPan = () => {
    const img = session.img;
    if (!img) return;
    const { theta, needW, needH, totalScale } = computeCoverMetrics();
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    const localX = session.panX * cos + session.panY * sin;
    const localY = -session.panX * sin + session.panY * cos;

    const maxLocalX = Math.max(0, (img.naturalWidth * totalScale - needW) / 2);
    const maxLocalY = Math.max(0, (img.naturalHeight * totalScale - needH) / 2);

    const clampedX = clamp(localX, -maxLocalX, maxLocalX);
    const clampedY = clamp(localY, -maxLocalY, maxLocalY);

    session.panX = clampedX * cos - clampedY * sin;
    session.panY = clampedX * sin + clampedY * cos;
  };

  const syncMobileSheetClass = () => {
    if (!modalEl) return false;
    const backdropWidth = modalBackdrop ? modalBackdrop.getBoundingClientRect().width : 0;
    const modalWidth = modalEl.getBoundingClientRect().width;
    const hostWidth = backdropWidth || modalWidth || document.documentElement.clientWidth || window.innerWidth;
    const isMobileSheet = hostWidth < 768;
    modalEl.classList.toggle('is-mobile-sheet', isMobileSheet);
    modalBackdrop?.classList.toggle('is-mobile-sheet', isMobileSheet);
    return isMobileSheet;
  };

  const measureStage = () => {
    if (!stageEl || !canvas) return;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const stageW = Math.max(120, Math.floor(rect.width));
    const stageH = Math.max(120, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    session.stageW = stageW;
    session.stageH = stageH;
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = stageW < 360 ? 20 : 28;
    const padY = 24;
    const availW = Math.max(80, stageW - padX * 2);
    const availH = Math.max(80, stageH - padY * 2);
    const ratio = session.ratio || 1;

    if (availW / availH > ratio) {
      session.cropH = availH;
      session.cropW = availH * ratio;
    } else {
      session.cropW = availW;
      session.cropH = availW / ratio;
    }

    clampPan();
  };

  const drawFrame = () => {
    if (!ctx || !session.img || !session.stageW || !session.stageH) return;
    const w = session.stageW;
    const h = session.stageH;
    const cx = w / 2;
    const cy = h / 2;
    const cropW = session.cropW;
    const cropH = session.cropH;
    const cropLeft = cx - cropW / 2;
    const cropTop = cy - cropH / 2;
    const isCircle = session.options?.mask === 'circle';

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 0, w, h);

    // Draw image transformed around crop center
    const { theta, totalScale } = computeCoverMetrics();
    const drawW = session.img.naturalWidth * totalScale;
    const drawH = session.img.naturalHeight * totalScale;

    ctx.save();
    ctx.translate(cx + session.panX, cy + session.panY);
    ctx.rotate(theta);
    ctx.scale(session.flipX ? -1 : 1, 1);
    ctx.drawImage(session.img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Non-destructive dimmed scrim outside crop mask (evenodd)
    ctx.save();
    ctx.fillStyle = 'rgba(10, 10, 14, 0.58)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    if (isCircle) {
      const r = Math.min(cropW, cropH) / 2;
      ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    } else {
      ctx.rect(cropLeft, cropTop, cropW, cropH);
    }
    ctx.fill('evenodd');
    ctx.restore();

    // Delicate rule-of-thirds grid (brightens gently while dragging/adjusting)
    ctx.save();
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cropW, cropH) / 2, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.strokeStyle = session.isInteracting
      ? 'rgba(255, 255, 255, 0.42)'
      : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 2; i += 1) {
      const gx = cropLeft + (cropW * i) / 3;
      const gy = cropTop + (cropH * i) / 3;
      ctx.moveTo(gx, cropTop);
      ctx.lineTo(gx, cropTop + cropH);
      ctx.moveTo(cropLeft, gy);
      ctx.lineTo(cropLeft + cropW, gy);
    }
    ctx.stroke();
    ctx.restore();

    // Crisp hairline crop border + L-shaped corner brackets (brighten while dragging)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cropW, cropH) / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(cropLeft, cropTop, cropW, cropH);
      const bLen = Math.min(18, Math.floor(Math.min(cropW, cropH) * 0.22));
      ctx.strokeStyle = session.isInteracting ? '#FFFFFF' : 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'square';
      ctx.beginPath();
      // Top-left
      ctx.moveTo(cropLeft, cropTop + bLen); ctx.lineTo(cropLeft, cropTop); ctx.lineTo(cropLeft + bLen, cropTop);
      // Top-right
      ctx.moveTo(cropLeft + cropW - bLen, cropTop); ctx.lineTo(cropLeft + cropW, cropTop); ctx.lineTo(cropLeft + cropW, cropTop + bLen);
      // Bottom-left
      ctx.moveTo(cropLeft, cropTop + cropH - bLen); ctx.lineTo(cropLeft, cropTop + cropH); ctx.lineTo(cropLeft + bLen, cropTop + cropH);
      // Bottom-right
      ctx.moveTo(cropLeft + cropW - bLen, cropTop + cropH); ctx.lineTo(cropLeft + cropW, cropTop + cropH); ctx.lineTo(cropLeft + cropW, cropTop + cropH - bLen);
      ctx.stroke();
    }
    ctx.restore();
  };

  const scheduleDraw = () => {
    if (session.rafId !== null) return;
    session.rafId = window.requestAnimationFrame(() => {
      session.rafId = null;
      drawFrame();
    });
  };

  const syncControlReadouts = () => {
    if (zoomSlider) {
      zoomSlider.value = String(session.zoom);
      const zPct = ((session.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100;
      zoomSlider.style.setProperty('--range-pct', `${zPct.toFixed(1)}%`);
    }
    if (zoomValueEl) zoomValueEl.textContent = `${session.zoom.toFixed(1)}x`;
    if (angleSlider) {
      angleSlider.value = String(session.straighten);
      const aPct = ((session.straighten + 45) / 90) * 100;
      angleSlider.style.setProperty('--range-pct', `${aPct.toFixed(1)}%`);
    }
    if (angleValueEl) angleValueEl.textContent = formatAngle(session.straighten);
    if (flipBtn) flipBtn.setAttribute('aria-pressed', String(session.flipX));
  };

  const dismissHint = () => {
    hintEl?.classList.add('is-dismissed');
  };

  const setBusy = (busy) => {
    session.busy = Boolean(busy);
    if (applyBtn) {
      applyBtn.disabled = session.busy;
      applyBtn.setAttribute('aria-busy', String(session.busy));
      applyBtn.textContent = session.busy ? 'Applying...' : 'Apply Crop';
    }
    if (cancelBtn) cancelBtn.disabled = session.busy;
    if (closeBtn) closeBtn.disabled = session.busy;
  };

  const resetTransforms = () => {
    session.zoom = 1;
    session.panX = 0;
    session.panY = 0;
    session.rotate90 = 0;
    session.straighten = 0;
    session.flipX = false;
    clampPan();
    syncControlReadouts();
    scheduleDraw();
  };

  const renderPresets = (presets, activeId) => {
    if (!presetsEl) return;
    presetsEl.textContent = '';

    if (!Array.isArray(presets) || presets.length <= 1) {
      presetsEl.hidden = true;
      if (presetsWrapEl) presetsWrapEl.hidden = true;
      return;
    }

    presetsEl.hidden = false;
    if (presetsWrapEl) presetsWrapEl.hidden = false;
    presets.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'crop-preset-btn';
      btn.textContent = preset.label;
      const isActive = preset.id === activeId;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
      btn.addEventListener('click', () => {
        session.ratio = preset.ratio;
        presetsEl.querySelectorAll('.crop-preset-btn').forEach((other) => {
          const active = other === btn;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-pressed', String(active));
        });
        measureStage();
        scheduleDraw();
      });
      presetsEl.appendChild(btn);
    });
  };

  const finishAndClose = (resultFile) => {
    if (!session.open) return;
    const resolver = session.resolve;
    session.openToken += 1;
    session.open = false;
    session.resolve = null;
    session.pointers.clear();
    session.isInteracting = false;
    stageEl?.classList.remove('is-dragging');
    setBusy(false);

    if (session.rafId !== null) {
      window.cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }

    const wasMobileSheet = modalEl.classList.contains('is-mobile-sheet');
    modalEl.classList.remove('is-open');
    modalBackdrop?.classList.remove('is-open');
    document.body.classList.remove('crop-modal-open');
    if (stageResizeObserver) {
      stageResizeObserver.disconnect();
    }
    window.clearTimeout(session.closeTimerId);

    const delay = isReducedMotion() ? 0 : 250;
    session.closeTimerId = window.setTimeout(() => {
      modalEl.hidden = true;
      modalEl.classList.remove('is-mobile-sheet');
      if (modalBackdrop) {
        modalBackdrop.hidden = true;
        modalBackdrop.classList.remove('is-mobile-sheet');
      }
      if (session.objectUrl) {
        URL.revokeObjectURL(session.objectUrl);
        session.objectUrl = null;
      }
      session.img = null;
      session.closeTimerId = null;
    }, delay);

    if (session.lastFocusEl && session.lastFocusEl.isConnected) {
      try {
        session.lastFocusEl.focus({ preventScroll: true });
      } catch {
        // Ignore focus restoration errors
      }
    }
    session.lastFocusEl = null;

    // Restore mobile dock ONLY if zero parent modals/sheets remain open
    const isMobileHost = wasMobileSheet || window.matchMedia('(max-width: 767px)').matches;
    const anyParentSheetOpen = Boolean(
      isMobileHost &&
      document.querySelector(
        '.add-game-dialog.is-open, .song-search-dialog.is-open, .add-photo-dialog.is-open, .theme-picker-dialog.is-open, .moment-modal.is-open, .profile-modal.is-open, .social-modal.is-open'
      )
    );
    document.body.classList.toggle('has-sheet-open', anyParentSheetOpen);
    window.ProfileDock?.setHidden?.(anyParentSheetOpen);

    if (typeof resolver === 'function') resolver(resultFile || null);
  };

  const exportCroppedFile = async () => {
    const img = session.img;
    if (!img || !session.options) return null;

    const outputMaxWidth = Math.max(64, Number(session.options.outputMaxWidth) || 1200);
    const outputQuality = clamp(Number(session.options.outputQuality) || 0.85, 0.5, 0.95);
    const maxNaturalSide = Math.max(img.naturalWidth, img.naturalHeight);
    const outW = Math.min(outputMaxWidth, Math.max(1, Math.round(maxNaturalSide)));
    const outH = Math.max(1, Math.round(outW / session.ratio));

    const offscreen = document.createElement('canvas');
    offscreen.width = outW;
    offscreen.height = outH;
    const octx = offscreen.getContext('2d');

    // Fill white first so transparent PNGs convert cleanly to JPEG without black fill
    octx.fillStyle = '#FFFFFF';
    octx.fillRect(0, 0, outW, outH);

    const { theta, totalScale } = computeCoverMetrics();
    const outRatio = outW / session.cropW;
    const drawW = img.naturalWidth * totalScale * outRatio;
    const drawH = img.naturalHeight * totalScale * outRatio;

    octx.save();
    octx.translate(outW / 2 + session.panX * outRatio, outH / 2 + session.panY * outRatio);
    octx.rotate(theta);
    octx.scale(session.flipX ? -1 : 1, 1);
    octx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    octx.restore();

    return new Promise((resolve, reject) => {
      try {
        offscreen.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Could not generate cropped image.'));
              return;
            }
            resolve(
              new File([blob], `cropped-${Date.now()}.jpg`, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              })
            );
          },
          'image/jpeg',
          outputQuality
        );
      } catch (err) {
        reject(err);
      }
    });
  };

  const ensureDom = () => {
    if (domReady) return true;
    modalBackdrop = document.getElementById('crop-modal-backdrop');
    modalEl = document.getElementById('crop-modal');
    titleEl = document.getElementById('crop-modal-title');
    closeBtn = document.getElementById('crop-close-btn');
    stageEl = document.getElementById('crop-stage');
    canvas = document.getElementById('crop-canvas');
    hintEl = document.getElementById('crop-hint');
    presetsWrapEl = document.getElementById('crop-presets-wrap');
    presetsEl = document.getElementById('crop-presets');
    zoomSlider = document.getElementById('crop-zoom-slider');
    zoomValueEl = document.getElementById('crop-zoom-value');
    angleSlider = document.getElementById('crop-angle-slider');
    angleValueEl = document.getElementById('crop-angle-value');
    rotLeftBtn = document.getElementById('crop-rot-left-btn');
    rotRightBtn = document.getElementById('crop-rot-right-btn');
    flipBtn = document.getElementById('crop-flip-btn');
    resetBtn = document.getElementById('crop-reset-btn');
    cancelBtn = document.getElementById('crop-cancel-btn');
    applyBtn = document.getElementById('crop-apply-btn');

    if (!modalEl || !stageEl || !canvas) return false;

    ctx = canvas.getContext('2d');
    if (typeof ResizeObserver === 'function') {
      stageResizeObserver = new ResizeObserver(() => {
        if (!session.open) return;
        syncMobileSheetClass();
        measureStage();
        scheduleDraw();
      });
    }
    domReady = true;

    // Capture-phase Escape handler: closes ONLY #crop-modal, keeping parent modals intact!
    document.addEventListener(
      'keydown',
      (e) => {
        if (!session.open) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          e.stopPropagation();
          if (!session.busy) finishAndClose(null);
        }
      },
      { capture: true }
    );

    // Prevent clicks inside #crop-modal (e.g. Apply Crop / Cancel) from bubbling to underlying popover outside-click handlers
    modalEl.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    closeBtn?.addEventListener('click', () => {
      if (!session.busy) finishAndClose(null);
    });
    cancelBtn?.addEventListener('click', () => {
      if (!session.busy) finishAndClose(null);
    });
    modalBackdrop?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!session.busy) finishAndClose(null);
    });

    zoomSlider?.addEventListener('input', () => {
      dismissHint();
      session.zoom = clamp(Number(zoomSlider.value) || 1, MIN_ZOOM, MAX_ZOOM);
      clampPan();
      syncControlReadouts();
      scheduleDraw();
    });

    angleSlider?.addEventListener('input', () => {
      dismissHint();
      let val = Number(angleSlider.value) || 0;
      if (Math.abs(val) <= SNAP_ZERO_DEG) val = 0;
      session.straighten = clamp(val, -45, 45);
      clampPan();
      syncControlReadouts();
      scheduleDraw();
    });

    rotLeftBtn?.addEventListener('click', () => {
      session.rotate90 = (session.rotate90 + 270) % 360;
      clampPan();
      scheduleDraw();
    });

    rotRightBtn?.addEventListener('click', () => {
      session.rotate90 = (session.rotate90 + 90) % 360;
      clampPan();
      scheduleDraw();
    });

    flipBtn?.addEventListener('click', () => {
      session.flipX = !session.flipX;
      syncControlReadouts();
      scheduleDraw();
    });

    resetBtn?.addEventListener('click', resetTransforms);

    applyBtn?.addEventListener('click', async () => {
      if (session.busy) return;
      setBusy(true);
      try {
        const file = await exportCroppedFile();
        finishAndClose(file);
      } catch (err) {
        if (err?.name === 'SecurityError') {
          notify('Choose a local photo to crop or adjust');
        } else {
          console.warn('[ImageCropper]', err);
          notify("Couldn't crop that image — please try again");
        }
        finishAndClose(null);
      }
    });

    // Pointer drag & two-finger pinch zoom inside .crop-stage
    const getPinchDistance = () => {
      const pts = Array.from(session.pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    stageEl.addEventListener('pointerdown', (e) => {
      if (session.busy) return;
      dismissHint();
      try {
        stageEl.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }
      session.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      session.isInteracting = true;
      stageEl.classList.add('is-dragging');

      if (session.pointers.size === 1) {
        session.dragLastX = e.clientX;
        session.dragLastY = e.clientY;
        const now = Date.now();
        if (now - session.lastTapTime < 280) {
          session.zoom = session.zoom > 1.2 ? 1 : 1.6;
          clampPan();
          syncControlReadouts();
          session.lastTapTime = 0;
        } else {
          session.lastTapTime = now;
        }
      } else if (session.pointers.size === 2) {
        session.pinchStartDist = getPinchDistance();
        session.pinchStartZoom = session.zoom;
      }
      scheduleDraw();
    });

    stageEl.addEventListener('pointermove', (e) => {
      if (!session.pointers.has(e.pointerId)) return;
      session.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (session.pointers.size === 1) {
        const dx = e.clientX - session.dragLastX;
        const dy = e.clientY - session.dragLastY;
        session.dragLastX = e.clientX;
        session.dragLastY = e.clientY;
        session.panX += dx;
        session.panY += dy;
        clampPan();
        scheduleDraw();
      } else if (session.pointers.size >= 2 && session.pinchStartDist > 0) {
        const dist = getPinchDistance();
        const factor = dist / session.pinchStartDist;
        session.zoom = clamp(session.pinchStartZoom * factor, MIN_ZOOM, MAX_ZOOM);
        clampPan();
        syncControlReadouts();
        scheduleDraw();
      }
    });

    const endPointer = (e) => {
      session.pointers.delete(e.pointerId);
      if (session.pointers.size === 1) {
        const remaining = Array.from(session.pointers.values())[0];
        session.dragLastX = remaining.x;
        session.dragLastY = remaining.y;
        session.pinchStartDist = 0;
      }
      if (session.pointers.size === 0) {
        session.isInteracting = false;
        stageEl.classList.remove('is-dragging');
        scheduleDraw();
      }
    };

    stageEl.addEventListener('pointerup', endPointer);
    stageEl.addEventListener('pointercancel', endPointer);

    // Desktop wheel zoom
    stageEl.addEventListener(
      'wheel',
      (e) => {
        if (!session.open || session.busy) return;
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.08 : -0.08;
        session.zoom = clamp(session.zoom + step, MIN_ZOOM, MAX_ZOOM);
        clampPan();
        syncControlReadouts();
        scheduleDraw();
      },
      { passive: false }
    );

    window.addEventListener('resize', () => {
      if (!session.open) return;
      syncMobileSheetClass();
      measureStage();
      scheduleDraw();
    });

    return true;
  };

  const open = async (fileOrDataUrl, options = {}) => {
    if (!ensureDom()) return null;

    if (session.open) {
      finishAndClose(null);
    }

    // Cancel any lingering close timeout so it never clears state mid-load
    window.clearTimeout(session.closeTimerId);
    session.closeTimerId = null;
    if (session.objectUrl) {
      URL.revokeObjectURL(session.objectUrl);
      session.objectUrl = null;
    }

    session.openToken += 1;
    const myToken = session.openToken;

    let srcUrl = '';
    let createdObjectUrl = null;
    let isLocalInput = false;

    if (fileOrDataUrl instanceof Blob) {
      isLocalInput = true;
      if (fileOrDataUrl.type && !ALLOWED_IMAGE_TYPES.has(fileOrDataUrl.type)) {
        notify('Please choose a JPG, PNG, or WebP image.');
        return null;
      }
      const readResult = await readFileAsDataUrl(fileOrDataUrl);
      if (myToken !== session.openToken) {
        if (readResult.createdObjectUrl) URL.revokeObjectURL(readResult.createdObjectUrl);
        return null;
      }
      if (!readResult.srcUrl) {
        console.warn('[ImageCropper]', readResult.error || new Error('Empty file read result'));
        notify("Couldn't open that image — try a JPG, PNG, or WEBP file");
        return null;
      }
      srcUrl = readResult.srcUrl;
      createdObjectUrl = readResult.createdObjectUrl;
    } else if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.trim()) {
      srcUrl = fileOrDataUrl.trim();
      isLocalInput = srcUrl.startsWith('data:') || srcUrl.startsWith('blob:') || !isRemoteCrossOrigin(srcUrl);
    } else {
      console.warn('[ImageCropper]', new Error('No valid image source supplied'));
      notify("Couldn't open that image — try a JPG, PNG, or WEBP file");
      return null;
    }

    let img;
    try {
      img = await loadHtmlImage(srcUrl);
    } catch (err) {
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
      if (myToken !== session.openToken) return null;
      if (err?.isRemote) {
        notify('Choose a local photo to crop or adjust');
      } else {
        console.warn('[ImageCropper]', err);
        notify("Couldn't open that image — try a JPG, PNG, or WEBP file");
      }
      return null;
    }

    if (myToken !== session.openToken) {
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
      return null;
    }

    const readability = testCanvasReadable(img);
    if (!readability.ok) {
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
      if (readability.securityError || !isLocalInput) {
        notify('Choose a local photo to crop or adjust');
      } else {
        console.warn('[ImageCropper]', readability.error);
        notify("Couldn't open that image — try a JPG, PNG, or WEBP file");
      }
      return null;
    }

    const presets = Array.isArray(options.aspectPresets) && options.aspectPresets.length > 0
      ? options.aspectPresets
      : [{ id: 'square', label: 'Square 1:1', ratio: 1 }];
    const defaultPreset =
      presets.find((p) => p.id === options.defaultPresetId) || presets[0];

    session.objectUrl = createdObjectUrl;
    session.img = img;
    session.options = options;
    session.ratio = Number(defaultPreset.ratio) || 1;
    session.zoom = 1;
    session.panX = 0;
    session.panY = 0;
    session.rotate90 = 0;
    session.straighten = 0;
    session.flipX = false;
    session.pointers.clear();
    session.isInteracting = false;
    session.lastFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (titleEl) titleEl.textContent = options.title || 'Adjust Photo';
    hintEl?.classList.remove('is-dismissed');
    renderPresets(presets, defaultPreset.id);
    syncControlReadouts();
    setBusy(false);

    modalEl.hidden = false;
    if (modalBackdrop) modalBackdrop.hidden = false;
    syncMobileSheetClass();
    document.body.classList.add('crop-modal-open');
    window.ProfileDock?.setHidden?.(true);
    void modalEl.offsetHeight;
    session.open = true;
    modalEl.classList.add('is-open');
    modalBackdrop?.classList.add('is-open');

    // Measure & draw inside requestAnimationFrame AFTER modal is visible (prevents 0x0 mobile canvas)
    window.requestAnimationFrame(() => {
      if (!session.open || !session.img || !session.img.complete || session.img.naturalWidth === 0) return;
      syncMobileSheetClass();
      measureStage();
      drawFrame();
      stageResizeObserver?.observe(stageEl);
    });

    window.setTimeout(() => {
      if (session.open) applyBtn?.focus({ preventScroll: true });
    }, isReducedMotion() ? 0 : 80);

    return new Promise((resolve) => {
      session.resolve = resolve;
    });
  };

  window.ImageCropper = { open };
})();
