/**
 * =====================================================================
 * Classcade - Slot Machine Randomizer
 * Path: /games/slots/app.js
 * Supports 1/2/3 active panels, Recitation Jackpot Mode, Custom Lists Mode,
 * collapsible Settings & Live Roster Sidebars synced with window.ArcadeStore.
 * =====================================================================
 */

'use strict';

const SETTINGS_STORAGE_KEY = window.CLASSCADE_STATIC_ARCADE
  ? 'classcade_arcade_slots_settings_v1'
  : 'classcade_slots_settings_v1';

// Default configurable arrays for Custom Lists Mode (Panels 2 and 3)
const DEFAULT_TOPICS = ['Beverages', 'Knives', 'Plating', 'Sanitation', 'Appetizers'];
const DEFAULT_ACTIONS = ['Explain Concept', 'Give Example', 'Draw on Board', 'True or False', 'Demonstrate'];

(function () {
  // ── DOM References ──
  const reelsContainer = document.getElementById('reels-container');
  const reelsPayline = document.getElementById('reelsPayline');
  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;
  const reelColumns = [
    document.getElementById('reelCol1'),
    document.getElementById('reelCol2'),
    document.getElementById('reelCol3')
  ];
  const reelTracks = [
    document.getElementById('reelTrack1'),
    document.getElementById('reelTrack2'),
    document.getElementById('reelTrack3')
  ];

  const spinBtn = document.getElementById('spinBtn');
  const spinStatusHint = document.getElementById('spinStatusHint');
  const activeSectionNameEl = document.getElementById('activeSectionName');
  const activeReadyCountEl = document.getElementById('activeReadyCount');
  const activeModeBadgeEl = document.getElementById('activeModeBadge');

  // Topbar & Drawers
  const toggleSettingsBtn = document.getElementById('toggleSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsDrawer = document.getElementById('settingsDrawer');

  const toggleRosterBtn = document.getElementById('toggleRosterBtn');
  const closeRosterBtn = document.getElementById('closeRosterBtn');
  const rosterSidebar = document.getElementById('rosterSidebar');

  // Settings Controls
  const panelCountButtons = document.querySelectorAll('.seg-btn[data-panels]');
  const modeJackpotBtn = document.getElementById('modeJackpotBtn');
  const modeCustomBtn = document.getElementById('modeCustomBtn');
  const spinDurationInput = document.getElementById('spinDurationInput');
  const spinDurationValue = document.getElementById('spinDurationValue');
  const customPanelsConfig = document.getElementById('customPanelsConfig');
  const panelConfigCards = document.querySelectorAll('.panel-config-card[data-panel-config]');
  const panelSourceSelects = [
    document.getElementById('panelSource1'),
    document.getElementById('panelSource2'),
    document.getElementById('panelSource3')
  ];
  const panelListTextareas = [
    document.getElementById('panelList1'),
    document.getElementById('panelList2'),
    document.getElementById('panelList3')
  ];

  // Roster Sidebar Controls
  const tankSelect = document.getElementById('tankSelect');
  const addTankBtn = document.getElementById('addTankBtn');
  const renameTankBtn = document.getElementById('renameTankBtn');
  const deleteTankBtn = document.getElementById('deleteTankBtn');
  const quickAddStudentInput = document.getElementById('quickAddStudentInput');
  const quickAddStudentBtn = document.getElementById('quickAddStudentBtn');
  const slotsPasteStatus = document.getElementById('slotsPasteStatus');
  const bulkPasteRosterInput = document.getElementById('bulkPasteRosterInput');
  const slotsLoadCurrentBtn = document.getElementById('slotsLoadCurrentBtn');
  const slotsDetectedCount = document.getElementById('slotsDetectedCount');
  const slotsSplitCommasChk = document.getElementById('slotsSplitCommasChk');
  const slotsAddListBtn = document.getElementById('slotsAddListBtn');
  const slotsReplaceListBtn = document.getElementById('slotsReplaceListBtn');
  const markAllPresentBtn = document.getElementById('markAllPresentBtn');
  const rosterPresentBadge = document.getElementById('rosterPresentBadge');
  const studentListEl = document.getElementById('studentList');

  // Result Modal
  const resultModal = document.getElementById('resultModal');
  const resultModalTitle = document.getElementById('resultModalTitle');
  const resultAnnouncementText = document.getElementById('resultAnnouncementText');
  const removeStudentBtn = document.getElementById('removeStudentBtn');
  const spinAgainBtn = document.getElementById('spinAgainBtn');

  // Tank Modals
  const addTankModal = document.getElementById('addTankModal');
  const newTankNameInput = document.getElementById('newTankNameInput');
  const confirmAddTankBtn = document.getElementById('confirmAddTankBtn');
  const cancelAddTankBtn = document.getElementById('cancelAddTankBtn');

  const renameTankModal = document.getElementById('renameTankModal');
  const renameTankNameInput = document.getElementById('renameTankNameInput');
  const confirmRenameTankBtn = document.getElementById('confirmRenameTankBtn');
  const cancelRenameTankBtn = document.getElementById('cancelRenameTankBtn');

  const deleteTankModal = document.getElementById('deleteTankModal');
  const deleteTankMessage = document.getElementById('deleteTankMessage');
  const confirmDeleteTankBtn = document.getElementById('confirmDeleteTankBtn');
  const cancelDeleteTankBtn = document.getElementById('cancelDeleteTankBtn');

  // ── Embedded Audio Lifecycle Gating ──
  const isEmbeddedIframe = (() => {
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    let hasEmbeddedParam = false;
    try {
      hasEmbeddedParam = new URLSearchParams(window.location.search).get('embedded') === '1';
    } catch {
      hasEmbeddedParam = false;
    }
    return inIframe || hasEmbeddedParam;
  })();

  let isOverlayActive = !isEmbeddedIframe;
  let allowAudio = !isEmbeddedIframe;
  let userMuted = false;

  function canPlayGameAudio() {
    return Boolean(isOverlayActive && allowAudio && !userMuted);
  }

  function pauseAllHtmlAudioElements() {
    try {
      document.querySelectorAll('audio').forEach((el) => {
        try {
          el.pause();
        } catch {
          // ignore pause errors
        }
      });
    } catch {
      // ignore DOM query errors
    }
  }

  function syncAudioEngineGate() {
    if (!window.AudioEngine) return;
    if (typeof window.AudioEngine.setMuted === 'function') {
      window.AudioEngine.setMuted(userMuted);
    }
    if (isOverlayActive) {
      if (typeof window.AudioEngine.activateOverlay === 'function') {
        window.AudioEngine.activateOverlay(allowAudio);
      }
    } else if (typeof window.AudioEngine.deactivateOverlay === 'function') {
      window.AudioEngine.deactivateOverlay();
    }
  }

  function handleOverlayActivate(nextAllowAudio) {
    isOverlayActive = true;
    allowAudio = Boolean(nextAllowAudio);
    syncAudioEngineGate();
    if (!canPlayGameAudio()) {
      pauseAllHtmlAudioElements();
    }
  }

  function handleOverlayDeactivate() {
    isOverlayActive = false;
    allowAudio = false;
    pauseAllHtmlAudioElements();
    syncAudioEngineGate();
  }

  // Enforce initial dormant gate immediately on boot
  syncAudioEngineGate();

  // ── State ──
  let settings = loadSettings();
  let isSpinning = false;
  let modalTimerId = null;
  let itemHeight = 140;
  let lastPickedStudent = null;
  let confettiParticles = [];
  let confettiAnimId = null;
  const fontFitCache = new Map();

  const currentSlices = [
    ['Ready', 'Student 1', 'Spin!'],
    ['Ready', 'Student 2', 'Spin!'],
    ['Ready', 'Student 3', 'Spin!']
  ];

  // Crisp Eye & Eye-Off SVG icons for attendance toggling
  const EYE_OPEN_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>`;

  const EYE_OFF_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>`;

  // ── Settings Persistence ──
  function getDefaultSettings() {
    return {
      panelCount: 3,
      mode: 'jackpot', // 'jackpot' | 'custom'
      spinDuration: 4, // seconds (1..10)
      panels: [
        { source: 'roster', customText: DEFAULT_TOPICS.join('\n') },
        { source: 'custom', customText: DEFAULT_TOPICS.join('\n') },
        { source: 'custom', customText: DEFAULT_ACTIONS.join('\n') }
      ]
    };
  }

  function loadSettings() {
    const defaults = getDefaultSettings();
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const panelCount = [1, 2, 3].includes(parsed.panelCount) ? parsed.panelCount : 3;
      const mode = parsed.mode === 'custom' ? 'custom' : 'jackpot';
      const rawDuration = Number(parsed.spinDuration);
      const spinDuration = Number.isFinite(rawDuration)
        ? Math.min(10, Math.max(1, Math.round(rawDuration)))
        : defaults.spinDuration;
      const panels = [0, 1, 2].map(idx => {
        const savedPanel = parsed.panels && parsed.panels[idx];
        return {
          source: savedPanel && savedPanel.source === 'custom' ? 'custom' : (savedPanel && savedPanel.source === 'roster' ? 'roster' : defaults.panels[idx].source),
          customText: savedPanel && typeof savedPanel.customText === 'string' ? savedPanel.customText : defaults.panels[idx].customText
        };
      });
      return { panelCount, mode, spinDuration, panels };
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (err) {
      console.warn('[Slots] Failed to save settings:', err);
    }
  }

  // ── ArcadeStore Roster Helpers ──
  function getActiveRosterState() {
    if (!window.ArcadeStore) {
      return { tankName: 'Default', allStudents: [], presentNames: [] };
    }
    const tankName = window.ArcadeStore.getActiveTankName();
    const rawStudents = window.ArcadeStore.getStudents(tankName);
    const presentStudents = window.ArcadeStore.getPresentStudents(tankName);
    const absentSet = new Set(window.ArcadeStore.getAbsentStudents(tankName).map(n => n.toLowerCase()));
    const allStudents = rawStudents.map(s => ({
      ...s,
      absent: absentSet.has(s.name.toLowerCase())
    }));
    const presentNames = presentStudents.map(s => s.name);
    return { tankName, allStudents, presentNames };
  }

  function parseCustomLines(text) {
    return String(text || '')
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);
  }

  function getPoolForPanel(panelIdx, presentNames) {
    if (settings.mode === 'jackpot') {
      return presentNames;
    }
    const panelCfg = settings.panels[panelIdx];
    if (panelCfg.source === 'roster') {
      return presentNames;
    }
    return parseCustomLines(panelCfg.customText);
  }

  // ── Layout & Reel Sizing ──
  function syncReelItemHeight() {
    const firstVisibleCol = reelColumns.find(col => !col.classList.contains('hidden-panel'));
    const colHeight = firstVisibleCol ? firstVisibleCol.getBoundingClientRect().height : 0;
    if (colHeight > 0) {
      itemHeight = colHeight / 3;
      reelsContainer.style.setProperty('--reel-item-height', `${itemHeight}px`);
    }
  }

  function getBaseFontSizeForPanels(panelCount) {
    if (panelCount === 1) return 32;
    if (panelCount === 2) return 22;
    return 16;
  }

  /**
   * Dynamically scale a .reel-item's font size down from the panel-count base
   * (32px / 22px / 16px) to a minimum of 11px so long multi-word names fit
   * completely inside their strict 1/3 slot box without clipping or overlap.
   * @param {HTMLElement} element
   */
  function fitReelItemText(element) {
    if (!element) return;

    const baseSize = getBaseFontSizeForPanels(settings.panelCount);
    const minSize = 11;
    const width = Math.round(element.clientWidth);
    const height = Math.round(element.clientHeight);

    if (width <= 0 || height <= 0) {
      element.style.fontSize = `${baseSize}px`;
      return;
    }

    const cacheKey = `${settings.panelCount}:${width}x${height}:${element.textContent}`;
    if (fontFitCache.has(cacheKey)) {
      element.style.fontSize = `${fontFitCache.get(cacheKey)}px`;
      return;
    }

    // Temporarily measure with normal wrapping so whole words shrink to fit before breaking
    element.style.wordBreak = 'normal';
    element.style.overflowWrap = 'normal';

    let fontSize = baseSize;
    element.style.fontSize = `${fontSize}px`;

    while (
      fontSize > minSize &&
      (element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth)
    ) {
      fontSize -= 1;
      element.style.fontSize = `${fontSize}px`;
    }

    // Restore CSS word-break: break-word as a final safety guard at minSize
    element.style.wordBreak = '';
    element.style.overflowWrap = '';

    fontFitCache.set(cacheKey, fontSize);
  }

  function fitTrackItems(trackEl) {
    if (!trackEl) return;
    const children = trackEl.children;
    for (let i = 0; i < children.length; i++) {
      fitReelItemText(children[i]);
    }
  }

  function populateTrack(trackEl, items) {
    const fragment = document.createDocumentFragment();
    items.forEach(label => {
      const cell = document.createElement('div');
      cell.className = 'reel-item';
      cell.textContent = label;
      fragment.appendChild(cell);
    });
    trackEl.innerHTML = '';
    trackEl.appendChild(fragment);
    fitTrackItems(trackEl);
  }

  function getRestingSlice(pool, fallbackLabel) {
    if (!pool || pool.length === 0) {
      return ['—', fallbackLabel, '—'];
    }
    if (pool.length === 1) {
      return [pool[0], pool[0], pool[0]];
    }
    if (pool.length === 2) {
      return [pool[1], pool[0], pool[1]];
    }
    return [pool[pool.length - 1], pool[0], pool[1]];
  }

  // ── UI Sync Functions ──
  function applySettingsToUI() {
    reelsContainer.setAttribute('data-panels', String(settings.panelCount));

    reelColumns.forEach((col, idx) => {
      col.classList.toggle('hidden-panel', idx >= settings.panelCount);
    });

    panelCountButtons.forEach(btn => {
      const count = Number(btn.getAttribute('data-panels'));
      btn.classList.toggle('active', count === settings.panelCount);
    });

    const isJackpot = settings.mode === 'jackpot';
    modeJackpotBtn.classList.toggle('active', isJackpot);
    modeCustomBtn.classList.toggle('active', !isJackpot);
    customPanelsConfig.classList.toggle('hidden', isJackpot);
    activeModeBadgeEl.textContent = isJackpot ? 'Jackpot Mode' : 'Custom Lists';

    spinDurationInput.value = String(settings.spinDuration);
    spinDurationValue.textContent = `${settings.spinDuration}s`;

    panelConfigCards.forEach((card, idx) => {
      card.classList.toggle('inactive-panel', idx >= settings.panelCount);
    });

    [0, 1, 2].forEach(idx => {
      panelSourceSelects[idx].value = settings.panels[idx].source;
      panelListTextareas[idx].value = settings.panels[idx].customText;
      panelListTextareas[idx].classList.toggle('hidden', settings.panels[idx].source !== 'custom');
    });
  }

  function renderTankSelector() {
    if (!window.ArcadeStore) return;
    const names = window.ArcadeStore.getTankNames();
    const activeName = window.ArcadeStore.getActiveTankName();

    tankSelect.innerHTML = '';
    names.forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = `Section ${name}`;
      if (name === activeName) opt.selected = true;
      tankSelect.appendChild(opt);
    });
  }

  function renderRosterSidebar() {
    const { tankName, allStudents, presentNames } = getActiveRosterState();
    activeSectionNameEl.textContent = tankName;
    activeReadyCountEl.textContent = `${presentNames.length} Ready`;
    rosterPresentBadge.textContent = `${presentNames.length} / ${allStudents.length}`;

    renderTankSelector();
    studentListEl.innerHTML = '';

    if (allStudents.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.style.cssText = 'text-align:center; padding:18px 10px; color:var(--text-muted); font-size:0.86rem;';
      emptyLi.textContent = 'No students in this section yet. Add one above!';
      studentListEl.appendChild(emptyLi);
      return;
    }

    allStudents.forEach(student => {
      const li = document.createElement('li');
      li.className = 'roster-student-item' + (student.absent ? ' absent' : '');

      const dot = document.createElement('span');
      dot.className = 'roster-student-dot';
      dot.style.backgroundColor = `hsl(${student.hue}, 78%, 54%)`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'roster-student-name';
      nameSpan.textContent = student.name;

      const eyeBtn = document.createElement('button');
      eyeBtn.type = 'button';
      eyeBtn.className = 'eye-toggle-btn';
      eyeBtn.title = student.absent ? 'Mark present (include in reels)' : 'Mark absent (hide from reels)';
      eyeBtn.setAttribute('aria-label', `${eyeBtn.title} for ${student.name}`);
      eyeBtn.innerHTML = student.absent ? EYE_OFF_SVG : EYE_OPEN_SVG;

      eyeBtn.addEventListener('click', () => {
        if (window.ArcadeStore) {
          window.ArcadeStore.toggleStudentAttendance(tankName, student.name);
        }
      });

      li.appendChild(dot);
      li.appendChild(nameSpan);
      li.appendChild(eyeBtn);
      studentListEl.appendChild(li);
    });
  }

  function refreshReelsAndStatus() {
    const { presentNames } = getActiveRosterState();
    renderRosterSidebar();

    if (isSpinning) return;

    syncReelItemHeight();

    let hasEmptyActivePool = false;
    for (let i = 0; i < settings.panelCount; i++) {
      const pool = getPoolForPanel(i, presentNames);
      if (pool.length === 0) hasEmptyActivePool = true;
      const fallback = settings.mode === 'jackpot' || settings.panels[i].source === 'roster'
        ? 'No Students'
        : `Empty Panel ${i + 1}`;
      currentSlices[i] = getRestingSlice(pool, fallback);

      reelTracks[i].style.transition = 'none';
      reelTracks[i].style.transform = 'translateY(0px)';
      populateTrack(reelTracks[i], currentSlices[i]);
    }

    if (hasEmptyActivePool) {
      spinBtn.disabled = true;
      spinStatusHint.textContent = settings.mode === 'jackpot'
        ? 'No present students available — toggle attendance in Roster'
        : 'Add items or present students to all active panels';
    } else {
      spinBtn.disabled = false;
      spinStatusHint.textContent = settings.mode === 'jackpot'
        ? `${presentNames.length} present students ready • ${settings.panelCount}-panel Jackpot`
        : `Custom Lists Mode • ${settings.panelCount} active panel${settings.panelCount > 1 ? 's' : ''}`;
    }
  }

  // ── Spin Animation Logic ──
  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function buildSpinTrackItems(pool, startingSlice, chosenItem, minItems) {
    const items = [...startingSlice];
    const poolSize = pool.length;

    while (items.length < minItems) {
      const batch = [...pool];
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [batch[i], batch[j]] = [batch[j], batch[i]];
      }
      items.push(...batch);
    }

    const otherItems = pool.filter(entry => entry !== chosenItem);
    const aboveItem = poolSize > 1 && otherItems.length > 0 ? pickRandom(otherItems) : chosenItem;
    const belowItem = poolSize > 1 && otherItems.length > 0 ? pickRandom(otherItems) : chosenItem;

    items.push(aboveItem, chosenItem, belowItem);
    const targetIndex = items.length - 2;

    return {
      items,
      targetIndex,
      finalSlice: [aboveItem, chosenItem, belowItem]
    };
  }

  function animateReel(trackEl, trackItems, targetIndex, durationMs, reelIndex) {
    return new Promise(resolve => {
      trackEl.style.transition = 'none';
      trackEl.style.transform = 'translateY(0px)';
      populateTrack(trackEl, trackItems);

      void trackEl.offsetHeight;

      const finalY = -(targetIndex - 1) * itemHeight;
      let settled = false;
      let fallbackTimer = null;

      function finish() {
        if (settled) return;
        settled = true;
        clearTimeout(fallbackTimer);
        trackEl.removeEventListener('transitionend', onTransitionEnd);
        if (canPlayGameAudio() && window.AudioEngine) {
          window.AudioEngine.playReelStopSound(reelIndex);
        }
        resolve();
      }

      function onTransitionEnd(event) {
        if (event.target === trackEl && event.propertyName === 'transform') {
          finish();
        }
      }

      trackEl.addEventListener('transitionend', onTransitionEnd);
      fallbackTimer = setTimeout(finish, durationMs + 140);

      trackEl.style.transition = `transform ${durationMs}ms cubic-bezier(0.10, 0.88, 0.20, 1)`;
      trackEl.style.transform = `translateY(${finalY}px)`;
    });
  }

  function handleSpin() {
    if (isSpinning) return;

    if (canPlayGameAudio() && window.AudioEngine) {
      window.AudioEngine.unlock();
    }

    const { presentNames } = getActiveRosterState();
    const activePools = [];
    for (let i = 0; i < settings.panelCount; i++) {
      const pool = getPoolForPanel(i, presentNames);
      if (pool.length === 0) {
        refreshReelsAndStatus();
        return;
      }
      activePools.push(pool);
    }

    clearTimeout(modalTimerId);
    closeResultModal();
    if (reelsPayline) reelsPayline.classList.remove('win-pulse');
    syncReelItemHeight();

    isSpinning = true;
    spinBtn.disabled = true;
    spinStatusHint.textContent = 'Spinning...';
    notifyParentGameEvent('classcade:game-status', { game: 'slots', status: 'spinning', studentName: '' });

    // Determine winning items
    let chosenItems = [];
    lastPickedStudent = null;

    if (settings.mode === 'jackpot') {
      // Pick ONE winning student first; all active panels land on that exact same name
      const winningStudent = pickRandom(presentNames);
      lastPickedStudent = winningStudent;
      chosenItems = activePools.map(() => winningStudent);
    } else {
      chosenItems = activePools.map((pool, idx) => {
        const picked = pickRandom(pool);
        if (settings.panels[idx].source === 'roster' && !lastPickedStudent) {
          lastPickedStudent = picked;
        }
        return picked;
      });
    }

    // Compute staggered stop durations ending at the full configured Spin Duration
    const totalMs = settings.spinDuration * 1000;
    let durations;
    if (settings.panelCount === 1) {
      durations = [totalMs];
    } else if (settings.panelCount === 2) {
      const d1 = Math.max(400, Math.round(totalMs * (0.58 + Math.random() * 0.08)));
      durations = [Math.min(d1, totalMs - 150), totalMs];
    } else {
      const d1 = Math.max(350, Math.round(totalMs * (0.44 + Math.random() * 0.08)));
      const d2 = Math.max(d1 + 150, Math.round(totalMs * (0.72 + Math.random() * 0.08)));
      durations = [d1, Math.min(d2, totalMs - 150), totalMs];
    }

    const spinPromises = [];
    for (let i = 0; i < settings.panelCount; i++) {
      const minItems = Math.max(18, Math.round((durations[i] / 1000) * 14));
      const trackData = buildSpinTrackItems(activePools[i], currentSlices[i], chosenItems[i], minItems);
      currentSlices[i] = trackData.finalSlice;
      spinPromises.push(animateReel(reelTracks[i], trackData.items, trackData.targetIndex, durations[i], i));
    }

    Promise.all(spinPromises).then(() => {
      if (settings.mode === 'jackpot') {
        spinStatusHint.textContent = `Winner: ${chosenItems[0]}`;
      } else {
        spinStatusHint.textContent = chosenItems.join(' • ');
      }

      const pickedName = settings.mode === 'jackpot'
        ? chosenItems[0]
        : (lastPickedStudent || chosenItems.join(' • '));
      notifyParentGameEvent('classcade:game-status', {
        game: 'slots',
        status: 'stopped',
        studentName: pickedName
      });
      notifyParentGameEvent('classcade:picked-student', {
        game: 'slots',
        studentName: pickedName
      });

      // Pulse winning payline right before modal pops open
      if (reelsPayline) {
        reelsPayline.classList.remove('win-pulse');
        void reelsPayline.offsetWidth;
        reelsPayline.classList.add('win-pulse');
      }

      modalTimerId = setTimeout(() => {
        isSpinning = false;
        spinBtn.disabled = false;
        if (reelsPayline) reelsPayline.classList.remove('win-pulse');
        if (pendingRosterRefresh) {
          pendingRosterRefresh = false;
          refreshReelsAndStatus();
        }
        showResultModal(chosenItems);
      }, 650);
    });
  }

  // ── Full-Screen Confetti Particle System ──
  const CONFETTI_COLORS = ['#f59e0b', '#ef4444', '#2563eb', '#10b981', '#fb7185'];

  function resizeConfettiCanvas() {
    if (!confettiCanvas) return;
    const dpr = window.devicePixelRatio || 1;
    confettiCanvas.width = Math.floor(window.innerWidth * dpr);
    confettiCanvas.height = Math.floor(window.innerHeight * dpr);
    if (confettiCtx) {
      confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function launchConfetti() {
    if (!confettiCanvas || !confettiCtx) return;
    stopConfetti();
    resizeConfettiCanvas();

    const width = window.innerWidth;
    confettiParticles = [];

    for (let i = 0; i < 120; i++) {
      confettiParticles.push({
        x: Math.random() * width,
        y: -15 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 2.2 + Math.random() * 3.6,
        gravity: 0.055 + Math.random() * 0.04,
        size: 6 + Math.random() * 7,
        shape: Math.random() < 0.72 ? 'rect' : 'circle',
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.14,
        tiltAngle: Math.random() * Math.PI * 2,
        tiltSpeed: 0.06 + Math.random() * 0.08,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp: 0.5 + Math.random() * 1.1
      });
    }

    confettiAnimId = requestAnimationFrame(stepConfetti);
  }

  function stepConfetti() {
    if (!confettiCtx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCtx.clearRect(0, 0, w, h);

    let activeCount = 0;

    for (let i = 0; i < confettiParticles.length; i++) {
      const p = confettiParticles[i];
      p.flutterPhase += 0.05;
      p.tiltAngle += p.tiltSpeed;
      p.rotation += p.rotSpeed;

      p.vy = Math.min(p.vy + p.gravity, 9.5);
      p.x += p.vx + Math.sin(p.flutterPhase) * p.flutterAmp;
      p.y += p.vy;

      if (p.y <= h + 30) {
        activeCount++;
        const scaleY = Math.cos(p.tiltAngle);

        confettiCtx.save();
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.rotation);
        confettiCtx.scale(1, Math.abs(scaleY) < 0.15 ? 0.15 : scaleY);
        confettiCtx.fillStyle = p.color;

        if (p.shape === 'circle') {
          confettiCtx.beginPath();
          confettiCtx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          confettiCtx.fill();
        } else {
          confettiCtx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        }
        confettiCtx.restore();
      }
    }

    if (activeCount > 0) {
      confettiAnimId = requestAnimationFrame(stepConfetti);
    } else {
      stopConfetti();
    }
  }

  function stopConfetti() {
    if (confettiAnimId !== null) {
      cancelAnimationFrame(confettiAnimId);
      confettiAnimId = null;
    }
    confettiParticles = [];
    if (confettiCtx) {
      confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  // ── Result Modal ──
  function showResultModal(chosenItems) {
    resultModalTitle.textContent = 'Spin Result';

    if (settings.mode === 'jackpot') {
      resultAnnouncementText.textContent = chosenItems[0];
    } else {
      resultAnnouncementText.textContent = chosenItems.join('  •  ');
    }

    // Show Remove Student button whenever a student from the active roster was picked
    removeStudentBtn.classList.toggle('hidden', !lastPickedStudent);

    resultModal.classList.remove('hidden');
    launchConfetti();
    if (canPlayGameAudio() && window.AudioEngine) {
      window.AudioEngine.playJackpotSound();
    }
    spinAgainBtn.focus();
  }

  function closeResultModal() {
    stopConfetti();
    const wasOpen = resultModal && !resultModal.classList.contains('hidden');
    resultModal.classList.add('hidden');
    if (wasOpen && !isSpinning) {
      notifyParentGameEvent('classcade:game-status', {
        game: 'slots',
        status: 'ready',
        studentName: ''
      });
    }
  }

  removeStudentBtn.addEventListener('click', () => {
    if (lastPickedStudent && window.ArcadeStore) {
      const activeName = window.ArcadeStore.getActiveTankName();
      window.ArcadeStore.setAbsent(activeName, lastPickedStudent, true);
    }
    closeResultModal();
  });

  spinAgainBtn.addEventListener('click', () => {
    closeResultModal();
  });

  resultModal.addEventListener('click', (event) => {
    if (event.target === resultModal) {
      closeResultModal();
    }
  });

  // ── Drawer Toggles ──
  function setDrawerOpen(drawerEl, toggleBtn, bodyClass, open) {
    drawerEl.classList.toggle('hidden', !open);
    toggleBtn.classList.toggle('active', open);
    toggleBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle(bodyClass, open);
  }

  toggleSettingsBtn.addEventListener('click', () => {
    const shouldOpen = settingsDrawer.classList.contains('hidden');
    setDrawerOpen(settingsDrawer, toggleSettingsBtn, 'settings-open', shouldOpen);
  });

  closeSettingsBtn.addEventListener('click', () => {
    setDrawerOpen(settingsDrawer, toggleSettingsBtn, 'settings-open', false);
  });

  toggleRosterBtn.addEventListener('click', () => {
    const shouldOpen = rosterSidebar.classList.contains('hidden');
    setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', shouldOpen);
  });

  closeRosterBtn.addEventListener('click', () => {
    setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', false);
  });

  // ── Settings Interactions ──
  panelCountButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      if (isSpinning) return;
      settings.panelCount = Number(btn.getAttribute('data-panels'));
      saveSettings();
      applySettingsToUI();
      refreshReelsAndStatus();
    });
  });

  modeJackpotBtn.addEventListener('click', () => {
    if (isSpinning) return;
    settings.mode = 'jackpot';
    saveSettings();
    applySettingsToUI();
    refreshReelsAndStatus();
  });

  modeCustomBtn.addEventListener('click', () => {
    if (isSpinning) return;
    settings.mode = 'custom';
    saveSettings();
    applySettingsToUI();
    refreshReelsAndStatus();
  });

  spinDurationInput.addEventListener('input', () => {
    const val = Number(spinDurationInput.value);
    settings.spinDuration = Number.isFinite(val) ? Math.min(10, Math.max(1, Math.round(val))) : 4;
    spinDurationValue.textContent = `${settings.spinDuration}s`;
    saveSettings();
  });

  panelSourceSelects.forEach((selectEl, idx) => {
    selectEl.addEventListener('change', () => {
      settings.panels[idx].source = selectEl.value;
      saveSettings();
      applySettingsToUI();
      refreshReelsAndStatus();
    });
  });

  panelListTextareas.forEach((textareaEl, idx) => {
    textareaEl.addEventListener('input', () => {
      settings.panels[idx].customText = textareaEl.value;
      saveSettings();
      refreshReelsAndStatus();
    });
  });

  // ── Roster Sidebar Interactions ──
  tankSelect.addEventListener('change', () => {
    if (window.ArcadeStore) {
      window.ArcadeStore.setActiveTank(tankSelect.value);
    }
  });

  function parseSlotsNameList(rawText, splitCommas = false) {
    if (window.ArcadeStore && typeof window.ArcadeStore.parseNameList === 'function') {
      return window.ArcadeStore.parseNameList(rawText, { splitCommas });
    }
    return String(rawText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  }

  function showSlotsPasteStatus(message) {
    if (!slotsPasteStatus) return;
    if (!message) {
      slotsPasteStatus.textContent = '';
      slotsPasteStatus.classList.add('hidden');
      return;
    }
    slotsPasteStatus.textContent = message;
    slotsPasteStatus.classList.remove('hidden');
  }

  function formatSlotsBatchMsg(result, sourceLabel = '') {
    const suffix = sourceLabel ? ` ${sourceLabel}` : '';
    if (result.added > 0 && result.skipped > 0) {
      return `Added ${result.added} name${result.added === 1 ? '' : 's'}${suffix} (skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}).`;
    }
    if (result.added > 0) {
      return `Added ${result.added} name${result.added === 1 ? '' : 's'}${suffix}.`;
    }
    if (result.skipped > 0) {
      return `Skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} — all names are already in this section.`;
    }
    return 'No valid student names detected.';
  }

  function updateSlotsDetectedCount() {
    if (!bulkPasteRosterInput || !slotsDetectedCount) return;
    const splitCommas = Boolean(slotsSplitCommasChk && slotsSplitCommasChk.checked);
    const parsed = parseSlotsNameList(bulkPasteRosterInput.value, splitCommas);
    slotsDetectedCount.textContent = `${parsed.length} name${parsed.length === 1 ? '' : 's'} detected`;
  }

  function handleQuickAddStudent() {
    if (!window.ArcadeStore) return;
    const parsed = parseSlotsNameList(quickAddStudentInput.value, false);
    if (parsed.length === 0) return;
    const activeName = window.ArcadeStore.getActiveTankName();
    const res = window.ArcadeStore.addStudents(activeName, parsed);
    quickAddStudentInput.value = '';
    showSlotsPasteStatus(formatSlotsBatchMsg(res));
    quickAddStudentInput.focus();
  }

  quickAddStudentBtn.addEventListener('click', handleQuickAddStudent);
  quickAddStudentInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleQuickAddStudent();
    }
  });
  quickAddStudentInput.addEventListener('paste', (event) => {
    if (!window.ArcadeStore) return;
    const pasted = event.clipboardData ? event.clipboardData.getData('text') : '';
    const parsed = parseSlotsNameList(pasted, false);
    if (parsed.length >= 2) {
      event.preventDefault();
      const activeName = window.ArcadeStore.getActiveTankName();
      const res = window.ArcadeStore.addStudents(activeName, parsed);
      quickAddStudentInput.value = '';
      showSlotsPasteStatus(formatSlotsBatchMsg(res, 'from clipboard'));
    }
  });

  if (slotsLoadCurrentBtn && bulkPasteRosterInput) {
    slotsLoadCurrentBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const activeName = window.ArcadeStore.getActiveTankName();
      const students = window.ArcadeStore.getStudents(activeName);
      bulkPasteRosterInput.value = students.map((s) => s.name).join('\n');
      updateSlotsDetectedCount();
      showSlotsPasteStatus(`Loaded ${students.length} current name${students.length === 1 ? '' : 's'} into the editor.`);
      bulkPasteRosterInput.focus();
    });
  }

  if (bulkPasteRosterInput) {
    bulkPasteRosterInput.addEventListener('input', updateSlotsDetectedCount);
  }
  if (slotsSplitCommasChk) {
    slotsSplitCommasChk.addEventListener('change', updateSlotsDetectedCount);
  }

  if (slotsAddListBtn && bulkPasteRosterInput) {
    slotsAddListBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const splitCommas = Boolean(slotsSplitCommasChk && slotsSplitCommasChk.checked);
      const parsed = parseSlotsNameList(bulkPasteRosterInput.value, splitCommas);
      if (parsed.length === 0) {
        showSlotsPasteStatus('Paste or type student names first.');
        return;
      }
      const activeName = window.ArcadeStore.getActiveTankName();
      const res = window.ArcadeStore.addStudents(activeName, parsed);
      if (res.added > 0) {
        bulkPasteRosterInput.value = '';
        updateSlotsDetectedCount();
      }
      showSlotsPasteStatus(formatSlotsBatchMsg(res));
    });
  }

  if (slotsReplaceListBtn && bulkPasteRosterInput) {
    slotsReplaceListBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const splitCommas = Boolean(slotsSplitCommasChk && slotsSplitCommasChk.checked);
      const parsed = parseSlotsNameList(bulkPasteRosterInput.value, splitCommas);
      const activeName = window.ArcadeStore.getActiveTankName();
      window.ArcadeStore.setTankStudents(activeName, parsed);
      bulkPasteRosterInput.value = '';
      updateSlotsDetectedCount();
      showSlotsPasteStatus(`Replaced "${activeName}" with ${parsed.length} name${parsed.length === 1 ? '' : 's'}.`);
    });
  }

  markAllPresentBtn.addEventListener('click', () => {
    if (!window.ArcadeStore) return;
    const activeName = window.ArcadeStore.getActiveTankName();
    window.ArcadeStore.setAllAbsent(activeName, false);
  });

  // Section CRUD Modals
  addTankBtn.addEventListener('click', () => {
    newTankNameInput.value = '';
    addTankModal.classList.remove('hidden');
    newTankNameInput.focus();
  });

  cancelAddTankBtn.addEventListener('click', () => addTankModal.classList.add('hidden'));
  confirmAddTankBtn.addEventListener('click', () => {
    const name = (newTankNameInput.value || '').trim();
    if (!name || !window.ArcadeStore) return;
    if (window.ArcadeStore.createTank(name)) {
      addTankModal.classList.add('hidden');
    }
  });
  newTankNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmAddTankBtn.click();
  });

  renameTankBtn.addEventListener('click', () => {
    if (!window.ArcadeStore) return;
    renameTankNameInput.value = window.ArcadeStore.getActiveTankName();
    renameTankModal.classList.remove('hidden');
    renameTankNameInput.focus();
    renameTankNameInput.select();
  });

  cancelRenameTankBtn.addEventListener('click', () => renameTankModal.classList.add('hidden'));
  confirmRenameTankBtn.addEventListener('click', () => {
    const newName = (renameTankNameInput.value || '').trim();
    if (!newName || !window.ArcadeStore) return;
    const oldName = window.ArcadeStore.getActiveTankName();
    if (window.ArcadeStore.renameTank(oldName, newName)) {
      renameTankModal.classList.add('hidden');
    }
  });
  renameTankNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmRenameTankBtn.click();
  });

  deleteTankBtn.addEventListener('click', () => {
    if (!window.ArcadeStore) return;
    const names = window.ArcadeStore.getTankNames();
    const activeName = window.ArcadeStore.getActiveTankName();
    if (names.length <= 1) {
      spinStatusHint.textContent = 'Cannot delete the only remaining section';
      return;
    }
    deleteTankMessage.textContent = `Delete section "${activeName}" and all its students?`;
    deleteTankModal.classList.remove('hidden');
  });

  cancelDeleteTankBtn.addEventListener('click', () => deleteTankModal.classList.add('hidden'));
  confirmDeleteTankBtn.addEventListener('click', () => {
    if (!window.ArcadeStore) return;
    const activeName = window.ArcadeStore.getActiveTankName();
    window.ArcadeStore.deleteTank(activeName);
    deleteTankModal.classList.add('hidden');
  });

  [addTankModal, renameTankModal, deleteTankModal].forEach(modal => {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) modal.classList.add('hidden');
    });
  });

  // ── Spin & Global Keyboard Shortcuts ──
  spinBtn.addEventListener('click', handleSpin);

  document.addEventListener('keydown', (event) => {
    const anyModalOpen = [resultModal, addTankModal, renameTankModal, deleteTankModal]
      .some(m => !m.classList.contains('hidden'));

    if (event.key === 'Escape') {
      if (!resultModal.classList.contains('hidden')) closeResultModal();
      addTankModal.classList.add('hidden');
      renameTankModal.classList.add('hidden');
      deleteTankModal.classList.add('hidden');
      return;
    }

    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

    if ((event.key === 'm' || event.key === 'M') && !isTyping) {
      userMuted = !userMuted;
      syncAudioEngineGate();
      return;
    }

    if ((event.key === ' ' || event.key === 'Enter') &&
      !anyModalOpen &&
      !isTyping &&
      document.activeElement !== spinBtn &&
      activeTag !== 'A' &&
      activeTag !== 'BUTTON') {
      event.preventDefault();
      handleSpin();
    }
  });

  window.addEventListener('resize', () => {
    resizeConfettiCanvas();
    syncReelItemHeight();
    if (!isSpinning) {
      for (let i = 0; i < settings.panelCount; i++) {
        reelTracks[i].style.transition = 'none';
        reelTracks[i].style.transform = 'translateY(0px)';
        populateTrack(reelTracks[i], currentSlices[i]);
      }
    } else {
      for (let i = 0; i < settings.panelCount; i++) {
        fitTrackItems(reelTracks[i]);
      }
    }
  });

  // Subscribe to ArcadeStore updates (including cross-tab sync)
  if (window.ArcadeStore) {
    window.ArcadeStore.subscribe(() => {
      refreshReelsAndStatus();
    });
  }

  function notifyParentGameEvent(type, payload = {}) {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type, ...payload }, '*');
      } catch {
        // ignore cross-origin postMessage errors
      }
    }
  }

  let pendingRosterRefresh = false;

  // Guarded first-interaction audio unlock (strictly dormant while embedded & inactive)
  ['click', 'pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    document.addEventListener(evt, () => {
      if (!canPlayGameAudio()) return;
      if (window.AudioEngine) {
        window.AudioEngine.unlock();
      }
    }, { passive: true });
  });

  // Listen for lifecycle & remote commands forwarded by Presenter / Audience frame
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data) return;

    if (data.type === 'OVERLAY_ACTIVATE') {
      handleOverlayActivate(Boolean(data.allowAudio));
      return;
    }

    if (data.type === 'OVERLAY_DEACTIVATE') {
      handleOverlayDeactivate();
      return;
    }

    if (data.type === 'ROSTER_UPDATED') {
      if (isSpinning) {
        pendingRosterRefresh = true;
        renderRosterSidebar();
      } else {
        refreshReelsAndStatus();
      }
      return;
    }

    if (data.type !== 'classcade:game-command') return;

    if (data.command === 'ROSTER_UPDATED') {
      if (isSpinning) {
        pendingRosterRefresh = true;
        renderRosterSidebar();
      } else {
        refreshReelsAndStatus();
      }
    } else if (data.command === 'SLOTS_SPIN' || data.command === 'SLOTS_SPIN_AGAIN') {
      handleSpin();
    } else if (data.command === 'RESET_POOL') {
      closeResultModal();
      if (window.ArcadeStore) {
        const activeName = window.ArcadeStore.getActiveTankName();
        window.ArcadeStore.setAllPresent(activeName);
      }
      refreshReelsAndStatus();
      notifyParentGameEvent('classcade:game-status', { game: 'slots', status: 'ready', studentName: '' });
    } else if (data.command === 'RELOAD_SECTION') {
      refreshReelsAndStatus();
    }
  });

  // ── Initialize ──
  function init() {
    resizeConfettiCanvas();
    applySettingsToUI();
    refreshReelsAndStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
