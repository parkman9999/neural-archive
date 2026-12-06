/**
 * NEURAL ARCHIVE v6.2.2 — Module 02: Local IndexedDB Storage, Patch Notes Handoff,
 * Multimodal Local Pre-processors (Kakao/YouTube/SMS/Canvas) & Google Drive 2-Way Sync
 */
(function (root) {
  "use strict";

  const NeuralApp = (root.NeuralApp = root.NeuralApp || {});
  const DB_NAME = "NeuralArchiveV5DB";
  const LEGACY_V4_DB = "NeuralArchiveV4DB";
  const LEGACY_V2_DB = "NeuralArchiveV2DB";
  const DB_VERSION = 1;

  const SETTINGS_KEY = "neural_archive_settings_v5";
  const USAGE_KEY = "neural_archive_usage_v5";
  const LOGS_KEY = "neural_archive_debug_logs_v5";
  const LAST_MOD_KEY = "neural_archive_last_modified_v5";
  const LAST_SYNC_KEY = "neural_archive_last_sync_v5";
  const PATCH_NOTES_KEY = "neural_archive_patch_notes_v55";

  // Safe localStorage wrapper (falls back to in-memory Map in sandboxed iframes)
  const _memLS = new Map();
  const safeLS = {
    getItem(k) {
      try { return root.localStorage.getItem(k); } catch { return _memLS.has(k) ? _memLS.get(k) : null; }
    },
    setItem(k, v) {
      const s = String(v);
      try { root.localStorage.setItem(k, s); } catch { _memLS.set(k, s); }
    },
    removeItem(k) {
      try { root.localStorage.removeItem(k); } catch { _memLS.delete(k); }
    }
  };

  let db = null;
  let useMemoryDB = false;
  const memStores = { modules: new Map(), images: new Map(), meta: new Map() };

  const State = {
    stateMap: {},
    activeModuleId: "M01",
    activeView: "interview",
    activeIngestTab: "kakao",
    pendingImage: null,
    pendingBodyPhotos: [],
    pendingAudio: null,
    isBusy: false,
    hasUnsavedCloudChanges: false,
    localDeletedModules: new Set(),
    syncStatus: "offline",
    syncStatusText: "오프라인",
    onSyncStatusChange: null
  };

  // =========================================================================
  // 1. DEBUG LOGGER & USAGE TRACKER
  // =========================================================================
  const Logger = {
    _load() {
      try {
        const raw = safeLS.getItem(LOGS_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },
    _save(arr) {
      try {
        safeLS.setItem(LOGS_KEY, JSON.stringify(arr.slice(-100)));
      } catch {
        // Ignore quota errors
      }
    },
    log(level, category, message) {
      const entry = {
        ts: new Date().toISOString().replace("T", " ").slice(0, 19),
        level: String(level || "INFO").toUpperCase(),
        category: String(category || "SYS"),
        message: String(message || "")
      };
      const arr = this._load();
      arr.push(entry);
      this._save(arr);
      return entry;
    },
    getAll() {
      return this._load();
    },
    formatText(limit) {
      const arr = this._load();
      const slice = typeof limit === "number" ? arr.slice(-limit) : arr;
      if (!slice.length) return "(기록된 디버그 로그가 없습니다)";
      return slice
        .map((e) => `[${e.ts}] [${e.level}/${e.category}] ${e.message}`)
        .reverse()
        .join("\n");
    },
    clear() {
      safeLS.removeItem(LOGS_KEY);
    }
  };

  const Usage = {
    getDefault() {
      return { calls: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, thoughtTokens: 0, estimatedCostUsd: 0, byModel: {} };
    },
    load() {
      try {
        const raw = safeLS.getItem(USAGE_KEY);
        return raw ? { ...this.getDefault(), ...JSON.parse(raw) } : this.getDefault();
      } catch {
        return this.getDefault();
      }
    },
    save(u) {
      try {
        safeLS.setItem(USAGE_KEY, JSON.stringify(u));
      } catch {
        // Ignore quota errors
      }
    },
    estimateUnitPricePer1M(modelId) {
      const s = String(modelId || "").toLowerCase();
      if (s.includes("tts")) {
        return s.includes("pro")
          ? { input: 1.00, cachedInput: 0.10, output: 20.00 }
          : { input: 0.50, cachedInput: 0.05, output: 10.00 };
      }
      if (s.includes("lite") || s.includes("mini") || s.includes("haiku") || s.includes("nano")) {
        return { input: 0.30, cachedInput: 0.03, output: 2.50 };
      }
      if (s.includes("flash") || s.includes("sonnet")) {
        return { input: 0.75, cachedInput: 0.075, output: 3.75 };
      }
      if (s.includes("neon") || s.includes("argon") || s.includes("carbon") || s.includes("ultra") || s.includes("opus")) {
        return { input: 4.00, cachedInput: 0.20, output: 20.00 };
      }
      if (s.includes("hydrogen")) {
        return { input: 1.50, cachedInput: 0.15, output: 7.50 };
      }
      return { input: 1.50, cachedInput: 0.15, output: 7.50 };
    },
    record(modelId, inTokens, outTokens, cachedTokens, thoughtTokens) {
      const u = this.load();
      const inT = Math.max(0, Math.round(Number(inTokens) || 0));
      const cachedT = Math.min(inT, Math.max(0, Math.round(Number(cachedTokens) || 0)));
      const freshInT = Math.max(0, inT - cachedT);
      const outT = Math.max(0, Math.round(Number(outTokens) || 0));
      const thT = Math.max(0, Math.round(Number(thoughtTokens) || 0));
      const billableOutT = outT + thT;
      const price = this.estimateUnitPricePer1M(modelId);
      const cost =
        (freshInT / 1_000_000) * price.input +
        (cachedT / 1_000_000) * price.cachedInput +
        (billableOutT / 1_000_000) * price.output;

      u.calls += 1;
      u.inputTokens += inT;
      u.cachedTokens = (u.cachedTokens || 0) + cachedT;
      u.outputTokens += billableOutT;
      u.thoughtTokens = (u.thoughtTokens || 0) + thT;
      u.estimatedCostUsd = Number((u.estimatedCostUsd + cost).toFixed(6));

      const key = modelId || "unknown";
      if (!u.byModel[key]) u.byModel[key] = { calls: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, costUsd: 0 };
      u.byModel[key].calls += 1;
      u.byModel[key].inputTokens += inT;
      u.byModel[key].cachedTokens = (u.byModel[key].cachedTokens || 0) + cachedT;
      u.byModel[key].outputTokens += billableOutT;
      u.byModel[key].costUsd = Number((u.byModel[key].costUsd + cost).toFixed(6));

      this.save(u);
      return u;
    },
    reset() {
      const empty = this.getDefault();
      this.save(empty);
      return empty;
    }
  };

  // =========================================================================
  // 2. PATCH NOTES & HANDOFF LOG STORAGE (Gemini <-> Antigravity)
  // =========================================================================
  const PatchNotes = {
    getDefaultEntry() {
      const init = NeuralApp.PRESEED && NeuralApp.PRESEED.initialPatchNote;
      if (init) return { ...init };
      return {
        version: "v" + (NeuralApp.APP_VERSION || "6.2.2"),
        updatedAt: new Date().toISOString().slice(0, 10),
        promptStatus: "EXECUTED",
        lastPrompt: "",
        changelog: "",
        modifiedFiles: "",
        nextTodo: ""
      };
    },
    loadAll() {
      try {
        const raw = safeLS.getItem(PATCH_NOTES_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr) && arr.length) return arr;
        }
      } catch {
        // Fallback
      }
      return [this.getDefaultEntry()];
    },
    getLatest() {
      return this.loadAll()[0];
    },
    saveAll(list) {
      try {
        safeLS.setItem(PATCH_NOTES_KEY, JSON.stringify(list.slice(0, 30)));
      } catch {
        // Ignore quota errors
      }
    },
    addEntry(entry) {
      const list = this.loadAll();
      const item = {
        version: (entry.version || ("v" + (NeuralApp.APP_VERSION || "6.2.2"))).trim(),
        updatedAt: new Date().toISOString().replace("T", " ").slice(0, 19),
        promptStatus: entry.promptStatus === "PENDING_EXECUTION" ? "PENDING_EXECUTION" : "EXECUTED",
        lastPrompt: (entry.lastPrompt || "").trim(),
        changelog: (entry.changelog || "").trim(),
        modifiedFiles: (entry.modifiedFiles || "").trim(),
        nextTodo: (entry.nextTodo || "").trim()
      };
      list.unshift(item);
      this.saveAll(list);
      touchLastModified();
      return item;
    }
  };

  // =========================================================================
  // 3. INDEXEDDB WRAPPER & SETTINGS PERSISTENCE
  // =========================================================================
  function openDB() {
    return new Promise((resolve) => {
      try {
        if (!root.indexedDB) {
          useMemoryDB = true;
          return resolve(null);
        }
        const req = root.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const d = e.target.result;
          if (!d.objectStoreNames.contains("modules")) d.createObjectStore("modules", { keyPath: "id" });
          if (!d.objectStoreNames.contains("images")) d.createObjectStore("images", { keyPath: "id" });
          if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta", { keyPath: "key" });
        };
        req.onsuccess = (e) => {
          db = e.target.result;
          resolve(db);
        };
        req.onerror = () => {
          useMemoryDB = true;
          resolve(null);
        };
      } catch {
        useMemoryDB = true;
        resolve(null);
      }
    });
  }

  function dbGet(store, key) {
    if (useMemoryDB || !db) return Promise.resolve(memStores[store]?.get(key));
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function dbPut(store, val) {
    if (useMemoryDB || !db) {
      const k = val.id || val.key;
      if (k) memStores[store]?.set(k, val);
      return Promise.resolve(true);
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const req = tx.objectStore(store).put(val);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function dbGetAll(store) {
    if (useMemoryDB || !db) return Promise.resolve(Array.from(memStores[store]?.values() || []));
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function dbClearAll() {
    if (useMemoryDB || !db) {
      memStores.modules.clear();
      memStores.images.clear();
      memStores.meta.clear();
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["modules", "images", "meta"], "readwrite");
      tx.objectStore("modules").clear();
      tx.objectStore("images").clear();
      tx.objectStore("meta").clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function getLastModified() {
    return safeLS.getItem(LAST_MOD_KEY) || "";
  }

  function touchLastModified(isoStr) {
    const ts = isoStr || new Date().toISOString();
    safeLS.setItem(LAST_MOD_KEY, ts);
    if (!isoStr) {
      State.hasUnsavedCloudChanges = true;
      if (hasDriveConfig()) setSyncBadge("dirty", "미저장 변경");
    }
    return ts;
  }

  function getLastSyncInfo() {
    try {
      const raw = safeLS.getItem(LAST_SYNC_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setLastSyncInfo(direction, status, detail) {
    const info = { at: new Date().toISOString(), direction, status, detail: detail || "" };
    safeLS.setItem(LAST_SYNC_KEY, JSON.stringify(info));
    return info;
  }

  const DEFAULT_OAUTH_CLIENT_ID = "384694062639-phhhah6abajsf8hpjjf0j83f5rndjgg4.apps.googleusercontent.com";

  function getDefaultSettings() {
    return {
      provider: "gemini",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: "",
      primaryModel: "gemini-4-hydrogen",
      primaryModelManual: "gemini-4-hydrogen",
      fastModel: "gemini-3.5-flash-lite",
      fastModelManual: "gemini-3.5-flash-lite",
      discoveredModels: [],
      costMode: "eco",
      thinkingMode: "auto",
      autoEscalateNeon: false,
      contextCompressTokens: 3500,
      crossAudit: "on",
      googleOAuthClientId: DEFAULT_OAUTH_CLIENT_ID,
      oauthHintEmail: "",
      driveWebhook: "",
      driveSecret: "MY_PERSONA_SYNC_KEY",
      voiceTtsModel: "gemini-2.5-flash-preview-tts",
      voiceName: "Kore",
      voiceSpeed: 1.05,
      voiceSilenceMs: 1600,
      voiceSpeakObservation: false,
      promptOverrides: {
        interrogator: "",
        corpus: "",
        simulator: ""
      }
    };
  }

  function loadSettings() {
    const defaults = getDefaultSettings();
    try {
      const raw = safeLS.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...defaults,
          ...parsed,
          costMode: parsed.costMode || "eco",
          thinkingMode: parsed.thinkingMode || "auto",
          autoEscalateNeon: parsed.autoEscalateNeon !== undefined ? Boolean(parsed.autoEscalateNeon) : false,
          contextCompressTokens: Number(parsed.contextCompressTokens) || 3500,
          googleOAuthClientId: (parsed.googleOAuthClientId || defaults.googleOAuthClientId).trim(),
          oauthHintEmail: (parsed.oauthHintEmail || "").trim(),
          voiceTtsModel: parsed.voiceTtsModel || defaults.voiceTtsModel,
          voiceName: parsed.voiceName || defaults.voiceName,
          voiceSpeed: Math.max(0.75, Math.min(1.5, Number(parsed.voiceSpeed) || defaults.voiceSpeed)),
          voiceSilenceMs: Math.max(800, Math.min(4000, Number(parsed.voiceSilenceMs) || defaults.voiceSilenceMs)),
          voiceSpeakObservation: Boolean(parsed.voiceSpeakObservation),
          promptOverrides: { ...defaults.promptOverrides, ...(parsed.promptOverrides || {}) }
        };
      }
      const legacyRaw =
        safeLS.getItem("neural_archive_settings_v4") ||
        safeLS.getItem("neural_archive_settings_v3");
      if (legacyRaw) {
        const p = JSON.parse(legacyRaw);
        return {
          ...defaults,
          provider: p.provider || "gemini",
          baseUrl: p.baseUrl || defaults.baseUrl,
          apiKey: p.apiKey || "",
          discoveredModels: Array.isArray(p.discoveredModels) ? p.discoveredModels : [],
          crossAudit: p.crossAudit || "on",
          driveWebhook: p.driveWebhook || "",
          driveSecret: p.driveSecret || defaults.driveSecret
        };
      }
      return defaults;
    } catch {
      return defaults;
    }
  }

  function saveSettings(cfg, skipTouch) {
    const defaults = getDefaultSettings();
    const merged = {
      ...defaults,
      ...cfg,
      costMode: cfg.costMode || "eco",
      thinkingMode: cfg.thinkingMode || "auto",
      autoEscalateNeon: cfg.autoEscalateNeon !== undefined ? Boolean(cfg.autoEscalateNeon) : false,
      contextCompressTokens: Math.max(1500, Math.min(40000, Number(cfg.contextCompressTokens) || 3500)),
      googleOAuthClientId: (cfg.googleOAuthClientId || defaults.googleOAuthClientId).trim(),
      oauthHintEmail: (cfg.oauthHintEmail || "").trim(),
      voiceTtsModel: cfg.voiceTtsModel || defaults.voiceTtsModel,
      voiceName: cfg.voiceName || defaults.voiceName,
      voiceSpeed: Math.max(0.75, Math.min(1.5, Number(cfg.voiceSpeed) || defaults.voiceSpeed)),
      voiceSilenceMs: Math.max(800, Math.min(4000, Number(cfg.voiceSilenceMs) || defaults.voiceSilenceMs)),
      voiceSpeakObservation: Boolean(cfg.voiceSpeakObservation),
      promptOverrides: { ...defaults.promptOverrides, ...(cfg.promptOverrides || {}) }
    };
    safeLS.setItem(SETTINGS_KEY, JSON.stringify(merged));
    return merged;
  }

  async function saveModule(st, skipTouch) {
    st.updatedAt = new Date().toISOString().slice(0, 10);
    await dbPut("modules", st);
    if (!skipTouch) touchLastModified();
  }

  // =========================================================================
  // 4. ZERO_PRIOR ENGINE DEFAULTS & BACKUP SNAPSHOT / RESTORE
  // =========================================================================
  async function applyPreseedIfNeeded() {
    // ZERO_PRIOR guarantee: only fill missing technical engine defaults, never invent persona data
    const pre = NeuralApp.PRESEED;
    if (!pre || !pre.settings) return { settingsInjected: false };
    const localCfg = loadSettings();
    let changed = false;
    const merged = { ...localCfg };
    for (const [k, v] of Object.entries(pre.settings)) {
      if (v !== undefined && v !== null && v !== "" && (merged[k] === undefined || merged[k] === "")) {
        merged[k] = v;
        changed = true;
      }
    }
    if (changed) saveSettings(merged, true);
    return { settingsInjected: changed };
  }

  async function migrateLegacyIndexedDBIfNeeded() {
    if (safeLS.getItem("neural_archive_v5_idb_migrated")) return 0;
    let totalMigrated = 0;

    async function pullFromOldDb(oldName, is13Module) {
      try {
        const oldDb = await new Promise((resolve) => {
          const req = indexedDB.open(oldName);
          req.onsuccess = (e) => resolve(e.target.result);
          req.onerror = () => resolve(null);
        });
        if (!oldDb || !oldDb.objectStoreNames.contains("modules")) {
          if (oldDb) oldDb.close();
          return 0;
        }
        const oldMods = await new Promise((resolve) => {
          const tx = oldDb.transaction("modules", "readonly");
          const req = tx.objectStore("modules").getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        });

        let migrated = 0;
        for (const om of oldMods) {
          const targetId = is13Module ? om.id : NeuralApp.LEGACY_ID_MAP[om.id];
          if (!targetId || !State.stateMap[targetId]) continue;
          const modDef = NeuralApp.MODULES.find((m) => m.id === targetId);
          const before = NeuralApp.Schema.countModuleNodes(State.stateMap[targetId]);
          if (is13Module && before === 0) {
            State.stateMap[targetId] = NeuralApp.Schema.normalizeModuleState(om, modDef);
          } else {
            NeuralApp.Schema.mergeFullStates(State.stateMap[targetId], om);
          }
          const after = NeuralApp.Schema.countModuleNodes(State.stateMap[targetId]);
          if (after > before) {
            migrated += after - before;
            await dbPut("modules", State.stateMap[targetId]);
          }
        }
        if (oldDb.objectStoreNames.contains("images")) {
          const oldImgs = await new Promise((resolve) => {
            const tx = oldDb.transaction("images", "readonly");
            const req = tx.objectStore("images").getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => resolve([]);
          });
          for (const img of oldImgs) {
            if (img && img.id) await dbPut("images", img);
          }
        }
        oldDb.close();
        return migrated;
      } catch (e) {
        Logger.log("WARN", "MIGRATE", `${oldName} 마이그레이션 건너뜀: ${e.message}`);
        return 0;
      }
    }

    totalMigrated += await pullFromOldDb(LEGACY_V4_DB, true);
    if (totalMigrated === 0) totalMigrated += await pullFromOldDb(LEGACY_V2_DB, false);
    safeLS.setItem("neural_archive_v5_idb_migrated", "1");
    if (totalMigrated > 0) touchLastModified();
    return totalMigrated;
  }

  // =========================================================================
  // 4B. LOSSLESS GZIP COMPRESSION FOR CHAT HISTORIES (v6.2.2 — 0-TOKEN)
  // =========================================================================
  function uint8ToBase64(bytes) {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUint8(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function compressGzipBase64(text) {
    if (typeof CompressionStream === "undefined" || typeof Blob === "undefined") return null;
    try {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
      const buf = await new Response(stream).arrayBuffer();
      return uint8ToBase64(new Uint8Array(buf));
    } catch {
      return null;
    }
  }

  async function decompressGzipBase64(b64) {
    if (typeof DecompressionStream === "undefined" || typeof Blob === "undefined") return null;
    try {
      const bytes = base64ToUint8(b64);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      return await new Response(stream).text();
    } catch {
      return null;
    }
  }

  async function compressModuleForSnapshot(st) {
    const copy = { ...st };
    let rawBytes = 0;
    let compressedBytes = 0;

    if (Array.isArray(copy.ui_messages) && copy.ui_messages.length > 0) {
      const rawJson = JSON.stringify(copy.ui_messages);
      rawBytes += rawJson.length;
      const gz = await compressGzipBase64(rawJson);
      if (gz && gz.length < rawJson.length) {
        copy.ui_messages_gz = gz;
        copy.ui_messages = [];
        compressedBytes += gz.length;
      } else {
        compressedBytes += rawJson.length;
      }
    }

    if (Array.isArray(copy.active_history) && copy.active_history.length > 0) {
      const rawJson = JSON.stringify(copy.active_history);
      rawBytes += rawJson.length;
      const gz = await compressGzipBase64(rawJson);
      if (gz && gz.length < rawJson.length) {
        copy.active_history_gz = gz;
        copy.active_history = [];
        compressedBytes += gz.length;
      } else {
        compressedBytes += rawJson.length;
      }
    }

    return { module: copy, rawBytes, compressedBytes };
  }

  async function decompressModuleFromSnapshot(st) {
    if (!st || typeof st !== "object") return st;
    const copy = { ...st };
    if (typeof copy.ui_messages_gz === "string" && copy.ui_messages_gz) {
      const text = await decompressGzipBase64(copy.ui_messages_gz);
      if (text) {
        try {
          copy.ui_messages = JSON.parse(text);
        } catch {
          // keep fallback
        }
      }
      delete copy.ui_messages_gz;
    }
    if (typeof copy.active_history_gz === "string" && copy.active_history_gz) {
      const text = await decompressGzipBase64(copy.active_history_gz);
      if (text) {
        try {
          copy.active_history = JSON.parse(text);
        } catch {
          // keep fallback
        }
      }
      delete copy.active_history_gz;
    }
    return copy;
  }

  async function buildMasterStateSnapshot() {
    const images = await dbGetAll("images");
    const lastModified = getLastModified() || touchLastModified();
    const compressedModules = {};
    let totalRaw = 0;
    let totalComp = 0;

    for (const [modId, modState] of Object.entries(State.stateMap)) {
      const res = await compressModuleForSnapshot(modState);
      compressedModules[modId] = res.module;
      totalRaw += res.rawBytes;
      totalComp += res.compressedBytes;
    }

    const savedPct = totalRaw > 0 ? Math.max(0, Math.round((1 - totalComp / totalRaw) * 100)) : 0;
    return {
      version: NeuralApp.APP_VERSION || "6.2.2",
      compression: totalComp < totalRaw ? "gzip-v1" : "none",
      compressionStats: { rawBytes: totalRaw, compressedBytes: totalComp, savedPct },
      exportedAt: new Date().toISOString(),
      lastModified,
      settings: loadSettings(),
      usageStats: Usage.load(),
      patchNotes: PatchNotes.loadAll(),
      modules: compressedModules,
      images
    };
  }

  function countTotalNodesInMap(modMap) {
    let total = 0;
    for (const st of Object.values(modMap || {})) {
      total += NeuralApp.Schema.countModuleNodes(st);
    }
    return total;
  }

  async function importBackupPayload(data, options) {
    const opts = options || {};
    if (!data || typeof data !== "object" || !data.modules) {
      throw new Error("유효한 백업 형식이 아닙니다 (modules 키 누락).");
    }

    const verStr = String(data.version || "4.0");
    const majorVer = parseInt(verStr.replace(/^v/i, ""), 10) || 4;
    const isModern13 = majorVer >= 4;

    if (data.settings && typeof data.settings === "object") {
      const localCfg = loadSettings();
      const localSetTs = Date.parse(localCfg.settingsUpdatedAt || 0) || 0;
      const remoteSetTs = Date.parse(data.settings.settingsUpdatedAt || data.lastModified || data.exportedAt || 0) || 0;
      const useRemoteSettings =
        !localSetTs ||
        remoteSetTs >= localSetTs ||
        (!localCfg.apiKey && Boolean(data.settings.apiKey));
      const mergedCfg = useRemoteSettings
        ? { ...localCfg, ...data.settings }
        : { ...data.settings, ...localCfg };
      if (!mergedCfg.apiKey && data.settings.apiKey) mergedCfg.apiKey = data.settings.apiKey;
      if ((!Array.isArray(mergedCfg.discoveredModels) || !mergedCfg.discoveredModels.length) && Array.isArray(data.settings.discoveredModels)) {
        mergedCfg.discoveredModels = data.settings.discoveredModels;
      }
      if (!mergedCfg.googleOAuthClientId) mergedCfg.googleOAuthClientId = localCfg.googleOAuthClientId || DEFAULT_OAUTH_CLIENT_ID;
      if (localCfg.oauthHintEmail && !mergedCfg.oauthHintEmail) mergedCfg.oauthHintEmail = localCfg.oauthHintEmail;
      if (opts.preserveLocalDriveCreds) {
        if (localCfg.driveWebhook) mergedCfg.driveWebhook = localCfg.driveWebhook;
        if (localCfg.driveSecret) mergedCfg.driveSecret = localCfg.driveSecret;
      }
      saveSettings(mergedCfg, true);
    }

    if (data.usageStats && typeof data.usageStats === "object") {
      Usage.save({ ...Usage.getDefault(), ...data.usageStats });
    }
    if (Array.isArray(data.patchNotes) && data.patchNotes.length) {
      PatchNotes.saveAll(data.patchNotes);
    }

    const skipSet = opts.skipModules instanceof Set ? opts.skipModules : null;
    let restoredModules = 0;
    let restoredNodes = 0;
    for (const [oldId, rawOldState] of Object.entries(data.modules)) {
      const targetId = isModern13 ? oldId : NeuralApp.LEGACY_ID_MAP[oldId] || null;
      if (!targetId || !State.stateMap[targetId]) continue;
      if (skipSet && skipSet.has(targetId)) {
        restoredNodes += NeuralApp.Schema.countModuleNodes(State.stateMap[targetId]);
        continue;
      }
      const oldState = await decompressModuleFromSnapshot(rawOldState);
      const modDef = NeuralApp.MODULES.find((m) => m.id === targetId);
      const normalizedIncoming = NeuralApp.Schema.normalizeModuleState(oldState, modDef);
      const localBefore = NeuralApp.Schema.countModuleNodes(State.stateMap[targetId]);

      if (isModern13 && (localBefore === 0 || (opts.forceReplace && !opts.mergeMode))) {
        State.stateMap[targetId] = normalizedIncoming;
      } else {
        // Lossless Union Merge: never drop existing local nodes when merging Drive/backup state
        NeuralApp.Schema.mergeFullStates(State.stateMap[targetId], normalizedIncoming);
      }
      const suff = NeuralApp.Schema.evaluateModuleSufficiency(State.stateMap[targetId]);
      State.stateMap[targetId].progress = Math.max(State.stateMap[targetId].progress || 0, suff.computedPct);
      await dbPut("modules", State.stateMap[targetId]);
      restoredModules++;
      restoredNodes += NeuralApp.Schema.countModuleNodes(State.stateMap[targetId]);
    }

    let restoredImages = 0;
    if (Array.isArray(data.images)) {
      for (const img of data.images) {
        if (img && img.id) {
          await dbPut("images", img);
          restoredImages++;
        }
      }
    }

    const newTs = data.lastModified || data.exportedAt || new Date().toISOString();
    if (!opts.preserveTimestamp) {
      const curTsMs = Date.parse(getLastModified() || 0) || 0;
      const newTsMs = Date.parse(newTs) || 0;
      if (newTsMs >= curTsMs || !curTsMs) touchLastModified(newTs);
    }
    Logger.log(
      "INFO",
      "RESTORE",
      `v${verStr} 데이터 ${opts.mergeMode ? "무손실 합병" : "복원"} 완료 (모듈 ${restoredModules}개 · 노드 ${restoredNodes}개 · 이미지 ${restoredImages}건)`
    );
    return { version: verStr, restoredModules, restoredNodes, restoredImages, lastModified: newTs };
  }

  // =========================================================================
  // 5. MULTIMODAL LOCAL PRE-PROCESSORS (0-COST QUANTITATIVE PARSERS & CANVAS)
  // =========================================================================
  const Parsers = {
    /**
     * 1) KakaoTalk Export Parser (.txt PC/Mobile & .csv)
     * Isolates mySpeaker utterances, attaches partner's preceding message as Trigger,
     * computes 0-cost quantitative fingerprint, and extracts up to 3 high-signal chunks.
     */
    parseKakaoTalk(rawText, mySpeakerName) {
      const me = String(mySpeakerName || "").trim();
      if (!me) throw new Error("내 카카오톡 대화명(화자 이름)을 입력하세요.");
      const lines = String(rawText || "").split(/\r?\n/);

      // Patterns:
      // PC txt: [홍길동] [오후 3:21] 안녕하세요
      // Mobile txt: 2025년 12월 1일 오후 3:21, 홍길동 : 안녕하세요
      // CSV: 2025-12-01 15:21:00,"홍길동","안녕하세요"
      const rePc = /^\[([^\]]+)\]\s+\[(오전|오후)\s*(\d{1,2}):(\d{2})\]\s*(.*)$/;
      const reMob = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)\s*(\d{1,2}):(\d{2}),\s*([^:]+?)\s*:\s*(.*)$/;
      const reCsv = /^(\d{4}-\d{2}-\d{2})\s+(\d{2}):(\d{2})(?::\d{2})?,(?:"([^"]+)"|([^,]+)),(?:"([\s\S]*)"|(.*))$/;
      const reDateDivider = /^-+\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/;

      let curDate = "2025-01-01";
      const msgs = [];

      const to24h = (ampm, h) => {
        let hr = parseInt(h, 10);
        if (ampm === "오후" && hr < 12) hr += 12;
        if (ampm === "오전" && hr === 12) hr = 0;
        return hr;
      };

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const dm = trimmed.match(reDateDivider);
        if (dm) {
          curDate = `${dm[1]}-${dm[2].padStart(2, "0")}-${dm[3].padStart(2, "0")}`;
          continue;
        }

        let m;
        if ((m = trimmed.match(rePc))) {
          const hr = to24h(m[2], m[3]);
          const min = parseInt(m[4], 10);
          msgs.push({
            speaker: m[1].trim(),
            hour: hr,
            tsMs: Date.parse(`${curDate}T${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`) || 0,
            text: m[5].trim()
          });
        } else if ((m = trimmed.match(reMob))) {
          const dt = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
          curDate = dt;
          const hr = to24h(m[4], m[5]);
          const min = parseInt(m[6], 10);
          msgs.push({
            speaker: m[7].trim(),
            hour: hr,
            tsMs: Date.parse(`${dt}T${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`) || 0,
            text: m[8].trim()
          });
        } else if ((m = trimmed.match(reCsv))) {
          const hr = parseInt(m[2], 10);
          const min = parseInt(m[3], 10);
          const spk = (m[4] || m[5] || "").trim();
          const txt = (m[6] || m[7] || "").replace(/""/g, '"').trim();
          msgs.push({
            speaker: spk,
            hour: hr,
            tsMs: Date.parse(`${m[1]}T${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`) || 0,
            text: txt
          });
        } else if (msgs.length > 0 && !/^(Date,User,Message|저장한 날짜)/i.test(trimmed)) {
          // Multi-line continuation
          msgs[msgs.length - 1].text += " " + trimmed;
        }
      }

      const myPairs = [];
      const hourBuckets = { "새벽(00~05)": 0, "오전(06~11)": 0, "오후(12~17)": 0, "저녁(18~23)": 0 };
      const replyDelaysMin = [];
      const tokenFreq = new Map();

      const chosungRe = /[ㅋㅎㅠㅜㄷㅇㅈㄱㅅ]{2,}/g;
      const exclRe = /(아니|진짜|솔직히|그냥|약간|개|존나|미친|어이|근데|암튼|어쨌든|몰라|별로|귀찮|짜증|화나|웃기|헐|와|아|음|응|어)/g;

      let lastPartner = null;
      for (let i = 0; i < msgs.length; i++) {
        const cur = msgs[i];
        if (!cur.text || /^(사진|이모티콘|동영상|삭제된 메시지입니다\.?)$/.test(cur.text)) continue;

        if (cur.speaker === me) {
          if (cur.hour < 6) hourBuckets["새벽(00~05)"]++;
          else if (cur.hour < 12) hourBuckets["오전(06~11)"]++;
          else if (cur.hour < 18) hourBuckets["오후(12~17)"]++;
          else hourBuckets["저녁(18~23)"]++;

          let delayMin = null;
          if (lastPartner && cur.tsMs > lastPartner.tsMs) {
            const diff = (cur.tsMs - lastPartner.tsMs) / 60000;
            if (diff <= 720) {
              delayMin = Math.round(diff);
              replyDelaysMin.push(delayMin);
            }
          }

          // Collect chosung, exclamations, and last 2-char endings
          const hits = [
            ...(cur.text.match(chosungRe) || []),
            ...(cur.text.match(exclRe) || [])
          ];
          const cleanEnd = cur.text.replace(/[.!?~,\s]+$/g, "");
          if (cleanEnd.length >= 2) {
            const end2 = cleanEnd.slice(-2);
            if (/^[가-힣]{2}$/.test(end2)) hits.push(`~${end2}`);
          }
          for (const tok of hits) {
            tokenFreq.set(tok, (tokenFreq.get(tok) || 0) + 1);
          }

          myPairs.push({
            idx: i,
            trigger: lastPartner ? `[상대/${lastPartner.speaker}] ${lastPartner.text}` : "(선톡/독백)",
            reply: cur.text,
            hour: cur.hour,
            delayMin
          });
          lastPartner = null;
        } else {
          lastPartner = cur;
        }
      }

      if (!myPairs.length) {
        throw new Error(`'${me}' 화자의 발화를 찾지 못했습니다. 카톡 내보내기 형식과 본인 대화명을 정확히 확인하세요.`);
      }

      const avgDelay = replyDelaysMin.length
        ? (replyDelaysMin.reduce((a, b) => a + b, 0) / replyDelaysMin.length).toFixed(1)
        : "측정불가";
      const avgLen = (myPairs.reduce((s, p) => s + p.reply.length, 0) / myPairs.length).toFixed(1);
      const topMarkers = Array.from(tokenFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([k, v]) => `${k}(${v}회)`);

      // Score windows of 12 pairs to pick up to 3 high-signal chunks (emotion/conflict/length/late-night)
      const signalRe = /(짜증|화나|싫어|미안|열받|어이|답답|솔직히|근데|왜|아니|거절|부담|무서|불안|우울|손절|최악|미친|진짜|개|스트레스|\?|!)/g;
      const chunkSize = 12;
      const windows = [];
      for (let start = 0; start < myPairs.length; start += chunkSize) {
        const slice = myPairs.slice(start, start + chunkSize);
        let score = 0;
        for (const p of slice) {
          const matches = (p.reply.match(signalRe) || []).length + (p.trigger.match(signalRe) || []).length;
          score += matches * 3 + Math.min(40, p.reply.length) * 0.1 + (p.hour < 6 ? 2 : 0);
        }
        windows.push({ start, slice, score });
      }
      windows.sort((a, b) => b.score - a.score);
      const topChunks = windows.slice(0, 3).sort((a, b) => a.start - b.start);

      const quantReport = [
        `[카톡 정량 지문 — 로컬 0원 분석]`,
        `- 본인 화자명: ${me} | 총 본인 발화 수: ${myPairs.length}건 (전체 로그 ${msgs.length}건 중)`,
        `- 평균 문장 길이: ${avgLen}자 | 평균 답장 간격: ${avgDelay}분`,
        `- 시간대 분포: 새벽 ${hourBuckets["새벽(00~05)"]} / 오전 ${hourBuckets["오전(06~11)"]} / 오후 ${hourBuckets["오후(12~17)"]} / 저녁 ${hourBuckets["저녁(18~23)"]}`,
        `- 자주 쓰는 종결어미·초성·감탄사 TOP 15: ${topMarkers.join(", ") || "(없음)"}`
      ].join("\n");

      const chunksText = topChunks
        .map((w, idx) => {
          const body = w.slice
            .map((p) => `  Trigger: ${p.trigger}\n  나(${p.hour}시${p.delayMin != null ? `, +${p.delayMin}분` : ""}): ${p.reply}`)
            .join("\n");
          return `[핵심 구간 #${idx + 1} (발화 #${w.start + 1}~#${w.start + w.slice.length})]\n${body}`;
        })
        .join("\n\n");

      return { quantReport, chunksText, myCount: myPairs.length, topMarkers, avgDelay, hourBuckets };
    },

    /**
     * 2) YouTube Takeout / Comment / Activity Parser (.json / .html / .csv / text)
     */
    parseYoutubeActivity(rawText, filename) {
      const fname = String(filename || "").toLowerCase();
      const text = String(rawText || "").trim();
      if (!text) throw new Error("유튜브 활동 기록 파일 또는 텍스트를 입력하세요.");

      const items = [];
      if (fname.endsWith(".json") || text.startsWith("[") || text.startsWith("{")) {
        try {
          const parsed = JSON.parse(text);
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          for (const row of arr) {
            const title = row.title || row.snippet?.textDisplay || row.comment || row.query || "";
            const time = row.time || row.publishedAt || "";
            if (title) items.push(`${time ? `[${String(time).slice(0, 10)}] ` : ""}${String(title).replace(/^Watched\s+|^Searched for\s+/i, "")}`);
          }
        } catch {
          // Fallback to line splitting
        }
      } else if (fname.endsWith(".html") || /<html|<div class="content-cell/i.test(text)) {
        const stripped = text
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/<style[\s\S]*?<\/style>/gi, "")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/(div|p|li|tr)>/gi, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&");
        for (const l of stripped.split(/\n/)) {
          const clean = l.replace(/\s+/g, " ").trim();
          if (clean.length >= 4 && !/^(YouTube|Watch History|Search History|My Activity)$/i.test(clean)) {
            items.push(clean);
          }
        }
      }

      if (!items.length) {
        for (const l of text.split(/\r?\n/)) {
          const clean = l.trim();
          if (clean.length >= 2) items.push(clean);
        }
      }

      // Extract keyword frequency locally
      const kwFreq = new Map();
      for (const it of items) {
        const words = it.match(/[가-힣A-Za-z0-9]{2,}/g) || [];
        for (const w of words) {
          if (/^(https?|www|com|youtube|watch|searched|for|the|and|202\d)$/i.test(w)) continue;
          kwFreq.set(w, (kwFreq.get(w) || 0) + 1);
        }
      }
      const topKw = Array.from(kwFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([k, v]) => `${k}(${v})`);

      const sampleItems = items.slice(0, 120);
      const quantReport = `[유튜브 활동 로컬 집계] 총 ${items.length}건 파싱 · 상위 키워드 TOP 20: ${topKw.join(", ")}`;
      const digestText = `${quantReport}\n\n[핵심 활동·댓글 샘플 (최대 120건)]\n- ${sampleItems.join("\n- ")}`;
      return { quantReport, digestText, count: items.length };
    },

    /**
     * 3) SMS & Call Log Parser (.csv / .xml / plain text)
     */
    parseSmsCallLogs(rawText) {
      const text = String(rawText || "").trim();
      if (!text) throw new Error("문자·통화 기록 파일 또는 텍스트를 입력하세요.");

      let outCount = 0;
      let inCount = 0;
      let missedCount = 0;
      let lateNightCount = 0;
      const contactFreq = new Map();
      const samples = [];

      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      for (const line of lines) {
        const l = line.trim();
        if (/발신|outgoing|type="2"|sent/i.test(l)) outCount++;
        else if (/부재중|missed|거절|rejected|type="3"|type="5"/i.test(l)) missedCount++;
        else if (/수신|incoming|type="1"|received/i.test(l)) inCount++;

        const hrMatch = l.match(/(?:T|\s)(0[0-5]):\d{2}/);
        if (hrMatch) lateNightCount++;

        // Try to capture contact name/number from XML contact_name="..." or CSV column
        const xmlName = l.match(/contact_name="([^"]+)"/i);
        if (xmlName && xmlName[1] !== "(Unknown)") {
          contactFreq.set(xmlName[1], (contactFreq.get(xmlName[1]) || 0) + 1);
        } else {
          const cols = l.split(",");
          if (cols.length >= 2) {
            const cand = cols[1].replace(/^"|"$/g, "").trim();
            if (cand && cand.length <= 24 && !/^(name|contact|number|type|date)$/i.test(cand)) {
              contactFreq.set(cand, (contactFreq.get(cand) || 0) + 1);
            }
          }
        }
        if (samples.length < 80) samples.push(l.slice(0, 180));
      }

      const totalDir = outCount + inCount + missedCount;
      const outRatio = totalDir ? Math.round((outCount / totalDir) * 100) : 0;
      const topContacts = Array.from(contactFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([k, v]) => `${k}(${v}회)`);

      const quantReport = [
        `[문자·통화 기록 로컬 집계] 총 ${lines.length}행 분석`,
        `- 발신 ${outCount}건(${outRatio}%) vs 수신 ${inCount}건 vs 부재중/거절 ${missedCount}건`,
        `- 심야(00~05시) 활동: ${lateNightCount}건`,
        `- 최다 연락 대상 TOP 12: ${topContacts.join(", ") || "(식별 대상 없음)"}`
      ].join("\n");

      const digestText = `${quantReport}\n\n[원문 로그 샘플 (최대 80행)]\n${samples.join("\n")}`;
      return { quantReport, digestText, count: lines.length };
    },

    /**
     * 5) Body Photo Canvas Compressor (max long edge 1280px, WebP/JPEG 0.8)
     */
    compressBodyPhotoCanvas(file, maxEdge, quality) {
      const limit = maxEdge || 1280;
      const q = quality || 0.8;
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("이미지 파일 읽기 실패"));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("이미지 디코딩 실패"));
          img.onload = () => {
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > limit || h > limit) {
              if (w >= h) {
                h = Math.round((h * limit) / w);
                w = limit;
              } else {
                w = Math.round((w * limit) / h);
                h = limit;
              }
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, w, h);

            let mimeType = "image/webp";
            let dataUrl = canvas.toDataURL("image/webp", q);
            if (!dataUrl.startsWith("data:image/webp")) {
              mimeType = "image/jpeg";
              dataUrl = canvas.toDataURL("image/jpeg", q);
            }
            const approxKb = Math.round((dataUrl.length * 0.75) / 1024);
            resolve({ dataUrl, mimeType, width: w, height: h, approxKb });
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }
  };

  // =========================================================================
  // 6. GOOGLE DRIVE 2-WAY SYNC (DIRECT OAUTH 2.0 DRIVE API v3 + APPS SCRIPT FALLBACK)
  // =========================================================================
  const OAUTH_TOKEN_KEY = "neural_archive_oauth_token_v6";
  const OAUTH_SCOPE = "https://www.googleapis.com/auth/drive";
  const GOVERNANCE_END_MARKER = "<<<END_PINNED_AI_GOVERNANCE>>>";
  const PREV_BACKUP_FILE_NAME = "00_페르소나_Master_State_prev_backup.json";
  const MASTER_INDEX_DOC_NAME = "00_페르소나_Master_Index_자동동기화";
  const PATCH_NOTES_DOC_NAME = "00_페르소나_PatchNotes_핸드오프로그";

  const CANONICAL_DRIVE_IDS = {
    ROOT_FOLDER_ID: "1a16kUZUTBENEz3Wzx7y0qAjDN-BqjuQw",
    DATA_FOLDER_ID: "1GsYXWy4fgY9Z4uExCmyAWeHyL3TL6Unj",
    BACKUP_FOLDER_ID: "1qofenYbDd8JxlFigf31K5A_VDt-vDPto",
    MASTER_STATE_FILE_ID: "1V3_fIcjv3usZXgfNVnuyZFOhcsrKC5XF",
    DOCS: {
      "00_페르소나_Master_Index_자동동기화": "1DCA3hxUtq6AmkoE1tDbLvBRzNhb5HqJTWstse_kpru0",
      "00_페르소나_PatchNotes_핸드오프로그": "1Q2SnV6N29qWL2PQ7uNpGAe7ATCSEf-HcDX3D3Xy-9Jo",
      "01_페르소나_Hardware_신체_후유증_컨디션변조": "1k7KGnmrmnd-s7LEx5XdSqtv1ZQ59fb9DDUq1fZoB_Ko",
      "02_페르소나_Environment_공간_동선_일상루틴": "1h-zyZ8GOUiB24jw9yZr-h4Lnc5nAabDGlcr4R001VfU",
      "03_페르소나_TraumaFear_공포_트라우마_범죄피해": "1Kal20dB4lQ44oK7WtPa6GnblMg-zwVRjtU4HRxbhLts",
      "04_페르소나_Timeline_생애연대기_변화궤적_불변코어": "1ozwXt1BVlo0Et8PlrL4jwL7XwCr8lXcUzHxr2LodrpU",
      "05_페르소나_SocialGraph_인간관계_익명인연": "1-8GUuvwNUAlEZdAPv3xJFjLUXWWgskGarTd_IRqpUK8",
      "06_페르소나_CognitiveEpistemic_인지_의사결정_지식경계": "1CIc-KjUJPkFx3u-ixEvezTkl9XnWu5asMcpodOKCqLM",
      "07_페르소나_ExecutionOS_역량_실행력_학습_작업패턴": "1T5gV6YybI1yzbLYnDuQPHUA5mZ-W2A7yAutv2qL9MmE",
      "08_페르소나_EmotionUnconscious_감정OS_방어기제_무의식": "1NB8d7csvGmPF8EtM-ZwylorcN5cMpEfTWNLpYwVrB70",
      "09_페르소나_PreferenceHumor_취향_미학_유머_보상회로": "1PygJRraxsXV4AKkms2qcZDhHWBhdAnlVwk8XnbmHmkE",
      "10_페르소나_DesireSexuality_욕망_이상형_성적성향": "11BjbaMpMv44LLqM6u3MslUbzGmxcH0GRyXS_fJsiZ_o",
      "11_페르소나_ShadowSelf_그림자자아_악행_거짓말_사상": "1okrdd0qbaEA1nrLUUJdljhVZbk2VwPtwV1F9zkTVjg4",
      "12_페르소나_ResourcePowerFuture_경제_권력_야망_실존": "1QxAKeYe0uonE1PU7okpR6Tzd6Oi3kqdNDY5O_N_25ao",
      "13_페르소나_OutputInterface_가면스위치_언어지문_디지털": "1pprxuY0vi8B5sZtwe1E68jzHDepKtll19CwU7_wA7dg"
    }
  };

  let _gisLoadPromise = null;
  let _rollingBackupFileId = null;

  function setSyncBadge(status, text) {
    State.syncStatus = status;
    State.syncStatusText = text;
    if (typeof State.onSyncStatusChange === "function") {
      State.onSyncStatusChange(status, text);
    }
  }

  function isOAuthSupportedOrigin() {
    try {
      const loc = root.location;
      if (!loc) return false;
      return loc.protocol === "https:" || loc.hostname === "localhost" || loc.hostname === "127.0.0.1";
    } catch {
      return false;
    }
  }

  function canUseOAuth(cfg) {
    const c = cfg || loadSettings();
    return isOAuthSupportedOrigin() && Boolean((c.googleOAuthClientId || DEFAULT_OAUTH_CLIENT_ID).trim());
  }

  function loadOAuthSession() {
    try {
      const raw = safeLS.getItem(OAUTH_TOKEN_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.accessToken) return null;
      return obj;
    } catch {
      return null;
    }
  }

  function saveOAuthSession(sess) {
    try {
      safeLS.setItem(OAUTH_TOKEN_KEY, JSON.stringify(sess));
    } catch {}
  }

  function clearOAuthSession() {
    safeLS.removeItem(OAUTH_TOKEN_KEY);
  }

  function isOAuthSignedIn() {
    const s = loadOAuthSession();
    return Boolean(s && s.accessToken && Date.now() < (s.expiresAt || 0) - 30000);
  }

  function getOAuthUser() {
    const s = loadOAuthSession();
    const cfg = loadSettings();
    return {
      signedIn: isOAuthSignedIn(),
      email: (s && s.email) || cfg.oauthHintEmail || "",
      name: (s && s.name) || ""
    };
  }

  function hasAppsScriptConfig(cfg) {
    const c = cfg || loadSettings();
    return Boolean((c.driveWebhook || "").trim() && (c.driveSecret || "").trim());
  }

  function getActiveSyncMode(cfg) {
    const c = cfg || loadSettings();
    if (canUseOAuth(c) && isOAuthSignedIn()) return "oauth";
    if (hasAppsScriptConfig(c)) return "apps_script";
    return "none";
  }

  function hasDriveConfig(cfg) {
    return getActiveSyncMode(cfg) !== "none";
  }

  function ensureGisLoaded() {
    if (root.google && root.google.accounts && root.google.accounts.oauth2) {
      return Promise.resolve();
    }
    if (_gisLoadPromise) return _gisLoadPromise;
    _gisLoadPromise = new Promise((resolve, reject) => {
      if (typeof root.document === "undefined") {
        return reject(new Error("브라우저 환경에서만 Google OAuth를 사용할 수 있습니다."));
      }
      const existing = root.document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        const poll = setInterval(() => {
          if (root.google && root.google.accounts && root.google.accounts.oauth2) {
            clearInterval(poll);
            resolve();
          }
        }, 100);
        setTimeout(() => { clearInterval(poll); reject(new Error("Google 로그인 스크립트 로드 시간 초과")); }, 10000);
        return;
      }
      const sc = root.document.createElement("script");
      sc.src = "https://accounts.google.com/gsi/client";
      sc.async = true;
      sc.defer = true;
      sc.onload = () => resolve();
      sc.onerror = () => {
        _gisLoadPromise = null;
        reject(new Error("Google 로그인 스크립트(accounts.google.com)를 불러오지 못했습니다."));
      };
      root.document.head.appendChild(sc);
    });
    return _gisLoadPromise;
  }

  async function fetchGoogleUserInfo(accessToken) {
    try {
      const res = await fetch("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)", {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) return {};
      const data = await res.json();
      const u = (data && data.user) || {};
      return { email: u.emailAddress || "", name: u.displayName || "" };
    } catch {
      return {};
    }
  }

  function requestOAuthTokenInternal({ clientId, prompt, hint }) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Google 로그인 응답 시간 초과"));
        }
      }, prompt === "" ? 10000 : 120000);

      const tokenClient = root.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: OAUTH_SCOPE,
        ...(hint ? { hint } : {}),
        callback: (resp) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (resp && resp.access_token) {
            resolve(resp);
          } else {
            reject(new Error((resp && (resp.error_description || resp.error)) || "Google 로그인 거부됨"));
          }
        },
        error_callback: (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(new Error((err && (err.message || err.type)) || "Google 로그인 창이 닫혔습니다."));
        }
      });

      tokenClient.requestAccessToken({ prompt });
    });
  }

  async function signInGoogle(options) {
    const opts = options || {};
    const interactive = opts.interactive !== false;
    const cfg = loadSettings();
    const clientId = (cfg.googleOAuthClientId || DEFAULT_OAUTH_CLIENT_ID).trim();
    if (!isOAuthSupportedOrigin()) {
      return { ok: false, error: "Google OAuth는 https:// 웹 주소(GitHub Pages) 또는 localhost에서 사용할 수 있습니다." };
    }
    if (!clientId) {
      return { ok: false, error: "OAuth Client ID가 설정되지 않았습니다." };
    }

    try {
      await ensureGisLoaded();
      const resp = await requestOAuthTokenInternal({
        clientId,
        prompt: interactive ? (opts.forceChooser ? "select_account" : "") : "none",
        hint: cfg.oauthHintEmail || undefined
      });
      const expiresIn = Math.max(300, Number(resp.expires_in) || 3599);
      const userInfo = await fetchGoogleUserInfo(resp.access_token);
      const sess = {
        accessToken: resp.access_token,
        expiresAt: Date.now() + expiresIn * 1000,
        email: userInfo.email || cfg.oauthHintEmail || "",
        name: userInfo.name || ""
      };
      saveOAuthSession(sess);
      if (sess.email && sess.email !== cfg.oauthHintEmail) {
        saveSettings({ ...cfg, oauthHintEmail: sess.email }, true);
      }
      State.legacyAppsScriptDetected = false;
      Logger.log("INFO", "OAUTH", `Google Drive 직접 연동 로그인 완료 (${sess.email || "계정 확인됨"})`);
      return { ok: true, user: sess };
    } catch (err) {
      if (interactive && !opts.forceChooser) {
        // Fallback once to explicit account chooser if silent/default prompt failed
        try {
          const resp2 = await requestOAuthTokenInternal({
            clientId,
            prompt: "select_account",
            hint: undefined
          });
          const expiresIn = Math.max(300, Number(resp2.expires_in) || 3599);
          const userInfo = await fetchGoogleUserInfo(resp2.access_token);
          const sess = {
            accessToken: resp2.access_token,
            expiresAt: Date.now() + expiresIn * 1000,
            email: userInfo.email || cfg.oauthHintEmail || "",
            name: userInfo.name || ""
          };
          saveOAuthSession(sess);
          if (sess.email && sess.email !== cfg.oauthHintEmail) {
            saveSettings({ ...cfg, oauthHintEmail: sess.email }, true);
          }
          State.legacyAppsScriptDetected = false;
          Logger.log("INFO", "OAUTH", `Google Drive 직접 연동 로그인 완료 (${sess.email || "계정 확인됨"})`);
          return { ok: true, user: sess };
        } catch (err2) {
          Logger.log("WARN", "OAUTH", `Google 로그인 취소/실패: ${err2.message}`);
          return { ok: false, error: err2.message };
        }
      }
      return { ok: false, error: err.message };
    }
  }

  function signOutGoogle() {
    const sess = loadOAuthSession();
    if (sess && sess.accessToken && root.google && root.google.accounts && root.google.accounts.oauth2) {
      try { root.google.accounts.oauth2.revoke(sess.accessToken, () => {}); } catch {}
    }
    clearOAuthSession();
    Logger.log("INFO", "OAUTH", "Google OAuth 로그아웃 완료");
    if (!hasAppsScriptConfig()) setSyncBadge("offline", "오프라인");
  }

  async function ensureOAuthToken({ interactive = false } = {}) {
    const sess = loadOAuthSession();
    if (sess && sess.accessToken && Date.now() < (sess.expiresAt || 0) - 60000) {
      return sess.accessToken;
    }
    // Try silent refresh first if user previously signed in
    const cfg = loadSettings();
    if (cfg.oauthHintEmail) {
      const silent = await signInGoogle({ interactive: false });
      if (silent.ok && silent.user && silent.user.accessToken) return silent.user.accessToken;
    }
    if (interactive) {
      const res = await signInGoogle({ interactive: true });
      if (res.ok && res.user && res.user.accessToken) return res.user.accessToken;
      throw new Error(res.error || "Google 로그인이 필요합니다.");
    }
    throw new Error("Google 로그인 세션이 만료되었습니다. 상단 [🔑 Google 로그인]을 눌러주세요.");
  }

  async function driveApiFetch(url, init, interactive) {
    let token = await ensureOAuthToken({ interactive: Boolean(interactive) });
    const buildInit = (tk) => ({
      ...(init || {}),
      headers: {
        ...((init && init.headers) || {}),
        Authorization: `Bearer ${tk}`
      }
    });
    let res = await fetch(url, buildInit(token));
    if (res.status === 401) {
      clearOAuthSession();
      token = await ensureOAuthToken({ interactive: Boolean(interactive) });
      res = await fetch(url, buildInit(token));
    }
    return res;
  }

  async function directReadMasterState(interactive) {
    const fid = CANONICAL_DRIVE_IDS.MASTER_STATE_FILE_ID;
    const res = await driveApiFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fid)}?alt=media`,
      { method: "GET", cache: "no-store" },
      interactive
    );
    if (res.status === 404) {
      return { empty: true, raw: "", state: null, fileId: fid };
    }
    if (!res.ok) {
      const txt = (await res.text()).slice(0, 220);
      throw new Error(`Google Drive 읽기 오류 (${res.status}): ${txt}`);
    }
    const raw = await res.text();
    if (!raw || !raw.trim()) {
      return { empty: true, raw: "", state: null, fileId: fid };
    }
    return { empty: false, raw, state: JSON.parse(raw), fileId: fid };
  }

  async function directWriteRollingBackup(prevRaw, interactive) {
    if (!prevRaw || !prevRaw.trim()) return;
    try {
      if (!_rollingBackupFileId) {
        const q = `'${CANONICAL_DRIVE_IDS.BACKUP_FOLDER_ID}' in parents and name = '${PREV_BACKUP_FILE_NAME}' and trashed = false`;
        const listRes = await driveApiFetch(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`,
          { method: "GET" },
          interactive
        );
        if (listRes.ok) {
          const listData = await listRes.json();
          if (listData && Array.isArray(listData.files) && listData.files.length > 0) {
            _rollingBackupFileId = listData.files[0].id;
          }
        }
      }
      if (_rollingBackupFileId) {
        await driveApiFetch(
          `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(_rollingBackupFileId)}?uploadType=media`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json; charset=UTF-8" },
            body: prevRaw
          },
          interactive
        );
      } else {
        const boundary = "na_backup_" + Date.now();
        const meta = JSON.stringify({
          name: PREV_BACKUP_FILE_NAME,
          parents: [CANONICAL_DRIVE_IDS.BACKUP_FOLDER_ID],
          mimeType: "application/json"
        });
        const multipartBody =
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${prevRaw}\r\n--${boundary}--`;
        const createRes = await driveApiFetch(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
          {
            method: "POST",
            headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
            body: multipartBody
          },
          interactive
        );
        if (createRes.ok) {
          const created = await createRes.json();
          if (created && created.id) _rollingBackupFileId = created.id;
        }
      }
    } catch (e) {
      Logger.log("WARN", "SYNC", `직전 롤링 백업 기록 생략(비치명적): ${e.message}`);
    }
  }

  async function directUpdateGoogleDocByTitle(title, plainText, interactive) {
    const docId = CANONICAL_DRIVE_IDS.DOCS[title];
    if (!docId) return false;
    const res = await driveApiFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(docId)}?uploadType=media`,
      {
        method: "PATCH",
        headers: { "Content-Type": "text/plain; charset=UTF-8" },
        body: plainText || ""
      },
      interactive
    );
    if (!res.ok) {
      const txt = (await res.text()).slice(0, 180);
      Logger.log("WARN", "SYNC", `구글 문서 갱신 경고 (${title}, HTTP ${res.status}): ${txt}`);
      return false;
    }
    return true;
  }

  async function directPushAllDocs(allMarkdowns, masterIndex, interactive) {
    const tasks = [];
    for (const item of allMarkdowns || []) {
      if (!item || !item.fileName) continue;
      if (typeof item.nodes === "number" && item.nodes === 0) continue;
      tasks.push(() => directUpdateGoogleDocByTitle(item.fileName, item.markdown || "", interactive));
    }
    if (Array.isArray(masterIndex) && masterIndex.length > 0) {
      const ver = "v" + (NeuralApp.APP_VERSION || "6.2.2");
      const idxLines = [
        `# NEURAL ARCHIVE ${ver} — 13-모듈 마스터 동기화 인덱스`,
        `저장 경로: 페르소나/00_페르소나_데이터_및_문서 (Direct Drive API v3)`,
        `최종 동기화 시각: ${new Date().toISOString()}`,
        "",
        "모듈ID | 진행률 | 누적노드 | 최종업데이트 | 파일명",
        "---|---|---|---|---",
        ...masterIndex.map((r) => `${r.id} | ${r.progress}% | ${r.nodes}개 | ${r.updatedAt} | ${r.fileName}`)
      ];
      tasks.push(() => directUpdateGoogleDocByTitle(MASTER_INDEX_DOC_NAME, idxLines.join("\n"), interactive));
    }

    // Run in small parallel batches of 4 for speed without hitting Drive rate limits
    const BATCH = 4;
    for (let i = 0; i < tasks.length; i += BATCH) {
      await Promise.all(tasks.slice(i, i + BATCH).map((fn) => fn()));
    }
  }

  async function directPushMasterState(opts, interactive) {
    // 1. Read current remote Master_State.json first for rolling backup + lossless union merge guard
    let remote = { empty: true, raw: "", state: null };
    try {
      remote = await directReadMasterState(interactive);
    } catch (e) {
      Logger.log("WARN", "SYNC", `사전 원격 읽기 경고: ${e.message}`);
    }

    const remoteTotal = remote.state ? countTotalNodesInMap(remote.state.modules) : 0;
    if (!remote.empty && remoteTotal > 0) {
      await directWriteRollingBackup(remote.raw, interactive);
    }

    // 2. Lossless union merge guard: merge any remote nodes (even equal-count cross-device edits) for non-deleted modules before push
    if (!opts.forceOverwrite && remote.state && remote.state.modules && remoteTotal > 0) {
      const beforePreMerge = countTotalNodesInMap(State.stateMap);
      await importBackupPayload(remote.state, {
        preserveLocalDriveCreds: true,
        mergeMode: true,
        preserveTimestamp: true,
        skipModules: State.localDeletedModules
      });
      const afterPreMerge = countTotalNodesInMap(State.stateMap);
      if (afterPreMerge > beforePreMerge) {
        Logger.log("INFO", "SYNC", `저장 전 원격-로컬 무손실 합집합 병합 완료 (${beforePreMerge} → ${afterPreMerge}개 노드)`);
      }
    }

    // 3. Build final snapshot and PATCH canonical Master_State.json directly
    const finalSnapshot = await buildMasterStateSnapshot();
    const fid = CANONICAL_DRIVE_IDS.MASTER_STATE_FILE_ID;
    const patchRes = await driveApiFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fid)}?uploadType=media`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify(finalSnapshot)
      },
      interactive
    );
    if (!patchRes.ok) {
      const txt = (await patchRes.text()).slice(0, 220);
      throw new Error(`Master State 저장 실패 (${patchRes.status}): ${txt}`);
    }

    // 4. Update populated 01~13 Google Docs + Master Index
    const indexSummary = NeuralApp.MODULES.map((m) => {
      const s = State.stateMap[m.id];
      return {
        id: m.id,
        title: m.title,
        fileName: m.filePrefix,
        progress: s.progress,
        nodes: NeuralApp.Schema.countModuleNodes(s),
        updatedAt: s.updatedAt
      };
    });
    const allMarkdowns = NeuralApp.MODULES.map((m) => ({
      moduleId: m.id,
      fileName: m.filePrefix,
      nodes: NeuralApp.Schema.countModuleNodes(State.stateMap[m.id]),
      markdown: NeuralApp.Schema.buildModuleMarkdown(m, State.stateMap[m.id], false)
    }));
    await directPushAllDocs(allMarkdowns, indexSummary, interactive);

    return {
      ok: true,
      transport: "oauth",
      totalNodes: countTotalNodesInMap(State.stateMap)
    };
  }

  async function directSaveSettingsOnly(cfg, interactive) {
    const remote = await directReadMasterState(interactive);
    const baseObj = remote.state && typeof remote.state === "object" ? remote.state : await buildMasterStateSnapshot();
    baseObj.settings = {
      ...(baseObj.settings || {}),
      ...cfg,
      settingsUpdatedAt: cfg.settingsUpdatedAt || new Date().toISOString()
    };
    const fid = CANONICAL_DRIVE_IDS.MASTER_STATE_FILE_ID;
    const res = await driveApiFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fid)}?uploadType=media`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify(baseObj)
      },
      interactive
    );
    if (!res.ok) {
      const txt = (await res.text()).slice(0, 200);
      throw new Error(`설정 드라이브 저장 오류 (${res.status}): ${txt}`);
    }
    return { ok: true, transport: "oauth" };
  }

  async function directPushPatchNote(saved, interactive) {
    const pnId = CANONICAL_DRIVE_IDS.DOCS[PATCH_NOTES_DOC_NAME];
    const expRes = await driveApiFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pnId)}/export?mimeType=text%2Fplain`,
      { method: "GET" },
      interactive
    );
    let prevText = expRes.ok ? (await expRes.text()).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n") : "";
    const pStatus = saved.promptStatus === "PENDING_EXECUTION" ? "PENDING_EXECUTION (미실행 프롬프트)" : "EXECUTED (실행 완료)";
    const entryBlock = [
      "================================================================",
      `[${saved.version || "v" + (NeuralApp.APP_VERSION || "6.2.2")}] 핸드오프 기록 시각: ${saved.updatedAt || new Date().toISOString()}`,
      `수정된 파일: ${saved.modifiedFiles || "(미기입)"}`,
      `마지막 프롬프트 상태: ${pStatus}`,
      "",
      "[LAST_PROMPT — 직전 AI 인계 프롬프트 원문]",
      saved.lastPrompt || "(없음)",
      "",
      "[CHANGELOG]",
      saved.changelog || "(없음)",
      "",
      "[NEXT_TODO — 다음 작업자 인계 사항]",
      saved.nextTodo || "(없음)",
      "================================================================"
    ].join("\n");

    const m = prevText.match(/\n<<<END_PINNED_AI_GOVERNANCE>>>/);
    let nextFullText = "";
    if (m && typeof m.index === "number") {
      const splitPos = m.index + m[0].length;
      const pinnedHeader = prevText.slice(0, splitPos).trim();
      const historyBody = prevText.slice(splitPos).trim();
      nextFullText = `${pinnedHeader}\n\n${entryBlock}${historyBody ? "\n\n" + historyBody : ""}\n`;
    } else {
      nextFullText = `${entryBlock}${prevText ? "\n\n" + prevText : ""}\n`;
    }

    await directUpdateGoogleDocByTitle(PATCH_NOTES_DOC_NAME, nextFullText, interactive);
    return { ok: true, transport: "oauth" };
  }

  async function directListMasterRevisions(interactive) {
    if (!canUseOAuth()) {
      return { ok: false, error: "웹 앱(https://parkman9999.github.io/neural-archive/)에서 Google 로그인 후 사용할 수 있습니다." };
    }
    try {
      const fid = CANONICAL_DRIVE_IDS.MASTER_STATE_FILE_ID;
      const res = await driveApiFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fid)}/revisions?fields=revisions(id,modifiedTime,size)&pageSize=100`,
        { method: "GET", cache: "no-store" },
        interactive !== false
      );
      if (!res.ok) {
        const txt = (await res.text()).slice(0, 200);
        throw new Error(`버전 기록 조회 실패 (${res.status}): ${txt}`);
      }
      const data = await res.json();
      const revs = Array.isArray(data.revisions) ? data.revisions.slice().reverse() : [];
      return { ok: true, revisions: revs };
    } catch (err) {
      Logger.log("ERROR", "SYNC", `버전 기록 조회 실패: ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  async function directMergeFromRevision(revisionId, interactive) {
    if (!canUseOAuth()) {
      return { ok: false, error: "웹 앱(OAuth)에서만 지원됩니다." };
    }
    if (!revisionId) return { ok: false, error: "revisionId가 없습니다." };
    try {
      const fid = CANONICAL_DRIVE_IDS.MASTER_STATE_FILE_ID;
      const res = await driveApiFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fid)}/revisions/${encodeURIComponent(revisionId)}?alt=media`,
        { method: "GET", cache: "no-store" },
        interactive !== false
      );
      if (!res.ok) {
        const txt = (await res.text()).slice(0, 200);
        throw new Error(`과거 버전 다운로드 실패 (${res.status}): ${txt}`);
      }
      const raw = await res.text();
      if (!raw || !raw.trim()) throw new Error("선택한 버전의 내용이 비어 있습니다.");
      const parsed = JSON.parse(raw);
      const beforeTotal = countTotalNodesInMap(State.stateMap);
      const stats = await importBackupPayload(parsed, {
        preserveLocalDriveCreds: true,
        mergeMode: true,
        preserveTimestamp: true
      });
      const afterTotal = countTotalNodesInMap(State.stateMap);
      const addedNodes = Math.max(0, afterTotal - beforeTotal);
      if (addedNodes > 0) {
        State.hasUnsavedCloudChanges = true;
        setSyncBadge("dirty", "미저장 변경");
      }
      Logger.log("INFO", "RESTORE", `드라이브 과거 버전(${revisionId}) 무손실 합병 완료: ${beforeTotal} → ${afterTotal}개 (+${addedNodes}개)`);
      return { ok: true, beforeTotal, afterTotal, addedNodes, stats };
    } catch (err) {
      Logger.log("ERROR", "RESTORE", `과거 버전 복구 실패: ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  function fetchViaJsonp(baseUrlWithKey) {
    return new Promise((resolve, reject) => {
      if (typeof root.document === "undefined") {
        return reject(new Error("JSONP는 브라우저 환경에서만 지원됩니다."));
      }
      const cbName = "__naJsonp_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
      const sep = baseUrlWithKey.includes("?") ? "&" : "?";
      const script = root.document.createElement("script");
      let settled = false;

      const cleanup = () => {
        try { delete root[cbName]; } catch { root[cbName] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Apps Script 응답 시간 초과 (배포 설정에서 '액세스: 모든 사용자'인지 확인하세요)"));
      }, 15000);

      root[cbName] = (data) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error("Apps Script 연결 차단 (웹 앱 배포 시 '액세스: 모든 사용자' 및 새 버전 배포를 확인하세요)"));
      };

      script.src = `${baseUrlWithKey}${sep}callback=${encodeURIComponent(cbName)}`;
      root.document.head.appendChild(script);
    });
  }

  async function applyPulledRemoteState(remoteState, force) {
    const remoteTs = Date.parse(remoteState.lastModified || remoteState.exportedAt || 0) || 0;
    const localTs = Date.parse(getLastModified() || 0) || 0;
    const localTotalNodes = countTotalNodesInMap(State.stateMap);
    const remoteTotalNodes = countTotalNodesInMap(remoteState.modules);
    State.lastKnownRemoteNodes = remoteTotalNodes;

    let anyRemoteModuleHasMore = false;
    for (const [mid, rMod] of Object.entries(remoteState.modules || {})) {
      if (!State.stateMap[mid]) continue;
      if (NeuralApp.Schema.countModuleNodes(rMod) > NeuralApp.Schema.countModuleNodes(State.stateMap[mid])) {
        anyRemoteModuleHasMore = true;
        break;
      }
    }

    const remoteSetTs = Date.parse((remoteState.settings && remoteState.settings.settingsUpdatedAt) || 0) || 0;
    const localSetTs = Date.parse(loadSettings().settingsUpdatedAt || 0) || 0;
    const remoteHasNewerSettings = remoteSetTs > localSetTs || (!loadSettings().apiKey && Boolean(remoteState.settings && remoteState.settings.apiKey));

    const shouldPull =
      force ||
      (localTotalNodes === 0 && remoteTotalNodes > 0) ||
      remoteTotalNodes > localTotalNodes ||
      anyRemoteModuleHasMore ||
      remoteHasNewerSettings ||
      remoteTs > localTs;

    if (shouldPull) {
      const stats = await importBackupPayload(remoteState, {
        preserveLocalDriveCreds: true,
        mergeMode: true
      });
      setSyncBadge("synced", "동기화 완료");
      setLastSyncInfo("pull", "updated", `드라이브 무손실 병합 완료 (${stats.restoredNodes}개 노드)`);
      Logger.log(
        "INFO",
        "SYNC",
        `Pull 무손실 병합 완료 · 로컬 ${localTotalNodes} → 병합 후 ${stats.restoredNodes}개 (원격 ${remoteTotalNodes}개)`
      );
      return { ok: true, updated: true, stats };
    } else {
      setSyncBadge("synced", "동기화 완료");
      setLastSyncInfo("pull", "up_to_date", `로컬 데이터가 최신입니다 (${localTotalNodes}개 노드).`);
      Logger.log("INFO", "SYNC", `Pull 확인 완료: 로컬(${localTotalNodes}) ≥ 원격(${remoteTotalNodes})`);
      return { ok: true, updated: false };
    }
  }

  async function pullFromDrive(options) {
    const opts = options || {};
    const force = Boolean(opts.force);
    const interactive = Boolean(opts.interactive);
    const cfg = loadSettings();
    let mode = getActiveSyncMode(cfg);

    // On GitHub Pages/https, if user clicks Pull explicitly while signed out, trigger Google sign-in first
    if (mode === "none" && canUseOAuth(cfg) && interactive) {
      const auth = await signInGoogle({ interactive: true });
      if (!auth.ok) return { ok: false, error: auth.error };
      mode = "oauth";
    }

    if (mode === "none") {
      setSyncBadge("offline", "오프라인");
      return {
        ok: false,
        skipped: true,
        reason: canUseOAuth(cfg)
          ? "상단 [🔑 Google 로그인]을 눌러 드라이브에 연결하세요."
          : "드라이브 URL 또는 SYNC_KEY 미설정"
      };
    }

    setSyncBadge("syncing", "동기화 중");

    // Transport A: Direct Google Drive API v3 via OAuth 2.0
    if (mode === "oauth") {
      try {
        State.legacyAppsScriptDetected = false;
        const remote = await directReadMasterState(interactive);
        if (remote.empty || !remote.state) {
          setSyncBadge("synced", "동기화 완료");
          setLastSyncInfo("pull", "empty", "드라이브에 아직 Master_State.json이 없습니다.");
          return { ok: true, empty: true, updated: false };
        }
        return await applyPulledRemoteState(remote.state, force);
      } catch (err) {
        setSyncBadge("error", "동기화 오류");
        setLastSyncInfo("pull", "error", err.message);
        Logger.log("ERROR", "SYNC", `Direct Drive Pull 실패: ${err.message}`);
        return { ok: false, error: err.message };
      }
    }

    // Transport B: Legacy Apps Script Webhook Fallback (file:// local mode)
    const baseUrl = cfg.driveWebhook.trim();
    const sep = baseUrl.includes("?") ? "&" : "?";
    const url = `${baseUrl}${sep}key=${encodeURIComponent(cfg.driveSecret.trim())}`;

    try {
      let data = null;
      try {
        const res = await fetch(url, { method: "GET", redirect: "follow" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
      } catch (fetchErr) {
        if (fetchErr instanceof TypeError && typeof root.document !== "undefined") {
          Logger.log("WARN", "SYNC", "fetch GET CORS/리다이렉트 차단 감지 → JSONP 폴백 시도");
          data = await fetchViaJsonp(url);
        } else {
          throw fetchErr;
        }
      }

      if (!data || !data.ok) throw new Error((data && data.error) || "Apps Script 인증 실패");

      State.legacyAppsScriptDetected = !(data.folderPath && String(data.folderPath).includes("00_페르소나_데이터_및_문서") && data.pinnedIds === true);
      if (State.legacyAppsScriptDetected) {
        Logger.log("WARN", "SYNC", "구버전 Apps Script 감지(고정 Drive ID/노드 보호 미적용) → [설정]에서 최신 스크립트 1회 재배포 권장");
      }

      if (data.empty || !data.state) {
        setSyncBadge("synced", "동기화 완료");
        setLastSyncInfo("pull", "empty", "드라이브에 아직 Master_State.json이 없습니다.");
        Logger.log("INFO", "SYNC", "Pull 완료: 드라이브 Master_State.json 비어 있음 (초기 상태)");
        return { ok: true, empty: true, updated: false };
      }

      return await applyPulledRemoteState(data.state, force);
    } catch (err) {
      setSyncBadge("error", "동기화 오류");
      setLastSyncInfo("pull", "error", err.message);
      Logger.log("ERROR", "SYNC", `Pull 실패: ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  let _inflightPushPromise = null;

  async function postToAppsScript(webhookUrl, payload) {
    const bodyWithReqId = {
      ...payload,
      requestId: payload.requestId || `na_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    };
    const serialized = JSON.stringify(bodyWithReqId);
    const isFileOrigin = Boolean(root.location && root.location.protocol === "file:");

    if (isFileOrigin) {
      await fetch(webhookUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: serialized
      });
      return { ok: true, noCorsDirect: true };
    }

    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: serialized
      });
      if (res.ok) {
        const reply = await res.json();
        if (reply && reply.ok === false) throw new Error(reply.error || "Apps Script 거부");
        return reply;
      }
      return { ok: true };
    } catch (err) {
      if (err instanceof TypeError) {
        await fetch(webhookUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: serialized
        });
        Logger.log("WARN", "SYNC", "POST no-cors 폴백 전송 완료");
        return { ok: true, noCorsFallback: true };
      }
      throw err;
    }
  }

  async function pushToDrive(mod, options) {
    if (_inflightPushPromise) {
      return _inflightPushPromise;
    }
    const opts = options || {};
    const fullSync = Boolean(opts.fullSync);
    const interactive = opts.interactive !== false;
    const cfg = loadSettings();
    let mode = getActiveSyncMode(cfg);

    if (mode === "none" && canUseOAuth(cfg) && interactive) {
      const auth = await signInGoogle({ interactive: true });
      if (!auth.ok) return { ok: false, error: auth.error };
      mode = "oauth";
    }

    if (mode === "none") {
      setSyncBadge("offline", "오프라인");
      return {
        ok: false,
        skipped: true,
        reason: canUseOAuth(cfg)
          ? "상단 [🔑 Google 로그인]을 눌러 드라이브에 연결하세요."
          : "드라이브 URL 또는 SYNC_KEY 미설정"
      };
    }

    const localTotalNodes = countTotalNodesInMap(State.stateMap);
    if (localTotalNodes === 0 && !opts.allowEmptyPush) {
      const msg = "로컬 노드가 0개라 빈 데이터 덮어쓰기를 자동 차단했습니다. 먼저 [불러오기]로 드라이브 데이터를 복원하세요.";
      Logger.log("WARN", "SYNC", msg);
      setSyncBadge("dirty", "빈 저장 차단");
      return { ok: false, blockedEmpty: true, error: msg };
    }

    setSyncBadge("syncing", "동기화 중");
    _inflightPushPromise = (async () => {
      try {
        // Transport A: Direct Google Drive API v3 (OAuth 2.0)
        if (mode === "oauth") {
          const directRes = await directPushMasterState(opts, interactive);
          State.hasUnsavedCloudChanges = false;
          State.localDeletedModules.clear();
          State.lastKnownRemoteNodes = Math.max(State.lastKnownRemoteNodes || 0, directRes.totalNodes);
          setSyncBadge("synced", "동기화 완료");
          setLastSyncInfo("push", "ok", `Google Drive 직접 저장 완료 (${directRes.totalNodes}개 노드 · 백업 포함)`);
          Logger.log("INFO", "SYNC", `Direct Drive Push 성공 (${directRes.totalNodes}개 노드)`);
          return { ok: true, serverReply: directRes };
        }

        // Transport B: Legacy Apps Script Webhook Fallback
        const targetMod = mod || NeuralApp.MODULES.find((m) => m.id === State.activeModuleId) || NeuralApp.MODULES[0];
        const st = State.stateMap[targetMod.id];
        const masterState = await buildMasterStateSnapshot();

        const indexSummary = NeuralApp.MODULES.map((m) => {
          const s = State.stateMap[m.id];
          return {
            id: m.id,
            title: m.title,
            fileName: m.filePrefix,
            progress: s.progress,
            nodes: NeuralApp.Schema.countModuleNodes(s),
            updatedAt: s.updatedAt
          };
        });

        const payload = {
          secret: cfg.driveSecret.trim(),
          moduleId: targetMod.id,
          fileName: targetMod.filePrefix,
          progress: st.progress,
          updatedAt: st.updatedAt,
          markdown: NeuralApp.Schema.buildModuleMarkdown(targetMod, st, false),
          masterIndex: indexSummary,
          masterState,
          allowShrink: Boolean(opts.forceOverwrite),
          fullSync
        };

        if (fullSync) {
          payload.allMarkdowns = NeuralApp.MODULES.map((m) => ({
            moduleId: m.id,
            fileName: m.filePrefix,
            nodes: NeuralApp.Schema.countModuleNodes(State.stateMap[m.id]),
            markdown: NeuralApp.Schema.buildModuleMarkdown(m, State.stateMap[m.id], false)
          }));
        }

        const serverReply = await postToAppsScript(cfg.driveWebhook.trim(), payload);
        State.hasUnsavedCloudChanges = false;
        State.localDeletedModules.clear();
        State.lastKnownRemoteNodes = Math.max(State.lastKnownRemoteNodes || 0, localTotalNodes);
        setSyncBadge("synced", "동기화 완료");
        const label = fullSync ? "전체 13모듈 + Master State" : `${targetMod.id} + Master State`;
        setLastSyncInfo("push", "ok", `${label} 저장 완료 (${localTotalNodes}개 노드)`);
        Logger.log("INFO", "SYNC", `Push 성공: ${label} (${localTotalNodes}개 노드)`);
        return { ok: true, serverReply };
      } catch (err) {
        setSyncBadge("error", "동기화 오류");
        setLastSyncInfo("push", "error", err.message);
        Logger.log("ERROR", "SYNC", `Push 실패: ${err.message}`);
        return { ok: false, error: err.message };
      } finally {
        _inflightPushPromise = null;
      }
    })();
    return _inflightPushPromise;
  }

  async function pushSettingsToDrive(cfgOverride) {
    const cfg = cfgOverride || loadSettings();
    const mode = getActiveSyncMode(cfg);
    if (mode === "none") {
      return { ok: false, skipped: true, reason: "드라이브 미연결" };
    }
    try {
      if (mode === "oauth") {
        const res = await directSaveSettingsOnly(cfg, true);
        Logger.log(
          "INFO",
          "SYNC",
          `설정 Direct Drive 저장 완료 (Primary=${cfg.primaryModelManual || cfg.primaryModel}, Fast=${cfg.fastModelManual || cfg.fastModel})`
        );
        return { ok: true, serverReply: res };
      }
      const payload = {
        secret: cfg.driveSecret.trim(),
        action: "save_settings",
        settings: cfg
      };
      const serverReply = await postToAppsScript(cfg.driveWebhook.trim(), payload);
      Logger.log(
        "INFO",
        "SYNC",
        `설정 드라이브 동기화 완료 (Primary=${cfg.primaryModelManual || cfg.primaryModel}, Fast=${cfg.fastModelManual || cfg.fastModel})`
      );
      return { ok: true, serverReply };
    } catch (err) {
      Logger.log("WARN", "SYNC", `설정 드라이브 동기화 실패: ${err.message}`);
      return { ok: false, error: err.message };
    }
  }

  async function pushPatchNoteToDrive(entry) {
    const saved = PatchNotes.addEntry(entry);
    const cfg = loadSettings();
    const mode = getActiveSyncMode(cfg);
    if (mode === "none") {
      return { ok: false, skipped: true, saved, reason: "드라이브 미연결 (로컬 백업에만 저장됨)" };
    }
    setSyncBadge("syncing", "패치노트 기록 중");
    try {
      if (mode === "oauth") {
        const res = await directPushPatchNote(saved, true);
        setSyncBadge("synced", "동기화 완료");
        setLastSyncInfo("push", "ok", `패치노트 ${saved.version} Direct Drive 기록 완료`);
        Logger.log("INFO", "HANDOFF", `패치노트 ${saved.version} Direct Drive 누적 기록 완료`);
        return { ok: true, saved, serverReply: res };
      }
      const masterState = await buildMasterStateSnapshot();
      const payload = {
        secret: cfg.driveSecret.trim(),
        action: "write_patch_note",
        patchNote: saved,
        masterState
      };
      const serverReply = await postToAppsScript(cfg.driveWebhook.trim(), payload);
      setSyncBadge("synced", "동기화 완료");
      setLastSyncInfo("push", "ok", `패치노트 ${saved.version} 드라이브 기록 완료`);
      Logger.log("INFO", "HANDOFF", `패치노트 ${saved.version} 드라이브 누적 기록 완료`);
      return { ok: true, saved, serverReply };
    } catch (err) {
      setSyncBadge("error", "동기화 오류");
      Logger.log("ERROR", "HANDOFF", `패치노트 전송 실패: ${err.message}`);
      return { ok: false, saved, error: err.message };
    }
  }

  async function trySilentOAuthBootstrap() {
    if (!canUseOAuth()) return { ok: false, skipped: true };
    if (isOAuthSignedIn()) {
      return await bootstrapDriveSync({ interactive: false });
    }
    const cfg = loadSettings();
    if (!cfg.oauthHintEmail) {
      return { ok: false, needsLogin: true };
    }
    const auth = await signInGoogle({ interactive: false });
    if (auth.ok) {
      return await bootstrapDriveSync({ interactive: false });
    }
    return { ok: false, needsLogin: true };
  }

  async function bootstrapDriveSync(options) {
    const opts = options || {};
    if (!hasDriveConfig()) {
      setSyncBadge("offline", "오프라인");
      return { ok: false, skipped: true };
    }
    const pullRes = await pullFromDrive({ force: false, silent: true, interactive: Boolean(opts.interactive) });
    if (pullRes.ok && pullRes.empty) {
      Logger.log("INFO", "SYNC", "드라이브 최초 빈 상태 감지 → 초기 스냅샷 자동 Push 개통");
      const pushRes = await pushToDrive(null, { silent: true, fullSync: true, interactive: Boolean(opts.interactive) });
      return { ok: pushRes.ok, bootstrappedPush: true, updated: false, pushRes };
    }
    return pullRes;
  }

  // Export to global namespace
  NeuralApp.State = State;
  NeuralApp.Logger = Logger;
  NeuralApp.Usage = Usage;
  NeuralApp.PatchNotes = PatchNotes;
  NeuralApp.Parsers = Parsers;

  NeuralApp.Storage = {
    safeLS,
    openDB,
    dbGet,
    dbPut,
    dbGetAll,
    dbClearAll,
    getDefaultSettings,
    loadSettings,
    saveSettings,
    saveModule,
    getLastModified,
    touchLastModified,
    getLastSyncInfo,
    migrateLegacyIndexedDBIfNeeded,
    buildMasterStateSnapshot,
    importBackupPayload,
    applyPreseedIfNeeded
  };

  NeuralApp.Sync = {
    DEFAULT_OAUTH_CLIENT_ID,
    isOAuthSupportedOrigin,
    canUseOAuth,
    isOAuthSignedIn,
    getOAuthUser,
    hasAppsScriptConfig,
    getActiveSyncMode,
    hasDriveConfig,
    signInGoogle,
    signOutGoogle,
    trySilentOAuthBootstrap,
    setSyncBadge,
    pullFromDrive,
    pushToDrive,
    pushSettingsToDrive,
    pushPatchNoteToDrive,
    listMasterRevisions: directListMasterRevisions,
    mergeFromMasterRevision: directMergeFromRevision,
    bootstrapDriveSync
  };
})(window);
