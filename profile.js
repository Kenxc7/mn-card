(() => {
  'use strict';

  const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MAX_DISPLAY_NAME = 40;
  const MAX_HANDLE = 30;
  const MAX_WELCOME_BADGE = 40;
  const MAX_NOTE_HEADING = 32;
  const MAX_NOTE_SUBTITLE = 60;
  const MAX_NOTE_BIO = 140;
  const MAX_TAGS_COUNT = 5;
  const MAX_TAG_LENGTH = 20;

  const deriveInitials = (name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed || trimmed.toLowerCase() === 'm&n card') return 'MN';
    const cleaned = trimmed
      .replace(/[^\p{L}\p{N}\s/]+/gu, ' ')
      .replace(/\//g, ' ')
      .trim();
    if (!cleaned) return 'MN';
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const formatTagsInput = (tags) =>
    Array.isArray(tags)
      ? tags.map((t) => String(t).replace(/^#+/, '')).filter(Boolean).join(', ')
      : '';

  const parseTagsPreview = (raw) => {
    const seen = new Set();
    const out = [];
    String(raw || '')
      .split(',')
      .forEach((part) => {
        if (out.length >= MAX_TAGS_COUNT) return;
        const body = part.trim().replace(/^#+/, '').slice(0, MAX_TAG_LENGTH - 1);
        if (!body) return;
        const key = body.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        out.push(`#${body}`);
      });
    return out;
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
    document.dispatchEvent(new CustomEvent('profile:close-social-sheet'));
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const store = window.ProfileStore;
    if (!store) return;

    const heroTitleEl = document.getElementById('hero-title');
    const heroHandleEl = document.querySelector('.hero-handle');
    const welcomeBadgeEl = document.querySelector('.welcome-badge');
    const heroAvatarFrame = document.querySelector('.hero-avatar-wrap .avatar-frame');
    const heroAvatarImg =
      document.getElementById('hero-avatar-img') || heroAvatarFrame?.querySelector('img');

    const noteHeadingEl = document.getElementById('note-heading');
    const noteSubtitleEl = document.querySelector('.note-subtitle');
    const noteBioEl = document.querySelector('.note-copy');
    const tagListEl = document.querySelector('.tag-list');

    const openEditProfileBtn = document.getElementById('open-edit-profile-btn');
    const avatarEditBadgeBtn = document.getElementById('avatar-edit-badge-btn');
    const openEditNoteBtn = document.getElementById('open-edit-note-btn');

    const modalBackdrop = document.getElementById('profile-modal-backdrop');
    const modalEl = document.getElementById('profile-modal');
    const closeModalBtn = document.getElementById('close-profile-modal-btn');
    const formEl = document.getElementById('profile-form');

    const avatarSectionEl = document.getElementById('profile-avatar-section');
    const avatarPreviewFrame = document.getElementById('profile-avatar-preview');
    const avatarPreviewImg = document.getElementById('profile-avatar-preview-img');
    const avatarInput = document.getElementById('profile-avatar-input');
    const avatarPickBtn = document.getElementById('profile-avatar-pick-btn');
    const avatarAdjustBtn = document.getElementById('profile-avatar-adjust-btn');
    const avatarResetBtn = document.getElementById('profile-avatar-reset-btn');

    const AVATAR_CROP_OPTIONS = {
      title: 'Adjust Profile Photo',
      mask: 'circle',
      outputMaxWidth: 400,
      outputQuality: 0.86,
      defaultPresetId: 'square',
      aspectPresets: [{ id: 'square', label: 'Square 1:1', ratio: 1 }],
    };
    const avatarErrorEl = document.getElementById('profile-avatar-error');

    const displayNameInput = document.getElementById('profile-display-name');
    const nameErrorEl = document.getElementById('profile-name-error');
    const handleInput = document.getElementById('profile-handle');
    const welcomeBadgeInput = document.getElementById('profile-welcome-badge');

    const noteSectionEl = document.getElementById('profile-note-section');
    const noteHeadingInput = document.getElementById('profile-note-heading');
    const noteSubtitleInput = document.getElementById('profile-note-subtitle');
    const noteBioInput = document.getElementById('profile-note-bio');
    const noteTagsInput = document.getElementById('profile-note-tags');

    const resetDefaultsBtn = document.getElementById('profile-reset-defaults-btn');
    const cancelBtn = document.getElementById('profile-cancel-btn');
    const submitBtn = document.getElementById('profile-submit-btn');

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReducedMotion = () => reducedMotionQuery.matches;

    const extractWelcomeText = (el) => {
      if (!el) return '';
      const spans = el.querySelectorAll('span');
      for (const sp of spans) {
        if (!sp.classList.contains('status-dot')) return sp.textContent.trim();
      }
      return el.textContent.trim();
    };

    const seedProfile = {
      displayName: heroTitleEl?.textContent.trim() || 'M&N Card',
      handle: heroHandleEl?.textContent.trim() || '@mncard',
      welcomeBadge: extractWelcomeText(welcomeBadgeEl) || '✨ Welcome to my corner',
      noteHeading: noteHeadingEl?.textContent.trim() || "Flow's note",
      noteSubtitle: noteSubtitleEl?.textContent.trim() || 'welcome to my digital tambayan.',
      noteBio: noteBioEl?.textContent.trim() || 'cozy playlists, late-night games, and daily snaps.',
      tags: Array.from(tagListEl?.querySelectorAll('.vibe-tag') || [])
        .map((li) => li.textContent.trim())
        .filter(Boolean),
      avatarUrl: heroAvatarImg?.getAttribute('src') || 'assets/images/profile.jpg',
      avatarSource: 'default',
      updatedAt: null,
    };

    store.initDefaults(seedProfile);
    let currentProfile = await store.get(seedProfile);

    let isModalOpen = false;
    let isBusy = false;
    let modalTriggerEl = null;
    let modalCloseTimerId = null;
    let pendingAvatarFile = null;
    let pendingResetAvatar = false;
    let previewObjectUrl = null;
    let resetDefaultsTimerId = null;

    const revokePreviewObjectUrl = () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
      }
    };

    const setAvatarFrameImage = (frameEl, imgEl, src, altText, initials) => {
      if (!frameEl || !imgEl) return;
      frameEl.setAttribute('data-initials', initials);
      imgEl.alt = altText;

      if (!src) {
        imgEl.removeAttribute('src');
        imgEl.hidden = true;
        frameEl.classList.add('is-broken');
        frameEl.classList.remove('is-loading');
        return;
      }

      imgEl.hidden = false;
      frameEl.classList.remove('is-broken');

      const handleLoad = () => {
        frameEl.classList.remove('is-broken', 'is-loading');
        imgEl.hidden = false;
        imgEl.classList.add('is-loaded');
      };

      const handleError = () => {
        frameEl.classList.remove('is-loading');
        frameEl.classList.add('is-broken');
        imgEl.hidden = true;
      };

      imgEl.onload = handleLoad;
      imgEl.onerror = handleError;

      if (imgEl.getAttribute('src') !== src) {
        imgEl.classList.remove('is-loaded');
        frameEl.classList.add('is-loading');
        imgEl.setAttribute('src', src);
      } else if (imgEl.complete) {
        if (imgEl.naturalWidth > 0) handleLoad();
        else handleError();
      }

      window.AppLoader?.bindImages?.(frameEl);
    };

    const renderProfileToDom = (profile) => {
      const initials = deriveInitials(profile.displayName);

      if (heroTitleEl) heroTitleEl.textContent = profile.displayName;
      if (heroHandleEl) heroHandleEl.textContent = profile.handle;

      if (welcomeBadgeEl) {
        const badgeText = profile.welcomeBadge || '';
        welcomeBadgeEl.hidden = !badgeText;
        if (badgeText) {
          let textSpan = Array.from(welcomeBadgeEl.querySelectorAll('span')).find(
            (sp) => !sp.classList.contains('status-dot')
          );
          if (!textSpan) {
            textSpan = document.createElement('span');
            welcomeBadgeEl.appendChild(textSpan);
          }
          textSpan.textContent = badgeText;
        }
      }

      setAvatarFrameImage(
        heroAvatarFrame,
        heroAvatarImg,
        profile.avatarUrl,
        `Portrait of ${profile.displayName}`,
        initials
      );

      if (noteHeadingEl) noteHeadingEl.textContent = profile.noteHeading;
      if (noteSubtitleEl) {
        noteSubtitleEl.textContent = profile.noteSubtitle;
        noteSubtitleEl.hidden = !profile.noteSubtitle;
      }
      if (noteBioEl) {
        noteBioEl.textContent = profile.noteBio;
        noteBioEl.hidden = !profile.noteBio;
      }
      if (tagListEl) {
        tagListEl.textContent = '';
        const tags = Array.isArray(profile.tags) ? profile.tags : [];
        tagListEl.hidden = tags.length === 0;
        tags.forEach((tag) => {
          const li = document.createElement('li');
          li.className = 'vibe-tag';
          li.textContent = tag;
          tagListEl.appendChild(li);
        });
      }

      if (profile.displayName) {
        const isDefaultBrand = profile.displayName.trim().toLowerCase() === 'm&n card';
        document.title = isDefaultBrand
          ? 'M&N Card — The Mark of Connection'
          : `${profile.displayName} — M&N Card`;
      }

      try {
        window.dispatchEvent(new CustomEvent('mn:profile-updated', { detail: profile }));
      } catch {
        // Ignore environments without CustomEvent support
      }
    };

    const clearResetDefaultsConfirm = () => {
      window.clearTimeout(resetDefaultsTimerId);
      resetDefaultsTimerId = null;
      if (resetDefaultsBtn) {
        resetDefaultsBtn.classList.remove('is-confirming');
        resetDefaultsBtn.textContent = 'Reset Defaults';
      }
    };

    const syncModalAvatarPreview = () => {
      const initials = deriveInitials(displayNameInput?.value || currentProfile.displayName);
      let src = '';
      if (previewObjectUrl) {
        src = previewObjectUrl;
      } else if (pendingResetAvatar) {
        src = seedProfile.avatarUrl || '';
      } else {
        src = currentProfile.avatarUrl || '';
      }
      setAvatarFrameImage(
        avatarPreviewFrame,
        avatarPreviewImg,
        src,
        'Profile photo preview',
        initials
      );

      const hasCustom =
        Boolean(pendingAvatarFile) ||
        (currentProfile.avatarSource === 'local' && !pendingResetAvatar) ||
        (currentProfile.avatarSource === 'remote' && !pendingResetAvatar);
      if (avatarAdjustBtn) {
        avatarAdjustBtn.hidden = !src;
      }
      if (avatarResetBtn) {
        avatarResetBtn.hidden = !hasCustom;
      }
    };

    const setBusy = (busy) => {
      isBusy = Boolean(busy);
      if (submitBtn) {
        submitBtn.disabled = isBusy;
        submitBtn.setAttribute('aria-busy', String(isBusy));
        submitBtn.textContent = isBusy ? 'Saving...' : 'Save Profile';
      }
      if (cancelBtn) cancelBtn.disabled = isBusy;
      if (resetDefaultsBtn) resetDefaultsBtn.disabled = isBusy;
      if (avatarPickBtn) avatarPickBtn.disabled = isBusy;
      if (avatarAdjustBtn) avatarAdjustBtn.disabled = isBusy;
      if (avatarResetBtn) avatarResetBtn.disabled = isBusy;
    };

    const closeModal = (restoreFocus = false) => {
      if (!modalEl || !isModalOpen) return;
      window.clearTimeout(modalCloseTimerId);
      clearResetDefaultsConfirm();
      isModalOpen = false;
      modalEl.classList.remove('is-open');
      modalBackdrop?.classList.remove('is-open');
      syncBodyScrollLock();

      const delay = isReducedMotion() ? 0 : 280;
      modalCloseTimerId = window.setTimeout(() => {
        modalEl.hidden = true;
        if (modalBackdrop) modalBackdrop.hidden = true;
        revokePreviewObjectUrl();
        pendingAvatarFile = null;
        pendingResetAvatar = false;
        if (avatarInput) avatarInput.value = '';
        modalCloseTimerId = null;
      }, delay);

      if (restoreFocus && modalTriggerEl && modalTriggerEl.isConnected) {
        modalTriggerEl.focus({ preventScroll: true });
      }
    };

    const openModal = ({ focusSection = 'top', trigger = null } = {}) => {
      if (!modalEl) return;
      closeOtherOverlays();
      window.clearTimeout(modalCloseTimerId);
      clearResetDefaultsConfirm();
      revokePreviewObjectUrl();

      pendingAvatarFile = null;
      pendingResetAvatar = false;
      modalTriggerEl = trigger || openEditProfileBtn;

      if (avatarInput) avatarInput.value = '';
      if (avatarErrorEl) avatarErrorEl.textContent = '';
      if (nameErrorEl) nameErrorEl.textContent = '';

      if (displayNameInput) displayNameInput.value = currentProfile.displayName || '';
      if (handleInput) handleInput.value = currentProfile.handle || '';
      if (welcomeBadgeInput) welcomeBadgeInput.value = currentProfile.welcomeBadge || '';
      if (noteHeadingInput) noteHeadingInput.value = currentProfile.noteHeading || '';
      if (noteSubtitleInput) noteSubtitleInput.value = currentProfile.noteSubtitle || '';
      if (noteBioInput) noteBioInput.value = currentProfile.noteBio || '';
      if (noteTagsInput) noteTagsInput.value = formatTagsInput(currentProfile.tags);

      syncModalAvatarPreview();
      setBusy(false);

      modalEl.hidden = false;
      if (modalBackdrop) modalBackdrop.hidden = false;
      modalEl.scrollTop = 0;

      // Force reflow before applying transition class
      void modalEl.offsetHeight;
      isModalOpen = true;
      modalEl.classList.add('is-open');
      modalBackdrop?.classList.add('is-open');
      syncBodyScrollLock();

      window.setTimeout(() => {
        if (!isModalOpen) return;
        if (focusSection === 'note' && noteSectionEl) {
          noteSectionEl.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          noteHeadingInput?.focus({ preventScroll: true });
        } else if (focusSection === 'avatar' && avatarSectionEl) {
          avatarPickBtn?.focus({ preventScroll: true });
        } else {
          displayNameInput?.focus({ preventScroll: true });
        }
      }, isReducedMotion() ? 0 : 90);
    };

    // Wire broken-avatar fallback immediately even before custom edits
    renderProfileToDom(currentProfile);

    // Triggers
    openEditProfileBtn?.addEventListener('click', () => {
      openModal({ focusSection: 'top', trigger: openEditProfileBtn });
    });

    avatarEditBadgeBtn?.addEventListener('click', () => {
      openModal({ focusSection: 'avatar', trigger: avatarEditBadgeBtn });
    });

    openEditNoteBtn?.addEventListener('click', () => {
      openModal({ focusSection: 'note', trigger: openEditNoteBtn });
    });

    closeModalBtn?.addEventListener('click', () => closeModal(true));
    cancelBtn?.addEventListener('click', () => closeModal(true));
    modalBackdrop?.addEventListener('click', () => closeModal(true));

    document.addEventListener('profile:close-profile-sheet', () => closeModal(false));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isModalOpen && !isBusy) {
        e.preventDefault();
        closeModal(true);
      }
    });

    // Live initials preview as display name changes
    displayNameInput?.addEventListener('input', () => {
      if (nameErrorEl) nameErrorEl.textContent = '';
      if (!previewObjectUrl && avatarPreviewFrame) {
        avatarPreviewFrame.setAttribute(
          'data-initials',
          deriveInitials(displayNameInput.value)
        );
      }
    });

    // Avatar file picker
    avatarPickBtn?.addEventListener('click', () => {
      if (!isBusy) avatarInput?.click();
    });

    avatarInput?.addEventListener('change', async () => {
      if (avatarErrorEl) avatarErrorEl.textContent = '';
      const file = avatarInput.files?.[0];
      avatarInput.value = '';
      if (!file) return;

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        if (avatarErrorEl) {
          avatarErrorEl.textContent = 'Please choose a JPG, PNG, or WEBP image.';
        }
        return;
      }

      const readyFile = window.ImageCropper
        ? await window.ImageCropper.open(file, AVATAR_CROP_OPTIONS)
        : file;
      if (!readyFile) return;

      revokePreviewObjectUrl();
      pendingAvatarFile = readyFile;
      pendingResetAvatar = false;
      previewObjectUrl = URL.createObjectURL(readyFile);
      syncModalAvatarPreview();
    });

    avatarAdjustBtn?.addEventListener('click', async () => {
      if (isBusy) return;
      const source = pendingAvatarFile || (pendingResetAvatar ? seedProfile.avatarUrl : currentProfile.avatarUrl);
      if (!source || !window.ImageCropper) return;
      const cropped = await window.ImageCropper.open(source, AVATAR_CROP_OPTIONS);
      if (!cropped) return;

      if (avatarErrorEl) avatarErrorEl.textContent = '';
      revokePreviewObjectUrl();
      pendingAvatarFile = cropped;
      pendingResetAvatar = false;
      previewObjectUrl = URL.createObjectURL(cropped);
      syncModalAvatarPreview();
    });

    // Reset avatar button inside modal
    avatarResetBtn?.addEventListener('click', () => {
      if (isBusy) return;
      if (avatarErrorEl) avatarErrorEl.textContent = '';
      revokePreviewObjectUrl();
      pendingAvatarFile = null;
      pendingResetAvatar = true;
      if (avatarInput) avatarInput.value = '';
      syncModalAvatarPreview();
    });

    // 2-step Reset Defaults
    resetDefaultsBtn?.addEventListener('click', async () => {
      if (isBusy) return;
      if (!resetDefaultsBtn.classList.contains('is-confirming')) {
        resetDefaultsBtn.classList.add('is-confirming');
        resetDefaultsBtn.textContent = 'Confirm?';
        resetDefaultsTimerId = window.setTimeout(clearResetDefaultsConfirm, 3000);
        return;
      }

      clearResetDefaultsConfirm();
      setBusy(true);
      try {
        currentProfile = await store.resetDefaults(seedProfile);
        renderProfileToDom(currentProfile);
        showToast('Profile reset to defaults.');
        closeModal(true);
      } catch (err) {
        showToast(err?.message || 'Could not reset profile.');
      } finally {
        setBusy(false);
      }
    });

    // Submit form
    formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isBusy) return;
      if (nameErrorEl) nameErrorEl.textContent = '';
      if (avatarErrorEl) avatarErrorEl.textContent = '';

      const displayName = (displayNameInput?.value || '').trim().slice(0, MAX_DISPLAY_NAME);
      if (!displayName) {
        if (nameErrorEl) nameErrorEl.textContent = 'Display name is required.';
        displayNameInput?.focus();
        return;
      }

      const updates = {
        displayName,
        handle: (handleInput?.value || '').trim().slice(0, MAX_HANDLE),
        welcomeBadge: (welcomeBadgeInput?.value || '').trim().slice(0, MAX_WELCOME_BADGE),
        noteHeading: (noteHeadingInput?.value || '').trim().slice(0, MAX_NOTE_HEADING) || seedProfile.noteHeading,
        noteSubtitle: (noteSubtitleInput?.value || '').trim().slice(0, MAX_NOTE_SUBTITLE),
        noteBio: (noteBioInput?.value || '').trim().slice(0, MAX_NOTE_BIO),
        tags: parseTagsPreview(noteTagsInput?.value || ''),
      };

      if (pendingResetAvatar && !pendingAvatarFile) {
        updates.avatarSource = 'default';
      }

      setBusy(true);
      const savePromise = (async () => {
        if (pendingResetAvatar && !pendingAvatarFile) {
          await store.resetAvatar(seedProfile.avatarUrl);
        }
        return store.save(updates, pendingAvatarFile);
      })();

      try {
        const result = window.AppLoader?.trackDelayed
          ? await window.AppLoader.trackDelayed(savePromise, 150)
          : await savePromise;

        currentProfile = result.record;
        renderProfileToDom(currentProfile);
        closeModal(true);

        if (result.persisted) {
          showToast('Profile updated!');
        } else {
          showToast(result.warning || 'Profile updated for this session only.');
        }
      } catch (err) {
        if (avatarErrorEl) {
          avatarErrorEl.textContent = err?.message || 'Could not save profile changes.';
        } else {
          showToast(err?.message || 'Could not save profile changes.');
        }
      } finally {
        setBusy(false);
      }
    });
  });
})();
