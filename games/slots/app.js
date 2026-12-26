/**
 * =====================================================================
 * Classcade - Slot Machine Randomizer
 * Path: /games/slots/app.js
 * Supports 1/2/3 active panels, Unique Entries without replacement (ON
 * by default), vertical result stack with per-entry & bulk Hide vs.
 * Remove, inline Roster & Custom List editing/deleting, and Spin History.
 * =====================================================================
 */

'use strict';

const IS_STATIC_ARCADE = Boolean(window.CLASSCADE_STATIC_ARCADE);
const SETTINGS_STORAGE_KEY = IS_STATIC_ARCADE
  ? 'classcade_arcade_slots_settings_v1'
  : 'classcade_slots_settings_v1';
const HISTORY_STORAGE_KEY = IS_STATIC_ARCADE
  ? 'classcade_arcade_slots_history_v1'
  : 'classcade_slots_history_v1';
const MAX_HISTORY_ITEMS = 20;

// Default configurable arrays for Custom Lists Mode (Panels 2 and 3)
const DEFAULT_TOPICS = ['Beverages', 'Knives', 'Plating', 'Sanitation', 'Appetizers'];
const DEFAULT_ACTIONS = ['Explain Concept', 'Give Example', 'Draw on Board', 'True or False', 'Demonstrate'];

