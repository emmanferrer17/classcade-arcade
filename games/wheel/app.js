/**
 * =====================================================================
 * Classcade - Spin the Wheel Randomizer
 * Path: /games/wheel/app.js
 * High-DPI HTML5 Canvas 360-degree wheel, Web Audio peg-tick & landing
 * chime, collapsible drawer, Daily Attendance sync, and embedded
 * dormant-by-default audio gating (?embedded=1).
 * =====================================================================
 */

'use strict';

(function () {
  // Alternating high-contrast shades of our blue palette
  const WEDGE_PALETTE = [
    { fill: '#0C459B', text: '#FFFFFF' },
    { fill: '#1C8BE3', text: '#FFFFFF' },
    { fill: '#5BA8EA', text: '#0C459B' },
    { fill: '#8DC4F0', text: '#0C459B' },
    { fill: '#CBE4FA', text: '#0C459B' }
  ];

  // ── Embedded Mode & Dormant Audio Gating ──
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbeddedIframe = (() => {
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    return inIframe || urlParams.get('embedded') === '1';
  })();

  if (isEmbeddedIframe && document.body) {
    document.body.classList.add('is-embedded');
  }

  let isOverlayActive = !isEmbeddedIframe;
  let allowAudio = !isEmbeddedIframe;
  let userMuted = false;

  // Dedicated Web Audio Context for crisp peg ticks & victory chime
  let wheelAudioCtx = null;

  function canPlayWheelAudio() {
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
      // ignore DOM errors
    }
  }

  function suspendWheelAudio() {
    pauseAllHtmlAudioElements();
    if (wheelAudioCtx && wheelAudioCtx.state !== 'closed' && wheelAudioCtx.state !== 'suspended') {
      try {
        wheelAudioCtx.suspend().catch(() => {});
      } catch {
        // ignore suspend errors
      }
    }
    if (window.AudioEngine && typeof window.AudioEngine.deactivateOverlay === 'function') {
      if (!isOverlayActive) {
        window.AudioEngine.deactivateOverlay();
      } else if (typeof window.AudioEngine.suspend === 'function') {
        window.AudioEngine.suspend();
      }
    }
  }

  function getWheelAudioContext() {
    if (!canPlayWheelAudio()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!wheelAudioCtx) {
      wheelAudioCtx = new AudioCtx();
    }
    if (wheelAudioCtx.state === 'suspended') {
      wheelAudioCtx.resume().catch(() => {});
    }
    return wheelAudioCtx;
  }

  function syncAudioEngineGate() {
    if (window.AudioEngine) {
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
    if (!canPlayWheelAudio()) {
      suspendWheelAudio();
    } else if (wheelAudioCtx && wheelAudioCtx.state === 'suspended') {
      wheelAudioCtx.resume().catch(() => {});
    }
  }

  function playPegTickSound(speedRatio = 0.5) {
    if (!canPlayWheelAudio()) return;
    const ctx = getWheelAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Crisp wooden/plastic peg click
      const startFreq = 920 + Math.min(1, Math.max(0, speedRatio)) * 340;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.024);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch {
      // ignore audio node errors
    }
  }

  function playWinChimeSound() {
    if (!canPlayWheelAudio()) return;
    if (window.AudioEngine && typeof window.AudioEngine.playJackpotSound === 'function') {
      window.AudioEngine.playJackpotSound();
      return;
    }
    const ctx = getWheelAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const start = now + i * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // ignore audio node errors
    }
  }

  // Enforce initial dormant gate immediately
  syncAudioEngineGate();

  // ── DOM References ──
  const wheelSourceStatusText = document.getElementById('wheelSourceStatusText');
  const wheelRemainingBadge = document.getElementById('wheelRemainingBadge');
  const wheelMuteBtn = document.getElementById('wheelMuteBtn');
  const toggleWheelDrawerBtn = document.getElementById('toggleWheelDrawerBtn');
  const wheelDrawer = document.getElementById('wheelDrawer');
  const closeWheelDrawerBtn = document.getElementById('closeWheelDrawerBtn');

  const wheelStageTitle = document.getElementById('wheelStageTitle');
  const wheelCanvasShell = document.getElementById('wheelCanvasShell');
  const wheelCanvas = document.getElementById('wheelCanvas');
  const ctx = wheelCanvas ? wheelCanvas.getContext('2d') : null;
  const spinWheelBtn = document.getElementById('spinWheelBtn');
  const wheelSpinHint = document.getElementById('wheelSpinHint');

  // Drawer controls
  const sourceRosterBtn = document.getElementById('sourceRosterBtn');
  const sourceCustomBtn = document.getElementById('sourceCustomBtn');
  const rosterSourcePanel = document.getElementById('rosterSourcePanel');
  const customSourcePanel = document.getElementById('customSourcePanel');
  const wheelSectionSelect = document.getElementById('wheelSectionSelect');
  const wheelQuickAddInput = document.getElementById('wheelQuickAddInput');
  const wheelQuickAddBtn = document.getElementById('wheelQuickAddBtn');
  const wheelLoadCurrentBtn = document.getElementById('wheelLoadCurrentBtn');
  const wheelBulkPasteInput = document.getElementById('wheelBulkPasteInput');
  const wheelDetectedCount = document.getElementById('wheelDetectedCount');
  const wheelSplitCommasChk = document.getElementById('wheelSplitCommasChk');
  const wheelPasteStatus = document.getElementById('wheelPasteStatus');
  const wheelAddListBtn = document.getElementById('wheelAddListBtn');
  const wheelReplaceListBtn = document.getElementById('wheelReplaceListBtn');
  const wheelCustomSelect = document.getElementById('wheelCustomSelect');
  const newCustomWheelBtn = document.getElementById('newCustomWheelBtn');
  const editCustomWheelBtn = document.getElementById('editCustomWheelBtn');
  const deleteCustomWheelBtn = document.getElementById('deleteCustomWheelBtn');

  // Inline custom wheel editor
  const customWheelFormSection = document.getElementById('customWheelFormSection');
  const customWheelFormTitle = document.getElementById('customWheelFormTitle');
  const customWheelNameInput = document.getElementById('customWheelNameInput');
  const customWheelQuickEntryInput = document.getElementById('customWheelQuickEntryInput');
  const customWheelQuickEntryBtn = document.getElementById('customWheelQuickEntryBtn');
  const customWheelEntriesInput = document.getElementById('customWheelEntriesInput');
  const customWheelDetectedCount = document.getElementById('customWheelDetectedCount');
  const customWheelSplitCommasChk = document.getElementById('customWheelSplitCommasChk');
  const customWheelPasteStatus = document.getElementById('customWheelPasteStatus');
  const customWheelRemoveChk = document.getElementById('customWheelRemoveChk');
  const saveCustomWheelBtn = document.getElementById('saveCustomWheelBtn');
  const cancelCustomWheelBtn = document.getElementById('cancelCustomWheelBtn');

  // Winner behavior & pool
  const removeWinnerToggle = document.getElementById('removeWinnerToggle');
  const wheelPickedCount = document.getElementById('wheelPickedCount');
  const wheelPoolRemainingCount = document.getElementById('wheelPoolRemainingCount');
  const resetWheelPoolBtn = document.getElementById('resetWheelPoolBtn');

  // Modals
  const winnerModal = document.getElementById('winnerModal');
  const winnerModalSourceBadge = document.getElementById('winnerModalSourceBadge');
  const winnerAnnouncementName = document.getElementById('winnerAnnouncementName');
  const dismissWinnerBtn = document.getElementById('dismissWinnerBtn');
  const spinAgainWinnerBtn = document.getElementById('spinAgainWinnerBtn');

  const deleteWheelModal = document.getElementById('deleteWheelModal');
  const deleteWheelModalText = document.getElementById('deleteWheelModalText');
  const cancelDeleteWheelBtn = document.getElementById('cancelDeleteWheelBtn');
  const confirmDeleteWheelBtn = document.getElementById('confirmDeleteWheelBtn');

  // ── Wheel State ──
  let sourceType = 'roster'; // 'roster' | 'custom'
  let customWheelId = '';
  let customSlideTitle = '';
  let removeAfterSpin = true; // Auto-defaults ON for roster, OFF for custom wheels
  let pickedKeys = new Set(); // Track picked entries (lowercased) without mutating rosters
  let status = 'ready'; // 'ready' | 'spinning' | 'stopped'
  let currentWinner = '';
  let frozenSpinEntries = null; // Keep winning wedge visible while Winner Modal is open
  let editingWheelId = null;

  // Canvas & Animation State
  let canvasSize = 480;
  let rotation = 0; // radians
  let pointerDeflection = 0; // radians bounce on peg pass
  let spinRafId = null;
  let lastTickWedgeIndex = -1;

  // ── Data Helpers ──
  function getActiveSectionName() {
    if (window.ArcadeStore) return window.ArcadeStore.getActiveTankName();
    return 'Class';
  }

  function getSavedCustomWheels() {
    if (window.ArcadeStore && typeof window.ArcadeStore.getCustomWheels === 'function') {
      return window.ArcadeStore.getCustomWheels();
    }
    return [];
  }

  function getSelectedCustomWheel() {
    const wheels = getSavedCustomWheels();
    if (wheels.length === 0) return null;
    if (customWheelId) {
      const match = wheels.find((w) => w.id === customWheelId);
      if (match) return match;
    }
    customWheelId = wheels[0].id;
    return wheels[0];
  }

  function getFullSourceEntries() {
    if (sourceType === 'custom') {
      const wheel = getSelectedCustomWheel();
      return wheel && Array.isArray(wheel.entries) ? wheel.entries.slice() : [];
    }
    if (window.ArcadeStore) {
      const activeName = window.ArcadeStore.getActiveTankName();
      return window.ArcadeStore.getPresentStudents(activeName).map((s) => s.name);
    }
    return [];
  }

  function getRemainingEntries() {
    const all = getFullSourceEntries();
    if (!removeAfterSpin || pickedKeys.size === 0) {
      return all;
    }
    return all.filter((entry) => !pickedKeys.has(entry.toLowerCase()));
  }

  function getDisplayEntries() {
    if (status === 'stopped' && Array.isArray(frozenSpinEntries) && frozenSpinEntries.length > 0) {
      return frozenSpinEntries;
    }
    return getRemainingEntries();
  }

  function getWedgeStyle(index, total) {
    const len = WEDGE_PALETTE.length;
    let colorIdx = index % len;
    // Prevent last wedge from matching wedge 0 when total % paletteLength === 1
    if (total > 1 && index === total - 1 && colorIdx === 0) {
      colorIdx = 2;
    }
    return WEDGE_PALETTE[colorIdx];
  }

  /**
   * Compute which wedge index sits directly under the 12 o'clock pointer (-PI/2).
   */
  function getWedgeIndexAtPointer(rotRad, count) {
    if (count <= 0) return -1;
    const arc = (Math.PI * 2) / count;
    const pointerAngle = -Math.PI / 2;
    let rel = (pointerAngle - rotRad) % (Math.PI * 2);
    if (rel < 0) rel += Math.PI * 2;
    return Math.floor(rel / arc) % count;
  }

  // ── Parent Messaging (Presenter Mode / Audience Window) ──
  function postToParent(payload) {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(payload, '*');
      } catch {
        // ignore cross-origin postMessage errors
      }
    }
  }

  function emitWheelState() {
    const fullEntries = getFullSourceEntries();
    const remainingEntries = getRemainingEntries();
    const selectedCustom = sourceType === 'custom' ? getSelectedCustomWheel() : null;

    postToParent({
      type: 'WHEEL_STATE',
      status,
      winner: currentWinner,
      sourceType,
      sectionName: getActiveSectionName(),
      customWheelId: selectedCustom ? selectedCustom.id : '',
      customWheelName: selectedCustom ? selectedCustom.name : '',
      removeAfterSpin: Boolean(removeAfterSpin),
      remainingCount: remainingEntries.length,
      totalCount: fullEntries.length
    });
  }

  // ── Canvas Sizing & Rendering ──
  function resizeWheelCanvas() {
    if (!wheelCanvas || !wheelCanvasShell || !ctx) return;
    const rect = wheelCanvasShell.getBoundingClientRect();
    const avail = Math.floor(Math.min(rect.width, rect.height));
    const size = Math.max(240, Math.min(700, avail || 460));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);

    canvasSize = size;
    wheelCanvas.width = Math.floor(size * dpr);
    wheelCanvas.height = Math.floor(size * dpr);
    wheelCanvas.style.width = `${size}px`;
    wheelCanvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWheel();
  }

  function truncateLabel(context, text, maxWidth) {
    const str = String(text || '').trim();
    if (context.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 2 && context.measureText(`${out}...`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}...`;
  }

  function drawWheel() {
    if (!ctx || !wheelCanvas) return;
    const size = canvasSize;
    const cx = size / 2;
    const cy = size / 2 + 6;
    const radius = Math.max(80, size / 2 - 26);

    ctx.clearRect(0, 0, size, size);

    const entries = getDisplayEntries();
    const count = entries.length;

    // Outer frosted shadow halo & navy rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowColor = 'rgba(12, 69, 155, 0.16)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
    ctx.strokeStyle = '#8DC4F0';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (count === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#E4F1FD';
      ctx.fill();
      ctx.strokeStyle = '#8DC4F0';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0C459B';
      ctx.font = '700 18px Outfit, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No Entries Available', cx, cy - 10);

      ctx.fillStyle = '#4B6B8E';
      ctx.font = '600 13px Outfit, -apple-system, sans-serif';
      ctx.fillText('Reset Pool or add entries in Settings', cx, cy + 16);
      drawPointer(cx, cy - radius - 8);
      return;
    }

    const arc = (Math.PI * 2) / count;
    const innerHubRadius = Math.max(24, Math.min(40, radius * 0.16));

    // Auto-scaled radial font size so 3 to 45 entries remain crisp and legible
    const arcChordAtMid = radius * 0.68 * Math.sin(Math.min(Math.PI / 4, arc / 2)) * 2;
    const fontSize = Math.max(10, Math.min(22, Math.floor(arcChordAtMid * 0.56)));
    const labelMaxWidth = radius - innerHubRadius - 26;

    // Draw wedges
    for (let i = 0; i < count; i++) {
      const startAngle = rotation + i * arc;
      const endAngle = startAngle + arc;
      const midAngle = startAngle + arc / 2;
      const style = getWedgeStyle(i, count);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = style.fill;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = count > 24 ? 1 : 2;
      ctx.stroke();

      // Radial label
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(midAngle);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = style.text;
      ctx.font = `700 ${fontSize}px Outfit, -apple-system, BlinkMacSystemFont, sans-serif`;
      const label = truncateLabel(ctx, entries[i], labelMaxWidth);
      ctx.fillText(label, radius - 16, 0);
      ctx.restore();
    }

    // Rim pegs at every wedge boundary
    for (let i = 0; i < count; i++) {
      const angle = rotation + i * arc;
      const px = cx + Math.cos(angle) * (radius + 4);
      const py = cy + Math.sin(angle) * (radius + 4);
      ctx.beginPath();
      ctx.arc(px, py, count > 28 ? 2.6 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#0C459B';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Center hub cap
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerHubRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(12, 69, 155, 0.2)';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, innerHubRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#1C8BE3';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#0C459B';
    ctx.font = `800 ${Math.max(10, Math.floor(innerHubRadius * 0.42))}px Outfit, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(status === 'spinning' ? '...' : 'SPIN', cx, cy + 0.5);

    // Top 12 o'clock pointer marker
    drawPointer(cx, cy - radius - 8);
  }

  function drawPointer(tipAnchorX, topY) {
    ctx.save();
    ctx.translate(tipAnchorX, topY);
    ctx.rotate(pointerDeflection);

    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(-14, -4);
    ctx.lineTo(14, -4);
    ctx.closePath();

    ctx.fillStyle = '#0C459B';
    ctx.shadowColor = 'rgba(12, 69, 155, 0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pointer pivot dot
    ctx.beginPath();
    ctx.arc(0, 1, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#8DC4F0';
    ctx.fill();
    ctx.restore();
  }

  // ── Spin Physics (~4.2–5.0s smooth ease-out deceleration) ──
  function stopSpinAnimation() {
    if (spinRafId !== null) {
      cancelAnimationFrame(spinRafId);
      spinRafId = null;
    }
  }

  function startSpin() {
    if (status === 'spinning') return;

    // Close winner modal cleanly if spinning directly from stopped state
    if (status === 'stopped') {
      closeWinnerModal(false);
    }

    const entries = getRemainingEntries();
    if (entries.length === 0) {
      renderAllUI();
      return;
    }

    if (canPlayWheelAudio()) {
      getWheelAudioContext();
      if (window.AudioEngine) window.AudioEngine.unlock();
    }

    frozenSpinEntries = entries.slice();
    status = 'spinning';
    currentWinner = '';
    if (wheelCanvas) wheelCanvas.classList.add('is-spinning');
    renderAllUI();
    emitWheelState();

    const startRotation = rotation;
    const extraTurns = 6 + Math.floor(Math.random() * 4); // 6 to 9 full turns
    const randomOffset = Math.random() * Math.PI * 2;
    const totalDelta = extraTurns * Math.PI * 2 + randomOffset;
    const durationMs = 4200 + Math.random() * 800; // ~4.2s - 5.0s
    const startTime = performance.now();
    lastTickWedgeIndex = getWedgeIndexAtPointer(rotation, entries.length);

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic ease-out deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const speedRatio = Math.pow(1 - t, 3);

      rotation = startRotation + totalDelta * eased;

      const currentWedge = getWedgeIndexAtPointer(rotation, entries.length);
      if (currentWedge !== lastTickWedgeIndex && currentWedge >= 0) {
        lastTickWedgeIndex = currentWedge;
        pointerDeflection = -0.22 - speedRatio * 0.14;
        playPegTickSound(speedRatio);
      }

      // Spring pointer deflection gently back to 0
      pointerDeflection *= 0.82;
      if (Math.abs(pointerDeflection) < 0.005) pointerDeflection = 0;

      drawWheel();

      if (t < 1) {
        spinRafId = requestAnimationFrame(step);
      } else {
        spinRafId = null;
        pointerDeflection = 0;
        rotation = rotation % (Math.PI * 2);
        const winningIdx = getWedgeIndexAtPointer(rotation, entries.length);
        const winner = entries[winningIdx] || entries[0] || '';

        currentWinner = winner;
        status = 'stopped';
        if (removeAfterSpin && winner) {
          pickedKeys.add(winner.toLowerCase());
        }
        if (wheelCanvas) wheelCanvas.classList.remove('is-spinning');
        drawWheel();
        playWinChimeSound();
        showWinnerModal(winner);
        renderAllUI();
        emitWheelState();
      }
    }

    stopSpinAnimation();
    spinRafId = requestAnimationFrame(step);
  }

  function showWinnerModal(winnerText) {
    if (!winnerModal) return;
    const selectedCustom = sourceType === 'custom' ? getSelectedCustomWheel() : null;
    if (winnerModalSourceBadge) {
      winnerModalSourceBadge.textContent = sourceType === 'custom' && selectedCustom
        ? selectedCustom.name
        : `Section ${getActiveSectionName()}`;
    }
    if (winnerAnnouncementName) {
      winnerAnnouncementName.textContent = winnerText || 'Selected';
    }
    winnerModal.classList.remove('hidden');
  }

  function closeWinnerModal(emit = true) {
    if (winnerModal) {
      winnerModal.classList.add('hidden');
    }
    frozenSpinEntries = null;
    if (status === 'stopped') {
      status = 'ready';
    }
    renderAllUI();
    drawWheel();
    if (emit) {
      emitWheelState();
    }
  }

  function resetPool(emit = true) {
    if (status === 'spinning') return;
    pickedKeys.clear();
    frozenSpinEntries = null;
    currentWinner = '';
    if (winnerModal) winnerModal.classList.add('hidden');
    status = 'ready';
    renderAllUI();
    drawWheel();
    if (emit) {
      emitWheelState();
    }
  }

  // ── Source & Settings Management ──
  function applySourceSelection(nextType, nextWheelId = null, explicitRemoveAfterSpin = null, emit = true) {
    if (status === 'spinning') return;
    const normalizedType = nextType === 'custom' ? 'custom' : 'roster';
    const wheels = getSavedCustomWheels();

    if (normalizedType === 'custom' && wheels.length > 0) {
      sourceType = 'custom';
      if (nextWheelId && wheels.some((w) => w.id === nextWheelId)) {
        customWheelId = nextWheelId;
      } else if (!customWheelId || !wheels.some((w) => w.id === customWheelId)) {
        customWheelId = wheels[0].id;
      }
      const chosen = getSelectedCustomWheel();
      removeAfterSpin = typeof explicitRemoveAfterSpin === 'boolean'
        ? explicitRemoveAfterSpin
        : Boolean(chosen ? chosen.removeAfterSpin : false);
    } else if (normalizedType === 'custom' && wheels.length === 0) {
      sourceType = 'custom';
      customWheelId = '';
      removeAfterSpin = typeof explicitRemoveAfterSpin === 'boolean' ? explicitRemoveAfterSpin : false;
    } else {
      sourceType = 'roster';
      removeAfterSpin = typeof explicitRemoveAfterSpin === 'boolean' ? explicitRemoveAfterSpin : true;
    }

    pickedKeys.clear();
    frozenSpinEntries = null;
    currentWinner = '';
    if (winnerModal) winnerModal.classList.add('hidden');
    status = 'ready';

    renderAllUI();
    drawWheel();
    if (emit) {
      emitWheelState();
    }
  }

  function renderDrawerSelectors() {
    // Sections dropdown
    if (wheelSectionSelect && window.ArcadeStore) {
      const names = window.ArcadeStore.getTankNames();
      const active = window.ArcadeStore.getActiveTankName();
      wheelSectionSelect.innerHTML = '';
      names.forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = `Section ${name}`;
        if (name === active) opt.selected = true;
        wheelSectionSelect.appendChild(opt);
      });
    }

    // Custom wheels dropdown
    if (wheelCustomSelect) {
      const wheels = getSavedCustomWheels();
      wheelCustomSelect.innerHTML = '';
      if (wheels.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'No custom wheels yet';
        wheelCustomSelect.appendChild(opt);
      } else {
        if (!customWheelId || !wheels.some((w) => w.id === customWheelId)) {
          customWheelId = wheels[0].id;
        }
        wheels.forEach((w) => {
          const opt = document.createElement('option');
          opt.value = w.id;
          opt.textContent = `${w.name} (${w.entries.length})`;
          if (w.id === customWheelId) opt.selected = true;
          wheelCustomSelect.appendChild(opt);
        });
      }
      const hasWheel = wheels.length > 0;
      if (editCustomWheelBtn) editCustomWheelBtn.disabled = !hasWheel;
      if (deleteCustomWheelBtn) deleteCustomWheelBtn.disabled = !hasWheel;
    }
  }

  function renderAllUI() {
    renderDrawerSelectors();

    const full = getFullSourceEntries();
    const remaining = getRemainingEntries();
    const pickedNum = Math.max(0, full.length - remaining.length);
    const selectedCustom = sourceType === 'custom' ? getSelectedCustomWheel() : null;

    if (wheelStageTitle) {
      if (customSlideTitle) {
        wheelStageTitle.textContent = customSlideTitle;
        wheelStageTitle.classList.remove('hidden');
      } else {
        wheelStageTitle.classList.add('hidden');
      }
    }

    if (wheelSourceStatusText) {
      wheelSourceStatusText.textContent = sourceType === 'custom'
        ? `Wheel: ${selectedCustom ? selectedCustom.name : 'None'}`
        : `Section: ${getActiveSectionName()}`;
    }

    if (wheelRemainingBadge) {
      wheelRemainingBadge.textContent = `${remaining.length} of ${full.length} Ready`;
    }

    if (wheelMuteBtn) {
      wheelMuteBtn.textContent = userMuted ? 'Sound: Muted' : 'Sound: On';
      wheelMuteBtn.setAttribute('aria-pressed', String(userMuted));
    }

    if (sourceRosterBtn) sourceRosterBtn.classList.toggle('active', sourceType === 'roster');
    if (sourceCustomBtn) sourceCustomBtn.classList.toggle('active', sourceType === 'custom');
    if (rosterSourcePanel) rosterSourcePanel.classList.toggle('hidden', sourceType !== 'roster');
    if (customSourcePanel) customSourcePanel.classList.toggle('hidden', sourceType !== 'custom');

    if (removeWinnerToggle) {
      removeWinnerToggle.checked = Boolean(removeAfterSpin);
    }
    if (wheelPickedCount) wheelPickedCount.textContent = String(pickedNum);
    if (wheelPoolRemainingCount) wheelPoolRemainingCount.textContent = String(remaining.length);

    if (spinWheelBtn) {
      if (status === 'spinning') {
        spinWheelBtn.textContent = 'Spinning...';
        spinWheelBtn.disabled = true;
      } else if (remaining.length === 0) {
        spinWheelBtn.textContent = 'Spin Wheel';
        spinWheelBtn.disabled = true;
      } else {
        spinWheelBtn.textContent = 'Spin Wheel';
        spinWheelBtn.disabled = false;
      }
    }

    if (wheelSpinHint) {
      if (status === 'spinning') {
        wheelSpinHint.textContent = 'Spinning...';
      } else if (status === 'stopped' && currentWinner) {
        wheelSpinHint.textContent = `Selected: ${currentWinner}`;
      } else if (remaining.length === 0 && full.length > 0) {
        wheelSpinHint.textContent = 'All entries have been picked. Click Reset Pool in Settings.';
      } else if (full.length === 0) {
        wheelSpinHint.textContent = sourceType === 'custom'
          ? 'Create a custom wheel in Settings to begin.'
          : 'No present students available in this section.';
      } else {
        wheelSpinHint.textContent = `${remaining.length} entr${remaining.length === 1 ? 'y' : 'ies'} on wheel — press Space or click Spin`;
      }
    }
  }

  function parseWheelNames(rawText, splitCommas = false) {
    if (window.ArcadeStore && typeof window.ArcadeStore.parseNameList === 'function') {
      return window.ArcadeStore.parseNameList(rawText, { splitCommas });
    }
    return String(rawText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  }

  function showInlineStatus(el, msg) {
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function formatWheelBatchMsg(result, sourceLabel = '', noun = 'name') {
    const suffix = sourceLabel ? ` ${sourceLabel}` : '';
    const plural = (n) => (n === 1 ? noun : (noun === 'entry' ? 'entries' : `${noun}s`));
    if (result.added > 0 && result.skipped > 0) {
      return `Added ${result.added} ${plural(result.added)}${suffix} (skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}).`;
    }
    if (result.added > 0) {
      return `Added ${result.added} ${plural(result.added)}${suffix}.`;
    }
    if (result.skipped > 0) {
      return `Skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} — all ${plural(2)} are already in this list.`;
    }
    return `No valid ${plural(2)} detected.`;
  }

  function updateWheelRosterDetectedCount() {
    if (!wheelBulkPasteInput || !wheelDetectedCount) return;
    const splitCommas = Boolean(wheelSplitCommasChk && wheelSplitCommasChk.checked);
    const parsed = parseWheelNames(wheelBulkPasteInput.value, splitCommas);
    wheelDetectedCount.textContent = `${parsed.length} name${parsed.length === 1 ? '' : 's'} detected`;
  }

  function updateCustomWheelDetectedCount() {
    if (!customWheelEntriesInput || !customWheelDetectedCount) return;
    const splitCommas = Boolean(customWheelSplitCommasChk && customWheelSplitCommasChk.checked);
    const parsed = parseWheelNames(customWheelEntriesInput.value, splitCommas);
    customWheelDetectedCount.textContent = `${parsed.length} entr${parsed.length === 1 ? 'y' : 'ies'} detected`;
  }

  // ── Inline Custom Wheel CRUD Form ──
  function openCustomWheelForm(existingWheel = null) {
    if (!customWheelFormSection) return;
    editingWheelId = existingWheel ? existingWheel.id : null;
    if (customWheelFormTitle) {
      customWheelFormTitle.textContent = existingWheel ? 'Edit Custom Wheel' : 'Create Custom Wheel';
    }
    if (customWheelNameInput) {
      customWheelNameInput.value = existingWheel ? existingWheel.name : '';
    }
    if (customWheelQuickEntryInput) {
      customWheelQuickEntryInput.value = '';
    }
    if (customWheelEntriesInput) {
      customWheelEntriesInput.value = existingWheel ? existingWheel.entries.join('\n') : '';
    }
    if (customWheelSplitCommasChk) {
      customWheelSplitCommasChk.checked = false;
    }
    if (customWheelRemoveChk) {
      customWheelRemoveChk.checked = existingWheel ? Boolean(existingWheel.removeAfterSpin) : false;
    }
    showInlineStatus(customWheelPasteStatus, '');
    updateCustomWheelDetectedCount();
    customWheelFormSection.classList.remove('hidden');
    if (customWheelNameInput) customWheelNameInput.focus();
  }

  function closeCustomWheelForm() {
    editingWheelId = null;
    showInlineStatus(customWheelPasteStatus, '');
    if (customWheelFormSection) {
      customWheelFormSection.classList.add('hidden');
    }
  }

  function saveCustomWheelFromForm() {
    if (!window.ArcadeStore) return;
    const name = (customWheelNameInput ? customWheelNameInput.value : '').trim();
    const splitCommas = Boolean(customWheelSplitCommasChk && customWheelSplitCommasChk.checked);
    const rawLines = parseWheelNames(customWheelEntriesInput ? customWheelEntriesInput.value : '', splitCommas);

    if (!name) {
      if (customWheelNameInput) customWheelNameInput.focus();
      return;
    }
    if (rawLines.length < 2) {
      showInlineStatus(customWheelPasteStatus, 'Add at least 2 entries to save a custom wheel.');
      if (customWheelEntriesInput) customWheelEntriesInput.focus();
      return;
    }

    const saved = window.ArcadeStore.saveCustomWheel({
      id: editingWheelId || undefined,
      name,
      entries: rawLines,
      removeAfterSpin: Boolean(customWheelRemoveChk && customWheelRemoveChk.checked)
    });

    closeCustomWheelForm();
    if (saved) {
      applySourceSelection('custom', saved.id, saved.removeAfterSpin, true);
    }
  }

  // ── Drawer & Control Events ──
  function setDrawerOpen(open) {
    if (!wheelDrawer) return;
    wheelDrawer.classList.toggle('hidden', !open);
    if (toggleWheelDrawerBtn) {
      toggleWheelDrawerBtn.classList.toggle('active', open);
      toggleWheelDrawerBtn.setAttribute('aria-expanded', String(open));
    }
  }

  if (toggleWheelDrawerBtn) {
    toggleWheelDrawerBtn.addEventListener('click', () => {
      const open = wheelDrawer ? wheelDrawer.classList.contains('hidden') : false;
      setDrawerOpen(open);
    });
  }
  if (closeWheelDrawerBtn) {
    closeWheelDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
  }

  if (wheelMuteBtn) {
    wheelMuteBtn.addEventListener('click', () => {
      userMuted = !userMuted;
      syncAudioEngineGate();
      renderAllUI();
    });
  }

  if (sourceRosterBtn) {
    sourceRosterBtn.addEventListener('click', () => {
      closeCustomWheelForm();
      applySourceSelection('roster', null, null, true);
    });
  }
  if (sourceCustomBtn) {
    sourceCustomBtn.addEventListener('click', () => {
      applySourceSelection('custom', customWheelId, null, true);
    });
  }
  if (wheelSectionSelect) {
    wheelSectionSelect.addEventListener('change', () => {
      if (window.ArcadeStore) {
        window.ArcadeStore.setActiveTank(wheelSectionSelect.value);
      }
      pickedKeys.clear();
      showInlineStatus(wheelPasteStatus, '');
      renderAllUI();
      drawWheel();
      emitWheelState();
    });
  }

  // Active Section Roster Quick Add & Bulk Paste
  function handleWheelQuickAddStudent() {
    if (!wheelQuickAddInput || !window.ArcadeStore) return;
    const parsed = parseWheelNames(wheelQuickAddInput.value, false);
    if (parsed.length === 0) return;
    const activeName = window.ArcadeStore.getActiveTankName();
    const res = window.ArcadeStore.addStudents(activeName, parsed);
    wheelQuickAddInput.value = '';
    showInlineStatus(wheelPasteStatus, formatWheelBatchMsg(res, '', 'name'));
    wheelQuickAddInput.focus();
  }

  if (wheelQuickAddBtn) {
    wheelQuickAddBtn.addEventListener('click', handleWheelQuickAddStudent);
  }
  if (wheelQuickAddInput) {
    wheelQuickAddInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleWheelQuickAddStudent();
      }
    });
    wheelQuickAddInput.addEventListener('paste', (e) => {
      if (!window.ArcadeStore) return;
      const pasted = e.clipboardData ? e.clipboardData.getData('text') : '';
      const parsed = parseWheelNames(pasted, false);
      if (parsed.length >= 2) {
        e.preventDefault();
        const activeName = window.ArcadeStore.getActiveTankName();
        const res = window.ArcadeStore.addStudents(activeName, parsed);
        wheelQuickAddInput.value = '';
        showInlineStatus(wheelPasteStatus, formatWheelBatchMsg(res, 'from clipboard', 'name'));
      }
    });
  }

  if (wheelLoadCurrentBtn && wheelBulkPasteInput) {
    wheelLoadCurrentBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const activeName = window.ArcadeStore.getActiveTankName();
      const students = window.ArcadeStore.getStudents(activeName);
      wheelBulkPasteInput.value = students.map((s) => s.name).join('\n');
      updateWheelRosterDetectedCount();
      showInlineStatus(wheelPasteStatus, `Loaded ${students.length} current name${students.length === 1 ? '' : 's'} into the editor.`);
      wheelBulkPasteInput.focus();
    });
  }
  if (wheelBulkPasteInput) {
    wheelBulkPasteInput.addEventListener('input', updateWheelRosterDetectedCount);
  }
  if (wheelSplitCommasChk) {
    wheelSplitCommasChk.addEventListener('change', updateWheelRosterDetectedCount);
  }
  if (wheelAddListBtn && wheelBulkPasteInput) {
    wheelAddListBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const splitCommas = Boolean(wheelSplitCommasChk && wheelSplitCommasChk.checked);
      const parsed = parseWheelNames(wheelBulkPasteInput.value, splitCommas);
      if (parsed.length === 0) {
        showInlineStatus(wheelPasteStatus, 'Paste or type student names first.');
        return;
      }
      const activeName = window.ArcadeStore.getActiveTankName();
      const res = window.ArcadeStore.addStudents(activeName, parsed);
      if (res.added > 0) {
        wheelBulkPasteInput.value = '';
        updateWheelRosterDetectedCount();
      }
      showInlineStatus(wheelPasteStatus, formatWheelBatchMsg(res, '', 'name'));
    });
  }
  if (wheelReplaceListBtn && wheelBulkPasteInput) {
    wheelReplaceListBtn.addEventListener('click', () => {
      if (!window.ArcadeStore) return;
      const splitCommas = Boolean(wheelSplitCommasChk && wheelSplitCommasChk.checked);
      const parsed = parseWheelNames(wheelBulkPasteInput.value, splitCommas);
      const activeName = window.ArcadeStore.getActiveTankName();
      pickedKeys.clear();
      window.ArcadeStore.setTankStudents(activeName, parsed);
      wheelBulkPasteInput.value = '';
      updateWheelRosterDetectedCount();
      showInlineStatus(wheelPasteStatus, `Replaced "${activeName}" with ${parsed.length} name${parsed.length === 1 ? '' : 's'}.`);
    });
  }

  // Custom Wheel Quick Entry & Paste Interception
  function appendCustomWheelEntries(parsedEntries, sourceLabel = '') {
    if (!customWheelEntriesInput) return;
    const splitCommas = Boolean(customWheelSplitCommasChk && customWheelSplitCommasChk.checked);
    const existing = parseWheelNames(customWheelEntriesInput.value, splitCommas);
    const seen = new Set(existing.map((e) => e.toLowerCase()));
    let added = 0;
    let skipped = 0;
    parsedEntries.forEach((entry) => {
      const key = entry.toLowerCase();
      if (seen.has(key)) {
        skipped += 1;
        return;
      }
      seen.add(key);
      existing.push(entry);
      added += 1;
    });
    customWheelEntriesInput.value = existing.join('\n');
    updateCustomWheelDetectedCount();
    showInlineStatus(customWheelPasteStatus, formatWheelBatchMsg({ added, skipped }, sourceLabel, 'entry'));
  }

  function handleCustomWheelQuickEntry() {
    if (!customWheelQuickEntryInput) return;
    const parsed = parseWheelNames(customWheelQuickEntryInput.value, false);
    if (parsed.length === 0) return;
    customWheelQuickEntryInput.value = '';
    appendCustomWheelEntries(parsed);
    customWheelQuickEntryInput.focus();
  }

  if (customWheelQuickEntryBtn) {
    customWheelQuickEntryBtn.addEventListener('click', handleCustomWheelQuickEntry);
  }
  if (customWheelQuickEntryInput) {
    customWheelQuickEntryInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleCustomWheelQuickEntry();
      }
    });
    customWheelQuickEntryInput.addEventListener('paste', (e) => {
      const pasted = e.clipboardData ? e.clipboardData.getData('text') : '';
      const parsed = parseWheelNames(pasted, false);
      if (parsed.length >= 2) {
        e.preventDefault();
        customWheelQuickEntryInput.value = '';
        appendCustomWheelEntries(parsed, 'from clipboard');
      }
    });
  }
  if (customWheelEntriesInput) {
    customWheelEntriesInput.addEventListener('input', updateCustomWheelDetectedCount);
  }
  if (customWheelSplitCommasChk) {
    customWheelSplitCommasChk.addEventListener('change', updateCustomWheelDetectedCount);
  }
  if (wheelCustomSelect) {
    wheelCustomSelect.addEventListener('change', () => {
      const chosenId = wheelCustomSelect.value;
      if (chosenId) {
        applySourceSelection('custom', chosenId, null, true);
      }
    });
  }

  if (newCustomWheelBtn) {
    newCustomWheelBtn.addEventListener('click', () => openCustomWheelForm(null));
  }
  if (editCustomWheelBtn) {
    editCustomWheelBtn.addEventListener('click', () => {
      const selected = getSelectedCustomWheel();
      if (selected) openCustomWheelForm(selected);
    });
  }
  if (deleteCustomWheelBtn) {
    deleteCustomWheelBtn.addEventListener('click', () => {
      const selected = getSelectedCustomWheel();
      if (!selected || !deleteWheelModal) return;
      if (deleteWheelModalText) {
        deleteWheelModalText.textContent = `Delete custom wheel "${selected.name}" permanently?`;
      }
      deleteWheelModal.classList.remove('hidden');
    });
  }
  if (cancelDeleteWheelBtn) {
    cancelDeleteWheelBtn.addEventListener('click', () => {
      if (deleteWheelModal) deleteWheelModal.classList.add('hidden');
    });
  }
  if (confirmDeleteWheelBtn) {
    confirmDeleteWheelBtn.addEventListener('click', () => {
      const selected = getSelectedCustomWheel();
      if (deleteWheelModal) deleteWheelModal.classList.add('hidden');
      if (selected && window.ArcadeStore) {
        window.ArcadeStore.deleteCustomWheel(selected.id);
        customWheelId = '';
        const remaining = getSavedCustomWheels();
        if (remaining.length > 0) {
          applySourceSelection('custom', remaining[0].id, null, true);
        } else {
          applySourceSelection('roster', null, null, true);
        }
      }
    });
  }
  if (deleteWheelModal) {
    deleteWheelModal.addEventListener('click', (e) => {
      if (e.target === deleteWheelModal) deleteWheelModal.classList.add('hidden');
    });
  }

  if (saveCustomWheelBtn) {
    saveCustomWheelBtn.addEventListener('click', saveCustomWheelFromForm);
  }
  if (cancelCustomWheelBtn) {
    cancelCustomWheelBtn.addEventListener('click', closeCustomWheelForm);
  }

  if (removeWinnerToggle) {
    removeWinnerToggle.addEventListener('change', () => {
      removeAfterSpin = Boolean(removeWinnerToggle.checked);
      renderAllUI();
      drawWheel();
      emitWheelState();
    });
  }

  if (resetWheelPoolBtn) {
    resetWheelPoolBtn.addEventListener('click', () => resetPool(true));
  }

  if (spinWheelBtn) {
    spinWheelBtn.addEventListener('click', startSpin);
  }
  if (wheelCanvas) {
    wheelCanvas.addEventListener('click', () => {
      if (status !== 'spinning' && (!winnerModal || winnerModal.classList.contains('hidden'))) {
        startSpin();
      }
    });
  }

  if (dismissWinnerBtn) {
    dismissWinnerBtn.addEventListener('click', () => closeWinnerModal(true));
  }
  if (spinAgainWinnerBtn) {
    spinAgainWinnerBtn.addEventListener('click', () => {
      closeWinnerModal(false);
      startSpin();
    });
  }
  if (winnerModal) {
    winnerModal.addEventListener('click', (e) => {
      if (e.target === winnerModal) closeWinnerModal(true);
    });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement && document.activeElement.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
      (document.activeElement && document.activeElement.isContentEditable);

    if (event.key === 'Escape') {
      if (deleteWheelModal && !deleteWheelModal.classList.contains('hidden')) {
        deleteWheelModal.classList.add('hidden');
        return;
      }
      if (winnerModal && !winnerModal.classList.contains('hidden')) {
        closeWinnerModal(true);
        return;
      }
      if (wheelDrawer && !wheelDrawer.classList.contains('hidden')) {
        setDrawerOpen(false);
        return;
      }
    }

    if (isTyping) return;

    if (event.key === 'm' || event.key === 'M') {
      userMuted = !userMuted;
      syncAudioEngineGate();
      renderAllUI();
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      if (winnerModal && !winnerModal.classList.contains('hidden')) {
        closeWinnerModal(false);
        startSpin();
      } else {
        startSpin();
      }
    }
  });

  // Guarded first-interaction audio unlock (strictly dormant while embedded & inactive)
  ['click', 'pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    document.addEventListener(evt, () => {
      if (!canPlayWheelAudio()) return;
      getWheelAudioContext();
      if (window.AudioEngine) window.AudioEngine.unlock();
    }, { passive: true });
  });

  // ── Lifecycle & Remote Command postMessage Bridge ──
  function handleWheelCommand(command, payload = {}) {
    switch (command) {
      case 'WHEEL_SPIN':
        startSpin();
        break;
      case 'WHEEL_DISMISS':
        closeWinnerModal(true);
        break;
      case 'WHEEL_SPIN_AGAIN':
        closeWinnerModal(false);
        startSpin();
        break;
      case 'WHEEL_SET_SOURCE': {
        const nextType = payload.sourceType === 'custom' ? 'custom' : 'roster';
        const nextId = payload.customWheelId || payload.wheelId || null;
        const explicitRemove = typeof payload.removeAfterSpin === 'boolean' ? payload.removeAfterSpin : null;
        applySourceSelection(nextType, nextId, explicitRemove, true);
        break;
      }
      case 'WHEEL_TOGGLE_REMOVE': {
        removeAfterSpin = typeof payload.removeAfterSpin === 'boolean'
          ? payload.removeAfterSpin
          : !removeAfterSpin;
        renderAllUI();
        drawWheel();
        emitWheelState();
        break;
      }
      case 'WHEEL_RESET_POOL':
      case 'RESET_POOL':
        resetPool(true);
        break;
      case 'ROSTER_UPDATED':
      case 'RELOAD_SECTION':
        // Daily attendance / section update: preserve pickedKeys for active section
        if (command === 'RELOAD_SECTION') {
          pickedKeys.clear();
        }
        renderAllUI();
        drawWheel();
        emitWheelState();
        break;
      default:
        break;
    }
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || !data.type) return;

    if (data.type === 'OVERLAY_ACTIVATE') {
      isOverlayActive = true;
      allowAudio = Boolean(data.allowAudio);
      syncAudioEngineGate();
      if (canPlayWheelAudio()) {
        getWheelAudioContext();
      }
      emitWheelState();
      return;
    }

    if (data.type === 'OVERLAY_DEACTIVATE') {
      isOverlayActive = false;
      allowAudio = false;
      suspendWheelAudio();
      return;
    }

    if (data.type === 'WHEEL_CONFIGURE') {
      const cfg = data.config && typeof data.config === 'object' ? data.config : data;
      if (typeof cfg.title === 'string') {
        customSlideTitle = cfg.title.trim();
      }
      const nextSource = cfg.sourceType === 'custom' ? 'custom' : 'roster';
      const nextWheelId = cfg.customWheelId || cfg.wheelId || null;
      const explicitRemove = typeof cfg.removeAfterSpin === 'boolean' ? cfg.removeAfterSpin : null;
      applySourceSelection(nextSource, nextWheelId, explicitRemove, true);
      return;
    }

    if (data.type === 'ROSTER_UPDATED') {
      // Do not clear already-picked winners when Daily Attendance changes
      renderAllUI();
      drawWheel();
      emitWheelState();
      return;
    }

    if (data.type === 'classcade:game-command') {
      handleWheelCommand(data.command, data.payload || data);
    }
  });

  // ── ArcadeStore Subscriptions ──
  if (window.ArcadeStore) {
    window.ArcadeStore.subscribe((state) => {
      if (state && (state.action === 'set_active_tank' || state.action === 'restore_backup')) {
        pickedKeys.clear();
      }
      renderAllUI();
      drawWheel();
      emitWheelState();
    });
  }

  // ── Bootstrap ──
  function init() {
    const qSource = urlParams.get('source');
    const qWheelId = urlParams.get('wheelId');
    const qRemove = urlParams.get('removeAfterSpin');
    const qTitle = urlParams.get('title');

    if (qTitle) {
      customSlideTitle = qTitle.trim();
    }

    const explicitRemove = qRemove === '1' || qRemove === 'true'
      ? true
      : (qRemove === '0' || qRemove === 'false' ? false : null);

    if (qSource === 'custom') {
      applySourceSelection('custom', qWheelId, explicitRemove, false);
    } else {
      applySourceSelection('roster', null, explicitRemove, false);
    }

    resizeWheelCanvas();
    if (typeof ResizeObserver !== 'undefined' && wheelCanvasShell) {
      const ro = new ResizeObserver(() => resizeWheelCanvas());
      ro.observe(wheelCanvasShell);
    }
    window.addEventListener('resize', resizeWheelCanvas);
    emitWheelState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
