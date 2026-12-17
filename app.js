/**
 * =====================================================================
 * Classcade Arcade - Standalone Static Hub Controller
 * Path: /arcade-template/app.js
 * 100% browser-local (zero server APIs, zero WebSockets, zero SW).
 * Driven by ./games-manifest.json and window.ArcadeStore (static mode).
 * =====================================================================
 */

'use strict';

(function () {
  const Store = window.ArcadeStore;
  if (!Store) {
    console.error('[ClasscadeArcade] Missing window.ArcadeStore.');
    return;
  }

  // Fallback manifest when opened directly via file:// without HTTP fetch
  const FALLBACK_MANIFEST = [
    {
      id: 'hook',
      title: 'Fish Hook',
      description: 'Ocean reef student randomizer with swimming fish and timed hook swing.',
      folder: 'hook',
      url: './games/hook/',
      preview: './assets/bg_reef.png'
    },
    {
      id: 'slots',
      title: 'Slot Machine',
      description: 'Configurable 1, 2, or 3 reel classroom jackpot and custom prompt spinner.',
      folder: 'slots',
      url: './games/slots/',
      preview: './assets/bg_arcade.jpg'
    },
    {
      id: 'wheel',
      title: 'Spin the Wheel',
      description: 'Attendance-synced student picker and reusable custom prize or prompt wheels.',
      folder: 'wheel',
      url: './games/wheel/',
      preview: 'wheel-vector'
    }
  ];

  // ── DOM References ──
  const toastContainer = document.getElementById('arcadeToastContainer');
  const arcadeClassSelect = document.getElementById('arcadeClassSelect');
  const headerAttendanceCount = document.getElementById('headerAttendanceCount');
  const openAttendanceDrawerBtn = document.getElementById('openAttendanceDrawerBtn');
  const openManageNamesBtn = document.getElementById('openManageNamesBtn');
  const arcadeActiveSummary = document.getElementById('arcadeActiveSummary');
  const resetPickedQuickBtn = document.getElementById('resetPickedQuickBtn');
  const arcadeGamesGrid = document.getElementById('arcadeGamesGrid');
  const arcadeFooterCount = document.getElementById('arcadeFooterCount');

  // Drawer DOM
  const drawerOverlay = document.getElementById('arcadeDrawerOverlay');
  const closeArcadeDrawerBtn = document.getElementById('closeArcadeDrawerBtn');
  const drawerTabNamesBtn = document.getElementById('drawerTabNamesBtn');
  const drawerTabAttendanceBtn = document.getElementById('drawerTabAttendanceBtn');
  const drawerAttendanceTabCount = document.getElementById('drawerAttendanceTabCount');
  const drawerPanelNames = document.getElementById('drawerPanelNames');
  const drawerPanelAttendance = document.getElementById('drawerPanelAttendance');

  const drawerSectionSelect = document.getElementById('drawerSectionSelect');
  const drawerAddSectionBtn = document.getElementById('drawerAddSectionBtn');
  const drawerRenameSectionBtn = document.getElementById('drawerRenameSectionBtn');
  const drawerDeleteSectionBtn = document.getElementById('drawerDeleteSectionBtn');
  const drawerSectionNameBox = document.getElementById('drawerSectionNameBox');
  const drawerSectionNameLabel = document.getElementById('drawerSectionNameLabel');
  const drawerSectionNameInput = document.getElementById('drawerSectionNameInput');
  const drawerConfirmSectionNameBtn = document.getElementById('drawerConfirmSectionNameBtn');
  const drawerCancelSectionNameBtn = document.getElementById('drawerCancelSectionNameBtn');
  const drawerDeleteConfirmBox = document.getElementById('drawerDeleteConfirmBox');
  const drawerDeleteConfirmText = document.getElementById('drawerDeleteConfirmText');
  const drawerConfirmDeleteBtn = document.getElementById('drawerConfirmDeleteBtn');
  const drawerCancelDeleteBtn = document.getElementById('drawerCancelDeleteBtn');

  const drawerQuickAddInput = document.getElementById('drawerQuickAddInput');
  const drawerQuickAddBtn = document.getElementById('drawerQuickAddBtn');
  const drawerLoadCurrentBtn = document.getElementById('drawerLoadCurrentBtn');
  const drawerCurrentRosterCount = document.getElementById('drawerCurrentRosterCount');
  const drawerRosterTextarea = document.getElementById('drawerRosterTextarea');
  const drawerRosterLineCount = document.getElementById('drawerRosterLineCount');
  const drawerSplitCommasChk = document.getElementById('drawerSplitCommasChk');
  const drawerPasteStatus = document.getElementById('drawerPasteStatus');
  const drawerAddNamesBtn = document.getElementById('drawerAddNamesBtn');
  const drawerReplaceNamesBtn = document.getElementById('drawerReplaceNamesBtn');
  const drawerResetPickedBtn = document.getElementById('drawerResetPickedBtn');
  const drawerListCountBadge = document.getElementById('drawerListCountBadge');
  const drawerUnhideAllBtn = document.getElementById('drawerUnhideAllBtn');
  const drawerStudentsList = document.getElementById('drawerStudentsList');

  const drawerAttendanceSummary = document.getElementById('drawerAttendanceSummary');
  const drawerMarkAllPresentBtn = document.getElementById('drawerMarkAllPresentBtn');
  const drawerAttendanceList = document.getElementById('drawerAttendanceList');

  // ── State ──
  let activeDrawerTab = 'names'; // 'names' | 'attendance'
  let sectionNameMode = ''; // 'add' | 'rename' | ''
  let editingRosterStudentKey = null;

  function setVisible(el, visible) {
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    el.hidden = !visible;
  }

  function showToast(message, type = 'default', options = {}) {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `arcade-toast toast-${type}`;
    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 260);
    };

    if (options && typeof options.onUndo === 'function') {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'arcade-toast-undo';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        options.onUndo();
        dismiss();
      });
      toast.appendChild(undoBtn);
    }

    toastContainer.appendChild(toast);
    setTimeout(dismiss, options && options.onUndo ? 5200 : 2600);
  }

  // ── Games Grid Renderer (Driven by ./games-manifest.json) ──
  function buildGameArtworkNode(game) {
    const art = document.createElement('div');
    art.className = 'arcade-game-art';

    if (game.id === 'hook') {
      art.style.backgroundImage = `url('${game.preview || './assets/bg_reef.png'}')`;
      const sprites = document.createElement('div');
      sprites.className = 'arcade-game-sprites';
      sprites.innerHTML = [
        '<img src="./assets/shooter_base.svg" alt="" width="48" height="38" />',
        '<img src="./assets/hook.svg" alt="" width="28" height="46" />',
        '<img src="./assets/fish_shape1.svg" alt="" width="56" height="34" />'
      ].join('');
      art.appendChild(sprites);
      return art;
    }

    if (game.id === 'slots') {
      art.style.backgroundImage = `url('${game.preview || './assets/bg_arcade.jpg'}')`;
      const sprites = document.createElement('div');
      sprites.className = 'arcade-game-sprites';
      sprites.innerHTML = '<img src="./assets/slot_frame.png" alt="" width="132" height="112" class="arcade-slot-art-img" />';
      art.appendChild(sprites);
      return art;
    }

    if (game.id === 'wheel' || game.preview === 'wheel-vector') {
      art.style.background = 'radial-gradient(circle at 50% 45%, #FFFFFF 0%, #E4F1FD 72%, #C5DFF8 100%)';
      const sprites = document.createElement('div');
      sprites.className = 'arcade-game-sprites';
      sprites.innerHTML = [
        '<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">',
        '  <circle cx="60" cy="62" r="46" fill="#FFFFFF" stroke="#8DC4F0" stroke-width="4"></circle>',
        '  <path d="M60 62 L60 18 A44 44 0 0 1 98 40 Z" fill="#0C459B"></path>',
        '  <path d="M60 62 L98 40 A44 44 0 0 1 98 84 Z" fill="#1C8BE3"></path>',
        '  <path d="M60 62 L98 84 A44 44 0 0 1 60 106 Z" fill="#8DC4F0"></path>',
        '  <path d="M60 62 L60 106 A44 44 0 0 1 22 84 Z" fill="#1574C2"></path>',
        '  <path d="M60 62 L22 84 A44 44 0 0 1 22 40 Z" fill="#C5DFF8"></path>',
        '  <path d="M60 62 L22 40 A44 44 0 0 1 60 18 Z" fill="#1C8BE3"></path>',
        '  <circle cx="60" cy="62" r="11" fill="#FFFFFF" stroke="#0C459B" stroke-width="3"></circle>',
        '  <polygon points="60,24 53,8 67,8" fill="#0C459B" stroke="#FFFFFF" stroke-width="2"></polygon>',
        '</svg>'
      ].join('');
      art.appendChild(sprites);
      return art;
    }

    if (typeof game.preview === 'string' && game.preview.trim()) {
      const img = document.createElement('img');
      img.className = 'arcade-game-art-img';
      img.src = game.preview.trim();
      img.alt = '';
      img.loading = 'lazy';
      art.appendChild(img);
    }
    return art;
  }

  function renderGamesGrid(gamesList) {
    if (!arcadeGamesGrid) return;
    arcadeGamesGrid.innerHTML = '';

    const list = Array.isArray(gamesList) && gamesList.length > 0 ? gamesList : FALLBACK_MANIFEST;
    list.forEach((game) => {
      if (!game || !game.folder) return;
      const folder = String(game.folder).replace(/^\/+|\/+$/g, '');
      const card = document.createElement('a');
      card.className = 'arcade-game-card';
      let targetHref = (typeof game.url === 'string' && game.url.trim())
        ? game.url.trim()
        : `./games/${encodeURIComponent(folder)}/`;
      targetHref = targetHref.replace(/\/index\.html$/i, '/');
      if (!targetHref.endsWith('/')) targetHref += '/';
      card.href = targetHref;

      card.appendChild(buildGameArtworkNode(game));

      const body = document.createElement('div');
      body.className = 'arcade-game-body';

      const head = document.createElement('div');
      head.className = 'arcade-game-head';

      const title = document.createElement('h2');
      title.className = 'arcade-game-title';
      title.textContent = game.title || folder;

      const launch = document.createElement('span');
      launch.className = 'arcade-game-launch';
      launch.setAttribute('aria-hidden', 'true');
      launch.textContent = 'Play \u2192';

      head.appendChild(title);
      head.appendChild(launch);

      const desc = document.createElement('p');
      desc.className = 'arcade-game-desc';
      desc.textContent = game.description || 'Classroom randomizer game.';

      body.appendChild(head);
      body.appendChild(desc);
      card.appendChild(body);
      arcadeGamesGrid.appendChild(card);
    });
  }

  async function loadGamesManifest() {
    try {
      const res = await fetch('./games-manifest.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        renderGamesGrid(data);
        return;
      }
    } catch {
      // Fallback for file:// or offline direct open
    }
    renderGamesGrid(FALLBACK_MANIFEST);
  }

  // ── Roster & Attendance UI Sync ──
  function renderClassControls() {
    const names = Store.getTankNames();
    const active = Store.getActiveTankName();
    const allStudents = Store.getStudents(active);
    const presentStudents = Store.getPresentStudents(active);
    const totalSections = names.length;
    const totalStudentsAcross = names.reduce((sum, n) => sum + Store.getStudents(n).length, 0);

    [arcadeClassSelect, drawerSectionSelect].forEach((sel) => {
      if (!sel) return;
      sel.innerHTML = '';
      names.forEach((secName) => {
        const opt = document.createElement('option');
        opt.value = secName;
        opt.textContent = secName;
        if (secName === active) opt.selected = true;
        sel.appendChild(opt);
      });
    });

    const attRatio = `${presentStudents.length}/${allStudents.length}`;
    if (headerAttendanceCount) headerAttendanceCount.textContent = attRatio;
    if (drawerAttendanceTabCount) drawerAttendanceTabCount.textContent = attRatio;
    if (arcadeActiveSummary) {
      arcadeActiveSummary.textContent = `${active} · ${presentStudents.length} / ${allStudents.length} Present`;
    }
    if (arcadeFooterCount) {
      arcadeFooterCount.textContent = `${totalSections} Class${totalSections === 1 ? '' : 'es'} · ${totalStudentsAcross} Student${totalStudentsAcross === 1 ? '' : 's'}`;
    }
    if (drawerDeleteSectionBtn) {
      drawerDeleteSectionBtn.disabled = names.length <= 1;
    }

    if (drawerCurrentRosterCount) {
      drawerCurrentRosterCount.textContent = String(allStudents.length);
    }
    if (drawerListCountBadge) {
      drawerListCountBadge.textContent = `${presentStudents.length} / ${allStudents.length}`;
    }
    updateTextareaLineCount();

    renderManageStudentsList();
    renderAttendanceList();
  }

  function renderManageStudentsList() {
    if (!drawerStudentsList) return;
    const active = Store.getActiveTankName();
    const students = Store.getStudents(active);
    const absentSet = new Set(Store.getAbsentStudents(active).map((n) => n.toLowerCase()));

    drawerStudentsList.innerHTML = '';
    if (students.length === 0) {
      const li = document.createElement('li');
      li.className = 'arcade-att-hint';
      li.textContent = 'No students in this section yet. Add or paste names above.';
      drawerStudentsList.appendChild(li);
      return;
    }

    students.forEach((stu) => {
      const rowKey = stu.id || stu.name;
      const isHidden = absentSet.has(stu.name.toLowerCase());
      const li = document.createElement('li');
      li.className = `arcade-roster-row${isHidden ? ' is-hidden-stu' : ''}`;

      if (editingRosterStudentKey === rowKey) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'arcade-roster-inline-input';
        input.value = stu.name;
        input.maxLength = 80;
        input.setAttribute('aria-label', `Edit name for ${stu.name}`);

        const saveEdit = () => {
          const res = Store.renameStudent(active, rowKey, input.value);
          if (!res || !res.ok) {
            showPasteStatus((res && res.error) || 'Could not rename student.', false);
            input.focus();
            return;
          }
          editingRosterStudentKey = null;
          showPasteStatus(`Renamed to "${res.student.name}".`, true);
        };

        const cancelEdit = () => {
          editingRosterStudentKey = null;
          renderManageStudentsList();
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

        const actions = document.createElement('div');
        actions.className = 'arcade-row-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'arcade-chip-btn is-save-pill';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', saveEdit);

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'arcade-chip-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', cancelEdit);

        actions.appendChild(saveBtn);
        actions.appendChild(cancelBtn);
        li.appendChild(input);
        li.appendChild(actions);
        drawerStudentsList.appendChild(li);
        setTimeout(() => { input.focus(); input.select(); }, 0);
        return;
      }

      const nameSpan = document.createElement('span');
      nameSpan.className = 'arcade-roster-name';
      nameSpan.textContent = stu.name;
      nameSpan.title = stu.name;

      const actions = document.createElement('div');
      actions.className = 'arcade-row-actions';

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = `arcade-chip-btn ${isHidden ? 'is-hidden-pill' : 'is-active-pill'}`;
      visBtn.textContent = isHidden ? 'Hidden' : 'Active';
      visBtn.setAttribute('aria-pressed', String(!isHidden));
      visBtn.addEventListener('click', () => {
        Store.toggleStudentAttendance(active, stu.name);
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'arcade-chip-btn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        editingRosterStudentKey = rowKey;
        renderManageStudentsList();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'arcade-chip-btn is-remove-pill';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        const removedName = stu.name;
        const wasHidden = isHidden;
        const ok = Store.removeStudent(active, rowKey);
        if (ok) {
          showToast(`Removed "${removedName}".`, 'default', {
            onUndo: () => {
              Store.addStudents(active, [removedName]);
              if (wasHidden) Store.setAbsent(active, removedName, true);
            }
          });
        }
      });

      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(removeBtn);

      li.appendChild(nameSpan);
      li.appendChild(actions);
      drawerStudentsList.appendChild(li);
    });
  }

  function getParsedTextareaNames() {
    if (!drawerRosterTextarea) return [];
    const splitCommas = Boolean(drawerSplitCommasChk && drawerSplitCommasChk.checked);
    return Store.parseNameList(drawerRosterTextarea.value, { splitCommas });
  }

  function updateTextareaLineCount() {
    if (!drawerRosterTextarea || !drawerRosterLineCount) return;
    const parsed = getParsedTextareaNames();
    drawerRosterLineCount.textContent = `${parsed.length} name${parsed.length === 1 ? '' : 's'} detected`;
  }

  function showPasteStatus(message, isSuccess = true) {
    if (!drawerPasteStatus) return;
    drawerPasteStatus.textContent = message;
    drawerPasteStatus.classList.toggle('is-success', Boolean(isSuccess));
    setVisible(drawerPasteStatus, Boolean(message));
  }

  function formatBatchResultMessage(result, sourceLabel = '') {
    const suffix = sourceLabel ? ` ${sourceLabel}` : '';
    if (result.added > 0 && result.skipped > 0) {
      return `Added ${result.added} name${result.added === 1 ? '' : 's'}${suffix} (skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}).`;
    }
    if (result.added > 0) {
      return `Added ${result.added} name${result.added === 1 ? '' : 's'}${suffix}.`;
    }
    if (result.skipped > 0) {
      return `Skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} — all names are already in this class.`;
    }
    return 'No valid student names detected.';
  }

  function renderAttendanceList() {
    if (!drawerAttendanceList) return;
    const active = Store.getActiveTankName();
    const students = Store.getStudents(active);
    const absentSet = new Set(Store.getAbsentStudents(active).map((n) => n.toLowerCase()));
    const presentCount = students.filter((s) => !absentSet.has(s.name.toLowerCase())).length;

    if (drawerAttendanceSummary) {
      drawerAttendanceSummary.textContent = `${presentCount} / ${students.length} Present today`;
    }

    drawerAttendanceList.innerHTML = '';
    if (students.length === 0) {
      const li = document.createElement('li');
      li.className = 'arcade-att-hint';
      li.textContent = 'No students in this class yet. Switch to Manage Names to paste your class list.';
      drawerAttendanceList.appendChild(li);
      return;
    }

    students.forEach((stu) => {
      const isAbsent = absentSet.has(stu.name.toLowerCase());
      const li = document.createElement('li');
      li.className = 'arcade-att-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `arcade-att-toggle-btn${isAbsent ? ' is-absent' : ''}`;
      btn.setAttribute('aria-pressed', String(!isAbsent));

      const nameSpan = document.createElement('span');
      nameSpan.textContent = stu.name;

      const statusPill = document.createElement('span');
      statusPill.className = 'arcade-att-status-pill';
      statusPill.textContent = isAbsent ? 'Absent' : 'Present';

      btn.appendChild(nameSpan);
      btn.appendChild(statusPill);
      btn.addEventListener('click', () => {
        Store.toggleStudentAttendance(active, stu.name);
      });

      li.appendChild(btn);
      drawerAttendanceList.appendChild(li);
    });
  }

  // ── Drawer Controls ──
  function setDrawerTab(tab) {
    activeDrawerTab = tab === 'attendance' ? 'attendance' : 'names';
    if (drawerTabNamesBtn) {
      drawerTabNamesBtn.classList.toggle('is-active', activeDrawerTab === 'names');
      drawerTabNamesBtn.setAttribute('aria-selected', String(activeDrawerTab === 'names'));
    }
    if (drawerTabAttendanceBtn) {
      drawerTabAttendanceBtn.classList.toggle('is-active', activeDrawerTab === 'attendance');
      drawerTabAttendanceBtn.setAttribute('aria-selected', String(activeDrawerTab === 'attendance'));
    }
    setVisible(drawerPanelNames, activeDrawerTab === 'names');
    setVisible(drawerPanelAttendance, activeDrawerTab === 'attendance');
  }

  function closeInlineForms() {
    sectionNameMode = '';
    setVisible(drawerSectionNameBox, false);
    setVisible(drawerDeleteConfirmBox, false);
  }

  function openDrawer(tab) {
    closeInlineForms();
    showPasteStatus('', false);
    setDrawerTab(tab);
    renderClassControls();
    setVisible(drawerOverlay, true);
  }

  function closeDrawer() {
    closeInlineForms();
    setVisible(drawerOverlay, false);
  }

  // ── Event Bindings ──
  if (arcadeClassSelect) {
    arcadeClassSelect.addEventListener('change', () => {
      Store.setActiveTank(arcadeClassSelect.value);
    });
  }

  if (drawerSectionSelect) {
    drawerSectionSelect.addEventListener('change', () => {
      closeInlineForms();
      Store.setActiveTank(drawerSectionSelect.value);
    });
  }

  if (openAttendanceDrawerBtn) {
    openAttendanceDrawerBtn.addEventListener('click', () => openDrawer('attendance'));
  }
  if (openManageNamesBtn) {
    openManageNamesBtn.addEventListener('click', () => openDrawer('names'));
  }
  if (closeArcadeDrawerBtn) {
    closeArcadeDrawerBtn.addEventListener('click', closeDrawer);
  }
  if (drawerOverlay) {
    drawerOverlay.addEventListener('click', (e) => {
      if (e.target === drawerOverlay) closeDrawer();
    });
  }

  if (drawerTabNamesBtn) drawerTabNamesBtn.addEventListener('click', () => setDrawerTab('names'));
  if (drawerTabAttendanceBtn) drawerTabAttendanceBtn.addEventListener('click', () => setDrawerTab('attendance'));

  if (drawerAddSectionBtn) {
    drawerAddSectionBtn.addEventListener('click', () => {
      closeInlineForms();
      sectionNameMode = 'add';
      if (drawerSectionNameLabel) drawerSectionNameLabel.textContent = 'New Class Section Name';
      if (drawerSectionNameInput) drawerSectionNameInput.value = '';
      setVisible(drawerSectionNameBox, true);
      if (drawerSectionNameInput) drawerSectionNameInput.focus();
    });
  }

  if (drawerRenameSectionBtn) {
    drawerRenameSectionBtn.addEventListener('click', () => {
      closeInlineForms();
      sectionNameMode = 'rename';
      if (drawerSectionNameLabel) drawerSectionNameLabel.textContent = 'Rename Active Section';
      if (drawerSectionNameInput) drawerSectionNameInput.value = Store.getActiveTankName();
      setVisible(drawerSectionNameBox, true);
      if (drawerSectionNameInput) {
        drawerSectionNameInput.focus();
        drawerSectionNameInput.select();
      }
    });
  }

  if (drawerCancelSectionNameBtn) {
    drawerCancelSectionNameBtn.addEventListener('click', closeInlineForms);
  }

  function submitSectionNameForm() {
    const raw = String(drawerSectionNameInput ? drawerSectionNameInput.value : '').trim();
    if (!raw) {
      showToast('Enter a section name first.', 'danger');
      return;
    }
    if (sectionNameMode === 'add') {
      const ok = Store.createTank(raw, []);
      if (!ok) {
        showToast(`Section "${raw}" already exists.`, 'danger');
        return;
      }
      Store.setActiveTank(raw);
      closeInlineForms();
      showToast(`Created section "${raw}".`, 'success');
    } else if (sectionNameMode === 'rename') {
      const current = Store.getActiveTankName();
      if (raw === current) {
        closeInlineForms();
        return;
      }
      const ok = Store.renameTank(current, raw);
      if (!ok) {
        showToast(`Could not rename section to "${raw}".`, 'danger');
        return;
      }
      closeInlineForms();
      showToast(`Renamed section to "${raw}".`, 'success');
    }
  }

  if (drawerConfirmSectionNameBtn) {
    drawerConfirmSectionNameBtn.addEventListener('click', submitSectionNameForm);
  }
  if (drawerSectionNameInput) {
    drawerSectionNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitSectionNameForm();
      }
    });
  }

  if (drawerDeleteSectionBtn) {
    drawerDeleteSectionBtn.addEventListener('click', () => {
      closeInlineForms();
      if (Store.getTankNames().length <= 1) return;
      const active = Store.getActiveTankName();
      if (drawerDeleteConfirmText) {
        drawerDeleteConfirmText.textContent = `Delete "${active}" permanently from this browser?`;
      }
      setVisible(drawerDeleteConfirmBox, true);
    });
  }

  if (drawerCancelDeleteBtn) {
    drawerCancelDeleteBtn.addEventListener('click', closeInlineForms);
  }

  if (drawerConfirmDeleteBtn) {
    drawerConfirmDeleteBtn.addEventListener('click', () => {
      const active = Store.getActiveTankName();
      const ok = Store.deleteTank(active);
      closeInlineForms();
      if (ok) {
        showToast(`Deleted section "${active}".`, 'default');
      }
    });
  }

  function handleQuickAddStudent() {
    if (!drawerQuickAddInput) return;
    const raw = drawerQuickAddInput.value;
    const parsed = Store.parseNameList(raw);
    if (parsed.length === 0) return;
    const active = Store.getActiveTankName();
    const res = Store.addStudents(active, parsed);
    drawerQuickAddInput.value = '';
    const msg = formatBatchResultMessage(res);
    showPasteStatus(msg, res.added > 0);
    showToast(msg, res.added > 0 ? 'success' : 'default');
    drawerQuickAddInput.focus();
  }

  if (drawerQuickAddBtn) {
    drawerQuickAddBtn.addEventListener('click', handleQuickAddStudent);
  }
  if (drawerQuickAddInput) {
    drawerQuickAddInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleQuickAddStudent();
      }
    });
    drawerQuickAddInput.addEventListener('paste', (e) => {
      const pasted = e.clipboardData ? e.clipboardData.getData('text') : '';
      const parsed = Store.parseNameList(pasted);
      if (parsed.length >= 2) {
        e.preventDefault();
        const active = Store.getActiveTankName();
        const res = Store.addStudents(active, parsed);
        drawerQuickAddInput.value = '';
        const msg = formatBatchResultMessage(res, 'from clipboard');
        showPasteStatus(msg, res.added > 0);
        showToast(msg, res.added > 0 ? 'success' : 'default');
      }
    });
  }

  if (drawerLoadCurrentBtn) {
    drawerLoadCurrentBtn.addEventListener('click', () => {
      if (!drawerRosterTextarea) return;
      const active = Store.getActiveTankName();
      const students = Store.getStudents(active);
      drawerRosterTextarea.value = students.map((s) => s.name).join('\n');
      updateTextareaLineCount();
      showPasteStatus(`Loaded ${students.length} current name${students.length === 1 ? '' : 's'} into the editor.`, false);
      drawerRosterTextarea.focus();
    });
  }

  if (drawerRosterTextarea) {
    drawerRosterTextarea.addEventListener('input', updateTextareaLineCount);
  }
  if (drawerSplitCommasChk) {
    drawerSplitCommasChk.addEventListener('change', updateTextareaLineCount);
  }

  if (drawerAddNamesBtn) {
    drawerAddNamesBtn.addEventListener('click', () => {
      const active = Store.getActiveTankName();
      const parsed = getParsedTextareaNames();
      if (parsed.length === 0) {
        showPasteStatus('Paste or type student names above first.', false);
        return;
      }
      const res = Store.addStudents(active, parsed);
      if (drawerRosterTextarea && res.added > 0) {
        drawerRosterTextarea.value = '';
        updateTextareaLineCount();
      }
      const msg = formatBatchResultMessage(res);
      showPasteStatus(msg, res.added > 0);
      showToast(msg, res.added > 0 ? 'success' : 'default');
    });
  }

  if (drawerReplaceNamesBtn) {
    drawerReplaceNamesBtn.addEventListener('click', () => {
      const active = Store.getActiveTankName();
      const parsed = getParsedTextareaNames();
      Store.setTankStudents(active, parsed);
      if (drawerRosterTextarea) {
        drawerRosterTextarea.value = '';
        updateTextareaLineCount();
      }
      const msg = `Replaced "${active}" with ${parsed.length} name${parsed.length === 1 ? '' : 's'}.`;
      showPasteStatus(msg, true);
      showToast(msg, 'success');
    });
  }

  function handleResetPicked() {
    if (typeof Store.resetPickedStudents === 'function') {
      Store.resetPickedStudents();
    }
    showToast('Reset picked student counters.', 'success');
  }

  if (resetPickedQuickBtn) resetPickedQuickBtn.addEventListener('click', handleResetPicked);
  if (drawerResetPickedBtn) drawerResetPickedBtn.addEventListener('click', handleResetPicked);

  if (drawerMarkAllPresentBtn) {
    drawerMarkAllPresentBtn.addEventListener('click', () => {
      const active = Store.getActiveTankName();
      Store.setAllPresent(active);
      showToast(`All students in "${active}" are active.`, 'success');
    });
  }
  if (drawerUnhideAllBtn) {
    drawerUnhideAllBtn.addEventListener('click', () => {
      const active = Store.getActiveTankName();
      Store.setAllPresent(active);
      showToast(`All students in "${active}" are active.`, 'success');
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawerOverlay && !drawerOverlay.classList.contains('hidden')) {
      closeDrawer();
    }
  });

  Store.subscribe(() => {
    renderClassControls();
  });

  // Boot
  renderClassControls();
  loadGamesManifest();
})();