(function () {
  // ── DOM References ──
  const toastContainer = document.getElementById('slotsToastContainer');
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
  const insufficientPoolNotice = document.getElementById('insufficientPoolNotice');
  const insufficientPoolText = document.getElementById('insufficientPoolText');
  const noticeUnhideAllBtn = document.getElementById('noticeUnhideAllBtn');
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

  const toggleMaximizeBtn = document.getElementById('toggleMaximizeBtn');
  const exitMaximizeBtn = document.getElementById('exitMaximizeBtn');

  const toggleHistoryBtn = document.getElementById('toggleHistoryBtn');
  const historyCountBadge = document.getElementById('historyCountBadge');
  const closeHistoryBtn = document.getElementById('closeHistoryBtn');
  const historyDrawer = document.getElementById('historyDrawer');
  const historyDrawerSubtitle = document.getElementById('historyDrawerSubtitle');
  const historyListEl = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');

  // Settings Controls
  const panelCountButtons = document.querySelectorAll('.seg-btn[data-panels]');
  const uniqueEntriesToggle = document.getElementById('uniqueEntriesToggle');
  const modeJackpotBtn = document.getElementById('modeJackpotBtn');
  const modeCustomBtn = document.getElementById('modeCustomBtn');
  const spinDurationInput = document.getElementById('spinDurationInput');
  const spinDurationValue = document.getElementById('spinDurationValue');
  const customPanelsConfig = document.getElementById('customPanelsConfig');
  const panelConfigCards = document.querySelectorAll('.panel-config-card[data-panel-config]');
  const panelLabelInputs = [
    document.getElementById('panelLabel1'),
    document.getElementById('panelLabel2'),
    document.getElementById('panelLabel3')
  ];
  const panelSourceSelects = [
    document.getElementById('panelSource1'),
    document.getElementById('panelSource2'),
    document.getElementById('panelSource3')
  ];
  const customPanelEditors = [
    document.getElementById('customPanelEditor1'),
    document.getElementById('customPanelEditor2'),
    document.getElementById('customPanelEditor3')
  ];
  const panelListTextareas = [
    document.getElementById('panelList1'),
    document.getElementById('panelList2'),
    document.getElementById('panelList3')
  ];
  const customItemsCountEls = [
    document.getElementById('customItemsCount1'),
    document.getElementById('customItemsCount2'),
    document.getElementById('customItemsCount3')
  ];
  const customUnhideBtns = [
    document.getElementById('customUnhideBtn1'),
    document.getElementById('customUnhideBtn2'),
    document.getElementById('customUnhideBtn3')
  ];
  const customItemsListEls = [
    document.getElementById('customItemsList1'),
    document.getElementById('customItemsList2'),
    document.getElementById('customItemsList3')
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
  const resultModeBadge = document.getElementById('resultModeBadge');
  const resultModalTitle = document.getElementById('resultModalTitle');
  const resultEntriesList = document.getElementById('resultEntriesList');
  const hideAllResultBtn = document.getElementById('hideAllResultBtn');
  const removeAllResultBtn = document.getElementById('removeAllResultBtn');
  const keepCloseResultBtn = document.getElementById('keepCloseResultBtn');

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
          // ignore
        }
      });
    } catch {
      // ignore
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

  syncAudioEngineGate();

  // ── State ──
  let settings = loadSettings();
  let historyStore = loadHistoryStore();
  let isSpinning = false;
  let modalTimerId = null;
  let itemHeight = 140;
  let currentResultEntries = []; // [{ panelIdx, badge, name, source, status: 'kept'|'hidden'|'removed' }]
  let currentResultHistoryId = null;
  let editingStudentKey = null;
  let pendingRemoveKey = null;
  let pendingRemoveTimer = null;
  const hiddenCustomByPanel = [new Set(), new Set(), new Set()];
  const editingCustomItem = [null, null, null]; // index or null per panel
  let confettiParticles = [];
  let confettiAnimId = null;
  const fontFitCache = new Map();

  const currentSlices = [
    ['Ready', 'Student 1', 'Spin!'],
    ['Ready', 'Student 2', 'Spin!'],
    ['Ready', 'Student 3', 'Spin!']
  ];

  // ── Toast Helper (Supports Undo Action in Static Mode) ──
  function showToast(message, options = {}) {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'slots-toast';

    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => toast.remove(), 220);
    };

    if (options && typeof options.onUndo === 'function') {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'slots-toast-undo';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        options.onUndo();
        dismiss();
      });
      toast.appendChild(undoBtn);
    }

    toastContainer.appendChild(toast);
    setTimeout(dismiss, options && options.onUndo ? 5200 : 2800);
  }

  // ── Settings Persistence ──
  function getDefaultSettings() {
    return {
      panelCount: 3,
      mode: 'jackpot', // 'jackpot' (Roster Mode) | 'custom' (Custom Lists Mode)
      uniqueEntries: true,
      spinDuration: 4,
      panels: [
        { label: 'Panel 1', source: 'roster', customText: DEFAULT_TOPICS.join('\n') },
        { label: 'Panel 2', source: 'custom', customText: DEFAULT_TOPICS.join('\n') },
        { label: 'Panel 3', source: 'custom', customText: DEFAULT_ACTIONS.join('\n') }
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
      const uniqueEntries = typeof parsed.uniqueEntries === 'boolean' ? parsed.uniqueEntries : true;
      const rawDuration = Number(parsed.spinDuration);
      const spinDuration = Number.isFinite(rawDuration)
        ? Math.min(10, Math.max(1, Math.round(rawDuration)))
        : defaults.spinDuration;
      const panels = [0, 1, 2].map((idx) => {
        const savedPanel = parsed.panels && parsed.panels[idx];
        const label = savedPanel && typeof savedPanel.label === 'string' && savedPanel.label.trim()
          ? savedPanel.label.trim()
          : defaults.panels[idx].label;
        const source = savedPanel && savedPanel.source === 'custom'
          ? 'custom'
          : (savedPanel && savedPanel.source === 'roster' ? 'roster' : defaults.panels[idx].source);
        const customText = savedPanel && typeof savedPanel.customText === 'string'
          ? savedPanel.customText
          : defaults.panels[idx].customText;
        return { label, source, customText };
      });
      return { panelCount, mode, uniqueEntries, spinDuration, panels };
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

  // ── Spin History Persistence (Last 20 Per Section) ──
  function loadHistoryStore() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return { bySection: {} };
      const parsed = JSON.parse(raw);
      if (parsed && parsed.bySection && typeof parsed.bySection === 'object') {
        return parsed;
      }
    } catch (_) {
      // ignore corrupted history
    }
    return { bySection: {} };
  }

  function saveHistoryStore() {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyStore));
    } catch (err) {
      console.warn('[Slots] Failed to save spin history:', err);
    }
  }

  function getActiveSectionKey() {
    return window.ArcadeStore ? window.ArcadeStore.getActiveTankName() : 'Default';
  }

  function getSectionHistoryBucket(sectionKey) {
    if (!historyStore.bySection[sectionKey]) {
      historyStore.bySection[sectionKey] = { nextNumber: 1, items: [] };
    }
    const bucket = historyStore.bySection[sectionKey];
    if (!Array.isArray(bucket.items)) bucket.items = [];
    if (typeof bucket.nextNumber !== 'number' || bucket.nextNumber < 1) {
      bucket.nextNumber = bucket.items.length + 1;
    }
    return bucket;
  }

  function formatSpinTimestamp(dateObj = new Date()) {
    try {
      return dateObj.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      const hh = String(dateObj.getHours()).padStart(2, '0');
      const mm = String(dateObj.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
  }

  function recordSpinInHistory(resultEntries) {
    const sectionKey = getActiveSectionKey();
    const bucket = getSectionHistoryBucket(sectionKey);
    const id = `spin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      spinNumber: bucket.nextNumber,
      timestamp: formatSpinTimestamp(new Date()),
      panelCount: settings.panelCount,
      mode: settings.mode,
      entries: resultEntries.map((e) => ({
        panelIdx: e.panelIdx,
        badge: e.badge,
        name: e.name,
        source: e.source,
        status: e.status || 'kept'
      }))
    };
    bucket.nextNumber += 1;
    bucket.items.unshift(record);
    if (bucket.items.length > MAX_HISTORY_ITEMS) {
      bucket.items.length = MAX_HISTORY_ITEMS;
    }
    saveHistoryStore();
    renderHistoryDrawer();
    return id;
  }

  function updateHistoryEntryStatus(historyId, entryIndex, nextStatus) {
    if (!historyId) return;
    const sectionKey = getActiveSectionKey();
    const bucket = getSectionHistoryBucket(sectionKey);
    const record = bucket.items.find((r) => r.id === historyId);
    if (!record || !Array.isArray(record.entries) || !record.entries[entryIndex]) return;
    record.entries[entryIndex].status = nextStatus;
    saveHistoryStore();
    renderHistoryDrawer();
  }

  function renderHistoryDrawer() {
    const sectionKey = getActiveSectionKey();
    const bucket = getSectionHistoryBucket(sectionKey);
    const count = bucket.items.length;

    if (historyCountBadge) {
      historyCountBadge.textContent = count > 0 ? ` (${count})` : '';
    }
    if (historyDrawerSubtitle) {
      historyDrawerSubtitle.textContent = `Last ${MAX_HISTORY_ITEMS} spins for ${sectionKey}`;
    }
    if (clearHistoryBtn) {
      clearHistoryBtn.disabled = count === 0;
    }
    if (!historyListEl) return;

    historyListEl.innerHTML = '';
    if (count === 0) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';
      empty.textContent = 'No spins recorded yet.';
      historyListEl.appendChild(empty);
      return;
    }

    bucket.items.forEach((rec) => {
      const card = document.createElement('div');
      card.className = 'history-card';

      const head = document.createElement('div');
      head.className = 'history-card-head';

      const meta = document.createElement('div');
      meta.className = 'history-spin-meta';
      const numSpan = document.createElement('span');
      numSpan.className = 'history-spin-num';
      numSpan.textContent = `#${rec.spinNumber}`;
      const timeSpan = document.createElement('span');
      timeSpan.textContent = rec.timestamp || '';
      meta.appendChild(numSpan);
      meta.appendChild(timeSpan);

      const modeBadge = document.createElement('span');
      modeBadge.className = 'history-mode-badge';
      modeBadge.textContent = `${rec.panelCount} Panel${rec.panelCount === 1 ? '' : 's'}`;

      head.appendChild(meta);
      head.appendChild(modeBadge);
      card.appendChild(head);

      const entriesWrap = document.createElement('div');
      entriesWrap.className = 'history-entries';

      (rec.entries || []).forEach((entry, idx) => {
        const line = document.createElement('div');
        line.className = 'history-entry-line';

        const left = document.createElement('div');
        left.className = 'history-entry-left';

        if ((rec.entries || []).length > 1) {
          const b = document.createElement('span');
          b.className = 'history-entry-badge';
          b.textContent = entry.badge || String(idx + 1);
          left.appendChild(b);
        }

        const nameSpan = document.createElement('span');
        nameSpan.className = 'history-entry-name';
        nameSpan.textContent = entry.name;
        nameSpan.title = entry.name;
        left.appendChild(nameSpan);
        line.appendChild(left);

        if (entry.status === 'hidden' || entry.status === 'removed') {
          const tag = document.createElement('span');
          tag.className = `history-status-tag ${entry.status === 'hidden' ? 'is-hidden' : 'is-removed'}`;
          tag.textContent = entry.status === 'hidden' ? 'Hidden' : 'Removed';
          line.appendChild(tag);
        }

        entriesWrap.appendChild(line);
      });

      card.appendChild(entriesWrap);
      historyListEl.appendChild(card);
    });
  }

  // ── ArcadeStore Roster & Custom Pool Helpers ──
  function getActiveRosterState() {
    if (!window.ArcadeStore) {
      return { tankName: 'Sample Class', allStudents: [], presentNames: [], hiddenCount: 0 };
    }
    const tankName = window.ArcadeStore.getActiveTankName();
    const rawStudents = window.ArcadeStore.getStudents(tankName);
    const presentStudents = window.ArcadeStore.getPresentStudents(tankName);
    const absentSet = new Set(window.ArcadeStore.getAbsentStudents(tankName).map((n) => n.toLowerCase()));
    const allStudents = rawStudents.map((s) => ({
      ...s,
      absent: absentSet.has(s.name.toLowerCase())
    }));
    const presentNames = presentStudents.map((s) => s.name);
    const hiddenCount = Math.max(0, allStudents.length - presentNames.length);
    return { tankName, allStudents, presentNames, hiddenCount };
  }

  function parseCustomLines(text) {
    const raw = String(text || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const seen = new Set();
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const k = raw[i].toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(raw[i]);
    }
    return out;
  }

  function getVisibleCustomLines(panelIdx) {
    const all = parseCustomLines(settings.panels[panelIdx].customText);
    const hiddenSet = hiddenCustomByPanel[panelIdx];
    return all.filter((item) => !hiddenSet.has(item.toLowerCase()));
  }

  function getPanelEffectiveSource(panelIdx) {
    if (settings.mode === 'jackpot') return 'roster';
    return settings.panels[panelIdx].source === 'custom' ? 'custom' : 'roster';
  }

  function getPanelBadgeLabel(panelIdx) {
    if (settings.mode === 'custom') {
      const customLbl = (settings.panels[panelIdx].label || '').trim();
      const defaultLbl = `Panel ${panelIdx + 1}`;
      if (customLbl && customLbl !== defaultLbl) {
        return customLbl;
      }
    }
    return String(panelIdx + 1);
  }

  function getPoolForPanel(panelIdx, presentNames) {
    if (getPanelEffectiveSource(panelIdx) === 'roster') {
      return presentNames;
    }
    return getVisibleCustomLines(panelIdx);
  }

  function hasAnyHiddenEntries() {
    const { hiddenCount } = getActiveRosterState();
    if (hiddenCount > 0) return true;
    for (let i = 0; i < settings.panelCount; i++) {
      if (getPanelEffectiveSource(i) === 'custom' && hiddenCustomByPanel[i].size > 0) {
        return true;
      }
    }
    return false;
  }

  function unhideAllEntries() {
    if (window.ArcadeStore) {
      const activeName = window.ArcadeStore.getActiveTankName();
      window.ArcadeStore.setAllPresent(activeName);
    }
    hiddenCustomByPanel.forEach((set) => set.clear());
    renderAllCustomItemsLists();
    refreshReelsAndStatus();
  }

  /**
   * Evaluate active panels and check whether unique sampling across panels
   * can be satisfied without duplicates.
   */
  function evaluateSpinReadiness(presentNames) {
    const activePools = [];
    let emptyPanelIdx = -1;

    for (let i = 0; i < settings.panelCount; i++) {
      const source = getPanelEffectiveSource(i);
      const pool = getPoolForPanel(i, presentNames);
      if (pool.length === 0 && emptyPanelIdx < 0) emptyPanelIdx = i;
      activePools.push({ panelIdx: i, source, pool });
    }

    if (emptyPanelIdx >= 0) {
      return {
        canSpin: false,
        reason: 'empty',
        activePools,
        noticeText: settings.mode === 'jackpot'
          ? 'No active students available — unhide students or add names in Roster.'
          : 'Add active items or students to all active panels.'
      };
    }

    if (settings.uniqueEntries && settings.panelCount > 1) {
      // Group panels sharing the same source pool (active roster OR identical custom list)
      const groups = new Map();
      activePools.forEach((p) => {
        const sig = p.source === 'roster'
          ? 'roster'
          : 'custom:' + p.pool.map((x) => x.toLowerCase()).sort().join('\u0001');
        if (!groups.has(sig)) {
          groups.set(sig, { count: 0, poolSize: p.pool.length, source: p.source });
        }
        groups.get(sig).count += 1;
      });

      for (const grp of groups.values()) {
        if (grp.count > 1 && grp.poolSize < grp.count) {
          return {
            canSpin: false,
            reason: 'insufficient-unique',
            activePools,
            noticeText: `Only ${grp.poolSize} unique entr${grp.poolSize === 1 ? 'y' : 'ies'} left for ${grp.count} panels — unhide entries or switch panels`
          };
        }
      }

      // General check across partially overlapping pools via union count
      const unionKeys = new Set();
      activePools.forEach((p) => p.pool.forEach((item) => unionKeys.add(item.toLowerCase())));
      if (unionKeys.size < settings.panelCount) {
        return {
          canSpin: false,
          reason: 'insufficient-unique',
          activePools,
          noticeText: `Only ${unionKeys.size} unique entr${unionKeys.size === 1 ? 'y' : 'ies'} left for ${settings.panelCount} panels — unhide entries or switch panels`
        };
      }
    }

    return {
      canSpin: true,
      reason: 'ok',
      activePools,
      noticeText: ''
    };
  }

  function shuffleCopy(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Pick one entry per active panel without replacement across panels when
   * uniqueEntries is enabled. Supports both shared pools (roster / identical
   * custom lists) and partially overlapping custom pools via backtracking.
   */
  function pickDistinctAcrossPanels(activePools) {
    const n = activePools.length;
    const shuffled = activePools.map((p) => shuffleCopy(p.pool));
    const chosen = new Array(n);
    const used = new Set();

    function backtrack(idx) {
      if (idx === n) return true;
      const candidates = shuffled[idx];
      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        const key = candidate.toLowerCase();
        if (used.has(key)) continue;
        used.add(key);
        chosen[idx] = candidate;
        if (backtrack(idx + 1)) return true;
        used.delete(key);
      }
      return false;
    }

    return backtrack(0) ? chosen : null;
  }

  function isMaximizedMode() {
    return document.body.classList.contains('slots-maximized');
  }

  function syncMaximizeButtonsLock() {
    if (toggleMaximizeBtn) toggleMaximizeBtn.disabled = isSpinning;
    if (exitMaximizeBtn) exitMaximizeBtn.disabled = isSpinning;
  }

  function resyncRestingReelsLayout() {
    syncReelItemHeight();
    fontFitCache.clear();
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
  }

  function setMaximizedMode(next) {
    if (isSpinning) return;
    const enable = Boolean(next);
    if (enable === isMaximizedMode()) return;

    if (enable) {
      setDrawerOpen(settingsDrawer, toggleSettingsBtn, 'settings-open', false);
      setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', false);
      setDrawerOpen(historyDrawer, toggleHistoryBtn, 'history-open', false);
    }

    document.body.classList.toggle('slots-maximized', enable);
    if (toggleMaximizeBtn) {
      toggleMaximizeBtn.classList.toggle('active', enable);
      toggleMaximizeBtn.setAttribute('aria-pressed', String(enable));
    }
    if (exitMaximizeBtn) {
      exitMaximizeBtn.classList.toggle('hidden', !enable);
    }

    // Force synchronous reflow so reel height and text fitting match immediately
    if (reelsContainer) void reelsContainer.offsetHeight;
    resyncRestingReelsLayout();
    requestAnimationFrame(() => {
      if (!isSpinning) resyncRestingReelsLayout();
    });
  }

  function toggleMaximizedMode() {
    setMaximizedMode(!isMaximizedMode());
  }

  // ── Layout & Reel Sizing ──
  function syncReelItemHeight() {
    const firstVisibleCol = reelColumns.find((col) => !col.classList.contains('hidden-panel'));
    const colHeight = firstVisibleCol ? firstVisibleCol.getBoundingClientRect().height : 0;
    if (colHeight > 0) {
      itemHeight = colHeight / 3;
      reelsContainer.style.setProperty('--reel-item-height', `${itemHeight}px`);
    }
  }

  function getBaseFontSizeForPanels(panelCount) {
    if (isMaximizedMode()) {
      const vw = window.innerWidth || 1280;
      const byHeight = Math.max(24, Math.round(itemHeight * (panelCount === 1 ? 0.44 : panelCount === 2 ? 0.36 : 0.30)));
      if (panelCount === 1) return Math.min(88, Math.max(44, Math.min(byHeight, Math.round(vw * 0.052))));
      if (panelCount === 2) return Math.min(68, Math.max(34, Math.min(byHeight, Math.round(vw * 0.038))));
      return Math.min(52, Math.max(26, Math.min(byHeight, Math.round(vw * 0.028))));
    }
    if (panelCount === 1) return 32;
    if (panelCount === 2) return 22;
    return 16;
  }

  function fitReelItemText(element) {
    if (!element) return;

    const maximized = isMaximizedMode();
    const baseSize = getBaseFontSizeForPanels(settings.panelCount);
    const minSize = maximized ? 18 : 11;
    const width = Math.round(element.clientWidth);
    const height = Math.round(element.clientHeight);

    if (width <= 0 || height <= 0) {
      element.style.fontSize = `${baseSize}px`;
      return;
    }

    const cacheKey = `${maximized ? 'max' : 'norm'}:${settings.panelCount}:${width}x${height}:${element.textContent}`;
    if (fontFitCache.has(cacheKey)) {
      element.style.fontSize = `${fontFitCache.get(cacheKey)}px`;
      return;
    }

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
    items.forEach((label) => {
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

  // ── Custom Panel Items List (Edit / Hide / Remove) ──
  function renderCustomItemsList(panelIdx) {
    const listEl = customItemsListEls[panelIdx];
    const countEl = customItemsCountEls[panelIdx];
    const unhideBtn = customUnhideBtns[panelIdx];
    if (!listEl) return;

    const items = parseCustomLines(settings.panels[panelIdx].customText);
    const hiddenSet = hiddenCustomByPanel[panelIdx];
    const activeCount = items.filter((it) => !hiddenSet.has(it.toLowerCase())).length;

    if (countEl) {
      countEl.textContent = `${activeCount} / ${items.length} active`;
    }
    if (unhideBtn) {
      unhideBtn.classList.toggle('hidden', hiddenSet.size === 0);
    }

    listEl.innerHTML = '';
    items.forEach((item, idx) => {
      const li = document.createElement('li');
      const isHidden = hiddenSet.has(item.toLowerCase());
      li.className = `custom-item-row${isHidden ? ' is-hidden-item' : ''}`;

      if (editingCustomItem[panelIdx] === idx) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'roster-inline-input';
        input.value = item;
        input.maxLength = 80;

        const saveEdit = () => {
          const nextVal = input.value.replace(/\s+/g, ' ').trim();
          if (!nextVal) {
            showToast('Item cannot be blank.');
            return;
          }
          const lowerNext = nextVal.toLowerCase();
          const duplicate = items.some((other, j) => j !== idx && other.toLowerCase() === lowerNext);
          if (duplicate) {
            showToast(`"${nextVal}" is already in this list.`);
            return;
          }
          const wasHidden = hiddenSet.has(item.toLowerCase());
          if (wasHidden) {
            hiddenSet.delete(item.toLowerCase());
            hiddenSet.add(lowerNext);
          }
          items[idx] = nextVal;
          editingCustomItem[panelIdx] = null;
          settings.panels[panelIdx].customText = items.join('\n');
          panelListTextareas[panelIdx].value = settings.panels[panelIdx].customText;
          saveSettings();
          renderCustomItemsList(panelIdx);
          refreshReelsAndStatus();
        };

        const cancelEdit = () => {
          editingCustomItem[panelIdx] = null;
          renderCustomItemsList(panelIdx);
        };

        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelEdit();
          }
        });

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'row-chip-btn is-save-pill';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', saveEdit);

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'row-chip-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', cancelEdit);

        li.appendChild(input);
        li.appendChild(saveBtn);
        li.appendChild(cancelBtn);
        listEl.appendChild(li);
        setTimeout(() => { input.focus(); input.select(); }, 0);
        return;
      }

      const span = document.createElement('span');
      span.className = 'custom-item-text';
      span.textContent = item;
      span.title = item;

      const actions = document.createElement('div');
      actions.className = 'roster-row-actions';

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = `row-chip-btn ${isHidden ? 'is-hidden-pill' : 'is-active-pill'}`;
      visBtn.textContent = isHidden ? 'Hidden' : 'Active';
      visBtn.addEventListener('click', () => {
        const key = item.toLowerCase();
        if (hiddenSet.has(key)) hiddenSet.delete(key);
        else hiddenSet.add(key);
        renderCustomItemsList(panelIdx);
        refreshReelsAndStatus();
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'row-chip-btn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        editingCustomItem[panelIdx] = idx;
        renderCustomItemsList(panelIdx);
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'row-chip-btn is-remove-pill';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        removeCustomItem(panelIdx, item);
      });

      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(removeBtn);

      li.appendChild(span);
      li.appendChild(actions);
      listEl.appendChild(li);
    });
  }

  function renderAllCustomItemsLists() {
    [0, 1, 2].forEach((idx) => renderCustomItemsList(idx));
  }

  function removeCustomItem(panelIdx, itemName) {
    const items = parseCustomLines(settings.panels[panelIdx].customText);
    const key = String(itemName || '').trim().toLowerCase();
    const next = items.filter((it) => it.toLowerCase() !== key);
    if (next.length === items.length) return false;
    hiddenCustomByPanel[panelIdx].delete(key);
    editingCustomItem[panelIdx] = null;
    settings.panels[panelIdx].customText = next.join('\n');
    panelListTextareas[panelIdx].value = settings.panels[panelIdx].customText;
    saveSettings();
    renderCustomItemsList(panelIdx);
    refreshReelsAndStatus();
    return true;
  }

  // ── UI Sync Functions ──
  function applySettingsToUI() {
    reelsContainer.setAttribute('data-panels', String(settings.panelCount));

    reelColumns.forEach((col, idx) => {
      col.classList.toggle('hidden-panel', idx >= settings.panelCount);
    });

    panelCountButtons.forEach((btn) => {
      const count = Number(btn.getAttribute('data-panels'));
      btn.classList.toggle('active', count === settings.panelCount);
    });

    if (uniqueEntriesToggle) {
      uniqueEntriesToggle.checked = Boolean(settings.uniqueEntries);
    }

    const isJackpot = settings.mode === 'jackpot';
    modeJackpotBtn.classList.toggle('active', isJackpot);
    modeCustomBtn.classList.toggle('active', !isJackpot);
    customPanelsConfig.classList.toggle('hidden', isJackpot);
    activeModeBadgeEl.textContent = isJackpot ? 'Roster Mode' : 'Custom Lists';

    spinDurationInput.value = String(settings.spinDuration);
    spinDurationValue.textContent = `${settings.spinDuration}s`;

    panelConfigCards.forEach((card, idx) => {
      card.classList.toggle('inactive-panel', idx >= settings.panelCount);
    });

    [0, 1, 2].forEach((idx) => {
      if (panelLabelInputs[idx]) panelLabelInputs[idx].value = settings.panels[idx].label;
      panelSourceSelects[idx].value = settings.panels[idx].source;
      panelListTextareas[idx].value = settings.panels[idx].customText;
      if (customPanelEditors[idx]) {
        customPanelEditors[idx].classList.toggle('hidden', settings.panels[idx].source !== 'custom');
      }
    });

    renderAllCustomItemsLists();
  }

  function renderTankSelector() {
    if (!window.ArcadeStore) return;
    const names = window.ArcadeStore.getTankNames();
    const activeName = window.ArcadeStore.getActiveTankName();

    tankSelect.innerHTML = '';
    names.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      if (name === activeName) opt.selected = true;
      tankSelect.appendChild(opt);
    });
  }

  function clearPendingRemoveConfirm() {
    pendingRemoveKey = null;
    if (pendingRemoveTimer) {
      clearTimeout(pendingRemoveTimer);
      pendingRemoveTimer = null;
    }
  }

  function renderRosterSidebar() {
    const { tankName, allStudents, presentNames } = getActiveRosterState();
    activeSectionNameEl.textContent = tankName;
    activeReadyCountEl.textContent = `${presentNames.length} Ready`;
    rosterPresentBadge.textContent = `${presentNames.length} / ${allStudents.length}`;

    renderTankSelector();
    renderHistoryDrawer();
    studentListEl.innerHTML = '';

    if (allStudents.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.style.cssText = 'text-align:center; padding:18px 10px; color:var(--text-muted); font-size:0.84rem;';
      emptyLi.textContent = 'No students in this section yet. Add or paste names above.';
      studentListEl.appendChild(emptyLi);
      return;
    }

    allStudents.forEach((student) => {
      const rowKey = student.id || student.name;
      const li = document.createElement('li');
      li.className = 'roster-student-item' + (student.absent ? ' absent' : '');

      const dot = document.createElement('span');
      dot.className = 'roster-student-dot';
      dot.style.backgroundColor = `hsl(${student.hue}, 78%, 54%)`;
      li.appendChild(dot);

      if (editingStudentKey === rowKey) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'roster-inline-input';
        input.value = student.name;
        input.maxLength = 80;
        input.setAttribute('aria-label', `Edit name for ${student.name}`);

        const saveRename = () => {
          if (!window.ArcadeStore) return;
          const res = window.ArcadeStore.renameStudent(tankName, rowKey, input.value);
          if (!res || !res.ok) {
            showSlotsPasteStatus((res && res.error) || 'Could not rename student.');
            input.focus();
            return;
          }
          editingStudentKey = null;
          showSlotsPasteStatus(`Renamed to "${res.student.name}".`);
        };

        const cancelRename = () => {
          editingStudentKey = null;
          renderRosterSidebar();
        };

        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            saveRename();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelRename();
          }
        });

        const actions = document.createElement('div');
        actions.className = 'roster-row-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'row-chip-btn is-save-pill';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', saveRename);

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'row-chip-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', cancelRename);

        actions.appendChild(saveBtn);
        actions.appendChild(cancelBtn);
        li.appendChild(input);
        li.appendChild(actions);
        studentListEl.appendChild(li);
        setTimeout(() => { input.focus(); input.select(); }, 0);
        return;
      }

      const nameSpan = document.createElement('span');
      nameSpan.className = 'roster-student-name';
      nameSpan.textContent = student.name;
      nameSpan.title = student.name;

      const actions = document.createElement('div');
      actions.className = 'roster-row-actions';

      // 1. Visibility / Hide Toggle Pill (Active / Hidden)
      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = `row-chip-btn ${student.absent ? 'is-hidden-pill' : 'is-active-pill'}`;
      visBtn.textContent = student.absent ? 'Hidden' : 'Active';
      visBtn.title = student.absent ? 'Unhide student for upcoming spins' : 'Hide student from upcoming spins';
      visBtn.setAttribute('aria-pressed', String(!student.absent));
      visBtn.addEventListener('click', () => {
        clearPendingRemoveConfirm();
        if (window.ArcadeStore) {
          window.ArcadeStore.toggleStudentAttendance(tankName, student.name);
        }
      });

      // 2. Edit Button
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'row-chip-btn';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('aria-label', `Edit ${student.name}`);
      editBtn.addEventListener('click', () => {
        clearPendingRemoveConfirm();
        editingStudentKey = rowKey;
        renderRosterSidebar();
      });

      // 3. Remove Button (Local: inline Confirm?; Static Arcade: immediate + Undo toast)
      const isConfirming = !IS_STATIC_ARCADE && pendingRemoveKey === rowKey;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = `row-chip-btn ${isConfirming ? 'is-confirm-pill' : 'is-remove-pill'}`;
      removeBtn.textContent = isConfirming ? 'Confirm?' : 'Remove';
      removeBtn.setAttribute('aria-label', isConfirming ? `Confirm remove ${student.name}` : `Remove ${student.name}`);
      removeBtn.addEventListener('click', () => {
        if (!window.ArcadeStore) return;
        if (IS_STATIC_ARCADE) {
          const removedName = student.name;
          const wasAbsent = Boolean(student.absent);
          const ok = window.ArcadeStore.removeStudent(tankName, rowKey);
          if (ok) {
            showToast(`Removed "${removedName}".`, {
              onUndo: () => {
                window.ArcadeStore.addStudents(tankName, [removedName]);
                if (wasAbsent) window.ArcadeStore.setAbsent(tankName, removedName, true);
              }
            });
          }
          return;
        }

        if (pendingRemoveKey === rowKey) {
          clearPendingRemoveConfirm();
          window.ArcadeStore.removeStudent(tankName, rowKey);
          showSlotsPasteStatus(`Removed "${student.name}" from ${tankName}.`);
        } else {
          clearPendingRemoveConfirm();
          pendingRemoveKey = rowKey;
          pendingRemoveTimer = setTimeout(() => {
            pendingRemoveKey = null;
            renderRosterSidebar();
          }, 4200);
          renderRosterSidebar();
        }
      });

      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(removeBtn);

      li.appendChild(nameSpan);
      li.appendChild(actions);
      studentListEl.appendChild(li);
    });
  }

  function refreshReelsAndStatus() {
    const { presentNames } = getActiveRosterState();
    renderRosterSidebar();

    if (isSpinning) return;

    syncReelItemHeight();

    const readiness = evaluateSpinReadiness(presentNames);

    for (let i = 0; i < settings.panelCount; i++) {
      const pool = readiness.activePools[i].pool;
      const fallback = getPanelEffectiveSource(i) === 'roster'
        ? 'No Students'
        : `Empty Panel ${i + 1}`;
      currentSlices[i] = getRestingSlice(pool, fallback);

      reelTracks[i].style.transition = 'none';
      reelTracks[i].style.transform = 'translateY(0px)';
      populateTrack(reelTracks[i], currentSlices[i]);
    }

    if (!readiness.canSpin) {
      spinBtn.disabled = true;
      if (readiness.reason === 'insufficient-unique' && insufficientPoolNotice && insufficientPoolText) {
        spinStatusHint.classList.add('hidden');
        insufficientPoolText.textContent = readiness.noticeText;
        if (noticeUnhideAllBtn) {
          noticeUnhideAllBtn.classList.toggle('hidden', !hasAnyHiddenEntries());
        }
        insufficientPoolNotice.classList.remove('hidden');
      } else {
        if (insufficientPoolNotice) insufficientPoolNotice.classList.add('hidden');
        spinStatusHint.classList.remove('hidden');
        spinStatusHint.textContent = readiness.noticeText;
      }
    } else {
      spinBtn.disabled = false;
      if (insufficientPoolNotice) insufficientPoolNotice.classList.add('hidden');
      spinStatusHint.classList.remove('hidden');
      const uniqueTag = settings.panelCount > 1 && settings.uniqueEntries ? ' • Unique' : '';
      spinStatusHint.textContent = settings.mode === 'jackpot'
        ? `${presentNames.length} ready • ${settings.panelCount} Panel${settings.panelCount > 1 ? 's' : ''}${uniqueTag}`
        : `Custom Lists • ${settings.panelCount} Panel${settings.panelCount > 1 ? 's' : ''}${uniqueTag}`;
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
      const batch = shuffleCopy(pool);
      items.push(...batch);
    }

    const otherItems = pool.filter((entry) => entry !== chosenItem);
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
    return new Promise((resolve) => {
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
    const readiness = evaluateSpinReadiness(presentNames);
    if (!readiness.canSpin) {
      refreshReelsAndStatus();
      return;
    }

    // Determine winning items across active panels
    let chosenItems = null;
    if (settings.uniqueEntries && settings.panelCount > 1) {
      chosenItems = pickDistinctAcrossPanels(readiness.activePools);
      if (!chosenItems) {
        if (insufficientPoolNotice && insufficientPoolText) {
          spinStatusHint.classList.add('hidden');
          insufficientPoolText.textContent = `Not enough unique entries for ${settings.panelCount} panels — unhide entries or switch panels`;
          if (noticeUnhideAllBtn) {
            noticeUnhideAllBtn.classList.toggle('hidden', !hasAnyHiddenEntries());
          }
          insufficientPoolNotice.classList.remove('hidden');
        }
        return;
      }
    } else {
      chosenItems = readiness.activePools.map((p) => pickRandom(p.pool));
    }

    clearTimeout(modalTimerId);
    closeResultModal();
    if (reelsPayline) reelsPayline.classList.remove('win-pulse');
    syncReelItemHeight();

    isSpinning = true;
    spinBtn.disabled = true;
    syncMaximizeButtonsLock();
    if (insufficientPoolNotice) insufficientPoolNotice.classList.add('hidden');
    spinStatusHint.classList.remove('hidden');
    spinStatusHint.textContent = 'Spinning...';
    notifyParentGameEvent('classcade:game-status', { game: 'slots', status: 'spinning', studentName: '' });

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

    const resultEntries = chosenItems.map((name, idx) => ({
      panelIdx: idx,
      badge: getPanelBadgeLabel(idx),
      name,
      source: readiness.activePools[idx].source,
      status: 'kept'
    }));

    const spinPromises = [];
    for (let i = 0; i < settings.panelCount; i++) {
      const minItems = Math.max(18, Math.round((durations[i] / 1000) * 14));
      const trackData = buildSpinTrackItems(readiness.activePools[i].pool, currentSlices[i], chosenItems[i], minItems);
      currentSlices[i] = trackData.finalSlice;
      spinPromises.push(animateReel(reelTracks[i], trackData.items, trackData.targetIndex, durations[i], i));
    }

    Promise.all(spinPromises).then(() => {
      spinStatusHint.textContent = chosenItems.length === 1
        ? `Selected: ${chosenItems[0]}`
        : `Selected ${chosenItems.length} entries`;

      const firstRosterPick = resultEntries.find((e) => e.source === 'roster');
      const pickedLabel = firstRosterPick ? firstRosterPick.name : chosenItems.join(', ');
      notifyParentGameEvent('classcade:game-status', {
        game: 'slots',
        status: 'stopped',
        studentName: pickedLabel
      });
      notifyParentGameEvent('classcade:picked-student', {
        game: 'slots',
        studentName: pickedLabel
      });

      const historyId = recordSpinInHistory(resultEntries);

      if (reelsPayline) {
        reelsPayline.classList.remove('win-pulse');
        void reelsPayline.offsetWidth;
        reelsPayline.classList.add('win-pulse');
      }

      modalTimerId = setTimeout(() => {
        isSpinning = false;
        syncMaximizeButtonsLock();
        if (reelsPayline) reelsPayline.classList.remove('win-pulse');
        if (pendingRosterRefresh) {
          pendingRosterRefresh = false;
          refreshReelsAndStatus();
        } else {
          refreshReelsAndStatus();
        }
        showResultModal(resultEntries, historyId);
      }, 600);
    });
  }

  // ── Full-Screen Confetti Particle System ──
  const CONFETTI_COLORS = ['#0C459B', '#1C8BE3', '#8DC4F0', '#f59e0b', '#10b981'];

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

    for (let i = 0; i < 110; i++) {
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

  // ── Vertical Result Modal & Hide vs. Remove Actions ──
  function applyEntryAction(entryIdx, action) {
    const entry = currentResultEntries[entryIdx];
    if (!entry || entry.status !== 'kept') return;

    const activeTankName = getActiveSectionKey();

    if (action === 'hide') {
      if (entry.source === 'roster') {
        if (window.ArcadeStore) {
          window.ArcadeStore.setAbsent(activeTankName, entry.name, true);
        }
      } else {
        hiddenCustomByPanel[entry.panelIdx].add(entry.name.toLowerCase());
        renderCustomItemsList(entry.panelIdx);
        refreshReelsAndStatus();
      }
      entry.status = 'hidden';
      updateHistoryEntryStatus(currentResultHistoryId, entryIdx, 'hidden');
    } else if (action === 'remove') {
      if (entry.source === 'roster') {
        if (window.ArcadeStore) {
          window.ArcadeStore.removeStudent(activeTankName, entry.name);
        }
      } else {
        removeCustomItem(entry.panelIdx, entry.name);
      }
      entry.status = 'removed';
      updateHistoryEntryStatus(currentResultHistoryId, entryIdx, 'removed');
    }

    renderResultEntries();
  }

  function renderResultEntries() {
    if (!resultEntriesList) return;
    const isSingle = currentResultEntries.length === 1;

    if (resultModeBadge) {
      resultModeBadge.textContent = isSingle
        ? '1 Panel'
        : `${currentResultEntries.length} Panels`;
    }
    if (resultModalTitle) {
      resultModalTitle.textContent = isSingle ? 'Spin Result' : 'Spin Results';
    }

    resultEntriesList.innerHTML = '';

    currentResultEntries.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'result-entry-row'
        + (isSingle ? ' is-single-panel' : '')
        + (entry.status === 'hidden' ? ' is-hidden-entry' : '')
        + (entry.status === 'removed' ? ' is-removed-entry' : '');

      const main = document.createElement('div');
      main.className = 'result-entry-main';

      if (!isSingle) {
        const badge = document.createElement('span');
        badge.className = 'result-entry-badge';
        badge.textContent = entry.badge;
        main.appendChild(badge);
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'result-entry-name';
      nameEl.textContent = entry.name;
      main.appendChild(nameEl);
      row.appendChild(main);

      if (entry.status === 'hidden' || entry.status === 'removed') {
        const pill = document.createElement('span');
        pill.className = `result-entry-status-pill ${entry.status === 'hidden' ? 'is-hidden' : 'is-removed'}`;
        pill.textContent = entry.status === 'hidden' ? 'Hidden' : 'Removed';
        row.appendChild(pill);
      } else if (!isSingle) {
        const actions = document.createElement('div');
        actions.className = 'result-entry-actions';

        const hideBtn = document.createElement('button');
        hideBtn.type = 'button';
        hideBtn.className = 'btn btn-outline-blue result-row-btn';
        hideBtn.textContent = 'Hide';
        hideBtn.addEventListener('click', () => applyEntryAction(idx, 'hide'));

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-outline-danger result-row-btn';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => applyEntryAction(idx, 'remove'));

        actions.appendChild(hideBtn);
        actions.appendChild(removeBtn);
        row.appendChild(actions);
      }

      resultEntriesList.appendChild(row);
    });

    const hasUnresolved = currentResultEntries.some((e) => e.status === 'kept');
    if (hideAllResultBtn) {
      hideAllResultBtn.textContent = isSingle ? 'Hide Entry' : 'Hide All';
      hideAllResultBtn.disabled = !hasUnresolved;
    }
    if (removeAllResultBtn) {
      removeAllResultBtn.textContent = isSingle ? 'Remove Entry' : 'Remove All';
      removeAllResultBtn.disabled = !hasUnresolved;
    }
  }

  function showResultModal(resultEntries, historyId) {
    currentResultEntries = resultEntries.map((e) => ({ ...e }));
    currentResultHistoryId = historyId;
    renderResultEntries();

    resultModal.classList.remove('hidden');
    launchConfetti();
    if (canPlayGameAudio() && window.AudioEngine) {
      window.AudioEngine.playJackpotSound();
    }
    if (keepCloseResultBtn) keepCloseResultBtn.focus();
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

  if (hideAllResultBtn) {
    hideAllResultBtn.addEventListener('click', () => {
      currentResultEntries.forEach((entry, idx) => {
        if (entry.status === 'kept') {
          applyEntryAction(idx, 'hide');
        }
      });
    });
  }

  if (removeAllResultBtn) {
    removeAllResultBtn.addEventListener('click', () => {
      currentResultEntries.forEach((entry, idx) => {
        if (entry.status === 'kept') {
          applyEntryAction(idx, 'remove');
        }
      });
    });
  }

  if (keepCloseResultBtn) {
    keepCloseResultBtn.addEventListener('click', () => {
      closeResultModal();
    });
  }

  resultModal.addEventListener('click', (event) => {
    if (event.target === resultModal) {
      closeResultModal();
    }
  });

  // ── Drawer Toggles ──
  function setDrawerOpen(drawerEl, toggleBtn, bodyClass, open) {
    if (!drawerEl || !toggleBtn) return;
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
    if (shouldOpen) {
      setDrawerOpen(historyDrawer, toggleHistoryBtn, 'history-open', false);
    }
    setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', shouldOpen);
  });

  closeRosterBtn.addEventListener('click', () => {
    setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', false);
  });

  if (toggleHistoryBtn && historyDrawer) {
    toggleHistoryBtn.addEventListener('click', () => {
      const shouldOpen = historyDrawer.classList.contains('hidden');
      if (shouldOpen) {
        setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', false);
        renderHistoryDrawer();
      }
      setDrawerOpen(historyDrawer, toggleHistoryBtn, 'history-open', shouldOpen);
    });
  }

  if (closeHistoryBtn && historyDrawer) {
    closeHistoryBtn.addEventListener('click', () => {
      setDrawerOpen(historyDrawer, toggleHistoryBtn, 'history-open', false);
    });
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => {
      const sectionKey = getActiveSectionKey();
      historyStore.bySection[sectionKey] = { nextNumber: 1, items: [] };
      saveHistoryStore();
      renderHistoryDrawer();
      showToast('Cleared spin history.');
    });
  }

  if (noticeUnhideAllBtn) {
    noticeUnhideAllBtn.addEventListener('click', () => {
      unhideAllEntries();
      showToast('All hidden entries restored.');
    });
  }

  // ── Settings Interactions ──
  panelCountButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isSpinning) return;
      settings.panelCount = Number(btn.getAttribute('data-panels'));
      saveSettings();
      applySettingsToUI();
      refreshReelsAndStatus();
    });
  });

  if (uniqueEntriesToggle) {
    uniqueEntriesToggle.addEventListener('change', () => {
      settings.uniqueEntries = Boolean(uniqueEntriesToggle.checked);
      saveSettings();
      refreshReelsAndStatus();
    });
  }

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

  panelLabelInputs.forEach((inputEl, idx) => {
    if (!inputEl) return;
    inputEl.addEventListener('input', () => {
      settings.panels[idx].label = inputEl.value.trim() || `Panel ${idx + 1}`;
      saveSettings();
    });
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
      renderCustomItemsList(idx);
      refreshReelsAndStatus();
    });
  });

  customUnhideBtns.forEach((btn, idx) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      hiddenCustomByPanel[idx].clear();
      renderCustomItemsList(idx);
      refreshReelsAndStatus();
    });
  });

  // ── Roster Sidebar Interactions ──
  tankSelect.addEventListener('change', () => {
    editingStudentKey = null;
    clearPendingRemoveConfirm();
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
    unhideAllEntries();
    showSlotsPasteStatus('All hidden entries restored.');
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
      showSlotsPasteStatus('Cannot delete the only remaining section.');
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

  [addTankModal, renameTankModal, deleteTankModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  if (toggleMaximizeBtn) {
    toggleMaximizeBtn.addEventListener('click', toggleMaximizedMode);
  }
  if (exitMaximizeBtn) {
    exitMaximizeBtn.addEventListener('click', () => setMaximizedMode(false));
  }

  // ── Spin Triggers & Global Shortcuts ──
  spinBtn.addEventListener('click', handleSpin);

  document.addEventListener('keydown', (event) => {
    const activeEl = document.activeElement;
    const tag = activeEl && activeEl.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(activeEl && activeEl.isContentEditable);

    if (event.key === 'Escape') {
      const hasModalOpen =
        (resultModal && !resultModal.classList.contains('hidden')) ||
        (addTankModal && !addTankModal.classList.contains('hidden')) ||
        (renameTankModal && !renameTankModal.classList.contains('hidden')) ||
        (deleteTankModal && !deleteTankModal.classList.contains('hidden'));
      if (hasModalOpen) {
        closeResultModal();
        addTankModal.classList.add('hidden');
        renameTankModal.classList.add('hidden');
        deleteTankModal.classList.add('hidden');
        return;
      }

      const hasDrawerOpen =
        (settingsDrawer && !settingsDrawer.classList.contains('hidden')) ||
        (rosterSidebar && !rosterSidebar.classList.contains('hidden')) ||
        (historyDrawer && !historyDrawer.classList.contains('hidden'));
      if (hasDrawerOpen) {
        setDrawerOpen(settingsDrawer, toggleSettingsBtn, 'settings-open', false);
        setDrawerOpen(rosterSidebar, toggleRosterBtn, 'roster-open', false);
        setDrawerOpen(historyDrawer, toggleHistoryBtn, 'history-open', false);
        return;
      }

      if (isMaximizedMode() && !isSpinning) {
        setMaximizedMode(false);
      }
      return;
    }

    if (!isTyping && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'f') {
      const hasCrudModalOpen =
        (addTankModal && !addTankModal.classList.contains('hidden')) ||
        (renameTankModal && !renameTankModal.classList.contains('hidden')) ||
        (deleteTankModal && !deleteTankModal.classList.contains('hidden'));
      if (!hasCrudModalOpen && !isSpinning) {
        event.preventDefault();
        toggleMaximizedMode();
      }
      return;
    }

    if (event.code === 'Space' && !isTyping) {
      event.preventDefault();
      if (!resultModal.classList.contains('hidden')) {
        closeResultModal();
      } else if (!spinBtn.disabled) {
        handleSpin();
      }
    }
  });

  window.addEventListener('resize', () => {
    resizeConfettiCanvas();
    resyncRestingReelsLayout();
  });

  if (typeof ResizeObserver !== 'undefined' && reelsContainer) {
    let lastObservedHeight = 0;
    const ro = new ResizeObserver(() => {
      const h = Math.round(reelsContainer.getBoundingClientRect().height);
      if (h > 0 && h !== lastObservedHeight) {
        lastObservedHeight = h;
        resyncRestingReelsLayout();
      }
    });
    ro.observe(reelsContainer);
  }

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
      unhideAllEntries();
      notifyParentGameEvent('classcade:game-status', { game: 'slots', status: 'ready', studentName: '' });
    } else if (data.command === 'RELOAD_SECTION') {
      refreshReelsAndStatus();
    }
  });

  // ── Initialize ──
  function init() {
    resizeConfettiCanvas();
    applySettingsToUI();
    renderHistoryDrawer();
    refreshReelsAndStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
