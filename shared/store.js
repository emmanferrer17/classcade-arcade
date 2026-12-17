/**
 * =====================================================================
 * Educational Arcade Platform - Shared Store (ArcadeStore)
 * Centralized state management for student Tanks and active rosters
 * Exposes: window.ArcadeStore
 * =====================================================================
 */

(function (global) {
  'use strict';

  // Detect standalone GitHub Pages / Static Arcade mode (zero server APIs or SW)
  const isStaticArcade = Boolean(typeof window !== 'undefined' && window.CLASSCADE_STATIC_ARCADE);

  // Primary localStorage keys (isolated under classcade_arcade_ prefix in static mode)
  const STORAGE_KEY_TANKS = isStaticArcade ? 'classcade_arcade_tanks' : 'arcade_tanks';
  const STORAGE_KEY_ACTIVE = isStaticArcade ? 'classcade_arcade_active_tank' : 'arcade_active_tank';

  // Legacy fallback keys from original ClassFish app (disabled in static arcade mode)
  const LEGACY_KEY_TANKS = isStaticArcade ? null : 'classfish_tanks';
  const LEGACY_KEY_ACTIVE = isStaticArcade ? null : 'classfish_activeTank';

  // Game settings localStorage keys included in full backups
  const STORAGE_KEY_SLOTS_SETTINGS = isStaticArcade ? 'classcade_arcade_slots_settings_v1' : 'classcade_slots_settings_v1';
  const STORAGE_KEY_HOOK_SETTINGS = isStaticArcade ? 'classcade_arcade_hook_settings' : 'classfish_settings';
  const STORAGE_KEY_HOOK_CAUGHT = isStaticArcade ? 'classcade_arcade_hook_caught' : 'classfish_caught';

  // Daily attendance key (auto-resets at local midnight, non-destructive to rosters)
  const STORAGE_KEY_ATTENDANCE = isStaticArcade ? 'classcade_arcade_attendance_v1' : 'classcade_attendance_v1';

  // Disk-backed roster metadata mirror (section IDs, terms, activeTermId)
  const STORAGE_KEY_DISK_ROSTER_META = isStaticArcade ? 'classcade_arcade_roster_meta_v1' : 'classcade_disk_roster_meta_v1';

  const VALID_ATTENDANCE_STATUSES = new Set(['P', 'L', 'A', 'E']);
  const GENDER_SORT_ORDER = { male: 0, female: 1, unassigned: 2 };
  const DEFAULT_TERMS = [
    { id: 'term-1', label: 'First Term' },
    { id: 'term-2', label: 'Second Term' },
    { id: 'term-3', label: 'Third Term' }
  ];

  function normalizeGender(val) {
    const g = typeof val === 'string' ? val.trim().toLowerCase() : '';
    if (g === 'male' || g === 'm') return 'male';
    if (g === 'female' || g === 'f') return 'female';
    return 'unassigned';
  }

  function normalizeAttendanceStatus(val) {
    if (typeof val === 'boolean') {
      return val ? 'A' : 'P';
    }
    const s = typeof val === 'string' ? val.trim().toUpperCase() : '';
    return VALID_ATTENDANCE_STATUSES.has(s) ? s : 'P';
  }

  function isStatusExcludedFromGamePool(status) {
    return status === 'A' || status === 'E';
  }

  function slugifySectionId(name, idx = 0) {
    const slug = String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return slug ? `sec_${slug}` : `sec_${Date.now()}_${idx}`;
  }

  function sortStudentsByGender(students) {
    return students
      .map((s, idx) => ({ s, idx }))
      .sort((a, b) => {
        const ga = GENDER_SORT_ORDER[normalizeGender(a.s && a.s.gender)] ?? 2;
        const gb = GENDER_SORT_ORDER[normalizeGender(b.s && b.s.gender)] ?? 2;
        if (ga !== gb) return ga - gb;
        return a.idx - b.idx;
      })
      .map((entry) => entry.s);
  }

  // Reusable custom Spin the Wheel presets
  const STORAGE_KEY_CUSTOM_WHEELS = isStaticArcade ? 'classcade_arcade_custom_wheels_v1' : 'classcade_custom_wheels_v1';

  const DEFAULT_CUSTOM_WHEELS = [
    {
      id: 'wheel_recitation_points',
      name: 'Recitation Points',
      entries: ['20 Pesos', '50 Pesos', '100 Pesos', 'Bonus +20', 'Spin Again'],
      removeAfterSpin: false
    }
  ];

  function normalizeCustomWheel(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const name = (typeof raw.name === 'string' ? raw.name.trim() : '') || 'Custom Wheel';
    const rawEntries = Array.isArray(raw.entries)
      ? raw.entries
      : (typeof raw.entries === 'string' ? raw.entries.split('\n') : []);
    const entries = rawEntries
      .map((item) => (typeof item === 'string' ? item.trim() : String(item || '').trim()))
      .filter((item) => item.length > 0);
    return {
      id: (typeof raw.id === 'string' && raw.id.trim())
        ? raw.id.trim()
        : `wheel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      entries,
      removeAfterSpin: Boolean(raw.removeAfterSpin)
    };
  }

  /**
   * Return today's YYYY-MM-DD date key using the device's local timezone (never UTC).
   * @param {Date} [dateObj]
   * @returns {string}
   */
  function getLocalDateKey(dateObj = new Date()) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  // Available fish shape keys for visual arcade games
  const SHAPE_KEYS = ['fish1', 'fish2', 'fish3'];
  const GOLDEN_ANGLE = 137.508; // degrees for optimal color separation

  /**
   * Default sample tanks if storage is completely empty
   */
  const DEFAULT_TANKS = {
    'Lily': [
      { name: 'Alex Rivera', absent: false },
      { name: 'Bella Chen', absent: false },
      { name: 'Carlos Gomez', absent: false },
      { name: 'Diana Prince', absent: false },
      { name: 'Ethan Hunt', absent: false },
      { name: 'Fiona Gallagher', absent: false },
      { name: 'George Clark', absent: false },
      { name: 'Hannah Abbott', absent: false },
      { name: 'Ian Malcolm', absent: false },
      { name: 'Julia Roberts', absent: false },
    ],
    'Orchid': [
      { name: 'Liam Vance', absent: false },
      { name: 'Mia Khalifa', absent: false },
      { name: 'Noah Centineo', absent: false },
      { name: 'Olivia Rodrigo', absent: false },
      { name: 'Parker Peter', absent: false },
      { name: 'Quinn Fabray', absent: false },
      { name: 'Riley Reid', absent: false },
      { name: 'Sophia Loren', absent: false },
    ]
  };

  /**
   * Clean first-visit demo class for the public Static Arcade
   */
  const STATIC_ARCADE_DEFAULT_TANKS = {
    'Sample Class': Array.from({ length: 12 }, (_, idx) => ({
      name: `Student ${idx + 1}`,
      absent: false
    }))
  };

  const INITIAL_DEFAULT_TANKS = isStaticArcade ? STATIC_ARCADE_DEFAULT_TANKS : DEFAULT_TANKS;
  const INITIAL_DEFAULT_ACTIVE = isStaticArcade ? 'Sample Class' : 'Lily';

  /**
   * Distribute golden-angle hues and styling attributes to an array of student objects
   * @param {Array<Object>} students
   */
  function formatAndColorizeRoster(students) {
    const now = Date.now();
    return students.map((s, idx) => {
      const name = typeof s === 'string' ? s.trim() : (s.name || '').trim();
      const absent = typeof s === 'object' && typeof s.absent === 'boolean' ? s.absent : false;
      const shapeKey = (s && s.shapeKey && SHAPE_KEYS.includes(s.shapeKey))
        ? s.shapeKey
        : SHAPE_KEYS[idx % SHAPE_KEYS.length];

      const hue = typeof (s && s.hue) === 'number' ? s.hue : (idx * GOLDEN_ANGLE) % 360;
      const sat = typeof (s && s.sat) === 'number' ? s.sat : (idx % 2 === 0 ? 2.5 : 1.9);
      const lit = typeof (s && s.lit) === 'number' ? s.lit : (1.05 + (idx % 3) * 0.10);
      const id = (s && typeof s === 'object' && typeof s.id === 'string' && s.id.trim())
        ? s.id.trim()
        : `stu_${now}_${idx}`;
      const gender = normalizeGender(s && typeof s === 'object' ? s.gender : 'unassigned');
      const active = (s && typeof s === 'object' && typeof s.active === 'boolean') ? s.active : true;

      return {
        id,
        name,
        gender,
        active,
        absent,
        hue: Math.round(hue * 10) / 10,
        sat,
        lit: Math.round(lit * 100) / 100,
        shapeKey
      };
    }).filter(s => s.name.length > 0);
  }

  class ArcadeStoreClass {
    constructor() {
      this._listeners = new Set();
      this._tanks = {};
      this._activeTank = INITIAL_DEFAULT_ACTIVE;
      this._lastAttendanceDateKey = getLocalDateKey();
      this._diskRosterMeta = {
        activeTermId: 'term-2',
        terms: DEFAULT_TERMS.map((t) => ({ ...t })),
        sectionsByName: {} // name -> { id, subject, gradeLevel, groups }
      };
      this._diskSyncReady = false;
      this._diskBootPromise = null;
      this._dataSyncChannel = (!isStaticArcade && typeof BroadcastChannel !== 'undefined')
        ? new BroadcastChannel('classcade_data_sync')
        : null;
      this._init();
      if (!isStaticArcade) {
        this._loadDiskRosterMeta();
      }
      this._bindStorageEvents();
      this._bindAttendanceRollover();
      if (!isStaticArcade) {
        this._bindDataSyncChannel();
        this._syncWithDiskOnBoot();
      } else if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.classList.add('is-static-arcade');
        if (document.body) {
          document.body.classList.add('is-static-arcade');
        } else {
          window.addEventListener('DOMContentLoaded', () => {
            if (document.body) document.body.classList.add('is-static-arcade');
          }, { once: true });
        }
      }
    }

    get isStaticArcade() {
      return isStaticArcade;
    }

    getStorageKeys() {
      return {
        tanks: STORAGE_KEY_TANKS,
        active: STORAGE_KEY_ACTIVE,
        attendance: STORAGE_KEY_ATTENDANCE,
        customWheels: STORAGE_KEY_CUSTOM_WHEELS,
        hookSettings: STORAGE_KEY_HOOK_SETTINGS,
        hookCaught: STORAGE_KEY_HOOK_CAUGHT,
        slotsSettings: STORAGE_KEY_SLOTS_SETTINGS
      };
    }

    /**
     * Initialize store from localStorage with backwards-compatible migration
     */
    _init() {
      try {
        let rawTanks = localStorage.getItem(STORAGE_KEY_TANKS);
        let rawActive = localStorage.getItem(STORAGE_KEY_ACTIVE);

        // Check legacy keys if arcade keys not present (local Classcade mode only)
        if (!rawTanks && LEGACY_KEY_TANKS) {
          const legacyTanks = localStorage.getItem(LEGACY_KEY_TANKS);
          if (legacyTanks) {
            rawTanks = legacyTanks;
            // Mirror to new key
            localStorage.setItem(STORAGE_KEY_TANKS, rawTanks);
          }
        }

        if (!rawActive && LEGACY_KEY_ACTIVE) {
          const legacyActive = localStorage.getItem(LEGACY_KEY_ACTIVE);
          if (legacyActive) {
            rawActive = legacyActive;
            localStorage.setItem(STORAGE_KEY_ACTIVE, rawActive);
          }
        }

        if (rawTanks) {
          const parsed = JSON.parse(rawTanks);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            this._tanks = {};
            Object.keys(parsed).forEach(tankName => {
              const students = Array.isArray(parsed[tankName]) ? parsed[tankName] : [];
              this._tanks[tankName] = formatAndColorizeRoster(students);
            });
          }
        }

        // If still empty, load defaults (Sample Class 1..12 in static mode, Lily/Orchid in local mode)
        if (!this._tanks || Object.keys(this._tanks).length === 0) {
          this._tanks = {};
          Object.keys(INITIAL_DEFAULT_TANKS).forEach(key => {
            this._tanks[key] = formatAndColorizeRoster(INITIAL_DEFAULT_TANKS[key]);
          });
          this._save();
        }

        // Resolve active tank
        const tankKeys = Object.keys(this._tanks);
        if (rawActive && this._tanks[rawActive]) {
          this._activeTank = rawActive;
        } else {
          this._activeTank = tankKeys[0] || INITIAL_DEFAULT_ACTIVE;
        }

      } catch (err) {
        console.warn('[ArcadeStore] Failed to parse storage, using defaults:', err);
        this._tanks = {};
        Object.keys(INITIAL_DEFAULT_TANKS).forEach(key => {
          this._tanks[key] = formatAndColorizeRoster(INITIAL_DEFAULT_TANKS[key]);
        });
        this._activeTank = INITIAL_DEFAULT_ACTIVE;
      }
    }

    /**
     * Save current state to localStorage and mirror to legacy keys (local mode only)
     */
    _save() {
      try {
        const serialized = JSON.stringify(this._tanks);
        localStorage.setItem(STORAGE_KEY_TANKS, serialized);
        localStorage.setItem(STORAGE_KEY_ACTIVE, this._activeTank);

        if (LEGACY_KEY_TANKS && LEGACY_KEY_ACTIVE) {
          localStorage.setItem(LEGACY_KEY_TANKS, serialized);
          localStorage.setItem(LEGACY_KEY_ACTIVE, this._activeTank);
        }
      } catch (err) {
        console.error('[ArcadeStore] Failed to save state to localStorage:', err);
      }
    }

    /**
     * Notify listeners and dispatch global custom event
     */
    _notify(action, payload = {}) {
      const state = {
        action,
        payload,
        activeTank: this._activeTank,
        tanks: this.getTanks()
      };

      this._listeners.forEach(fn => {
        try {
          fn(state);
        } catch (e) {
          console.error('[ArcadeStore] Listener error:', e);
        }
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('arcadestore:change', { detail: state }));
      }
    }

    /**
     * Listen for storage changes across tabs or windows
     */
    _bindStorageEvents() {
      if (typeof window === 'undefined') return;
      window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY_TANKS || event.key === STORAGE_KEY_ACTIVE ||
          event.key === LEGACY_KEY_TANKS || event.key === LEGACY_KEY_ACTIVE) {
          this._init();
          this._notify('storage_sync');
        } else if (event.key === STORAGE_KEY_ATTENDANCE) {
          this._lastAttendanceDateKey = getLocalDateKey();
          this._notify('attendance_sync');
        } else if (event.key === STORAGE_KEY_CUSTOM_WHEELS) {
          this._notify('custom_wheels_sync');
        }
      });
    }

    /**
     * Check whether the local calendar day has rolled over past midnight and,
     * if so, reset stale daily absences and notify all listeners without reload.
     * @returns {boolean} true if a date rollover occurred
     */
    _checkAttendanceDateRollover() {
      const today = getLocalDateKey();
      if (today === this._lastAttendanceDateKey) {
        return false;
      }
      this._lastAttendanceDateKey = today;
      this._readDailyAttendance();
      this._notify('attendance_sync', { date: today, midnightRollover: true });
      return true;
    }

    /**
     * Monitor local-midnight rollover on window focus, visibilitychange, and 60s interval.
     */
    _bindAttendanceRollover() {
      if (typeof window === 'undefined') return;
      const check = () => this._checkAttendanceDateRollover();
      window.addEventListener('focus', check);
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            check();
          }
        });
      }
      if (typeof setInterval === 'function') {
        const timer = setInterval(check, 60000);
        if (timer && typeof timer.unref === 'function') {
          timer.unref();
        }
      }
    }

    /**
     * Read daily attendance record from localStorage with local-midnight auto-reset.
     * Never modifies arcade_tanks or classfish_tanks.
     * @returns {{ date: string, absentBySection: Object.<string, Array<string>> }}
     */
    _readDailyAttendance() {
      const today = getLocalDateKey();
      this._lastAttendanceDateKey = today;
      let record = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY_ATTENDANCE);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && parsed.date === today &&
            parsed.absentBySection && typeof parsed.absentBySection === 'object' &&
            !Array.isArray(parsed.absentBySection)) {
            const cleanAbsent = {};
            Object.keys(parsed.absentBySection).forEach((sec) => {
              const arr = parsed.absentBySection[sec];
              if (Array.isArray(arr)) {
                const seen = new Set();
                cleanAbsent[sec] = arr
                  .map(n => (typeof n === 'string' ? n.trim() : ''))
                  .filter(n => {
                    if (!n) return false;
                    const key = n.toLowerCase();
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                  });
              }
            });

            const cleanStatus = {};
            if (parsed.statusBySection && typeof parsed.statusBySection === 'object' && !Array.isArray(parsed.statusBySection)) {
              Object.keys(parsed.statusBySection).forEach((sec) => {
                const rawSecMap = parsed.statusBySection[sec];
                if (!rawSecMap || typeof rawSecMap !== 'object' || Array.isArray(rawSecMap)) return;
                const cleanSecMap = {};
                Object.keys(rawSecMap).forEach((nameKey) => {
                  const cleanKey = String(nameKey || '').trim().toLowerCase();
                  const st = typeof rawSecMap[nameKey] === 'string' ? rawSecMap[nameKey].trim().toUpperCase() : '';
                  if (cleanKey && VALID_ATTENDANCE_STATUSES.has(st)) {
                    cleanSecMap[cleanKey] = st;
                  }
                });
                cleanStatus[sec] = cleanSecMap;
              });
            }

            // Backfill statusBySection from legacy absentBySection entries when missing
            Object.keys(cleanAbsent).forEach((sec) => {
              if (!cleanStatus[sec]) cleanStatus[sec] = {};
              cleanAbsent[sec].forEach((studentName) => {
                const k = studentName.toLowerCase();
                if (!cleanStatus[sec][k] || !isStatusExcludedFromGamePool(cleanStatus[sec][k])) {
                  cleanStatus[sec][k] = 'A';
                }
              });
            });

            record = { date: today, absentBySection: cleanAbsent, statusBySection: cleanStatus };
          }
        }
      } catch {
        record = null;
      }

      if (!record) {
        record = { date: today, absentBySection: {}, statusBySection: {} };
        this._writeDailyAttendance(record);
      }

      return record;
    }

    _writeDailyAttendance(record) {
      try {
        localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify({
          date: getLocalDateKey(),
          absentBySection: (record && record.absentBySection) || {},
          statusBySection: (record && record.statusBySection) || {}
        }));
      } catch (err) {
        console.warn('[ArcadeStore] Failed to save daily attendance:', err);
      }
    }

    _loadDiskRosterMeta() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_DISK_ROSTER_META);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this._diskRosterMeta = {
            activeTermId: typeof parsed.activeTermId === 'string' && parsed.activeTermId ? parsed.activeTermId : 'term-2',
            terms: Array.isArray(parsed.terms) && parsed.terms.length > 0 ? parsed.terms : DEFAULT_TERMS.map((t) => ({ ...t })),
            sectionsByName: (parsed.sectionsByName && typeof parsed.sectionsByName === 'object' && !Array.isArray(parsed.sectionsByName))
              ? parsed.sectionsByName
              : {}
          };
        }
      } catch {
        // ignore meta parse errors
      }
    }

    _saveDiskRosterMeta() {
      try {
        localStorage.setItem(STORAGE_KEY_DISK_ROSTER_META, JSON.stringify(this._diskRosterMeta));
      } catch {
        // ignore storage errors
      }
    }

    _canUseRecordsApi() {
      if (isStaticArcade) return false;
      return Boolean(
        global.ClasscadeRecordsAPI &&
        typeof window !== 'undefined' &&
        window.location &&
        (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      );
    }

    _getDiskSectionIdForName(sectionName) {
      const name = sectionName || this._activeTank;
      const meta = this._diskRosterMeta && this._diskRosterMeta.sectionsByName && this._diskRosterMeta.sectionsByName[name];
      if (meta && meta.id) return meta.id;
      return slugifySectionId(name);
    }

    _resolveSectionName(sectionIdOrName) {
      if (!sectionIdOrName) return this._activeTank;
      if (this._tanks[sectionIdOrName]) return sectionIdOrName;
      const byName = this._diskRosterMeta && this._diskRosterMeta.sectionsByName;
      if (byName) {
        const matchedName = Object.keys(byName).find((n) => byName[n] && byName[n].id === sectionIdOrName);
        if (matchedName && this._tanks[matchedName]) return matchedName;
      }
      const lower = String(sectionIdOrName).trim().toLowerCase();
      const ciMatch = Object.keys(this._tanks).find((n) => n.toLowerCase() === lower);
      return ciMatch || sectionIdOrName;
    }

    _buildDiskRosterFromLocal() {
      const names = Object.keys(this._tanks);
      const sections = names.map((secName, idx) => {
        const meta = (this._diskRosterMeta.sectionsByName && this._diskRosterMeta.sectionsByName[secName]) || {};
        const secId = meta.id || slugifySectionId(secName, idx);
        const students = (this._tanks[secName] || []).map((st, sIdx) => ({
          id: (st && st.id) || `stu_${Date.now()}_${idx}_${sIdx}`,
          name: st.name,
          gender: normalizeGender(st && st.gender),
          active: typeof (st && st.active) === 'boolean' ? st.active : true
        }));
        return {
          id: secId,
          name: secName,
          subject: typeof meta.subject === 'string' ? meta.subject : '',
          gradeLevel: typeof meta.gradeLevel === 'string' ? meta.gradeLevel : '',
          students,
          groups: Array.isArray(meta.groups) ? meta.groups : []
        };
      });
      const activeSection = sections.find((s) => s.name === this._activeTank) || sections[0];
      return {
        schemaVersion: 1,
        activeSectionId: activeSection ? activeSection.id : '',
        activeTermId: this._diskRosterMeta.activeTermId || 'term-2',
        terms: Array.isArray(this._diskRosterMeta.terms) && this._diskRosterMeta.terms.length > 0
          ? this._diskRosterMeta.terms
          : DEFAULT_TERMS.map((t) => ({ ...t })),
        sections
      };
    }

    _hydrateFromDiskRoster(diskRoster, notify = true) {
      if (!diskRoster || !Array.isArray(diskRoster.sections) || diskRoster.sections.length === 0) {
        return false;
      }

      const prevTanks = this._tanks || {};
      const nextTanks = {};
      const nextSectionsByName = {};

      diskRoster.sections.forEach((sec) => {
        if (!sec || !sec.name) return;
        const secName = sec.name.trim();
        if (!secName) return;

        const prevRoster = Array.isArray(prevTanks[secName]) ? prevTanks[secName] : [];
        const prevById = new Map();
        const prevByName = new Map();
        prevRoster.forEach((s) => {
          if (s && s.id) prevById.set(s.id, s);
          if (s && s.name) prevByName.set(s.name.trim().toLowerCase(), s);
        });

        const rawStudents = Array.isArray(sec.students) ? sec.students.filter((st) => st && st.active !== false) : [];
        const sortedStudents = sortStudentsByGender(rawStudents);

        const merged = sortedStudents.map((st, idx) => {
          const prev = (st.id && prevById.get(st.id)) || prevByName.get(String(st.name || '').trim().toLowerCase());
          return {
            id: st.id || (prev && prev.id) || `stu_${Date.now()}_${idx}`,
            name: String(st.name || '').trim(),
            gender: normalizeGender(st.gender),
            active: typeof st.active === 'boolean' ? st.active : true,
            absent: false,
            hue: prev && typeof prev.hue === 'number' ? prev.hue : (idx * GOLDEN_ANGLE) % 360,
            sat: prev && typeof prev.sat === 'number' ? prev.sat : (idx % 2 === 0 ? 2.5 : 1.9),
            lit: prev && typeof prev.lit === 'number' ? prev.lit : (1.05 + (idx % 3) * 0.10),
            shapeKey: (prev && prev.shapeKey) || SHAPE_KEYS[idx % SHAPE_KEYS.length]
          };
        });

        nextTanks[secName] = formatAndColorizeRoster(merged);
        nextSectionsByName[secName] = {
          id: sec.id || slugifySectionId(secName),
          subject: typeof sec.subject === 'string' ? sec.subject : '',
          gradeLevel: typeof sec.gradeLevel === 'string' ? sec.gradeLevel : '',
          groups: Array.isArray(sec.groups) ? sec.groups : []
        };
      });

      const nextNames = Object.keys(nextTanks);
      if (nextNames.length === 0) return false;

      let nextActive = this._activeTank;
      if (diskRoster.activeSectionId) {
        const matched = diskRoster.sections.find((s) => s && s.id === diskRoster.activeSectionId);
        if (matched && matched.name && nextTanks[matched.name.trim()]) {
          nextActive = matched.name.trim();
        }
      }
      if (!nextTanks[nextActive]) {
        nextActive = nextNames[0];
      }

      this._tanks = nextTanks;
      this._activeTank = nextActive;
      this._diskRosterMeta = {
        activeTermId: typeof diskRoster.activeTermId === 'string' && diskRoster.activeTermId ? diskRoster.activeTermId : 'term-2',
        terms: Array.isArray(diskRoster.terms) && diskRoster.terms.length > 0 ? diskRoster.terms : DEFAULT_TERMS.map((t) => ({ ...t })),
        sectionsByName: nextSectionsByName
      };

      this._save();
      this._saveDiskRosterMeta();
      if (notify) {
        this._notify('storage_sync', { source: 'disk_roster' });
      }
      return true;
    }

    _applyDiskAttendanceDayMap(sectionIdOrName, dayMap, notify = true) {
      const secName = this._resolveSectionName(sectionIdOrName);
      const roster = this._tanks[secName];
      if (!roster) return false;

      const byId = new Map();
      const byNameLower = new Map();
      roster.forEach((s) => {
        if (s && s.id) byId.set(s.id, s);
        if (s && s.name) byNameLower.set(s.name.trim().toLowerCase(), s);
      });

      const attendance = this._readDailyAttendance();
      const nextStatusMap = {};
      const nextAbsentNames = [];

      if (dayMap && typeof dayMap === 'object' && !Array.isArray(dayMap)) {
        Object.keys(dayMap).forEach((stuKey) => {
          const status = normalizeAttendanceStatus(dayMap[stuKey]);
          const student = byId.get(stuKey) || byNameLower.get(String(stuKey).trim().toLowerCase());
          if (!student) return;
          const lower = student.name.toLowerCase();
          nextStatusMap[lower] = status;
          if (isStatusExcludedFromGamePool(status)) {
            nextAbsentNames.push(student.name);
          }
        });
      }

      if (nextAbsentNames.length === 0) {
        delete attendance.absentBySection[secName];
      } else {
        attendance.absentBySection[secName] = nextAbsentNames;
      }

      if (Object.keys(nextStatusMap).length === 0) {
        delete attendance.statusBySection[secName];
      } else {
        attendance.statusBySection[secName] = nextStatusMap;
      }

      this._writeDailyAttendance(attendance);
      if (notify) {
        this._notify('attendance_sync', {
          tankName: secName,
          sectionId: this._getDiskSectionIdForName(secName),
          source: 'disk_attendance'
        });
      }
      return true;
    }

    async _fetchTodayAttendanceFromDisk(sectionIdOrName) {
      if (!this._canUseRecordsApi()) return false;
      const secName = this._resolveSectionName(sectionIdOrName);
      const diskSecId = this._getDiskSectionIdForName(secName);
      if (!diskSecId) return false;
      try {
        const res = await global.ClasscadeRecordsAPI.getAttendance(diskSecId);
        const today = getLocalDateKey();
        const dayMap = res && res.dates && res.dates[today] ? res.dates[today] : {};
        return this._applyDiskAttendanceDayMap(secName, dayMap, true);
      } catch {
        return false;
      }
    }

    _pushRosterToDiskAsync() {
      if (!this._canUseRecordsApi() || !this._diskSyncReady) return;
      const payload = this._buildDiskRosterFromLocal();
      global.ClasscadeRecordsAPI.saveRoster(payload)
        .then((saved) => {
          if (saved && Array.isArray(saved.sections)) {
            const nextMap = {};
            saved.sections.forEach((sec) => {
              if (sec && sec.name) {
                nextMap[sec.name.trim()] = {
                  id: sec.id,
                  subject: sec.subject || '',
                  gradeLevel: sec.gradeLevel || '',
                  groups: Array.isArray(sec.groups) ? sec.groups : []
                };
              }
            });
            this._diskRosterMeta.sectionsByName = nextMap;
            this._saveDiskRosterMeta();
          }
        })
        .catch((err) => {
          console.warn('[ArcadeStore] Disk roster sync warning:', err && err.message ? err.message : err);
        });
    }

    _patchAttendanceToDiskAsync(sectionName, studentStatusUpdates) {
      if (!this._canUseRecordsApi()) return;
      if (!studentStatusUpdates || Object.keys(studentStatusUpdates).length === 0) return;

      const sendPatch = () => {
        const diskSecId = this._getDiskSectionIdForName(sectionName);
        if (!diskSecId) return;
        const today = getLocalDateKey();
        global.ClasscadeRecordsAPI.patchAttendanceDay(diskSecId, today, studentStatusUpdates).catch((err) => {
          console.warn('[ArcadeStore] Disk attendance patch warning:', err && err.message ? err.message : err);
        });
      };

      if (this._diskBootPromise && !this._diskSyncReady) {
        this._diskBootPromise.then(sendPatch).catch(() => {});
      } else {
        sendPatch();
      }
    }

    _broadcastDataSync(msg) {
      if (!this._dataSyncChannel) return;
      try {
        this._dataSyncChannel.postMessage(msg);
      } catch {
        // ignore BroadcastChannel post errors
      }
    }

    _bindDataSyncChannel() {
      if (!this._dataSyncChannel) return;
      this._dataSyncChannel.addEventListener('message', (event) => {
        const msg = event && event.data;
        if (!msg || !msg.type) return;
        if (msg.type === 'ATTENDANCE_DATA_UPDATED') {
          this.handleAttendanceDataUpdated(msg);
        }
      });
    }

    _syncWithDiskOnBoot() {
      if (!this._canUseRecordsApi()) return null;
      this._diskBootPromise = (async () => {
        try {
          const api = global.ClasscadeRecordsAPI;
          const diskRoster = await api.getRoster();

          if (!diskRoster || !Array.isArray(diskRoster.sections) || diskRoster.sections.length === 0) {
            const localNames = Object.keys(this._tanks);
            if (localNames.length > 0) {
              const migrated = await api.migrateRoster({
                tanks: this.getTanks(),
                activeTank: this._activeTank
              });
              if (migrated && Array.isArray(migrated.sections) && migrated.sections.length > 0) {
                this._hydrateFromDiskRoster(migrated, true);
              }
            }
          } else {
            this._hydrateFromDiskRoster(diskRoster, true);
            const activeDiskId = this._getDiskSectionIdForName(this._activeTank);
            if (activeDiskId) {
              await this._fetchTodayAttendanceFromDisk(activeDiskId);
            }
          }
          this._diskSyncReady = true;
        } catch (err) {
          console.warn('[ArcadeStore] Boot disk sync unavailable (using localStorage mirror):', err && err.message ? err.message : err);
        }
      })();
      return this._diskBootPromise;
    }

    /**
     * Handle an incoming ATTENDANCE_DATA_UPDATED event from WebSocket or BroadcastChannel,
     * refreshing today's local attendance mirror and notifying Presenter Mode and game iframes.
     * @param {{ sectionId?: string, dateKey?: string, dayMap?: Object }} msg
     */
    handleAttendanceDataUpdated(msg) {
      if (!msg || typeof msg !== 'object') return;
      const today = getLocalDateKey();
      if (msg.dateKey && msg.dateKey !== today) {
        return;
      }
      const targetSection = msg.sectionId || this._activeTank;
      if (msg.dayMap && typeof msg.dayMap === 'object' && !Array.isArray(msg.dayMap)) {
        this._applyDiskAttendanceDayMap(targetSection, msg.dayMap, true);
      } else {
        this._fetchTodayAttendanceFromDisk(targetSection);
      }
    }

    /**
     * Return disk section ID for a section name (e.g., "Lily" -> "sec_lily").
     * @param {string} [sectionName]
     * @returns {string}
     */
    getSectionId(sectionName) {
      return this._getDiskSectionIdForName(sectionName || this._activeTank);
    }

    /**
     * Return disk roster metadata (activeTermId, terms, sectionsByName).
     */
    getDiskRosterMeta() {
      return {
        activeTermId: this._diskRosterMeta.activeTermId || 'term-2',
        terms: Array.isArray(this._diskRosterMeta.terms) ? this._diskRosterMeta.terms.map((t) => ({ ...t })) : DEFAULT_TERMS.map((t) => ({ ...t })),
        sectionsByName: { ...(this._diskRosterMeta.sectionsByName || {}) }
      };
    }

    // ─────────────────────────────────────────────────────────────────
    // PUBLIC API
    // ─────────────────────────────────────────────────────────────────

    /**
     * Subscribe to store mutations
     * @param {Function} listener (state) => void
     * @returns {Function} unsubscribe
     */
    subscribe(listener) {
      if (typeof listener === 'function') {
        this._listeners.add(listener);
        return () => this._listeners.delete(listener);
      }
      return () => { };
    }

    /**
     * Returns a deep clone of all tanks
     * @returns {Object.<string, Array<Object>>}
     */
    getTanks() {
      const copy = {};
      Object.keys(this._tanks).forEach(k => {
        copy[k] = this._tanks[k].map(s => ({ ...s }));
      });
      return copy;
    }

    /**
     * Returns list of tank names
     * @returns {Array<string>}
     */
    getTankNames() {
      return Object.keys(this._tanks);
    }

    /**
     * Returns name of current active tank
     * @returns {string}
     */
    getActiveTankName() {
      return this._activeTank;
    }

    /**
     * Set active tank by name
     * @param {string} tankName
     */
    setActiveTank(tankName) {
      if (!this._tanks[tankName]) {
        console.warn(`[ArcadeStore] Tank "${tankName}" does not exist.`);
        return false;
      }
      if (this._activeTank !== tankName) {
        this._activeTank = tankName;
        this._save();
        this._notify('set_active_tank', { tankName });
        this._pushRosterToDiskAsync();
        this._fetchTodayAttendanceFromDisk(tankName);
      }
      return true;
    }

    /**
     * Alias for setActiveTank
     */
    setActiveTankName(tankName) {
      return this.setActiveTank(tankName);
    }

    /**
     * Returns the active Tank roster.
     * Dual-nature return value:
     * Returns an Array of students so array operations (.map, .forEach, .filter) work directly,
     * while also exposing `.name` and `.students` properties.
     * @returns {Array<Object> & { name: string, students: Array<Object> }}
     */
    getActiveTank() {
      const students = this.getStudents(this._activeTank);
      const roster = students.map(s => ({ ...s }));
      roster.name = this._activeTank;
      roster.students = roster;
      return roster;
    }

    /**
     * Returns students of specified tank (or active tank if omitted)
     * @param {string} [tankName]
     * @returns {Array<Object>}
     */
    getStudents(tankName) {
      const name = tankName || this._activeTank;
      const list = this._tanks[name] || [];
      return list.map(s => ({ ...s }));
    }

    /**
     * Create a new tank
     * @param {string} tankName
     * @param {Array<string|Object>} [initialStudents=[]]
     * @returns {boolean}
     */
    createTank(tankName, initialStudents = []) {
      const name = (tankName || '').trim();
      if (!name) return false;
      if (this._tanks[name]) {
        console.warn(`[ArcadeStore] Tank "${name}" already exists.`);
        return false;
      }

      this._tanks[name] = formatAndColorizeRoster(initialStudents);
      this._activeTank = name;
      this._diskRosterMeta.sectionsByName[name] = {
        id: slugifySectionId(name, Object.keys(this._tanks).length),
        subject: '',
        gradeLevel: '',
        groups: []
      };
      this._save();
      this._saveDiskRosterMeta();
      this._notify('create_tank', { tankName: name });
      this._pushRosterToDiskAsync();
      return true;
    }

    /**
     * Rename an existing tank
     * @param {string} oldName
     * @param {string} newName
     * @returns {boolean}
     */
    renameTank(oldName, newName) {
      const cleanNew = (newName || '').trim();
      if (!cleanNew || !this._tanks[oldName]) return false;
      if (cleanNew === oldName) return true;
      if (this._tanks[cleanNew]) {
        console.warn(`[ArcadeStore] Cannot rename to "${cleanNew}" - name already taken.`);
        return false;
      }

      const updatedTanks = {};
      Object.keys(this._tanks).forEach(key => {
        if (key === oldName) {
          updatedTanks[cleanNew] = this._tanks[oldName];
        } else {
          updatedTanks[key] = this._tanks[key];
        }
      });

      this._tanks = updatedTanks;
      if (this._activeTank === oldName) {
        this._activeTank = cleanNew;
      }

      const attendance = this._readDailyAttendance();
      if (Object.prototype.hasOwnProperty.call(attendance.absentBySection, oldName)) {
        attendance.absentBySection[cleanNew] = attendance.absentBySection[oldName];
        delete attendance.absentBySection[oldName];
      }
      if (Object.prototype.hasOwnProperty.call(attendance.statusBySection, oldName)) {
        attendance.statusBySection[cleanNew] = attendance.statusBySection[oldName];
        delete attendance.statusBySection[oldName];
      }
      this._writeDailyAttendance(attendance);

      if (this._diskRosterMeta.sectionsByName[oldName]) {
        this._diskRosterMeta.sectionsByName[cleanNew] = this._diskRosterMeta.sectionsByName[oldName];
        delete this._diskRosterMeta.sectionsByName[oldName];
        this._saveDiskRosterMeta();
      }

      this._save();
      this._notify('rename_tank', { oldName, newName: cleanNew });
      this._pushRosterToDiskAsync();
      return true;
    }

    /**
     * Delete a tank
     * @param {string} tankName
     * @returns {boolean}
     */
    deleteTank(tankName) {
      const keys = Object.keys(this._tanks);
      if (keys.length <= 1) {
        console.warn('[ArcadeStore] Cannot delete the only remaining tank.');
        return false;
      }
      if (!this._tanks[tankName]) return false;

      delete this._tanks[tankName];
      if (this._diskRosterMeta.sectionsByName[tankName]) {
        delete this._diskRosterMeta.sectionsByName[tankName];
        this._saveDiskRosterMeta();
      }
      const attendance = this._readDailyAttendance();
      if (Object.prototype.hasOwnProperty.call(attendance.absentBySection, tankName)) {
        delete attendance.absentBySection[tankName];
      }
      if (Object.prototype.hasOwnProperty.call(attendance.statusBySection, tankName)) {
        delete attendance.statusBySection[tankName];
      }
      this._writeDailyAttendance(attendance);
      const remaining = Object.keys(this._tanks);
      if (this._activeTank === tankName) {
        this._activeTank = remaining[0] || INITIAL_DEFAULT_ACTIVE;
      }

      this._save();
      this._notify('delete_tank', { tankName, activeTank: this._activeTank });
      this._pushRosterToDiskAsync();
      return true;
    }

    /**
     * Alias for setTankStudents() so standalone templates can call saveRoster() safely.
     * @param {string} tankName
     * @param {string|Array<string|Object>} rosterInput
     */
    saveRoster(tankName, rosterInput) {
      return this.setTankStudents(tankName, rosterInput);
    }

    /**
     * Set or overwrite the entire student roster for a tank.
     * Can receive a newline-separated string, array of names, or array of objects.
     * Preserves existing custom color/shape/absent state for matching student names!
     * @param {string} tankName
     * @param {string|Array<string|Object>} rosterInput
     */
    setTankStudents(tankName, rosterInput) {
      const name = tankName || this._activeTank;
      if (!this._tanks[name]) {
        this._tanks[name] = [];
      }

      const existingStudents = this._tanks[name] || [];
      const existingMap = new Map();
      existingStudents.forEach(s => {
        if (s && s.name) existingMap.set(s.name.trim().toLowerCase(), s);
      });

      let rawItems = [];
      if (typeof rosterInput === 'string') {
        rawItems = rosterInput
          .split('\n')
          .map(l => l.trim())
          .filter(l => l.length > 0);
      } else if (Array.isArray(rosterInput)) {
        rawItems = rosterInput;
      }

      const formatted = rawItems.map((item, idx) => {
        const studentName = typeof item === 'string' ? item.trim() : (item.name || '').trim();
        const prev = existingMap.get(studentName.toLowerCase());

        if (prev) {
          return {
            id: prev.id,
            name: studentName,
            gender: normalizeGender((typeof item === 'object' && item.gender) || prev.gender),
            active: typeof prev.active === 'boolean' ? prev.active : true,
            absent: typeof prev.absent === 'boolean' ? prev.absent : false,
            hue: prev.hue,
            sat: prev.sat,
            lit: prev.lit,
            shapeKey: prev.shapeKey || SHAPE_KEYS[idx % SHAPE_KEYS.length]
          };
        }

        return {
          id: (typeof item === 'object' && item && item.id) || `stu_${Date.now()}_${idx}`,
          name: studentName,
          gender: normalizeGender(typeof item === 'object' && item ? item.gender : 'unassigned'),
          active: typeof item === 'object' && item && typeof item.active === 'boolean' ? item.active : true,
          absent: typeof item === 'object' && typeof item.absent === 'boolean' ? item.absent : false,
          hue: (idx * GOLDEN_ANGLE) % 360,
          sat: idx % 2 === 0 ? 2.5 : 1.9,
          lit: 1.05 + (idx % 3) * 0.10,
          shapeKey: SHAPE_KEYS[idx % SHAPE_KEYS.length]
        };
      }).filter(s => s.name.length > 0);

      // Re-balance hues across entire list for maximum vibrancy
      const finalized = formatAndColorizeRoster(formatted);
      this._tanks[name] = finalized;
      this._save();
      this._notify('set_students', { tankName: name, count: finalized.length });
      this._pushRosterToDiskAsync();
      return finalized;
    }

    /**
     * Add a single student to a tank
     * @param {string} tankName
     * @param {string} studentName
     * @returns {Object|null}
     */
    addStudent(tankName, studentName) {
      const name = tankName || this._activeTank;
      const sName = (studentName || '').trim();
      if (!sName) return null;
      if (!this._tanks[name]) this._tanks[name] = [];

      const current = this._tanks[name];
      const idx = current.length;
      const newStudent = {
        id: `stu_${Date.now()}_${idx}`,
        name: sName,
        gender: 'unassigned',
        active: true,
        absent: false,
        hue: Math.round(((idx * GOLDEN_ANGLE) % 360) * 10) / 10,
        sat: idx % 2 === 0 ? 2.5 : 1.9,
        lit: Math.round((1.05 + (idx % 3) * 0.10) * 100) / 100,
        shapeKey: SHAPE_KEYS[idx % SHAPE_KEYS.length]
      };

      current.push(newStudent);
      this._save();
      this._notify('add_student', { tankName: name, student: newStudent });
      this._pushRosterToDiskAsync();
      return newStudent;
    }

    /**
     * Parse raw pasted roster text (from Messenger, Notes, Excel, Word, etc.)
     * into a clean, deduplicated array of individual student names.
     * @param {string} rawText
     * @param {{ splitCommas?: boolean }} [options]
     * @returns {Array<string>}
     */
    parseNameList(rawText, options = {}) {
      if (typeof rawText !== 'string') return [];
      const splitCommas = Boolean(options && options.splitCommas);

      // Normalize line endings and strip zero-width / BOM invisible characters
      const normalized = rawText
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/[\u200B-\u200D\uFEFF]/g, '');

      const trimmedWhole = normalized.trim();
      if (!trimmedWhole) return [];

      const HEADER_WORDS = new Set([
        'male', 'males', 'female', 'females',
        'boys', 'girls', 'boy', 'girl',
        'attendance', 'learners', 'learner', 'students', 'student',
        'names', 'name', 'present', 'absent', 'list', 'roster',
        'class list', 'student list', 'boys list', 'girls list',
        'male learners', 'female learners'
      ]);

      // Helper to split inline numbered single-line lists such as:
      // "1. Juan Dela Cruz 2. Maria Santos 3. Pedro Reyes" or "1) ... 2) ..."
      const inlineNumberMarkerRe = /(?:^|\s)(?:(?:[0-9#*]\uFE0F?\u20E3)+|#\d{1,3}(?:[.)\-:]|\s)|(?:\d{1,3}[.)]))\s+/g;

      function splitSingleChunk(chunk) {
        const markers = chunk.match(inlineNumberMarkerRe);
        if (markers && markers.length >= 2) {
          return chunk
            .replace(/\s+(?=(?:(?:[0-9#*]\uFE0F?\u20E3)+|#\d{1,3}(?:[.)\-:]|\s)|\d{1,3}[.)])\s+)/g, '\n')
            .split('\n');
        }
        const delimRe = splitCommas ? /[\t;|•,]+/ : /[\t;|•]+/;
        return chunk.split(delimRe);
      }

      let rawChunks = [];
      if (trimmedWhole.includes('\n')) {
        const lines = trimmedWhole.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!line.trim()) continue;
          // Handle Excel two-column "1\tJuan Dela Cruz" without splitting off the name
          const excelNumbered = line.replace(/^\s*#?\d{1,3}[.)\-:]?\t+/, '');
          const markers = excelNumbered.match(inlineNumberMarkerRe);
          if (markers && markers.length >= 2) {
            rawChunks.push(...splitSingleChunk(excelNumbered));
          } else if (splitCommas && excelNumbered.includes(',')) {
            rawChunks.push(...excelNumbered.split(','));
          } else {
            rawChunks.push(excelNumbered);
          }
        }
      } else {
        rawChunks = splitSingleChunk(trimmedWhole);
      }

      // Extended emoji/symbol regex with safe fallback for older JS engines
      let leadingEmojiRe = null;
      let trailingStatusEmojiRe = null;
      try {
        leadingEmojiRe = new RegExp('^(?:(?:[0-9#*]\\uFE0F?\\u20E3)+|(?:\\p{Extended_Pictographic}|[\\u2600-\\u27BF])(?:\\uFE0F|\\u200D(?:\\p{Extended_Pictographic}|[\\u2600-\\u27BF]))*)\\s*', 'u');
        trailingStatusEmojiRe = new RegExp('\\s*(?:[\\u2705\\u2714\\u2611\\u2713\\u274C\\u274E\\u2B50\\u2605\\u2606]|\\p{Extended_Pictographic})(?:\\uFE0F)?\\s*$', 'u');
      } catch {
        leadingEmojiRe = /^(?:[0-9#*]\uFE0F?\u20E3|[\u2600-\u27BF])+\s*/;
        trailingStatusEmojiRe = /\s*[\u2705\u2714\u2611\u2713\u274C\u274E\u2B50\u2605\u2606]\s*$/;
      }

      function cleanOneLine(raw) {
        let s = String(raw || '').replace(/^\s*#?\d{1,3}[.)\-:]?\t+/, '');
        s = s.replace(/\s+/g, ' ').trim();
        if (!s) return '';

        // Strip chained leading list prefixes (emojis, bullets, numbers, letters)
        for (let pass = 0; pass < 5; pass++) {
          const before = s;
          // Keycap numbers & Messenger emojis / checkmarks
          s = s.replace(leadingEmojiRe, '');
          // Bullets, dashes, asterisks, arrows
          s = s.replace(/^[-–—*•·‣▪▫◦●○►▸▹▶➤➜➡✓✔☑✅❌]+\s*/, '');
          // Numbering: "1.", "1)", "1 -", "1-", "#1", "#1.", "1:"
          s = s.replace(/^(?:#\s*\d{1,3}(?:[.)\-:\s]+|$)|\d{1,3}\s*[.)]\s*|\d{1,3}\s+[-–—:]\s*|\d{1,3}[-–—:]\s+)/, '');
          // Lettered list prefixes: "a)", "b.", "A)" (avoids mangling "J. Rizal")
          s = s.replace(/^(?:[a-z][.)]|[A-Z]\))\s+/, '');
          s = s.trim();
          if (s === before) break;
        }

        // Strip trailing attendance checkmarks/emojis copied from Messenger
        for (let pass = 0; pass < 3; pass++) {
          const before = s;
          s = s.replace(trailingStatusEmojiRe, '').trim();
          if (s === before) break;
        }

        // Collapse internal whitespace
        s = s.replace(/\s+/g, ' ').trim();
        if (!s) return '';

        // Drop pure punctuation / numeric-only leftovers
        if (/^[\d\s.\-–—:;,*•#()[\]\/]+$/.test(s)) return '';

        // Skip standalone Messenger section/header lines
        const headerKey = s.toLowerCase().replace(/[:\-–—\s]+$/g, '').trim();
        if (HEADER_WORDS.has(headerKey)) return '';

        return s;
      }

      const seen = new Set();
      const result = [];
      for (let i = 0; i < rawChunks.length; i++) {
        const cleaned = cleanOneLine(rawChunks[i]);
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(cleaned);
      }

      return result;
    }

    /**
     * Append multiple student names to a tank in a single atomic save,
     * skipping case-insensitive duplicates already in the section.
     * @param {string} tankName
     * @param {Array<string>} names
     * @returns {{ added: number, skipped: number, total: number, addedNames: Array<string> }}
     */
    addStudents(tankName, names) {
      const name = tankName || this._activeTank;
      if (!this._tanks[name]) this._tanks[name] = [];
      const inputList = Array.isArray(names) ? names : this.parseNameList(String(names || ''));

      const current = this._tanks[name];
      const existingLower = new Set(
        current.map((s) => (s && s.name ? s.name.trim().toLowerCase() : '')).filter(Boolean)
      );

      const addedNames = [];
      let skipped = 0;
      const now = Date.now();

      for (let i = 0; i < inputList.length; i++) {
        const clean = String(inputList[i] || '').replace(/\s+/g, ' ').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (existingLower.has(key)) {
          skipped += 1;
          continue;
        }
        existingLower.add(key);
        const idx = current.length;
        current.push({
          id: `stu_${now}_${idx}`,
          name: clean,
          gender: 'unassigned',
          active: true,
          absent: false,
          hue: Math.round(((idx * GOLDEN_ANGLE) % 360) * 10) / 10,
          sat: idx % 2 === 0 ? 2.5 : 1.9,
          lit: Math.round((1.05 + (idx % 3) * 0.10) * 100) / 100,
          shapeKey: SHAPE_KEYS[idx % SHAPE_KEYS.length]
        });
        addedNames.push(clean);
      }

      if (addedNames.length > 0) {
        this._tanks[name] = formatAndColorizeRoster(current);
        this._save();
        this._notify('set_students', { tankName: name, count: this._tanks[name].length, added: addedNames.length });
        this._pushRosterToDiskAsync();
      }

      return {
        added: addedNames.length,
        skipped,
        total: this._tanks[name].length,
        addedNames
      };
    }

    /**
     * Rename a student inside a section while strictly preserving their stable
     * student.id, gender, active flag, and visual attributes so local Class Record
     * grades are never orphaned. Migrates any daily attendance entry cleanly.
     * @param {string} sectionIdOrName
     * @param {string} oldNameOrId
     * @param {string} newName
     * @returns {{ ok: boolean, error?: string, student?: Object }}
     */
    renameStudent(sectionIdOrName, oldNameOrId, newName) {
      const tankName = this._resolveSectionName(sectionIdOrName || this._activeTank);
      const list = this._tanks[tankName];
      if (!list || list.length === 0) {
        return { ok: false, error: 'Section not found or empty.' };
      }

      const cleanNew = String(newName || '').replace(/\s+/g, ' ').trim();
      if (!cleanNew) {
        return { ok: false, error: 'Student name cannot be blank.' };
      }

      const lookupRaw = String(oldNameOrId || '').trim();
      const lookupLower = lookupRaw.toLowerCase();
      let targetIdx = list.findIndex((s) => s && s.id && s.id === lookupRaw);
      if (targetIdx < 0) {
        targetIdx = list.findIndex((s) => s && s.name && s.name.trim().toLowerCase() === lookupLower);
      }
      if (targetIdx < 0) {
        return { ok: false, error: 'Student not found.' };
      }

      const newLower = cleanNew.toLowerCase();
      const duplicateIdx = list.findIndex(
        (s, idx) => idx !== targetIdx && s && s.name && s.name.trim().toLowerCase() === newLower
      );
      if (duplicateIdx >= 0) {
        return { ok: false, error: `"${cleanNew}" is already in this section.` };
      }

      const target = list[targetIdx];
      const oldName = target.name;
      const oldLower = oldName.trim().toLowerCase();

      if (oldName === cleanNew) {
        return { ok: true, student: { ...target } };
      }

      target.name = cleanNew;

      // Migrate daily attendance record keys for this student if present
      const attendance = this._readDailyAttendance();
      let attChanged = false;
      if (Array.isArray(attendance.absentBySection[tankName])) {
        const nextAbsent = attendance.absentBySection[tankName].map((entry) => {
          if (String(entry || '').trim().toLowerCase() === oldLower) {
            attChanged = true;
            return cleanNew;
          }
          return entry;
        });
        if (attChanged) {
          attendance.absentBySection[tankName] = nextAbsent;
        }
      }
      if (attendance.statusBySection && attendance.statusBySection[tankName]) {
        const secMap = attendance.statusBySection[tankName];
        if (Object.prototype.hasOwnProperty.call(secMap, oldLower)) {
          secMap[newLower] = secMap[oldLower];
          if (oldLower !== newLower) delete secMap[oldLower];
          attChanged = true;
        }
      }
      if (attChanged) {
        this._writeDailyAttendance(attendance);
      }

      this._save();
      this._notify('rename_student', {
        tankName,
        oldName,
        newName: cleanNew,
        student: { ...target }
      });
      this._pushRosterToDiskAsync();
      return { ok: true, student: { ...target } };
    }

    /**
     * Permanently remove a student by name, id, or index, clearing any
     * daily attendance / hidden status and syncing to /api/data/roster in local mode.
     * @param {string} sectionIdOrName
     * @param {string|number} identifier (student.id, student.name, or numeric index)
     * @returns {boolean}
     */
    removeStudent(sectionIdOrName, identifier) {
      const name = this._resolveSectionName(sectionIdOrName || this._activeTank);
      const list = this._tanks[name];
      if (!list || list.length === 0) return false;

      let removeIdx = -1;
      if (typeof identifier === 'number') {
        removeIdx = identifier;
      } else if (typeof identifier === 'string') {
        const raw = identifier.trim();
        const lower = raw.toLowerCase();
        removeIdx = list.findIndex((s) => s && s.id && s.id === raw);
        if (removeIdx < 0) {
          removeIdx = list.findIndex((s) => s && s.name && s.name.trim().toLowerCase() === lower);
        }
      }

      if (removeIdx >= 0 && removeIdx < list.length) {
        const removed = list.splice(removeIdx, 1)[0];
        const removedLower = removed && removed.name ? removed.name.trim().toLowerCase() : '';

        // Clear any daily attendance / hidden entries for this student
        if (removedLower) {
          const attendance = this._readDailyAttendance();
          let attChanged = false;
          if (Array.isArray(attendance.absentBySection[name])) {
            const filtered = attendance.absentBySection[name].filter(
              (entry) => String(entry || '').trim().toLowerCase() !== removedLower
            );
            if (filtered.length !== attendance.absentBySection[name].length) {
              attChanged = true;
              if (filtered.length === 0) {
                delete attendance.absentBySection[name];
              } else {
                attendance.absentBySection[name] = filtered;
              }
            }
          }
          if (attendance.statusBySection && attendance.statusBySection[name]) {
            if (Object.prototype.hasOwnProperty.call(attendance.statusBySection[name], removedLower)) {
              delete attendance.statusBySection[name][removedLower];
              attChanged = true;
            }
          }
          if (attChanged) {
            this._writeDailyAttendance(attendance);
          }
        }

        // Re-harmonize hues after removal
        this._tanks[name] = formatAndColorizeRoster(list);
        this._save();
        this._notify('remove_student', { tankName: name, removedStudent: removed });
        this._pushRosterToDiskAsync();
        return true;
      }

      return false;
    }

    /**
     * Get today's attendance status ('P' | 'L' | 'A' | 'E') for a student.
     * Defaults to 'P' when not recorded.
     * @param {string} [sectionId]
     * @param {string} studentName
     * @returns {'P'|'L'|'A'|'E'}
     */
    getStudentAttendanceStatus(sectionId, studentName) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      const key = String(studentName || '').trim().toLowerCase();
      if (!name || !key) return 'P';
      const attendance = this._readDailyAttendance();
      const secStatus = attendance.statusBySection && attendance.statusBySection[name];
      if (secStatus && secStatus[key] && VALID_ATTENDANCE_STATUSES.has(secStatus[key])) {
        return secStatus[key];
      }
      const absentArr = Array.isArray(attendance.absentBySection[name]) ? attendance.absentBySection[name] : [];
      if (absentArr.some((n) => n.toLowerCase() === key)) {
        return 'A';
      }
      return 'P';
    }

    /**
     * Get list of absent/excused ('A' or 'E') student names for a section today.
     * Both 'P' (Present) and 'L' (Late) are treated as present.
     * @param {string} [sectionId]
     * @returns {Array<string>}
     */
    getAbsentStudents(sectionId) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      const attendance = this._readDailyAttendance();
      const secStatus = (attendance.statusBySection && attendance.statusBySection[name]) || {};
      const storedAbsent = Array.isArray(attendance.absentBySection[name])
        ? attendance.absentBySection[name]
        : [];
      const absentLookup = new Set(storedAbsent.map(n => n.toLowerCase()));
      const roster = this.getStudents(name);

      return roster
        .filter((s) => {
          const lower = s.name.toLowerCase();
          if (secStatus[lower]) {
            return isStatusExcludedFromGamePool(secStatus[lower]);
          }
          return absentLookup.has(lower);
        })
        .map(s => s.name);
    }

    /**
     * Return the active (or specified) section's roster filtered to include Present ('P')
     * and Late ('L') students while excluding Absent ('A') and Excused ('E') students.
     * @param {string} [sectionId]
     * @returns {Array<Object>}
     */
    getPresentStudents(sectionId) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      const absentSet = new Set(this.getAbsentStudents(name).map(n => n.toLowerCase()));
      return this.getStudents(name)
        .filter(s => !absentSet.has(s.name.toLowerCase()))
        .map(s => ({ ...s, absent: false }));
    }

    /**
     * Explicitly set a student's daily attendance status ('P' | 'L' | 'A' | 'E')
     * and mirror immediately to PATCH /api/data/attendance/:sectionId/:todayKey.
     * @param {string} [sectionId]
     * @param {string} studentName
     * @param {'P'|'L'|'A'|'E'|boolean} status
     * @returns {'P'|'L'|'A'|'E'|null}
     */
    setStudentAttendance(sectionId, studentName, status) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      const cleanTarget = (studentName || '').trim();
      if (!name || !cleanTarget || !this._tanks[name]) return null;

      const roster = this._tanks[name];
      const matched = roster.find(s => s.name.toLowerCase() === cleanTarget.toLowerCase());
      if (!matched) return null;

      const nextStatus = normalizeAttendanceStatus(status);
      const isNowAbsent = isStatusExcludedFromGamePool(nextStatus);
      const attendance = this._readDailyAttendance();
      if (!attendance.statusBySection[name]) {
        attendance.statusBySection[name] = {};
      }
      const targetLower = matched.name.toLowerCase();
      attendance.statusBySection[name][targetLower] = nextStatus;

      const list = Array.isArray(attendance.absentBySection[name])
        ? [...attendance.absentBySection[name]]
        : [];
      const idx = list.findIndex(n => n.toLowerCase() === targetLower);
      if (isNowAbsent && idx < 0) {
        list.push(matched.name);
      } else if (!isNowAbsent && idx >= 0) {
        list.splice(idx, 1);
      }

      if (list.length === 0) {
        delete attendance.absentBySection[name];
      } else {
        attendance.absentBySection[name] = list;
      }

      this._writeDailyAttendance(attendance);
      const diskSecId = this._getDiskSectionIdForName(name);
      const stuKey = matched.id || matched.name;
      this._patchAttendanceToDiskAsync(name, { [stuKey]: nextStatus });

      const fullDayMap = {};
      roster.forEach((st) => {
        if (!st || !st.name) return;
        const stLower = st.name.toLowerCase();
        const stStatus = attendance.statusBySection[name] && attendance.statusBySection[name][stLower];
        if (stStatus && VALID_ATTENDANCE_STATUSES.has(stStatus)) {
          fullDayMap[st.id || st.name] = stStatus;
        }
      });

      this._broadcastDataSync({
        type: 'ATTENDANCE_DATA_UPDATED',
        sectionId: diskSecId,
        dateKey: getLocalDateKey(),
        dayMap: fullDayMap
      });
      this._notify('attendance_change', {
        tankName: name,
        sectionId: name,
        diskSectionId: diskSecId,
        studentName: matched.name,
        studentId: matched.id,
        status: nextStatus,
        absent: isNowAbsent
      });
      return nextStatus;
    }

    /**
     * Toggle a student's daily attendance (Present/Late <-> Absent) without modifying saved rosters,
     * mirroring immediately to PATCH /api/data/attendance/:sectionId/:todayKey.
     * @param {string} [sectionId]
     * @param {string} studentName
     * @returns {boolean|null} true if now absent, false if now present, null if invalid
     */
    toggleStudentAttendance(sectionId, studentName) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      const cleanTarget = (studentName || '').trim();
      if (!name || !cleanTarget || !this._tanks[name]) return null;

      const currentStatus = this.getStudentAttendanceStatus(name, cleanTarget);
      const nextStatus = isStatusExcludedFromGamePool(currentStatus) ? 'P' : 'A';
      const applied = this.setStudentAttendance(name, cleanTarget, nextStatus);
      return applied === null ? null : isStatusExcludedFromGamePool(applied);
    }

    /**
     * Mark every student in a section Present ('P') for today and mirror to disk.
     * @param {string} [sectionId]
     * @returns {boolean}
     */
    setAllPresent(sectionId) {
      const name = this._resolveSectionName(sectionId || this._activeTank);
      if (!name || !this._tanks[name]) return false;

      const attendance = this._readDailyAttendance();
      delete attendance.absentBySection[name];
      const nextStatusMap = {};
      const diskUpdates = {};
      (this._tanks[name] || []).forEach((st) => {
        if (!st || !st.name) return;
        nextStatusMap[st.name.toLowerCase()] = 'P';
        if (st.id) {
          diskUpdates[st.id] = 'P';
        }
      });
      attendance.statusBySection[name] = nextStatusMap;
      this._writeDailyAttendance(attendance);

      const diskSecId = this._getDiskSectionIdForName(name);
      this._patchAttendanceToDiskAsync(name, diskUpdates);
      this._broadcastDataSync({
        type: 'ATTENDANCE_DATA_UPDATED',
        sectionId: diskSecId,
        dateKey: getLocalDateKey(),
        dayMap: diskUpdates
      });
      this._notify('attendance_change', {
        tankName: name,
        sectionId: name,
        diskSectionId: diskSecId,
        allPresent: true
      });
      return true;
    }

    /**
     * Alias for setAllPresent().
     * @param {string} [sectionId]
     * @returns {boolean}
     */
    markAllPresent(sectionId) {
      return this.setAllPresent(sectionId);
    }

    /**
     * Return attendance summary for a section: { sectionId, presentCount, totalCount, roster, absentList }.
     * @param {string} [sectionId]
     * @returns {{ sectionId: string, presentCount: number, totalCount: number, roster: Array<string>, absentList: Array<string> }}
     */
    getAttendanceSummary(sectionId) {
      const name = sectionId || this._activeTank;
      const students = this.getStudents(name);
      const roster = students.map(s => s.name);
      const absentList = this.getAbsentStudents(name);
      const absentSet = new Set(absentList.map(n => n.toLowerCase()));
      const presentCount = roster.filter(n => !absentSet.has(n.toLowerCase())).length;

      return {
        sectionId: name,
        presentCount,
        totalCount: roster.length,
        roster,
        absentList
      };
    }

    /**
     * Toggle the absent status of a student
     * @param {string} tankName
     * @param {string|number} identifier (name or index)
     * @returns {boolean|null} new absent state, or null if student not found
     */
    toggleAbsent(tankName, identifier) {
      const name = tankName || this._activeTank;
      const list = this._tanks[name];
      if (!list) return null;

      let student = null;
      if (typeof identifier === 'number') {
        student = list[identifier];
      } else if (typeof identifier === 'string') {
        const target = identifier.trim().toLowerCase();
        student = list.find(s => s.name.toLowerCase() === target);
      }

      if (student) {
        return this.toggleStudentAttendance(name, student.name);
      }

      return null;
    }

    /**
     * Explicitly set absent status of a student in daily attendance (non-destructive to roster)
     * @param {string} tankName
     * @param {string|number} identifier
     * @param {boolean} isAbsent
     * @returns {boolean}
     */
    setAbsent(tankName, identifier, isAbsent) {
      const name = tankName || this._activeTank;
      const list = this._tanks[name];
      if (!list) return false;

      let student = null;
      if (typeof identifier === 'number') {
        student = list[identifier];
      } else if (typeof identifier === 'string') {
        const target = identifier.trim().toLowerCase();
        student = list.find(s => s.name.toLowerCase() === target);
      }

      if (student) {
        const absentNow = this.getAbsentStudents(name).some(n => n.toLowerCase() === student.name.toLowerCase());
        if (Boolean(isAbsent) !== absentNow) {
          this.toggleStudentAttendance(name, student.name);
        }
        return true;
      }
      return false;
    }

    /**
     * Mark all students in a tank as present (or absent) in daily attendance
     * @param {string} tankName
     * @param {boolean} [absent=false]
     */
    setAllAbsent(tankName, absent = false) {
      const name = tankName || this._activeTank;
      const list = this._tanks[name];
      if (!list) return;

      if (!absent) {
        this.setAllPresent(name);
      } else {
        const attendance = this._readDailyAttendance();
        attendance.absentBySection[name] = list.map(s => s.name);
        const nextStatusMap = {};
        const diskUpdates = {};
        list.forEach((st) => {
          if (!st || !st.name) return;
          nextStatusMap[st.name.toLowerCase()] = 'A';
          if (st.id) diskUpdates[st.id] = 'A';
        });
        attendance.statusBySection[name] = nextStatusMap;
        this._writeDailyAttendance(attendance);
        const diskSecId = this._getDiskSectionIdForName(name);
        this._patchAttendanceToDiskAsync(name, diskUpdates);
        this._broadcastDataSync({
          type: 'ATTENDANCE_DATA_UPDATED',
          sectionId: diskSecId,
          dateKey: getLocalDateKey(),
          dayMap: diskUpdates
        });
        this._notify('attendance_change', { tankName: name, sectionId: name, diskSectionId: diskSecId, absent: true });
      }
    }

    /**
     * Read reusable custom wheel presets from localStorage, seeding one default wheel if absent.
     * @returns {Array<{ id: string, name: string, entries: Array<string>, removeAfterSpin: boolean }>}
     */
    getCustomWheels() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_WHEELS);
        if (raw === null) {
          const seeded = DEFAULT_CUSTOM_WHEELS.map((w) => ({
            id: w.id,
            name: w.name,
            entries: w.entries.slice(),
            removeAfterSpin: Boolean(w.removeAfterSpin)
          }));
          localStorage.setItem(STORAGE_KEY_CUSTOM_WHEELS, JSON.stringify(seeded));
          return seeded.map((w) => ({ ...w, entries: w.entries.slice() }));
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .map(normalizeCustomWheel)
          .filter(Boolean)
          .map((w) => ({ ...w, entries: w.entries.slice() }));
      } catch (err) {
        console.warn('[ArcadeStore] Failed to read custom wheels:', err);
        return DEFAULT_CUSTOM_WHEELS.map((w) => ({ ...w, entries: w.entries.slice() }));
      }
    }

    /**
     * Find a saved custom wheel by ID.
     * @param {string} id
     * @returns {{ id: string, name: string, entries: Array<string>, removeAfterSpin: boolean }|null}
     */
    getCustomWheelById(id) {
      if (!id) return null;
      const wheels = this.getCustomWheels();
      const found = wheels.find((w) => w.id === id);
      return found ? { ...found, entries: found.entries.slice() } : null;
    }

    /**
     * Create or update a custom wheel preset.
     * @param {{ id?: string, name: string, entries: Array<string>|string, removeAfterSpin?: boolean }} wheel
     * @returns {{ id: string, name: string, entries: Array<string>, removeAfterSpin: boolean }|null}
     */
    saveCustomWheel(wheel) {
      const normalized = normalizeCustomWheel(wheel);
      if (!normalized) return null;
      const wheels = this.getCustomWheels();
      const idx = wheels.findIndex((w) => w.id === normalized.id);
      if (idx >= 0) {
        wheels[idx] = normalized;
      } else {
        wheels.push(normalized);
      }
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM_WHEELS, JSON.stringify(wheels));
      } catch (err) {
        console.warn('[ArcadeStore] Failed to save custom wheel:', err);
      }
      this._notify('custom_wheels_change', { wheel: normalized });
      return { ...normalized, entries: normalized.entries.slice() };
    }

    /**
     * Delete a custom wheel preset by ID.
     * @param {string} id
     * @returns {boolean}
     */
    deleteCustomWheel(id) {
      if (!id) return false;
      const wheels = this.getCustomWheels();
      const next = wheels.filter((w) => w.id !== id);
      if (next.length === wheels.length) return false;
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM_WHEELS, JSON.stringify(next));
      } catch (err) {
        console.warn('[ArcadeStore] Failed to delete custom wheel:', err);
      }
      this._notify('custom_wheels_change', { deletedId: id });
      return true;
    }

    /**
     * Shuffle student order within a tank
     * @param {string} tankName
     */
    shuffleTank(tankName) {
      const name = tankName || this._activeTank;
      const list = this._tanks[name];
      if (!list || list.length <= 1) return;

      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }

      this._save();
      this._notify('shuffle_tank', { tankName: name });
    }

    /**
     * Export all tanks to a JSON string
     * @returns {string}
     */
    exportJSON() {
      return JSON.stringify({
        version: 1,
        activeTank: this._activeTank,
        tanks: this._tanks
      }, null, 2);
    }

    /**
     * Import tanks from JSON string
     * @param {string} jsonString
     * @returns {boolean}
     */
    importJSON(jsonString) {
      try {
        const data = JSON.parse(jsonString);
        if (data && data.tanks && typeof data.tanks === 'object') {
          const newTanks = {};
          Object.keys(data.tanks).forEach(k => {
            newTanks[k] = formatAndColorizeRoster(data.tanks[k]);
          });
          this._tanks = newTanks;
          if (data.activeTank && newTanks[data.activeTank]) {
            this._activeTank = data.activeTank;
          } else {
            this._activeTank = Object.keys(newTanks)[0] || INITIAL_DEFAULT_ACTIVE;
          }
          this._save();
          this._notify('import_json');
          return true;
        }
      } catch (err) {
        console.error('[ArcadeStore] Failed to import JSON:', err);
      }
      return false;
    }

    /**
     * Validate a parsed Classcade backup object without mutating storage.
     * @param {any} data
     * @returns {{ valid: boolean, error?: string, rawTanks?: Object, activeSection?: string }}
     */
    validateBackupData(data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return { valid: false, error: 'Backup file must contain a JSON object.' };
      }

      if (data.app !== 'Classcade') {
        return { valid: false, error: 'Not a valid Classcade backup file.' };
      }

      if (data.schemaVersion !== undefined && ![1, 2].includes(data.schemaVersion)) {
        return { valid: false, error: `Unsupported backup schema version (${data.schemaVersion}).` };
      }

      const sections = data.sections;
      if (!sections || typeof sections !== 'object' || Array.isArray(sections)) {
        return { valid: false, error: 'Backup file is missing valid sections data.' };
      }

      const storage = (sections.storage && typeof sections.storage === 'object' && !Array.isArray(sections.storage))
        ? sections.storage
        : null;

      let rawTanks = null;
      if (sections.tanks && typeof sections.tanks === 'object' && !Array.isArray(sections.tanks)) {
        rawTanks = sections.tanks;
      } else if (storage && storage.arcade_tanks && typeof storage.arcade_tanks === 'object' && !Array.isArray(storage.arcade_tanks)) {
        rawTanks = storage.arcade_tanks;
      } else if (storage && storage.classfish_tanks && typeof storage.classfish_tanks === 'object' && !Array.isArray(storage.classfish_tanks)) {
        rawTanks = storage.classfish_tanks;
      }

      if (!rawTanks) {
        return { valid: false, error: 'Backup file is missing student sections.' };
      }

      const tankNames = Object.keys(rawTanks);
      if (tankNames.length === 0) {
        return { valid: false, error: 'Backup file contains no sections.' };
      }

      for (let i = 0; i < tankNames.length; i++) {
        const tankName = tankNames[i];
        const list = rawTanks[tankName];
        if (!tankName || !tankName.trim() || !Array.isArray(list)) {
          return { valid: false, error: `Section "${tankName}" has an invalid student list.` };
        }
        const allValid = list.every(entry => {
          if (typeof entry === 'string') return entry.trim().length > 0;
          if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            return typeof entry.name === 'string' && entry.name.trim().length > 0;
          }
          return false;
        });
        if (!allValid) {
          return { valid: false, error: `Section "${tankName}" contains invalid student entries.` };
        }
      }

      if (data.gameSettings !== undefined && data.gameSettings !== null &&
        (typeof data.gameSettings !== 'object' || Array.isArray(data.gameSettings))) {
        return { valid: false, error: 'Backup gameSettings field is corrupted.' };
      }

      if (data.decks !== undefined) {
        if (!Array.isArray(data.decks)) {
          return { valid: false, error: 'Backup decks field must be an array.' };
        }
        const decksValid = data.decks.every(d => d && typeof d === 'object' && !Array.isArray(d));
        if (!decksValid) {
          return { valid: false, error: 'Backup contains corrupted presentation deck records.' };
        }
      }

      if (data.customWheels !== undefined) {
        if (!Array.isArray(data.customWheels)) {
          return { valid: false, error: 'Backup customWheels field must be an array.' };
        }
        const wheelsValid = data.customWheels.every(w => w && typeof w === 'object' && !Array.isArray(w));
        if (!wheelsValid) {
          return { valid: false, error: 'Backup contains corrupted custom wheel records.' };
        }
      }

      if (data.activityLibrary !== undefined) {
        if (!Array.isArray(data.activityLibrary)) {
          return { valid: false, error: 'Backup activityLibrary field must be an array.' };
        }
        const libraryValid = data.activityLibrary.every(a => a && typeof a === 'object' && !Array.isArray(a));
        if (!libraryValid) {
          return { valid: false, error: 'Backup contains corrupted activity library records.' };
        }
      }

      const activeSection =
        (typeof sections.activeSection === 'string' && sections.activeSection) ||
        (storage && typeof storage.arcade_active_tank === 'string' && storage.arcade_active_tank) ||
        (storage && typeof storage.classfish_activeTank === 'string' && storage.classfish_activeTank) ||
        tankNames[0];

      return {
        valid: true,
        rawTanks,
        activeSection,
        customWheels: Array.isArray(data.customWheels) ? data.customWheels : [],
        activityLibrary: Array.isArray(data.activityLibrary) ? data.activityLibrary : []
      };
    }

    /**
     * Bundle all sections, game settings, and IndexedDB presentation decks into a backup object.
     * @returns {Promise<Object>}
     */
    async exportBackupData() {
      const readJsonOrNull = (key) => {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        } catch {
          return null;
        }
      };

      const readDecksFromIdb = async () => {
        if (global.ClasscadeDecks && typeof global.ClasscadeDecks.getAllDecks === 'function') {
          return global.ClasscadeDecks.getAllDecks();
        }
        return new Promise((resolve) => {
          if (typeof indexedDB === 'undefined') {
            resolve([]);
            return;
          }
          const req = indexedDB.open('ClasscadeDecksDB', 2);
          req.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('decks')) {
              db.createObjectStore('decks', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('activityLibrary')) {
              db.createObjectStore('activityLibrary', { keyPath: 'id' });
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains('decks')) {
              db.close();
              resolve([]);
              return;
            }
            const tx = db.transaction('decks', 'readonly');
            const store = tx.objectStore('decks');
            const getAllReq = store.getAll();
            getAllReq.onsuccess = () => {
              const list = (getAllReq.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
              db.close();
              resolve(list);
            };
            getAllReq.onerror = () => {
              db.close();
              resolve([]);
            };
          };
          req.onerror = () => resolve([]);
        });
      };

      const readLibraryFromIdb = async () => {
        if (global.ClasscadeDecks && typeof global.ClasscadeDecks.getLibraryActivities === 'function') {
          return global.ClasscadeDecks.getLibraryActivities();
        }
        return [];
      };

      const [decks, activityLibrary] = await Promise.all([
        readDecksFromIdb(),
        readLibraryFromIdb()
      ]);
      const currentTanks = this.getTanks();
      const rawCaught = localStorage.getItem(STORAGE_KEY_HOOK_CAUGHT);

      return {
        app: 'Classcade',
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        sections: {
          activeSection: this._activeTank,
          tanks: currentTanks,
          storage: Object.assign(
            {
              [STORAGE_KEY_TANKS]: readJsonOrNull(STORAGE_KEY_TANKS) || currentTanks,
              [STORAGE_KEY_ACTIVE]: localStorage.getItem(STORAGE_KEY_ACTIVE) || this._activeTank
            },
            LEGACY_KEY_TANKS ? { [LEGACY_KEY_TANKS]: readJsonOrNull(LEGACY_KEY_TANKS) || currentTanks } : {},
            LEGACY_KEY_ACTIVE ? { [LEGACY_KEY_ACTIVE]: localStorage.getItem(LEGACY_KEY_ACTIVE) || this._activeTank } : {}
          )
        },
        gameSettings: {
          [STORAGE_KEY_SLOTS_SETTINGS]: readJsonOrNull(STORAGE_KEY_SLOTS_SETTINGS),
          [STORAGE_KEY_HOOK_SETTINGS]: readJsonOrNull(STORAGE_KEY_HOOK_SETTINGS),
          [STORAGE_KEY_HOOK_CAUGHT]: rawCaught !== null ? rawCaught : null
        },
        customWheels: this.getCustomWheels(),
        decks: Array.isArray(decks) ? decks : [],
        activityLibrary: Array.isArray(activityLibrary) ? activityLibrary : []
      };
    }

    /**
     * Restore validated sections and game settings to localStorage via ArcadeStore.
     * @param {Object} data
     * @returns {boolean}
     */
    restoreBackupData(data) {
      const check = this.validateBackupData(data);
      if (!check.valid) {
        return false;
      }

      const newTanks = {};
      Object.keys(check.rawTanks).forEach(key => {
        const cleanName = key.trim();
        newTanks[cleanName] = formatAndColorizeRoster(check.rawTanks[key]);
      });

      this._tanks = newTanks;
      const tankKeys = Object.keys(newTanks);
      if (check.activeSection && newTanks[check.activeSection]) {
        this._activeTank = check.activeSection;
      } else {
        this._activeTank = tankKeys[0] || INITIAL_DEFAULT_ACTIVE;
      }

      this._save();

      if (data.gameSettings && typeof data.gameSettings === 'object') {
        const gs = data.gameSettings;
        try {
          if (Object.prototype.hasOwnProperty.call(gs, STORAGE_KEY_SLOTS_SETTINGS)) {
            const val = gs[STORAGE_KEY_SLOTS_SETTINGS];
            if (val && typeof val === 'object') {
              localStorage.setItem(STORAGE_KEY_SLOTS_SETTINGS, JSON.stringify(val));
            } else if (val === null) {
              localStorage.removeItem(STORAGE_KEY_SLOTS_SETTINGS);
            }
          }

          if (Object.prototype.hasOwnProperty.call(gs, STORAGE_KEY_HOOK_SETTINGS)) {
            const val = gs[STORAGE_KEY_HOOK_SETTINGS];
            if (val && typeof val === 'object') {
              localStorage.setItem(STORAGE_KEY_HOOK_SETTINGS, JSON.stringify(val));
            } else if (val === null) {
              localStorage.removeItem(STORAGE_KEY_HOOK_SETTINGS);
            }
          }

          if (Object.prototype.hasOwnProperty.call(gs, STORAGE_KEY_HOOK_CAUGHT)) {
            const val = gs[STORAGE_KEY_HOOK_CAUGHT];
            if (val !== null && val !== undefined && !Number.isNaN(Number(val))) {
              localStorage.setItem(STORAGE_KEY_HOOK_CAUGHT, String(parseInt(val, 10)));
            } else if (val === null) {
              localStorage.removeItem(STORAGE_KEY_HOOK_CAUGHT);
            }
          }
        } catch (err) {
          console.warn('[ArcadeStore] Failed to restore some game settings:', err);
        }
      }

      if (Array.isArray(data.customWheels)) {
        try {
          const restoredWheels = data.customWheels.map(normalizeCustomWheel).filter(Boolean);
          localStorage.setItem(STORAGE_KEY_CUSTOM_WHEELS, JSON.stringify(restoredWheels));
        } catch (err) {
          console.warn('[ArcadeStore] Failed to restore custom wheels:', err);
        }
      }

      this._notify('restore_backup', { activeTank: this._activeTank });
      this._pushRosterToDiskAsync();
      return true;
    }

    /**
     * Collect all unique local /media/... URLs referenced across a backup object's
     * decks (slides and activities) and activityLibrary.
     * @param {Object} backupData
     * @returns {Array<string>}
     */
    extractMediaUrlsFromBackup(backupData) {
      if (!backupData || typeof backupData !== 'object') return [];
      const urls = new Set();
      const addIfMedia = (val) => {
        if (typeof val === 'string' && val.startsWith('/media/')) {
          urls.add(val);
        }
      };
      const collectActivityCfg = (cfg) => {
        if (!cfg || typeof cfg !== 'object') return;
        addIfMedia(cfg.imageUrl);
        addIfMedia(cfg.mediaUrl);
        addIfMedia(cfg.src);
        addIfMedia(cfg.imageSrc);
      };

      const decks = Array.isArray(backupData.decks) ? backupData.decks : [];
      decks.forEach((d) => {
        if (!d || typeof d !== 'object') return;
        if (global.ClasscadeDecks && typeof global.ClasscadeDecks.collectDeckMediaUrls === 'function') {
          global.ClasscadeDecks.collectDeckMediaUrls(d).forEach((u) => urls.add(u));
          return;
        }
        const slides = Array.isArray(d.slides) ? d.slides : [];
        slides.forEach((s) => {
          if (!s || typeof s !== 'object') return;
          addIfMedia(s.src);
          if (s.config) collectActivityCfg(s.config);
        });
        const acts = Array.isArray(d.activities) ? d.activities : [];
        acts.forEach((a) => {
          if (a && a.config) collectActivityCfg(a.config);
        });
      });

      const libItems = Array.isArray(backupData.activityLibrary) ? backupData.activityLibrary : [];
      libItems.forEach((item) => {
        if (item && item.config) collectActivityCfg(item.config);
      });

      return Array.from(urls);
    }

    /**
     * Reset picked/caught counters across standalone arcade games without altering class rosters.
     */
    resetPickedStudents() {
      try {
        localStorage.setItem(STORAGE_KEY_HOOK_CAUGHT, '0');
      } catch {
        // ignore storage errors
      }
      this._notify('picked_reset', { tankName: this._activeTank });
      return true;
    }
  }

  // Instantiate and expose globally
  global.ArcadeStore = new ArcadeStoreClass();

  // Shared Service Worker Registration & Update Available Banner Helper
  // Tracks whether navigator.serviceWorker.controller was already present on initial load
  // so first-ever installs never show a false update banner.
  global.ClasscadeSwUpdater = {
    register(swUrl) {
      if (isStaticArcade || (typeof window !== 'undefined' && window.CLASSCADE_STATIC_ARCADE)) return;
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
      if (typeof window === 'undefined') return;
      if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

      const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);
      let bannerShown = false;
      let waitingWorker = null;

      function showUpdateBanner(worker) {
        if (worker) waitingWorker = worker;
        if (bannerShown || typeof document === 'undefined' || !document.body) return;
        bannerShown = true;

        const banner = document.createElement('div');
        banner.className = 'sw-update-banner';
        banner.setAttribute('role', 'status');
        banner.setAttribute('aria-live', 'polite');

        const textEl = document.createElement('span');
        textEl.className = 'sw-update-banner-text';
        textEl.textContent = 'Classcade updated — Reload to apply changes';

        const actions = document.createElement('div');
        actions.className = 'sw-update-banner-actions';

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'btn btn-primary sw-update-btn';
        reloadBtn.textContent = 'Reload';
        reloadBtn.addEventListener('click', () => {
          if (waitingWorker) {
            try {
              waitingWorker.postMessage({ type: 'SKIP_WAITING' });
            } catch {
              // ignore postMessage errors
            }
          }
          window.location.reload();
        });

        const dismissBtn = document.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'btn btn-secondary sw-update-btn';
        dismissBtn.textContent = 'Dismiss';
        dismissBtn.addEventListener('click', () => {
          banner.remove();
        });

        actions.appendChild(reloadBtn);
        actions.appendChild(dismissBtn);
        banner.appendChild(textEl);
        banner.appendChild(actions);
        document.body.appendChild(banner);
      }

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadControllerOnLoad) {
          showUpdateBanner(null);
        }
      });

      const doRegister = () => {
        navigator.serviceWorker.register(swUrl).then((registration) => {
          if (registration.waiting && hadControllerOnLoad) {
            showUpdateBanner(registration.waiting);
          }
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && hadControllerOnLoad && navigator.serviceWorker.controller) {
                showUpdateBanner(installing);
              }
            });
          });
        }).catch((err) => {
          console.warn('[Classcade] Service worker registration failed:', err);
        });
      };

      if (document.readyState === 'complete') {
        doRegister();
      } else {
        window.addEventListener('load', doRegister);
      }
    }
  };

  // Presenter iframe navigation & hotkey bridge: forwards ArrowLeft, ArrowRight,
  // PageUp, PageDown, Escape, B blackout, R primary action, and F/S/W/T overlay hotkeys
  // to the parent /presenter/ window even after clicking inside a game iframe.
  // Space stays reserved for gameplay.
  if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
    document.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const tag = document.activeElement && document.activeElement.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
        (document.activeElement && document.activeElement.isContentEditable);
      if (isTyping && event.key !== 'Escape') return;

      if (event.key === 'Escape') {
        const hasVisibleModal = Boolean(document.querySelector('.modal-overlay:not(.hidden)'));
        if (hasVisibleModal) return;
      }

      const lower = (event.key || '').toLowerCase();
      const isSlideNav =
        event.key === 'ArrowRight' ||
        event.key === 'ArrowLeft' ||
        event.key === 'PageDown' ||
        event.key === 'PageUp' ||
        event.key === 'Escape';
      const isPresenterHotkey =
        lower === 'b' ||
        lower === 'f' ||
        lower === 's' ||
        lower === 't' ||
        lower === 'w' ||
        lower === 'r';

      if (isSlideNav || isPresenterHotkey) {
        event.preventDefault();
        event.stopPropagation();
        window.parent.postMessage(
          { type: 'classcade:presenter-nav', key: event.key },
          '*'
        );
      }
    }, true);
  }

})(typeof window !== 'undefined' ? window : this);
