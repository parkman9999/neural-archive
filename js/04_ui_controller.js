/**
 * NEURAL ARCHIVE v6.3.0 — Module 04: UI Controller, Multimodal Data Ingest Lab,
 * Sufficiency Engine UI, Auto-Neon Indicators & Patch Notes Handoff
 */
(function (root) {
  "use strict";

  const NeuralApp = (root.NeuralApp = root.NeuralApp || {});
  const $ = (id) => document.getElementById(id);

  // =========================================================================
  // 1. UI HELPERS
  // =========================================================================
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(root.__toastTimer);
    root.__toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }

  function copyText(str, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(str)
        .then(() => showToast(msg || "클립보드에 복사되었습니다."))
        .catch(() => fallbackCopy(str, msg));
    } else {
      fallbackCopy(str, msg);
    }
  }

  function fallbackCopy(str, msg) {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(msg || "클립보드에 복사되었습니다.");
    } catch {
      showToast("복사에 실패했습니다.");
    }
    ta.remove();
  }

  function openGenericModal(title, bodyHtml, footButtons) {
    $("genericModalTitle").textContent = title;
    $("genericModalBody").innerHTML = bodyHtml;
    const foot = $("genericModalFoot");
    foot.innerHTML = "";
    for (const b of footButtons || []) {
      const btn = document.createElement("button");
      btn.textContent = b.label;
      if (b.cls) btn.className = b.cls;
      btn.onclick = b.onClick;
      foot.appendChild(btn);
    }
    $("genericModalBg").classList.add("show");
  }

  function closeGenericModal() {
    $("genericModalBg").classList.remove("show");
  }

  const APP_VER = () => "v" + (NeuralApp.APP_VERSION || "6.3.0");
  const THEME_KEY = "neural_archive_theme_v5";

  function applyTheme(theme) {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    const btn = $("btnThemeToggle");
    if (btn) btn.textContent = t === "light" ? "🌙" : "☀️";
    NeuralApp.Storage.safeLS.setItem(THEME_KEY, t);
  }

  function closeMobileSidebar() {
    if ($("appSidebar")) $("appSidebar").classList.remove("open");
    if ($("sidebarBackdrop")) $("sidebarBackdrop").classList.remove("show");
  }

  function toggleMobileSidebar() {
    const sb = $("appSidebar");
    const bd = $("sidebarBackdrop");
    if (!sb || !bd) return;
    const isOpen = sb.classList.toggle("open");
    bd.classList.toggle("show", isOpen);
  }

  function appendLoadingBubble(id, text) {
    const stream = $("chatStream") || $("chatWrap");
    const wrap = $("chatWrap");
    const div = document.createElement("div");
    div.id = id;
    div.className = "msg ai";
    div.innerHTML = `<div class="msg-bubble"><span class="spinner"></span> &nbsp;${escapeHtml(text)}</div>`;
    stream.appendChild(div);
    wrap.scrollTop = wrap.scrollHeight;
  }

  function removeEl(id) {
    const el = $(id);
    if (el) el.remove();
  }

  function clearPendingImage() {
    NeuralApp.State.pendingImage = null;
    $("imgPreviewBar").classList.remove("show");
    $("imgFileInput").value = "";
    $("imgCaptionInput").value = "";
  }

  // =========================================================================
  // 2. TOPBAR, SIDEBAR, OVERALL PROGRESS, SUFFICIENCY METER & SYNC BADGE
  // =========================================================================
  let pendingRemoteVersion = null;
  let pendingRemoteNotes = "";
  let pagesDeploymentReady = false;
  let dismissedUpdateVersion = null;
  let lastUpdateCheckAt = 0;
  let updateCheckInFlight = false;
  let rapidPropagationTimer = null;
  let rapidPropagationRetries = 0;

  function compareSemver(a, b) {
    const pa = String(a || "0.0.0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "0.0.0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  }

  function getAppBaseDirUrl() {
    if (!root.location || !root.location.origin) return "./";
    let p = root.location.pathname || "/";
    p = p.replace(/\/index\.html$/i, "/");
    if (!p.endsWith("/")) p += "/";
    return root.location.origin + p;
  }

  function shouldSaveCloudBeforeUpdate() {
    if (!NeuralApp.State.hasUnsavedCloudChanges) return false;
    const cfg = NeuralApp.Storage.loadSettings();
    return Boolean(
      NeuralApp.Sync.hasDriveConfig(cfg) ||
      (NeuralApp.Sync.canUseOAuth(cfg) && cfg.oauthHintEmail)
    );
  }

  function getApplyUpdateBtnLabel() {
    return shouldSaveCloudBeforeUpdate()
      ? "🚀 클라우드 저장 후 업데이트"
      : "🚀 지금 즉시 업데이트";
  }

  function refreshUpdateUI(forceShowBanner) {
    const localVer = String(NeuralApp.APP_VERSION || "6.3.0").replace(/^v/i, "").trim();
    const verBtn = $("appVersionBtn");
    const banner = $("updateBanner");
    const bannerTxt = $("updateBannerText");
    const applyBtn = $("btnApplyAppUpdate");

    if (applyBtn && !applyBtn.disabled) {
      applyBtn.textContent = getApplyUpdateBtnLabel();
    }

    if (pendingRemoteVersion && compareSemver(pendingRemoteVersion, localVer) > 0) {
      if (verBtn) {
        verBtn.textContent = `🚀 v${pendingRemoteVersion}`;
        verBtn.className = "version-btn has-update";
        verBtn.title = `새 버전 v${pendingRemoteVersion} 적용 가능 (클릭하여 즉시 업데이트)`;
      }
      if (bannerTxt) {
        const notes = pendingRemoteNotes ? ` · ${pendingRemoteNotes}` : "";
        const propTag = pagesDeploymentReady ? "" : " (서버 반영 완료 즉시 전환)";
        bannerTxt.textContent = `새 버전 v${pendingRemoteVersion} 배포됨${notes} · 현재 v${localVer}${propTag}`;
      }
      if (banner && (forceShowBanner || dismissedUpdateVersion !== pendingRemoteVersion)) {
        banner.classList.add("show");
      }
    } else {
      if (verBtn) {
        verBtn.textContent = `v${localVer}`;
        verBtn.className = "version-btn";
        verBtn.title = "클릭하여 웹 앱 최신 버전 확인";
      }
      if (banner) banner.classList.remove("show");
    }
  }

  async function fetchVersionJsonSafe(url) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), 6500) : null;
    try {
      const res = await fetch(url, {
        method: "GET",
        cache: "no-store",
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (!json || typeof json.version !== "string") return null;
      return json;
    } catch {
      return null;
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function checkAppVersionUpdate(manual) {
    if (!NeuralApp.Sync.isOAuthSupportedOrigin()) {
      if (manual) showToast("자동 버전 확인은 GitHub Pages 웹 앱 접속 시 지원됩니다.");
      return;
    }
    const now = Date.now();
    if (!manual && (updateCheckInFlight || now - lastUpdateCheckAt < 5000)) return;
    lastUpdateCheckAt = now;
    updateCheckInFlight = true;

    const verBtn = $("appVersionBtn");
    if (manual && verBtn && !pendingRemoteVersion) {
      verBtn.textContent = "확인 중…";
    }

    try {
      const baseDir = getAppBaseDirUrl();
      const pagesUrl = `${baseDir}version.json?_=${now}`;
      const rawUrl = `https://raw.githubusercontent.com/parkman9999/neural-archive/main/version.json?_=${now}`;

      const [pagesData, rawData] = await Promise.all([
        fetchVersionJsonSafe(pagesUrl),
        fetchVersionJsonSafe(rawUrl)
      ]);

      const localVer = String(NeuralApp.APP_VERSION || "6.3.0").replace(/^v/i, "").trim();
      const pagesVer = pagesData ? String(pagesData.version || "").replace(/^v/i, "").trim() : "";
      const rawVer = rawData ? String(rawData.version || "").replace(/^v/i, "").trim() : "";

      if (!pagesData && !rawData) {
        refreshUpdateUI(false);
        if (manual) showToast("버전 정보를 불러오지 못했습니다. 잠시 후 다시 시도하세요.");
        return;
      }

      let bestData = pagesData || rawData;
      let bestVer = pagesVer || rawVer;
      if (rawData && rawVer && (!bestVer || compareSemver(rawVer, bestVer) > 0)) {
        bestData = rawData;
        bestVer = rawVer;
      }

      if (bestVer && compareSemver(bestVer, localVer) > 0) {
        pendingRemoteVersion = bestVer;
        pendingRemoteNotes = String(bestData.notes || "").trim();
        pagesDeploymentReady = Boolean(pagesVer && compareSemver(pagesVer, bestVer) >= 0);
        if (manual) dismissedUpdateVersion = null;
        refreshUpdateUI(Boolean(manual));

        if (!pagesDeploymentReady && rapidPropagationRetries < 10) {
          if (rapidPropagationTimer) clearTimeout(rapidPropagationTimer);
          rapidPropagationRetries++;
          rapidPropagationTimer = setTimeout(() => {
            lastUpdateCheckAt = 0;
            checkAppVersionUpdate(false);
          }, 6000);
        } else if (pagesDeploymentReady) {
          rapidPropagationRetries = 0;
        }

        if (manual) {
          showToast(`새 버전 v${bestVer}이 감지되었습니다. 상단 배너에서 바로 업데이트하세요.`);
        }
      } else {
        pendingRemoteVersion = null;
        pendingRemoteNotes = "";
        pagesDeploymentReady = true;
        refreshUpdateUI(false);
        if (manual) showToast(`현재 최신 버전 (v${localVer})을 사용 중입니다.`);
      }
    } catch (err) {
      refreshUpdateUI(false);
      if (manual) showToast(`버전 확인 오류: ${err.message}`);
    } finally {
      updateCheckInFlight = false;
    }
  }

  async function waitForPagesHtmlReady(baseDir, targetVer, btn) {
    const maxTries = 8;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      try {
        const res = await fetch(`${baseDir}index.html?_=${Date.now()}`, { cache: "reload" });
        if (res.ok) {
          const html = await res.text();
          if (html.includes(`v=${targetVer}`) || html.includes(`v${targetVer}`)) {
            return true;
          }
        }
      } catch {}
      if (btn) {
        btn.textContent = `⏳ 서버 배포 반영 대기 중 (${attempt}/${maxTries})...`;
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
    return false;
  }

  async function applyAppUpdateNow() {
    const targetVer = pendingRemoteVersion || String(Date.now());
    const btn = $("btnApplyAppUpdate");
    const needCloudSave = shouldSaveCloudBeforeUpdate();
    if (btn) {
      btn.disabled = true;
      btn.textContent = needCloudSave
        ? "⏳ 클라우드 저장 후 업데이트 준비 중..."
        : "⏳ 새 버전 불러오는 중...";
    }
    try {
      if (needCloudSave) {
        const pushRes = await NeuralApp.Sync.pushToDrive(null, { silent: true, fullSync: true, interactive: true });
        if (!pushRes.ok) {
          const proceed = confirm(
            `클라우드 자동 저장 중 오류가 발생했습니다 (${pushRes.error || "오류"}).\n로컬 브라우저 데이터는 그대로 유지됩니다. 새 버전으로 바로 전환할까요?`
          );
          if (!proceed) {
            if (btn) {
              btn.disabled = false;
              btn.textContent = getApplyUpdateBtnLabel();
            }
            return;
          }
        }
      }

      const baseDir = getAppBaseDirUrl();
      if (pendingRemoteVersion && /^\d+\.\d+\.\d+/.test(pendingRemoteVersion)) {
        await waitForPagesHtmlReady(baseDir, pendingRemoteVersion, btn);
      }

      if (root.caches && typeof root.caches.keys === "function") {
        try {
          const keys = await root.caches.keys();
          await Promise.all(keys.map((k) => root.caches.delete(k)));
        } catch {}
      }

      root.__naCleanExit = true;
      root.location.replace(`${baseDir}?v=${encodeURIComponent(targetVer)}&_=${Date.now()}`);
    } catch (err) {
      showToast(`업데이트 적용 중 오류: ${err.message}`);
      if (btn) {
        btn.disabled = false;
        btn.textContent = getApplyUpdateBtnLabel();
      }
    }
  }

  function updateGoogleAuthUI() {
    const cfg = NeuralApp.Storage.loadSettings();
    const isWebOAuth = NeuralApp.Sync.isOAuthSupportedOrigin();
    const signedIn = NeuralApp.Sync.isOAuthSignedIn();
    const user = NeuralApp.Sync.getOAuthUser();

    const topBtn = $("btnGoogleAuth");
    const setBtn = $("btnGoogleAuthSettings");
    const outBtn = $("btnGoogleLogoutSettings");
    const dataBtn = $("btnGoogleAuthDataModal");
    const strip = $("oauthStatusStrip");
    const fallbackEl = $("appsScriptFallbackDetails");

    if (!isWebOAuth) {
      if (topBtn) topBtn.style.display = "none";
      if (dataBtn) dataBtn.style.display = "none";
      if (outBtn) outBtn.style.display = "none";
      if (setBtn) {
        setBtn.textContent = "웹 앱 주소에서 사용 가능";
        setBtn.className = "ghost";
      }
      if (strip) {
        strip.textContent = "로컬 파일(file://) 실행 중 · GitHub Pages 웹 앱에서 접속하면 Google OAuth 1클릭 직접 연동 및 실시간 업데이트가 활성화됩니다.";
      }
      if (fallbackEl && !fallbackEl.dataset.userToggled) {
        fallbackEl.open = true;
      }
      return;
    }

    if (topBtn) topBtn.style.display = "inline-flex";
    if (dataBtn) dataBtn.style.display = "inline-flex";

    if (signedIn) {
      const shortName = user && user.email ? user.email.split("@")[0] : "Google 연결됨";
      if (topBtn) {
        topBtn.textContent = shortName;
        topBtn.className = "connected";
        topBtn.title = `Google Drive API v3 직접 연동 중 (${(user && user.email) || "인증됨"}) · 클릭하여 동기화 확인`;
      }
      if (setBtn) {
        setBtn.textContent = `계정 재연결 (${(user && user.email) || "연결됨"})`;
        setBtn.className = "success";
      }
      if (outBtn) outBtn.style.display = "inline-flex";
      if (dataBtn) {
        dataBtn.textContent = `Google 연결됨 (${shortName})`;
        dataBtn.className = "success";
      }
      if (strip) {
        strip.textContent = `Google Drive API v3 직접 연동 중 (${(user && user.email) || "인증 완료"}) · Apps Script 재배포 불필요`;
      }
    } else {
      const hintTxt = cfg.oauthHintEmail ? ` (이전 계정: ${cfg.oauthHintEmail})` : "";
      if (topBtn) {
        topBtn.textContent = "Google 로그인";
        topBtn.className = "needs-login";
        topBtn.title = `Google 계정으로 드라이브 직접 연결${hintTxt}`;
      }
      if (setBtn) {
        setBtn.textContent = "Google 계정 연결 및 동기화";
        setBtn.className = "primary";
      }
      if (outBtn) outBtn.style.display = "none";
      if (dataBtn) {
        dataBtn.textContent = "Google 계정 연결";
        dataBtn.className = "primary";
      }
      if (strip) {
        strip.textContent = `[Google 계정 연결 및 동기화]를 클릭하면 드라이브 데이터와 API 키가 즉시 복원됩니다${hintTxt}.`;
      }
    }
  }

  async function handleGoogleSignInFlow(reopenSettingsIfOpen) {
    if (!NeuralApp.Sync.isOAuthSupportedOrigin()) {
      showToast("Google OAuth 직접 연동은 GitHub Pages 웹 주소(https://parkman9999.github.io/neural-archive/)에서 동작합니다.");
      return false;
    }
    showToast("Google 계정 인증 창을 엽니다...");
    const auth = await NeuralApp.Sync.signInGoogle({ interactive: true });
    updateGoogleAuthUI();
    if (!auth.ok) {
      showToast(`Google 로그인 실패: ${auth.error || "팝업 허용 및 권한 승인을 확인하세요."}`);
      return false;
    }
    showToast(`Google 연결 완료 (${(auth.user && auth.user.email) || "계정 확인됨"}) · 드라이브 동기화 중...`);
    const syncRes = await NeuralApp.Sync.bootstrapDriveSync({ interactive: true });
    renderAll();
    updateGoogleAuthUI();
    if (reopenSettingsIfOpen && $("settingsModalBg").classList.contains("show")) {
      openSettingsModal();
    } else {
      refreshSyncInfoStrips();
    }
    if (syncRes.ok && syncRes.updated) {
      showToast(`드라이브 무손실 동기화 완료 (${syncRes.stats.restoredNodes}개 노드 · 설정 복원됨)`);
    } else if (syncRes.ok && syncRes.bootstrappedPush) {
      showToast("드라이브 최초 스냅샷 자동 업로드 완료");
    } else if (syncRes.ok) {
      showToast("Google Drive 연결 및 최신 상태 확인 완료");
    } else if (syncRes.error) {
      showToast(`연결은 완료되었으나 동기화 오류 발생: ${syncRes.error}`);
    }
    return true;
  }

  function updateSyncBadgeUI(status, text) {
    const badge = $("syncBadge");
    const txt = $("syncBadgeText");
    if (badge && txt) {
      badge.className = `sync-badge ${status || "offline"}`;
      txt.textContent = text || "오프라인";
    }
    refreshUpdateUI(false);
    refreshSyncInfoStrips();
  }

  function refreshSyncInfoStrips() {
    updateGoogleAuthUI();
    const info = NeuralApp.Storage.getLastSyncInfo();
    const cfg = NeuralApp.Storage.loadSettings();
    const mode = NeuralApp.Sync.getActiveSyncMode(cfg);
    let msg = NeuralApp.Sync.canUseOAuth(cfg)
      ? "Google 미로그인 상태 · 상단 [Google 로그인]을 클릭해 드라이브에 연결하세요."
      : "구글 드라이브 미연결 (설정에서 Google 로그인 또는 Apps Script URL 입력)";
    if (mode !== "none") {
      const modeTag = mode === "oauth" ? "[Direct Drive OAuth v3]" : "[Apps Script 폴백]";
      if (info) {
        const t = info.at ? new Date(info.at).toLocaleString("ko-KR") : "";
        msg = `${modeTag} 마지막 ${info.direction === "pull" ? "불러오기(Pull)" : "저장(Push)"}: ${t} · ${info.detail}`;
      } else {
        msg = `${modeTag} 구글 드라이브 연결됨 (아직 동기화 이력 없음)`;
      }
      if (mode === "apps_script" && NeuralApp.State.legacyAppsScriptDetected) {
        msg += " · 구버전 Apps Script 감지됨 (아래 폴백 코드 1회 재배포 권장)";
      }
    }
    if ($("dataSyncMeta")) $("dataSyncMeta").textContent = msg;
    if ($("settingsSyncInfo")) $("settingsSyncInfo").textContent = msg;
  }

  function updateModeBadge() {
    const cfg = NeuralApp.Storage.loadSettings();
    const el = $("modeBadge");
    const mTag = $("activeModelTag");
    const model = NeuralApp.LLM.getEffectiveModel(cfg, "primary");
    const hasNeon = Boolean(NeuralApp.LLM.findNeonModelInAccount(cfg));
    if (cfg.apiKey.trim() && model) {
      el.textContent = cfg.autoEscalateNeon && hasNeon ? "Hydrogen + Neon" : "API 활성";
      el.className = "engine-status green";
      mTag.textContent = model;
      mTag.title = model;
    } else if (cfg.apiKey.trim()) {
      el.textContent = "모델 선택 필요";
      el.className = "engine-status red";
      mTag.textContent = "";
    } else {
      el.textContent = "브릿지 모드";
      el.className = "engine-status yellow";
      mTag.textContent = "";
    }
  }

  function renderSidebar() {
    const wrap = $("moduleList");
    const frag = document.createDocumentFragment();
    let completedCount = 0;
    let totalProgressSum = 0;
    let grandTotalNodes = 0;

    for (const tier of NeuralApp.TIERS) {
      const lbl = document.createElement("div");
      lbl.className = "tier-label";
      lbl.textContent = String(tier.label || "").replace(/^TIER\s*\d+\s*[—·-]\s*/i, "");
      frag.appendChild(lbl);

      for (const mod of NeuralApp.MODULES.filter((m) => m.tier === tier.key)) {
        const st = NeuralApp.State.stateMap[mod.id];
        const suff = NeuralApp.Schema.evaluateModuleSufficiency(st);
        const pct = suff.ready ? 100 : st.progress;
        if (suff.ready) completedCount++;
        totalProgressSum += pct;
        grandTotalNodes += suff.totalNodes;

        const div = document.createElement("div");
        div.className = `module-item ${mod.id === NeuralApp.State.activeModuleId ? "active" : ""}`;
        div.innerHTML = `
          <div class="module-head">
            <span class="module-code">${mod.id}</span>
            <span class="module-name">${escapeHtml(mod.title)}</span>
            <span class="module-pct">${suff.ready ? suff.growthLabel : pct + "%"}</span>
          </div>
          <div class="mini-bar"><div class="mini-fill" style="width:${pct}%;${suff.ready ? "background:var(--green);" : ""}"></div></div>
          <div class="module-meta">
            <span>노드 ${suff.totalNodes} · L3 ${suff.l3Count}</span>
            <button type="button" class="module-blind-btn ${suff.blindLeft > 0 ? "has-blinds" : ""}" data-open-blinds="${mod.id}" title="이 모듈의 사각지대 목록 열기 및 집중 답변">사각 ${suff.blindLeft}</button>
          </div>
        `;
        div.onclick = (e) => {
          const blindTrigger = e.target.closest("[data-open-blinds]");
          VoiceController.stopSpeaking(VoiceController.isActive());
          editingUserMsgIdx = -1;
          NeuralApp.State.activeModuleId = mod.id;
          closeMobileSidebar();
          if (blindTrigger) {
            if (NeuralApp.State.activeView !== "interview") switchView("interview");
            blindSpotBarOpen = true;
            renderAll();
            if (suff.blindLeft === 0) {
              showToast(`[${mod.id}] 현재 남은 미탐색 사각지대가 없습니다.`);
            }
            return;
          }
          renderAll();
        };
        frag.appendChild(div);
      }
    }

    wrap.innerHTML = "";
    wrap.appendChild(frag);

    const avgPct = Math.round(totalProgressSum / NeuralApp.MODULES.length);
    if ($("overallProgressText")) {
      $("overallProgressText").textContent = `${completedCount}/13 기초선 · ${grandTotalNodes}노드`;
    }
    if ($("overallProgressFill")) {
      $("overallProgressFill").style.width = `${avgPct}%`;
    }
  }

  function renderTopbar() {
    const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
    $("activeModCode").textContent = mod.id;
    $("activeModTitle").textContent = mod.title;
    $("activeModDesc").textContent = mod.desc;
    if ($("bridgeModLabel")) $("bridgeModLabel").textContent = `${mod.id} · ${mod.title}`;
  }

  function renderContextMeter() {
    const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
    const st = NeuralApp.State.stateMap[mod.id];
    const suff = NeuralApp.Schema.evaluateModuleSufficiency(st);
    const estTok = NeuralApp.Schema.estimateTokens(st);
    const fill = $("meterFill");
    const status = $("meterStatus");
    const banner = $("sufficiencyBanner");

    const pct = suff.ready ? 100 : st.progress;
    fill.style.width = `${pct}%`;
    $("meterTurns").textContent = `~${estTok.toLocaleString()}tok · 노드 ${suff.totalNodes}`;

    if (suff.ready) {
      fill.style.background = "var(--green)";
      status.className = "meter-status-text";
      status.style.color = "var(--green)";
      status.textContent = suff.growthLabel;
      $("sufficiencyBannerText").textContent = `[${mod.id}] 기초선 달성 완료 (${suff.growthLabel} · 노드 ${suff.totalNodes}개 · L3 ${suff.l3Count}개) · 다음 모듈로 이동하거나 현재 모듈을 계속 심화할 수 있습니다.`;
      banner.classList.add("show");
    } else {
      banner.classList.remove("show");
      fill.style.background = pct >= 60 ? "var(--teal)" : "var(--accent)";
      status.className = "meter-status-text";
      status.style.color = "";
      status.textContent = `기초 ${pct}% (${suff.totalNodes}/12)`;
    }
  }

  function renderChat() {
    const wrap = $("chatWrap");
    const stream = $("chatStream") || wrap;
    const st = NeuralApp.State.stateMap[NeuralApp.State.activeModuleId];
    const frag = document.createDocumentFragment();
    const verLabel = APP_VER();

    let lastUserIdx = -1;
    for (let i = st.ui_messages.length - 1; i >= 0; i--) {
      if (st.ui_messages[i].role === "user") {
        lastUserIdx = i;
        break;
      }
    }
    const canEditLast = lastUserIdx !== -1 && lastTurnUndo.has(st.id) && !NeuralApp.State.isBusy;

    for (let idx = 0; idx < st.ui_messages.length; idx++) {
      const m = st.ui_messages[idx];
      if (m.role === "divider") {
        const d = document.createElement("div");
        d.className = "session-divider";
        d.textContent = m.text;
        frag.appendChild(d);
        continue;
      }
      const row = document.createElement("div");
      row.className = `msg ${m.role}`;
      if (m.role === "ai") {
        const metaParts = [];
        if (m.qType) metaParts.push(escapeHtml(m.qType));
        if (m.depthLvl) metaParts.push(`심도 ${escapeHtml(m.depthLvl)}`);
        if (m.neonEscalated) metaParts.push("Auto-Neon 승격");
        row.innerHTML = `
          <div class="msg-meta">
            <span>Neural Interrogator ${escapeHtml(verLabel)}</span>
            <span>
              ${escapeHtml(m.ts || "")}
              <button class="msg-speak-btn" data-speak-idx="${idx}" title="이 질문을 Gemini 음성으로 듣기">듣기</button>
            </span>
          </div>
          <div class="msg-bubble">
            ${metaParts.length ? `<div class="ai-meta-line">${metaParts.join(" · ")}</div>` : ""}
            ${m.deflectNote ? `<div class="deflect-box">방어·회피 감지: ${escapeHtml(m.deflectNote)}</div>` : ""}
            ${m.observation ? `<div class="obs-box">${escapeHtml(m.observation)}</div>` : ""}
            <div class="msg-body-text">${escapeHtml(m.text)}</div>
          </div>
          ${m.archivePill ? `<div class="archive-pill">✓ ${escapeHtml(m.archivePill)}</div>` : ""}
        `;
      } else {
        const isEditable = canEditLast && idx === lastUserIdx;
        const isEditing = isEditable && editingUserMsgIdx === idx;
        const rawEditVal = isEditing
          ? String((lastTurnUndo.get(st.id) && lastTurnUndo.get(st.id).originalText) || m.text || "").replace(/^🎙️\s*/, "")
          : "";
        row.innerHTML = `
          <div class="msg-meta">
            <span>나</span>
            <span>
              ${escapeHtml(m.ts || "")}
              ${isEditable && !isEditing ? `<button class="msg-edit-btn" data-edit-idx="${idx}" title="방금 보낸 답변 수정 (아카이브 롤백 후 재분석)">수정</button>` : ""}
            </span>
          </div>
          <div class="msg-bubble">
            ${
              isEditing
                ? `<div class="inline-edit-wrap">
                    <textarea id="inlineEditTextarea" class="inline-edit-box">${escapeHtml(rawEditVal)}</textarea>
                    <div class="inline-edit-actions">
                      <button class="xs-btn" data-edit-act="cancel">취소</button>
                      <button class="xs-btn primary" data-edit-act="save">저장 및 재전송</button>
                    </div>
                  </div>`
                : `<div class="msg-body-text">${escapeHtml(m.text)}</div>`
            }
            ${m.imgDataUrl ? `<img class="msg-img" src="${m.imgDataUrl}" alt="첨부 이미지" />` : ""}
          </div>
        `;
      }
      frag.appendChild(row);
    }

    stream.innerHTML = "";
    stream.appendChild(frag);
    if (editingUserMsgIdx !== -1 && $("inlineEditTextarea")) {
      const box = $("inlineEditTextarea");
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    } else {
      wrap.scrollTop = wrap.scrollHeight;
    }
  }

  // =========================================================================
  // 3. ARCHIVE VAULT RENDERER (EDITORIAL LEDGER · EDIT & DELETE)
  // =========================================================================
  function renderVault() {
    const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
    const st = NeuralApp.State.stateMap[mod.id];
    const suff = NeuralApp.Schema.evaluateModuleSufficiency(st);
    $("vaultHeaderTitle").textContent = `${mod.id} · ${mod.title}`;
    $("vaultStats").textContent = `${suff.growthLabel} · 총 ${suff.totalNodes}개 노드 (기초선 ${suff.ready ? "100%" : st.progress + "%"}) · 사각지대 ${suff.blindLeft}개`;

    const grid = $("vaultGrid");
    grid.innerHTML = "";

    const makeItemRow = (field, idx, innerHtml, extraCls) => `
      <div class="list-item ${extraCls || ""}">
        <div class="list-item-content">${innerHtml}</div>
        <div class="list-item-actions">
          <button class="xs-btn" data-vault-act="edit" data-field="${field}" data-idx="${idx}">수정</button>
          <button class="xs-btn danger" data-vault-act="del" data-field="${field}" data-idx="${idx}">삭제</button>
        </div>
      </div>
    `;

    const sections = [
      {
        title: `고유 팩트 원형 (${st.raw_facts.length})`,
        items: st.raw_facts.map((x, i) => makeItemRow("raw_facts", i, escapeHtml(x)))
      },
      {
        title: `상태별 If-Then 행동 알고리즘 (${st.if_then_rules.length})`,
        items: st.if_then_rules.map((r, i) =>
          makeItemRow(
            "if_then_rules",
            i,
            `<span class="meta-kicker">IF · ${escapeHtml(r.state || "일반")}</span>${escapeHtml(r.condition)}<div class="sub">→ <strong>THEN</strong> ${escapeHtml(r.action)}</div>`
          )
        )
      },
      {
        title: `트라우마·공포·신체 후유증 (${st.trauma_somatic.length})`,
        items: st.trauma_somatic.map((t, i) =>
          makeItemRow(
            "trauma_somatic",
            i,
            `<strong>${escapeHtml(t.event)}</strong><div class="sub">반응: ${escapeHtml(t.somatic_or_emotion)}<br/>지속 영향: ${escapeHtml(t.lasting_effect)}</div>`
          )
        )
      },
      {
        title: `익명 인연 및 흔적 (${st.phantom_entities.length})`,
        items: st.phantom_entities.map((p, i) =>
          makeItemRow(
            "phantom_entities",
            i,
            `<strong>${escapeHtml(p.handle)}</strong> · ${escapeHtml(p.era)}<div class="sub">단서: ${escapeHtml(p.clues)}<br/>흔적: ${escapeHtml(p.imprint)}</div>`
          )
        )
      },
      {
        title: `가면·지식경계·권력·실행 규칙 (${st.epistemic_masks.length})`,
        items: st.epistemic_masks.map((e, i) =>
          makeItemRow(
            "epistemic_masks",
            i,
            `<span class="meta-kicker">${escapeHtml(e.category)}</span><strong>${escapeHtml(e.target)}</strong><div class="sub">${escapeHtml(e.rule)}</div>`
          )
        )
      },
      {
        title: `인과관계 및 형성 기원 (${st.causal_chains.length})`,
        items: st.causal_chains.map((c, i) =>
          makeItemRow(
            "causal_chains",
            i,
            `<strong>${escapeHtml(c.phenomenon)}</strong><div class="sub">기원: ${escapeHtml(c.origin)}</div>`
          )
        )
      },
      {
        title: `교차 모순 (${st.contradictions.length}) 및 회피 신호 (${st.avoidance_signals.length})`,
        items: [
          ...st.contradictions.map((x, i) => makeItemRow("contradictions", i, `<span class="meta-kicker" style="color:var(--red);">모순</span>${escapeHtml(x)}`, "border-red")),
          ...st.avoidance_signals.map((a, i) => makeItemRow("avoidance_signals", i, `<span class="meta-kicker" style="color:var(--yellow);">회피</span>${escapeHtml(a)}`, "border-yellow"))
        ]
      },
      {
        title: `언어·음성 지문 (${st.linguistic_markers.length}) 및 시각 자산 (${st.visual_assets.length})`,
        items: [
          ...st.linguistic_markers.map((x, i) => makeItemRow("linguistic_markers", i, escapeHtml(x))),
          ...st.visual_assets.map((v, i) =>
            makeItemRow(
              "visual_assets",
              i,
              `<span class="meta-kicker">${escapeHtml(v.bodyPart || "이미지")}</span>${escapeHtml(v.filename)}<div class="sub">${escapeHtml(v.date)} · ${escapeHtml(v.caption)}</div>`
            )
          )
        ]
      },
      {
        title: `미탐색 사각지대 (${st.blind_spots.length}) 및 맥락 요약 (${st.session_summaries.length})`,
        items: [
          ...st.blind_spots.map((b, i) => makeItemRow("blind_spots", i, `<span class="meta-kicker">사각지대</span>${escapeHtml(b)}`)),
          ...st.session_summaries.map((s, i) => makeItemRow("session_summaries", i, escapeHtml(s), "border-yellow"))
        ]
      }
    ];

    for (const sec of sections) {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML =
        `<h3>${sec.title}</h3>` +
        (sec.items.length ? sec.items.join("") : `<div class="empty-note">아직 축적된 데이터가 없습니다.</div>`);
      grid.appendChild(card);
    }

    grid.onclick = async (e) => {
      const btn = e.target.closest("button[data-vault-act]");
      if (!btn) return;
      const act = btn.dataset.vaultAct;
      const field = btn.dataset.field;
      const idx = parseInt(btn.dataset.idx, 10);
      if (!Array.isArray(st[field]) || Number.isNaN(idx) || idx < 0 || idx >= st[field].length) return;

      if (act === "del") {
        if (!confirm("이 아카이브 항목을 삭제하시겠습니까?")) return;
        st[field].splice(idx, 1);
        NeuralApp.State.localDeletedModules.add(st.id);
        await NeuralApp.Storage.saveModule(st);
        renderAll();
        showToast("항목이 삭제되었습니다. (드라이브 반영은 [클라우드 저장] 클릭)");
      } else if (act === "edit") {
        openVaultItemEditor(mod, st, field, idx);
      }
    };
  }

  function openVaultItemEditor(mod, st, field, idx) {
    const item = st[field][idx];
    const isStringField = typeof item === "string";

    let bodyHtml = "";
    if (isStringField) {
      bodyHtml = `<div class="form-group"><label>항목 내용 수정 (${escapeHtml(field)})</label><textarea id="vaultEditStr" rows="5">${escapeHtml(item)}</textarea></div>`;
    } else if (field === "if_then_rules") {
      bodyHtml = `
        <div class="form-group"><label>조건 (IF)</label><input type="text" id="ve_condition" value="${escapeHtml(item.condition)}" /></div>
        <div class="form-group"><label>내부 상태 변수 (STATE)</label><input type="text" id="ve_state" value="${escapeHtml(item.state || "일반")}" /></div>
        <div class="form-group"><label>행동/반응 (THEN)</label><textarea id="ve_action" rows="3">${escapeHtml(item.action)}</textarea></div>
      `;
    } else if (field === "trauma_somatic") {
      bodyHtml = `
        <div class="form-group"><label>사건</label><input type="text" id="ve_event" value="${escapeHtml(item.event)}" /></div>
        <div class="form-group"><label>신체·감정 반응</label><input type="text" id="ve_somatic" value="${escapeHtml(item.somatic_or_emotion)}" /></div>
        <div class="form-group"><label>영구 영향</label><textarea id="ve_effect" rows="3">${escapeHtml(item.lasting_effect)}</textarea></div>
      `;
    } else if (field === "phantom_entities") {
      bodyHtml = `
        <div class="form-group"><label>핸들</label><input type="text" id="ve_handle" value="${escapeHtml(item.handle)}" /></div>
        <div class="form-group"><label>시기 / 장소</label><input type="text" id="ve_era" value="${escapeHtml(item.era)}" /></div>
        <div class="form-group"><label>파편 / 단서</label><input type="text" id="ve_clues" value="${escapeHtml(item.clues)}" /></div>
        <div class="form-group"><label>현재 남은 흔적</label><textarea id="ve_imprint" rows="3">${escapeHtml(item.imprint)}</textarea></div>
      `;
    } else if (field === "epistemic_masks") {
      bodyHtml = `
        <div class="form-group"><label>카테고리</label><input type="text" id="ve_category" value="${escapeHtml(item.category)}" /></div>
        <div class="form-group"><label>대상</label><input type="text" id="ve_target" value="${escapeHtml(item.target)}" /></div>
        <div class="form-group"><label>작동 규칙</label><textarea id="ve_rule" rows="3">${escapeHtml(item.rule)}</textarea></div>
      `;
    } else if (field === "causal_chains") {
      bodyHtml = `
        <div class="form-group"><label>현상</label><input type="text" id="ve_phenom" value="${escapeHtml(item.phenomenon)}" /></div>
        <div class="form-group"><label>기원 / 원인</label><textarea id="ve_origin" rows="3">${escapeHtml(item.origin)}</textarea></div>
      `;
    } else if (field === "visual_assets") {
      bodyHtml = `
        <div class="form-group"><label>파일명</label><input type="text" id="ve_filename" value="${escapeHtml(item.filename)}" /></div>
        <div class="form-group"><label>날짜</label><input type="text" id="ve_date" value="${escapeHtml(item.date)}" /></div>
        <div class="form-group"><label>설명 / 캡션</label><textarea id="ve_caption" rows="3">${escapeHtml(item.caption)}</textarea></div>
      `;
    }

    openGenericModal(`아카이브 항목 수정 (${mod.id})`, bodyHtml, [
      { label: "취소", onClick: closeGenericModal },
      {
        label: "수정 저장",
        cls: "primary",
        onClick: async () => {
          if (isStringField) {
            const val = $("vaultEditStr").value.trim();
            if (!val) return showToast("내용을 입력하세요.");
            st[field][idx] = val;
          } else if (field === "if_then_rules") {
            st[field][idx] = { condition: $("ve_condition").value.trim(), state: $("ve_state").value.trim() || "일반", action: $("ve_action").value.trim() };
          } else if (field === "trauma_somatic") {
            st[field][idx] = { event: $("ve_event").value.trim(), somatic_or_emotion: $("ve_somatic").value.trim(), lasting_effect: $("ve_effect").value.trim() };
          } else if (field === "phantom_entities") {
            st[field][idx] = { handle: $("ve_handle").value.trim(), era: $("ve_era").value.trim(), clues: $("ve_clues").value.trim(), imprint: $("ve_imprint").value.trim() };
          } else if (field === "epistemic_masks") {
            st[field][idx] = { category: $("ve_category").value.trim(), target: $("ve_target").value.trim(), rule: $("ve_rule").value.trim() };
          } else if (field === "causal_chains") {
            st[field][idx] = { phenomenon: $("ve_phenom").value.trim(), origin: $("ve_origin").value.trim() };
          } else if (field === "visual_assets") {
            st[field][idx] = { ...item, filename: $("ve_filename").value.trim(), date: $("ve_date").value.trim(), caption: $("ve_caption").value.trim() };
          }

          await NeuralApp.Storage.saveModule(st);
          closeGenericModal();
          renderAll();
          showToast("아카이브 항목이 수정되었습니다.");
        }
      }
    ]);
  }

  let blindSpotBarOpen = false;
  const activeTargetBlindSpot = new Map(); // moduleId -> string

  function renderBlindSpotBar() {
    const bar = $("blindSpotBar");
    if (!bar) return;
    const modId = NeuralApp.State.activeModuleId;
    const st = NeuralApp.State.stateMap[modId];
    const blinds = Array.isArray(st && st.blind_spots) ? st.blind_spots.filter((x) => typeof x === "string" && x.trim()) : [];
    let target = activeTargetBlindSpot.get(modId) || "";
    if (target && !blinds.includes(target)) {
      activeTargetBlindSpot.delete(modId);
      target = "";
    }

    const shouldShow = blinds.length > 0 || Boolean(target);
    bar.classList.toggle("show", shouldShow);

    const inputEl = $("answerInput");
    if (inputEl) {
      inputEl.placeholder = target
        ? `집중 답변 타겟: "${target.slice(0, 60)}${target.length > 60 ? "…" : ""}"`
        : "질문에 대한 답변을 다듬지 말고 날것 그대로 입력하세요...";
    }
    if (!shouldShow) return;

    $("blindSpotBarCount").textContent = `미탐색 사각지대 ${blinds.length}개`;
    $("blindSpotActiveSummary").textContent = target
      ? "집중 타겟 선택됨 · 텍스트 또는 보이스로 바로 답변하세요"
      : "항목을 클릭해 해당 사각지대만 집중 답변할 수 있습니다.";

    const toggleBtn = $("btnToggleBlindSpotBar");
    if (toggleBtn) {
      toggleBtn.textContent = blindSpotBarOpen ? "접기" : `목록 보기 (${blinds.length})`;
    }

    const banner = $("blindSpotTargetBanner");
    if (banner) {
      banner.classList.toggle("show", Boolean(target));
      if ($("blindSpotTargetText")) $("blindSpotTargetText").textContent = target;
    }

    const listWrap = $("blindSpotListWrap");
    const listEl = $("blindSpotList");
    if (listWrap) listWrap.classList.toggle("open", blindSpotBarOpen);
    if (listEl) {
      listEl.innerHTML = blinds
        .map((b, i) => {
          const isSel = b === target;
          return `
            <div class="blindspot-item ${isSel ? "selected" : ""}" data-bs-idx="${i}">
              <span class="blindspot-item-text">${isSel ? "▸ " : ""}${escapeHtml(b)}</span>
              <button type="button" class="xs-btn" data-bs-resolve="${i}" title="이 사각지대를 해소 완료 처리">해소</button>
            </div>
          `;
        })
        .join("");
    }
  }

  function selectBlindSpot(modId, text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    activeTargetBlindSpot.set(modId, clean);
    blindSpotBarOpen = false;
    renderBlindSpotBar();
    showToast(`사각지대 집중 모드: "${clean.slice(0, 42)}${clean.length > 42 ? "…" : ""}"`);
    if (!VoiceController.isActive() && $("answerInput")) $("answerInput").focus();
  }

  function clearTargetBlindSpot(modId) {
    activeTargetBlindSpot.delete(modId);
    renderBlindSpotBar();
  }

  async function resolveBlindSpot(modId, text) {
    const st = NeuralApp.State.stateMap[modId];
    if (!st || !Array.isArray(st.blind_spots)) return;
    st.blind_spots = st.blind_spots.filter((x) => x !== text);
    if (activeTargetBlindSpot.get(modId) === text) {
      activeTargetBlindSpot.delete(modId);
    }
    st.updatedAt = new Date().toISOString().slice(0, 10);
    await NeuralApp.Storage.saveModule(st);
    renderAll();
    showToast("✓ 사각지대를 해소 완료 처리했습니다.");
  }

  function renderAll() {
    updateModeBadge();
    renderSidebar();
    renderTopbar();
    renderContextMeter();
    renderBlindSpotBar();
    renderChat();
    refreshUpdateUI(false);
    if (NeuralApp.State.activeView === "vault") renderVault();
    if (NeuralApp.State.activeView === "graph" && NeuralApp.GraphUI) NeuralApp.GraphUI.rebuildAndRender(false);
    if (NeuralApp.State.activeView === "corpus" && NeuralApp.State.activeIngestTab === "photos") {
      renderBodyPhotoGallery();
    }
  }

  function switchView(viewName) {
    if (viewName !== "interview" && VoiceController.isActive()) {
      VoiceController.stop();
      showToast("🎙️ 다른 탭으로 이동하여 핸즈프리 보이스 모드를 일시 종료했습니다.");
    }
    NeuralApp.State.activeView = viewName;
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === viewName));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    if (viewName === "vault") renderVault();
    if (viewName === "graph" && NeuralApp.GraphUI) NeuralApp.GraphUI.rebuildAndRender(true);
    if (viewName === "corpus" && NeuralApp.State.activeIngestTab === "photos") renderBodyPhotoGallery();
  }

  function switchIngestTab(tabName) {
    NeuralApp.State.activeIngestTab = tabName;
    document.querySelectorAll(".ingest-tab").forEach((b) => b.classList.toggle("active", b.dataset.ingest === tabName));
    document.querySelectorAll(".ingest-panel").forEach((p) => p.classList.toggle("active", p.id === `ingest-${tabName}`));
    if (tabName === "photos") renderBodyPhotoGallery();
  }

  function jumpToAutopilotNextModule() {
    const sorted = [...NeuralApp.MODULES].sort((a, b) => {
      const sa = NeuralApp.State.stateMap[a.id];
      const sb = NeuralApp.State.stateMap[b.id];
      const suA = NeuralApp.Schema.evaluateModuleSufficiency(sa);
      const suB = NeuralApp.Schema.evaluateModuleSufficiency(sb);
      if (suA.ready !== suB.ready) return suA.ready ? 1 : -1;
      if (sa.progress !== sb.progress) return sa.progress - sb.progress;
      return suA.totalNodes - suB.totalNodes;
    });
    const pick = sorted.find((m) => m.id !== NeuralApp.State.activeModuleId) || sorted[0];
    VoiceController.stopSpeaking(VoiceController.isActive());
    NeuralApp.State.activeModuleId = pick.id;
    switchView("interview");
    renderAll();
    showToast(`⚡ 다음 추천 모듈: ${pick.id} (${pick.title} · 충족 ${NeuralApp.State.stateMap[pick.id].progress}%)`);
  }

  // =========================================================================
  // 3.5 HANDS-FREE SMART VOICE CONTROLLER (ADAPTIVE VAD + GEMINI NATIVE TTS)
  // =========================================================================
  const VoiceController = (() => {
    const TARGET_RATE = 16000;
    const PRE_ROLL_FRAMES = 6; // ~0.5s~0.7s pre-roll so first syllable is never clipped
    const MIN_SPEECH_MS = 450;
    const MAX_UTTERANCE_MS = 90000;
    const MAX_TTS_CACHE = 20;

    let active = false;
    let phase = "idle"; // idle | listening | speaking_user | processing | speaking_ai
    let mediaStream = null;
    let audioCtx = null;
    let sourceNode = null;
    let processorNode = null;
    let zeroGainNode = null;

    let preRollChunks = [];
    let speechChunks = [];
    let speechStartAt = 0;
    let lastVoiceAt = 0;
    let ambientRms = 0.008;
    let listenStartedAt = 0;
    let cooldownUntil = 0;

    let currentAudio = null;
    let currentTtsAbort = null;
    let speakingBubbleBtn = null;
    const ttsCache = new Map(); // key -> objectUrl

    function downsampleTo16k(float32, inputRate) {
      if (!inputRate || inputRate === TARGET_RATE) {
        const out = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
          const s = Math.max(-1, Math.min(1, float32[i]));
          out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        return out;
      }
      const ratio = inputRate / TARGET_RATE;
      const newLen = Math.max(1, Math.floor(float32.length / ratio));
      const out = new Int16Array(newLen);
      for (let i = 0; i < newLen; i++) {
        const idx = i * ratio;
        const i0 = Math.floor(idx);
        const i1 = Math.min(i0 + 1, float32.length - 1);
        const frac = idx - i0;
        const sample = float32[i0] + (float32[i1] - float32[i0]) * frac;
        const s = Math.max(-1, Math.min(1, sample));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    }

    function encodePcmChunksToWavBase64(chunks, sampleRate) {
      let totalSamples = 0;
      for (const c of chunks) totalSamples += c.length;
      const dataSize = totalSamples * 2;
      const buffer = new ArrayBuffer(44 + dataSize);
      const view = new DataView(buffer);
      const writeStr = (off, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
      };
      writeStr(0, "RIFF");
      view.setUint32(4, 36 + dataSize, true);
      writeStr(8, "WAVE");
      writeStr(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, "data");
      view.setUint32(40, dataSize, true);

      let offset = 44;
      for (const c of chunks) {
        for (let i = 0; i < c.length; i++, offset += 2) {
          view.setInt16(offset, c[i], true);
        }
      }

      const bytes = new Uint8Array(buffer);
      const parts = [];
      const CHUNK = 8192;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
      }
      return {
        base64: root.btoa(parts.join("")),
        durationSec: totalSamples / sampleRate
      };
    }

    function updateMeter(level01) {
      const wrap = $("voiceMeterBars");
      if (!wrap) return;
      const bars = wrap.children;
      const weights = [0.55, 0.85, 1.0, 0.8, 0.5];
      for (let i = 0; i < bars.length; i++) {
        const h = Math.round(4 + Math.min(1, level01 * weights[i]) * 12);
        bars[i].style.height = h + "px";
      }
    }

    function setPhase(nextPhase, customText) {
      phase = nextPhase;
      const bar = $("voiceStatusBar");
      const btnMode = $("btnVoiceMode");
      const statusEl = $("voiceStatusText");
      const btnRetry = $("btnVoiceRetry");
      const btnSendNow = $("btnVoiceSendNow");
      const btnAbort = $("btnVoiceAbort");
      const btnStopSpeak = $("btnVoiceStopSpeak");
      const btnReadLast = $("btnVoiceReadLast");

      if (btnMode) {
        btnMode.classList.toggle("active", active);
        btnMode.textContent = active ? "🎙️ 보이스 ON" : "🎙️ 보이스";
      }
      if (!bar) return;

      bar.classList.toggle("show", active);
      bar.classList.remove("state-listening", "state-speaking-user", "state-processing", "state-speaking-ai");

      if (!active) {
        updateMeter(0);
        return;
      }

      const cfg = NeuralApp.Storage.loadSettings();
      const silSec = ((cfg.voiceSilenceMs || 1600) / 1000).toFixed(1);

      if (nextPhase === "listening") {
        bar.classList.add("state-listening");
        if (statusEl) statusEl.textContent = customText || `듣는 중… 편하게 말씀하세요 (말이 멈추고 ${silSec}초 뒤 자동 전송)`;
      } else if (nextPhase === "speaking_user") {
        bar.classList.add("state-speaking-user");
        if (statusEl) statusEl.textContent = customText || `말하는 중… (${silSec}초 침묵 시 자동 전송)`;
      } else if (nextPhase === "processing") {
        bar.classList.add("state-processing");
        if (statusEl) statusEl.textContent = customText || "Gemini가 음성을 청취하고 아카이브를 추출하는 중…";
        updateMeter(0.15);
      } else if (nextPhase === "speaking_ai") {
        bar.classList.add("state-speaking-ai");
        if (statusEl) statusEl.textContent = customText || "Gemini가 질문을 읽어주는 중… (Space로 건너뛰기)";
      }

      if (btnRetry) btnRetry.style.display = nextPhase === "speaking_user" ? "inline-flex" : "none";
      if (btnSendNow) btnSendNow.style.display = nextPhase === "speaking_user" ? "inline-flex" : "none";
      if (btnAbort) btnAbort.style.display = nextPhase === "processing" ? "inline-flex" : "none";
      if (btnStopSpeak) btnStopSpeak.style.display = nextPhase === "speaking_ai" ? "inline-flex" : "none";
      if (btnReadLast) btnReadLast.style.display = nextPhase === "listening" ? "inline-flex" : "none";
    }

    function clearBubbleBtnState() {
      if (speakingBubbleBtn) {
        speakingBubbleBtn.classList.remove("playing");
        speakingBubbleBtn.textContent = "🔊 듣기";
        speakingBubbleBtn = null;
      }
    }

    function stopSpeaking(resumeIfActive) {
      if (currentTtsAbort) {
        try { currentTtsAbort.abort(); } catch {}
        currentTtsAbort = null;
      }
      if (currentAudio) {
        try {
          currentAudio.onended = null;
          currentAudio.onerror = null;
          currentAudio.pause();
          currentAudio.currentTime = 0;
        } catch {}
        currentAudio = null;
      }
      if (root.speechSynthesis) {
        try { root.speechSynthesis.cancel(); } catch {}
      }
      clearBubbleBtnState();
      if (active && resumeIfActive) {
        resumeListening();
      }
    }

    function resumeListening() {
      if (!active) return;
      preRollChunks = [];
      speechChunks = [];
      speechStartAt = 0;
      lastVoiceAt = 0;
      listenStartedAt = Date.now();
      cooldownUntil = Date.now() + 350;
      setPhase("listening");
    }

    function flushSpeech() {
      if (!active || phase !== "speaking_user") return;
      const chunks = speechChunks;
      const elapsedMs = Date.now() - speechStartAt;
      speechChunks = [];
      preRollChunks = [];
      speechStartAt = 0;
      lastVoiceAt = 0;

      if (!chunks.length || elapsedMs < MIN_SPEECH_MS) {
        resumeListening();
        return;
      }

      setPhase("processing");
      const wav = encodePcmChunksToWavBase64(chunks, TARGET_RATE);
      handleSend({
        base64: wav.base64,
        mimeType: "audio/wav",
        durationSec: wav.durationSec
      });
    }

    function onAudioProcess(e) {
      if (!active) return;
      const now = Date.now();
      if (phase !== "listening" && phase !== "speaking_user") return;
      if (now < cooldownUntil) return;

      const input = e.inputBuffer.getChannelData(0);
      let sumSq = 0;
      for (let i = 0; i < input.length; i++) sumSq += input[i] * input[i];
      const rms = Math.sqrt(sumSq / input.length);
      updateMeter(Math.min(1, rms * 14));

      const pcm16 = downsampleTo16k(input, audioCtx ? audioCtx.sampleRate : 48000);
      const cfg = NeuralApp.Storage.loadSettings();
      const silenceLimitMs = cfg.voiceSilenceMs || 1600;

      if (phase === "listening") {
        // Slowly adapt ambient noise floor while user is quiet
        const alpha = now - listenStartedAt < 500 ? 0.25 : 0.04;
        ambientRms = ambientRms * (1 - alpha) + Math.min(rms, 0.04) * alpha;
        const startThresh = Math.min(0.08, Math.max(0.016, ambientRms * 2.5));

        preRollChunks.push(pcm16);
        if (preRollChunks.length > PRE_ROLL_FRAMES) preRollChunks.shift();

        if (rms >= startThresh) {
          speechChunks = preRollChunks.slice();
          preRollChunks = [];
          speechStartAt = now;
          lastVoiceAt = now;
          setPhase("speaking_user");
        }
      } else if (phase === "speaking_user") {
        speechChunks.push(pcm16);
        const stopThresh = Math.min(0.06, Math.max(0.012, ambientRms * 1.8));
        if (rms >= stopThresh) {
          lastVoiceAt = now;
        }
        const spokenSec = ((now - speechStartAt) / 1000).toFixed(1);
        const statusEl = $("voiceStatusText");
        if (statusEl) {
          statusEl.textContent = `말하는 중 (${spokenSec}초)… 말이 멈추면 자동 전송됩니다`;
        }
        if (now - lastVoiceAt >= silenceLimitMs || now - speechStartAt >= MAX_UTTERANCE_MS) {
          flushSpeech();
        }
      }
    }

    async function start() {
      if (active) return true;
      const cfg = NeuralApp.Storage.loadSettings();
      if (!cfg.apiKey.trim() || cfg.provider !== "gemini") {
        showToast("🎙️ Gemini 보이스 모드는 [⚙️ 설정]에서 Google Gemini API 키를 입력해야 사용할 수 있습니다.");
        return false;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast("⚠️ 이 브라우저 환경에서는 마이크 접근 API가 비활성화되어 있습니다. Chrome/Edge에서 파일 권한을 허용하거나 로컬 서버로 실행해 주세요.");
        return false;
      }

      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        const AudioCtx = root.AudioContext || root.webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") await audioCtx.resume();

        sourceNode = audioCtx.createMediaStreamSource(mediaStream);
        processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
        zeroGainNode = audioCtx.createGain();
        zeroGainNode.gain.value = 0;

        processorNode.onaudioprocess = onAudioProcess;
        sourceNode.connect(processorNode);
        processorNode.connect(zeroGainNode);
        zeroGainNode.connect(audioCtx.destination);

        active = true;
        ambientRms = 0.008;
        resumeListening();
        showToast("🎙️ 핸즈프리 보이스 모드 ON — 이제 편하게 말씀하시면 자동으로 전송·응답합니다.");
        return true;
      } catch (err) {
        stop();
        const isPerm = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
        showToast(
          isPerm
            ? "🎙️ 마이크 권한이 거부되었습니다. 브라우저 주소창 좌측 권한 설정에서 마이크를 허용해 주세요. (file:// 실행 시 차단된다면 로컬 서버 실행 필요)"
            : `🎙️ 마이크 시작 실패: ${err && err.message ? err.message : err}`
        );
        return false;
      }
    }

    function stop() {
      active = false;
      stopSpeaking(false);
      if (processorNode) {
        try { processorNode.onaudioprocess = null; processorNode.disconnect(); } catch {}
        processorNode = null;
      }
      if (sourceNode) {
        try { sourceNode.disconnect(); } catch {}
        sourceNode = null;
      }
      if (zeroGainNode) {
        try { zeroGainNode.disconnect(); } catch {}
        zeroGainNode = null;
      }
      if (audioCtx) {
        try { audioCtx.close(); } catch {}
        audioCtx = null;
      }
      if (mediaStream) {
        try { mediaStream.getTracks().forEach((t) => t.stop()); } catch {}
        mediaStream = null;
      }
      preRollChunks = [];
      speechChunks = [];
      setPhase("idle");
    }

    function playBrowserTts(cleanText, speed, onDone) {
      if (!root.speechSynthesis) {
        if (onDone) onDone();
        return;
      }
      try {
        root.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(cleanText);
        utt.lang = "ko-KR";
        utt.rate = speed || 1.05;
        utt.onend = () => { if (onDone) onDone(); };
        utt.onerror = () => { if (onDone) onDone(); };
        root.speechSynthesis.speak(utt);
      } catch {
        if (onDone) onDone();
      }
    }

    async function speakText(rawText, opts) {
      const options = opts || {};
      const cfg = options.cfgOverride || NeuralApp.Storage.loadSettings();
      const clean = NeuralApp.LLM.cleanTextForSpeech(rawText);
      if (!clean) {
        if (options.onDone) options.onDone();
        return;
      }

      stopSpeaking(false);
      if (options.bubbleBtn) {
        speakingBubbleBtn = options.bubbleBtn;
        speakingBubbleBtn.classList.add("playing");
        speakingBubbleBtn.textContent = "⏹️ 중지";
      }
      if (active) setPhase("speaking_ai", "Gemini 음성 생성 중…");

      const finish = () => {
        clearBubbleBtnState();
        if (options.onDone) options.onDone();
      };

      const speed = Math.max(0.75, Math.min(1.5, Number(cfg.voiceSpeed) || 1.05));
      const useBrowser = cfg.voiceTtsModel === "browser" || !cfg.apiKey.trim() || cfg.provider !== "gemini";
      if (useBrowser) {
        if (active) setPhase("speaking_ai", "브라우저 음성으로 읽는 중… (Space로 건너뛰기)");
        playBrowserTts(clean, speed, finish);
        return;
      }

      const cacheKey = `${cfg.voiceTtsModel || "gemini-2.5-flash-preview-tts"}|${cfg.voiceName || "Kore"}|${clean}`;
      let audioUrl = ttsCache.get(cacheKey);

      if (!audioUrl) {
        currentTtsAbort = new AbortController();
        try {
          const res = await NeuralApp.LLM.synthesizeGeminiSpeech({
            cfg,
            text: clean,
            signal: currentTtsAbort.signal
          });
          currentTtsAbort = null;
          audioUrl = URL.createObjectURL(res.blob);
          ttsCache.set(cacheKey, audioUrl);
          if (ttsCache.size > MAX_TTS_CACHE) {
            const oldestKey = ttsCache.keys().next().value;
            const oldestUrl = ttsCache.get(oldestKey);
            ttsCache.delete(oldestKey);
            try { URL.revokeObjectURL(oldestUrl); } catch {}
          }
          renderTopbar();
        } catch (err) {
          currentTtsAbort = null;
          if (err && err.name === "AbortError") {
            clearBubbleBtnState();
            return;
          }
          NeuralApp.Logger.log("WARN", "TTS", `Gemini TTS 폴백 → 브라우저 TTS 사용: ${err.message}`);
          showToast(`🔊 Gemini TTS 오류로 브라우저 음성 폴백: ${err.message.slice(0, 80)}`);
          if (active) setPhase("speaking_ai", "폴백 음성으로 읽는 중…");
          playBrowserTts(clean, speed, finish);
          return;
        }
      }

      try {
        const audio = new Audio(audioUrl);
        audio.playbackRate = speed;
        currentAudio = audio;
        if (active) setPhase("speaking_ai", `Gemini(${cfg.voiceName || "Kore"})가 질문하는 중… (Space로 건너뛰기)`);

        audio.onended = () => {
          currentAudio = null;
          finish();
        };
        audio.onerror = () => {
          currentAudio = null;
          playBrowserTts(clean, speed, finish);
        };
        await audio.play();
      } catch (err) {
        currentAudio = null;
        NeuralApp.Logger.log("WARN", "TTS", `오디오 재생 실패 → 브라우저 TTS 폴백: ${err.message}`);
        playBrowserTts(clean, speed, finish);
      }
    }

    function speakAiReply(questionText, observationText) {
      const cfg = NeuralApp.Storage.loadSettings();
      const parts = [];
      if (cfg.voiceSpeakObservation && observationText) parts.push(observationText);
      if (questionText) parts.push(questionText);
      const combined = parts.join(" ");
      speakText(combined, {
        onDone: () => {
          if (active && NeuralApp.State.activeView === "interview") {
            resumeListening();
          }
        }
      });
    }

    function readLatestAiMessage() {
      const st = NeuralApp.State.stateMap[NeuralApp.State.activeModuleId];
      if (!st || !Array.isArray(st.ui_messages)) return;
      for (let i = st.ui_messages.length - 1; i >= 0; i--) {
        if (st.ui_messages[i].role === "ai") {
          speakAiReply(st.ui_messages[i].text, st.ui_messages[i].observation);
          return;
        }
      }
      showToast("읽을 AI 질문이 아직 없습니다.");
    }

    function discardSpeech() {
      if (!active) return;
      preRollChunks = [];
      speechChunks = [];
      speechStartAt = 0;
      lastVoiceAt = 0;
      resumeListening();
      showToast("↩️ 방금 말하던 음성을 비웠습니다. 처음부터 다시 말씀하세요.");
    }

    return {
      isActive: () => active,
      getPhase: () => phase,
      start,
      stop,
      toggle: () => (active ? (stop(), false) : start()),
      flushSpeech,
      discardSpeech,
      stopSpeaking,
      resumeListening,
      speakText,
      speakAiReply,
      readLatestAiMessage,
      setProcessing: (msg) => { if (active) setPhase("processing", msg); }
    };
  })();

  // =========================================================================
  // 4. INTERVIEW SEND, STOP GENERATION (ABORT) & LAST-TURN SNAPSHOT ROLLBACK
  // =========================================================================
  let currentRequestAbort = null;
  let editingUserMsgIdx = -1;
  const lastTurnUndo = new Map(); // moduleId -> { prevModuleState, prevCrossModules, originalText }

  function setSendButtonMode(stopping) {
    const btn = $("btnSend");
    if (!btn) return;
    btn.disabled = false;
    if (stopping) {
      btn.classList.remove("primary");
      btn.classList.add("danger", "stopping");
      btn.textContent = "⏹️ 중지";
      btn.title = "AI 생각 중지 후 방금 답변을 입력창으로 복원";
    } else {
      btn.classList.remove("danger", "stopping");
      btn.classList.add("primary");
      btn.textContent = "답변 전송";
      btn.title = "";
    }
  }

  function abortCurrentGeneration() {
    if (currentRequestAbort) {
      try { currentRequestAbort.abort(); } catch {}
    }
  }

  async function commitEditLastUserMessage(newText) {
    const trimmed = String(newText || "").trim();
    if (!trimmed) {
      showToast("수정할 답변 내용을 입력해 주세요.");
      return;
    }
    const modId = NeuralApp.State.activeModuleId;
    const snap = lastTurnUndo.get(modId);
    if (!snap) {
      editingUserMsgIdx = -1;
      renderChat();
      return;
    }

    VoiceController.stopSpeaking(false);

    // 1. Roll back current module state to exact pre-turn snapshot
    const restoredSt = JSON.parse(JSON.stringify(snap.prevModuleState));
    NeuralApp.State.stateMap[modId] = restoredSt;
    NeuralApp.State.localDeletedModules.add(modId);
    await NeuralApp.Storage.saveModule(restoredSt);

    // 2. Roll back any cross-module updates made during that turn
    const crossMap = snap.prevCrossModules || {};
    for (const cid of Object.keys(crossMap)) {
      const restoredCross = JSON.parse(JSON.stringify(crossMap[cid]));
      NeuralApp.State.stateMap[cid] = restoredCross;
      NeuralApp.State.localDeletedModules.add(cid);
      await NeuralApp.Storage.saveModule(restoredCross);
    }

    lastTurnUndo.delete(modId);
    if (snap.prevTargetBlind) activeTargetBlindSpot.set(modId, snap.prevTargetBlind);
    editingUserMsgIdx = -1;
    renderAll();
    showToast("↩️ 직전 턴 아카이브를 롤백하고 수정된 답변으로 재분석합니다.");
    await handleSend(null, trimmed);
  }

  async function handleSend(voicePayload, overrideText) {
    if (NeuralApp.State.isBusy) return;
    const isVoice = Boolean(voicePayload && typeof voicePayload === "object" && voicePayload.base64 && voicePayload.mimeType);
    const inputEl = $("answerInput");
    const text = isVoice ? "" : (typeof overrideText === "string" ? overrideText.trim() : inputEl.value.trim());
    const pendingImg = NeuralApp.State.pendingImage;
    if (!isVoice && !text && !pendingImg) return;

    const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
    const st = NeuralApp.State.stateMap[mod.id];
    const cfg = NeuralApp.Storage.loadSettings();
    const hasApi = Boolean(cfg.apiKey.trim() && NeuralApp.LLM.getEffectiveModel(cfg, "primary"));

    // Snapshot exact pre-turn module state for clean Abort rollback or Last-Turn Edit
    const prevModuleState = JSON.parse(JSON.stringify(st));
    const prevCrossModules = {};
    const focusedBlind = activeTargetBlindSpot.get(mod.id) || "";
    editingUserMsgIdx = -1;

    if (VoiceController.isActive()) {
      VoiceController.stopSpeaking(false);
      VoiceController.setProcessing();
    }

    NeuralApp.State.isBusy = true;
    setSendButtonMode(true);

    let imgMeta = null;
    if (pendingImg) {
      const caption = $("imgCaptionInput").value.trim() || "맥락 미기입";
      const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const ext = (pendingImg.filename.split(".").pop() || "jpg").toLowerCase();
      const stdName = `${ymd}_${mod.id}_${caption.slice(0, 12).replace(/[^\w가-힣]/g, "") || "asset"}.${ext}`;
      const imgId = `${mod.id}_${Date.now()}`;
      await NeuralApp.Storage.dbPut("images", {
        id: imgId,
        moduleId: mod.id,
        filename: stdName,
        dataUrl: pendingImg.dataUrl,
        caption,
        date: new Date().toISOString().slice(0, 10)
      });
      st.visual_assets.push({ id: imgId, filename: stdName, date: new Date().toISOString().slice(0, 10), caption });
      imgMeta = { ...pendingImg, stdName, caption };
      clearPendingImage();
    }

    const durLabel = isVoice ? `${Number(voicePayload.durationSec || 0).toFixed(1)}초` : "";
    const userDisplay = isVoice
      ? `🎙️ [음성 답변 · ${durLabel}] (Gemini 청취 및 전사 중…)`
      : text || `[이미지 첨부: ${imgMeta.stdName}] ${imgMeta.caption}`;

    const userMsgObj = {
      role: "user",
      session: st.sessionNumber,
      text: focusedBlind && !isVoice ? `🎯 [사각지대 답변] ${userDisplay}` : userDisplay,
      imgDataUrl: imgMeta ? imgMeta.dataUrl : null,
      ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
    };
    st.ui_messages.push(userMsgObj);
    if (!isVoice && typeof overrideText !== "string") inputEl.value = "";
    renderChat();

    if (hasApi) {
      const liveUserParts = isVoice
        ? [
            {
              text:
                `[음성 답변 입력 · ${durLabel}] 첨부된 사용자의 한국어 음성 녹음을 직접 듣고 (1) 발화 원문 그대로를 JSON의 user_transcript에 기록하고, (2) 말투·한숨·머뭇거림·감정 톤 등 비언어적 Tell이 감지되면 archive_patch.linguistic_markers에 추가하며, (3) 일반 텍스트 답변과 동일하게 9-Layer 아카이브 추출·타 모듈 자동 분기·다음 질문을 수행하라.` +
                (imgMeta ? `\n[첨부 이미지 파일명: ${imgMeta.stdName} / 설명: ${imgMeta.caption}]` : "")
            },
            { inlineData: { mimeType: voicePayload.mimeType, data: voicePayload.base64 } }
          ]
        : [
            { text: userDisplay + (imgMeta ? `\n[첨부 이미지 파일명: ${imgMeta.stdName} / 설명: ${imgMeta.caption}]` : "") }
          ];
      if (imgMeta) liveUserParts.push({ inlineData: { mimeType: imgMeta.mimeType, data: imgMeta.base64 } });

      // For text turns, push immediately; for voice turns, push text-only transcript after reply so audio binary is NEVER retained in history.
      if (!isVoice) {
        st.active_history.push({ role: "user", parts: liveUserParts });
      }

      const routeContext = { moduleId: mod.id, prevAnomaly: Boolean(st.lastTurnHadAnomaly), taskType: "interview" };
      const previewRoute = NeuralApp.LLM.resolveRoutedModel(cfg, "primary", routeContext);
      const loadingId = "loading_" + Date.now();
      const tierTag = previewRoute.escalated
        ? "⚡ [Auto-Neon 승격] "
        : previewRoute.routedTier === "eco-fast"
        ? "⚡ [Eco 절약] "
        : "";
      appendLoadingBubble(
        loadingId,
        isVoice
          ? `${tierTag}[${previewRoute.model}] 🎙️ 음성(${durLabel}) 직접 청취 → 전사 → 9-Layer 분해 중...`
          : `${tierTag}[${previewRoute.model}] 9-Layer 분해 → 연관 교차 감사 → 충족도 판정 중...`
      );

      currentRequestAbort = new AbortController();

      try {
        // Keep systemInstruction 100% static for Gemini Implicit Caching (up to 90% input discount);
        // inject dynamic archive state (and optional focused blind spot directive) only into a shallow copy of the latest turn.
        const baseStatePrefix = NeuralApp.Prompts.buildTurnStatePrefix(mod, st, NeuralApp.State.stateMap, cfg, isVoice ? "" : userDisplay);
        const statePrefix = focusedBlind
          ? `${baseStatePrefix}\n[TARGET_BLIND_SPOT]\n현재 사용자는 다음 사각지대에 집중 답변 중이다: "${focusedBlind}"\n- 이 사각지대를 중심으로 9-Layer 노드를 추출하라.\n- 답변이 L3(구체적 인과·신체반응·If-Then)에 충분히 도달했으면 archive_patch.blind_spots에서 이 항목을 제외하고 해소 처리하라.\n- 아직 L1/L2라면 이 사각지대를 1턴 더 깊게 파고드는 next_question을 제시하라.\n[/TARGET_BLIND_SPOT]`
          : baseStatePrefix;
        const callContents = isVoice
          ? [
              ...st.active_history,
              { role: "user", parts: [{ text: statePrefix }, ...liveUserParts] }
            ]
          : st.active_history.map((turn, idx) => {
              if (idx !== st.active_history.length - 1) return turn;
              return {
                role: turn.role,
                parts: [{ text: statePrefix }, ...(turn.parts || [])]
              };
            });

        const res = await NeuralApp.LLM.callFrontierLLM({
          cfg,
          role: "primary",
          systemText: NeuralApp.Prompts.buildStaticInterviewSystemPrompt(cfg),
          contents: callContents,
          expectJson: true,
          routeContext,
          signal: currentRequestAbort.signal
        });
        currentRequestAbort = null;

        removeEl(loadingId);

        let finalUserText = text || userDisplay;
        if (isVoice) {
          const transcript = typeof res.user_transcript === "string" && res.user_transcript.trim()
            ? res.user_transcript.trim()
            : `[음성 답변 · ${durLabel}]`;
          finalUserText = transcript;
          userMsgObj.text = focusedBlind ? `🎯 🎙️ ${transcript}` : `🎙️ ${transcript}`;
          st.active_history.push({ role: "user", parts: [{ text: transcript }] });
        }

        const callMeta = NeuralApp.LLM.getLastCallMeta();
        const { counts, sufficiency } = NeuralApp.Schema.mergePatchIntoState(
          st,
          res.archive_patch,
          res.depth_assessment?.progress_estimate,
          res.depth_assessment?.deflection_detected
        );
        st.turnInSession += 1;

        let crossSavedCount = 0;
        const crossModulesTouched = [];
        if (Array.isArray(res.cross_module_updates)) {
          for (const u of res.cross_module_updates) {
            if (!u || !u.module_id) continue;
            const rawMid = String(u.module_id).trim().toUpperCase();
            const mMatch = rawMid.match(/^M?(\d{1,2})\b/);
            const normMid = mMatch ? `M${mMatch[1].padStart(2, "0")}` : rawMid;
            if (!normMid || normMid === mod.id) continue;
            const targetSt = NeuralApp.State.stateMap[normMid];
            if (!targetSt) continue;
            const beforeCross = JSON.parse(JSON.stringify(targetSt));
            let added = 0;
            added += NeuralApp.Schema.dedupPush(targetSt.raw_facts, u.raw_facts);
            added += NeuralApp.Schema.dedupPush(targetSt.causal_chains, u.causal_chains, (c) => `${c.phenomenon}|${c.origin}`);
            added += NeuralApp.Schema.dedupPush(targetSt.if_then_rules, u.if_then_rules, (r) => `${r.condition}|${r.action}`);
            added += NeuralApp.Schema.dedupPush(targetSt.trauma_somatic, u.trauma_somatic, (t) => `${t.event}|${t.lasting_effect}`);
            added += NeuralApp.Schema.dedupPush(targetSt.phantom_entities, u.phantom_entities, (p) => `${p.handle}|${p.clues}`);
            added += NeuralApp.Schema.dedupPush(targetSt.epistemic_masks, u.epistemic_masks, (e) => `${e.category}|${e.target}|${e.rule}`);
            added += NeuralApp.Schema.dedupPush(targetSt.contradictions, u.contradictions);
            if (Array.isArray(u.blind_spots) && u.blind_spots.length) {
              const incomingBs = u.blind_spots.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim());
              if (incomingBs.length) {
                const seenBs = new Set(incomingBs);
                const existingBs = (targetSt.blind_spots || []).filter((x) => typeof x === "string" && x.trim() && !seenBs.has(x.trim()));
                targetSt.blind_spots = [...incomingBs, ...existingBs].slice(0, 8);
                added += incomingBs.length;
              }
            }
            if (added > 0) {
              if (!prevCrossModules[normMid]) prevCrossModules[normMid] = beforeCross;
              const targetSuff = NeuralApp.Schema.evaluateModuleSufficiency(targetSt);
              targetSt.progress = Math.max(targetSt.progress || 0, targetSuff.computedPct);
              targetSt.updatedAt = new Date().toISOString().slice(0, 10);
              await NeuralApp.Storage.saveModule(targetSt);
              crossSavedCount += added;
              if (!crossModulesTouched.includes(normMid)) crossModulesTouched.push(normMid);
            }
          }
          if (crossModulesTouched.length) {
            NeuralApp.Logger.log("INFO", "CROSS_ROUTE", `타 모듈 자동 분기 저장: ${crossModulesTouched.join(", ")} (+${crossSavedCount}건)`);
          }
        }

        const reply = res.interrogator_reply || {};
        const qText = reply.next_question || "이 부분의 구체적 수치·장면·신체 감각을 한 단계 더 해부하라.";
        const depthLvl = res.depth_assessment?.level || "L2";
        const deflectNote = res.depth_assessment?.deflection_detected
          ? res.depth_assessment?.deflection_note || "방어·회피 감지 → 다음 턴 Auto-Neon 우회 돌파 대기"
          : "";

        let blindResolvedThisTurn = false;
        if (focusedBlind && (depthLvl === "L3" || !st.blind_spots.includes(focusedBlind))) {
          st.blind_spots = (st.blind_spots || []).filter((x) => x !== focusedBlind);
          activeTargetBlindSpot.delete(mod.id);
          blindResolvedThisTurn = true;
        }

        const bits = [];
        if (counts.facts) bits.push(`Fact +${counts.facts}`);
        if (counts.causal) bits.push(`인과 +${counts.causal}`);
        if (counts.rules) bits.push(`If-Then +${counts.rules}`);
        if (counts.trauma) bits.push(`트라우마/신체 +${counts.trauma}`);
        if (counts.phantom) bits.push(`익명인물 +${counts.phantom}`);
        if (counts.masks) bits.push(`가면/규칙 +${counts.masks}`);
        if (counts.contra) bits.push(`모순 +${counts.contra}`);
        if (crossModulesTouched.length) bits.push(`타모듈(${crossModulesTouched.join(",")}) +${crossSavedCount}`);
        if (imgMeta) bits.push("이미지 +1");
        if (isVoice) bits.push(`음성(${durLabel})`);
        if (blindResolvedThisTurn) bits.push("🎯 사각지대 해소");
        const finalSuff = NeuralApp.Schema.evaluateModuleSufficiency(st);
        const pillText = `${bits.length ? `아카이빙 (${bits.join(" · ")})` : "기록 저장"} | L3 ${finalSuff.l3RatioPct}% | 사각 ${finalSuff.blindLeft}`;

        st.active_history.push({ role: "model", parts: [{ text: qText }] });
        st.ui_messages.push({
          role: "ai",
          session: st.sessionNumber,
          qType: reply.next_question_type || "BINARY_CHOICE",
          depthLvl,
          neonEscalated: callMeta.escalated,
          deflectNote,
          observation: reply.brief_observation || "",
          archivePill: pillText,
          text: qText,
          ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
        });

        await NeuralApp.Storage.saveModule(st);

        // Save 1-turn rollback snapshot so the user can edit this latest reply cleanly
        lastTurnUndo.set(mod.id, {
          prevModuleState,
          prevCrossModules,
          prevTargetBlind: focusedBlind,
          originalText: finalUserText
        });

        // Sliding AI-memory compression: keep recent 2~3 turns verbatim, compress older turns immediately (ui_messages stays 100% intact)
        const estTok = NeuralApp.Schema.estimateTokens(st);
        const limitTok = cfg.contextCompressTokens || 3500;
        if ((estTok > limitTok || st.active_history.length > 6) && st.active_history.length >= 6) {
          renderAll();
          await NeuralApp.LLM.compressOldContextInBackground(mod, st, false);
          renderAll();
        } else {
          renderAll();
        }

        if (blindResolvedThisTurn) {
          showToast(
            st.blind_spots.length > 0
              ? `🎯 집중 사각지대 L3 해소 완료! 남은 사각지대 ${st.blind_spots.length}개 중 다음 항목을 선택할 수 있습니다.`
              : `🎯 [${mod.id}] 모든 사각지대가 해소되었습니다!`
          );
        } else if (sufficiency.ready) {
          showToast(`✅ [${mod.id}] 3대 데이터 충족 조건 달성! 상단 배너에서 다음 모듈로 이동할 수 있습니다.`);
        }

        // In Hands-Free Voice Mode, read the new AI reply aloud via Gemini TTS, then resume VAD listening automatically.
        if (VoiceController.isActive()) {
          VoiceController.speakAiReply(qText, reply.brief_observation || "");
        }
      } catch (e) {
        currentRequestAbort = null;
        removeEl(loadingId);
        if (e && e.name === "AbortError") {
          // Cleanly revert module state to pre-turn snapshot and restore text to composer
          NeuralApp.State.stateMap[mod.id] = prevModuleState;
          if (!isVoice && text) {
            inputEl.value = text;
          }
          NeuralApp.State.isBusy = false;
          setSendButtonMode(false);
          renderAll();
          showToast(
            isVoice
              ? "⏹️ AI 생각을 중지했습니다. 다시 말씀하시면 바로 녹음됩니다."
              : "⏹️ AI 생각을 중지하고 방금 답변을 입력창으로 복원했습니다."
          );
          if (VoiceController.isActive()) {
            VoiceController.resumeListening();
          } else {
            inputEl.focus();
          }
          return;
        }
        if (!isVoice) {
          st.active_history.pop();
          st.raw_facts.push(`[미분석 원문 ${new Date().toISOString().slice(0, 10)}] ${userDisplay}`);
          await NeuralApp.Storage.saveModule(st);
        } else {
          userMsgObj.text = `🎙️ [음성 전송 실패 · ${durLabel}]`;
        }
        st.ui_messages.push({
          role: "ai",
          session: st.sessionNumber,
          qType: "API_ERROR",
          observation: isVoice
            ? "음성 API 호출 중 오류가 발생했습니다. 다시 말씀하거나 텍스트로 입력해 주세요."
            : "API 호출 오류가 발생했으나 입력 원문은 Raw Facts에 안전 보관되었습니다.",
          text: `오류 내용: ${e.message}`,
          ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
        });
        renderAll();
        if (VoiceController.isActive()) {
          VoiceController.resumeListening();
        }
      }
    } else {
      if (isVoice) {
        userMsgObj.text = `🎙️ [오프라인 모드 — Gemini API 키 필요]`;
        st.ui_messages.push({
          role: "ai",
          session: st.sessionNumber,
          qType: "OFFLINE_ARCHIVE",
          observation: "보이스 인터뷰를 사용하려면 [⚙️ 설정]에서 Google Gemini API 키를 입력하세요.",
          text: mod.seedQuestions[st.seedIndex],
          ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
        });
        renderAll();
        VoiceController.stop();
      } else {
        st.raw_facts.push(`[원문 기록 #${st.sessionNumber}-${st.turnInSession + 1}] ${userDisplay}`);
        st.turnInSession += 1;
        st.seedIndex = (st.seedIndex + 1) % mod.seedQuestions.length;
        const suff = NeuralApp.Schema.evaluateModuleSufficiency(st);
        st.progress = suff.computedPct;

        st.ui_messages.push({
          role: "ai",
          session: st.sessionNumber,
          qType: "OFFLINE_ARCHIVE",
          observation: "브릿지 모드: 원문이 로컬 DB에 저장되었습니다. [⚙️ 설정]에서 API 키를 입력하면 정밀 자동 심문이 가동됩니다.",
          archivePill: `로컬 아카이빙 완료 (Fact +1${imgMeta ? " · 이미지 +1" : ""})`,
          text: mod.seedQuestions[st.seedIndex],
          ts: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
        });
        await NeuralApp.Storage.saveModule(st);
        lastTurnUndo.set(mod.id, {
          prevModuleState,
          prevCrossModules,
          originalText: text || userDisplay
        });
        renderAll();
      }
    }

    NeuralApp.State.isBusy = false;
    setSendButtonMode(false);
    renderChat();
    if (!VoiceController.isActive()) $("answerInput").focus();
  }

  // =========================================================================
  // 5. MULTIMODAL DATA INGEST LAB HANDLERS (5 PIPELINES + FREE RAW)
  // =========================================================================
  async function distributeExtractedRules(extractedRules, baseModId) {
    const base = baseModId || "M13";
    const touched = new Set([base]);
    let addRules = 0;
    for (const r of extractedRules || []) {
      const tid = NeuralApp.State.stateMap[r.module_id] ? r.module_id : base;
      addRules += NeuralApp.Schema.dedupPush(
        NeuralApp.State.stateMap[tid].if_then_rules,
        [{ condition: r.condition, state: r.state || "일반", action: r.action }],
        (x) => `${x.condition}|${x.action}`
      );
      touched.add(tid);
    }
    for (const tid of touched) {
      if (tid !== base) await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap[tid]);
    }
    return { addRules, touched };
  }

  function readTextFileToTextarea(fileInputId, textareaId) {
    $(fileInputId).onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $(textareaId).value = String(reader.result || "");
        showToast(`${file.name} 로드 완료 (${Math.round(file.size / 1024)}KB)`);
      };
      reader.readAsText(file, "UTF-8");
    };
  }

  async function handleAnalyzeKakao(localOnly) {
    const raw = $("kakaoRawInput").value.trim();
    const speaker = $("kakaoSpeakerInput").value.trim();
    const outCard = $("kakaoResultCard");
    const outText = $("kakaoResultText");
    if (!raw) return showToast("카카오톡 대화 파일 또는 원문을 입력하세요.");

    try {
      const parsed = NeuralApp.Parsers.parseKakaoTalk(raw, speaker);
      outCard.style.display = "block";
      if (localOnly) {
        outText.textContent = `${parsed.quantReport}\n\n${parsed.chunksText}`;
        showToast(`로컬 0원 집계 완료 (본인 발화 ${parsed.myCount}건 분리)`);
        return;
      }

      const cfg = NeuralApp.Storage.loadSettings();
      if (!cfg.apiKey.trim()) {
        outText.textContent = `${parsed.quantReport}\n\n(API 키 미설정으로 로컬 정량 집계만 표시합니다.)`;
        return showToast("[⚙️ 설정]에서 API 키를 입력하세요.");
      }

      outText.textContent = `${parsed.quantReport}\n\n핵심 3개 대화 구간을 AI로 해부 중...`;
      const res = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildCorpusSystemPrompt(NeuralApp.State.stateMap, cfg),
        contents: [{ role: "user", parts: [{ text: `${parsed.quantReport}\n\n${parsed.chunksText}` }] }],
        expectJson: true,
        routeContext: { taskType: "ingest_text" }
      });

      const m13 = NeuralApp.State.stateMap["M13"];
      NeuralApp.Schema.dedupPush(m13.raw_facts, [parsed.quantReport]);
      const addLing = NeuralApp.Schema.dedupPush(m13.linguistic_markers, [...parsed.topMarkers.map((t) => `[카톡빈출] ${t}`), ...(res.linguistic_markers || [])]);
      const addSamples = NeuralApp.Schema.dedupPush(m13.raw_facts, (res.raw_voice_samples || []).map((s) => `[카톡샘플] ${s}`));
      const addMasks = NeuralApp.Schema.dedupPush(m13.epistemic_masks, res.mask_rules, (e) => `${e.category}|${e.target}|${e.rule}`);
      const addContra = NeuralApp.Schema.dedupPush(m13.contradictions, res.contradictions);
      await NeuralApp.Storage.saveModule(m13);

      const { addRules, touched } = await distributeExtractedRules(res.extracted_rules, "M13");

      outText.textContent = [
        parsed.quantReport,
        "",
        `✅ AI 해부 & 병합 완료 (반영 모듈: ${Array.from(touched).join(", ")})`,
        `- 언어 지문 +${addLing} · 샘플 +${addSamples} · 가면 +${addMasks} · 규칙 +${addRules} · 모순 +${addContra}`,
        "",
        "[AI 해부 요약]",
        res.summary_report || ""
      ].join("\n");
      renderSidebar();
      showToast("카카오톡 정량 지문 + 핵심 3구간 병합 완료!");
    } catch (e) {
      outCard.style.display = "block";
      outText.textContent = `카톡 분석 오류: ${e.message}`;
    }
  }

  async function handleAnalyzeYoutube() {
    const raw = $("ytRawInput").value.trim();
    const fname = $("ytFileInput").files?.[0]?.name || "";
    const outCard = $("ytResultCard");
    const outText = $("ytResultText");
    if (!raw) return showToast("유튜브 Takeout 파일 또는 댓글/기록을 입력하세요.");
    const cfg = NeuralApp.Storage.loadSettings();
    if (!cfg.apiKey.trim()) return showToast("[⚙️ 설정]에서 API 키를 먼저 입력하세요.");

    try {
      const parsed = NeuralApp.Parsers.parseYoutubeActivity(raw, fname);
      outCard.style.display = "block";
      outText.textContent = `${parsed.quantReport}\n\nM09(도파민) · M11(사상/속내) · M13(온라인 가면) 자동 분류 중...`;

      const res = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildYoutubeAnalysisPrompt(NeuralApp.State.stateMap, cfg),
        contents: [{ role: "user", parts: [{ text: parsed.digestText }] }],
        expectJson: true,
        routeContext: { taskType: "ingest_text" }
      });

      const a09 = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M09"].raw_facts, (res.m09_dopamine || []).map((x) => `[유튜브/도파민] ${x}`));
      const a11 = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M11"].raw_facts, (res.m11_shadow || []).map((x) => `[유튜브/속내] ${x}`));
      const a13m = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M13"].epistemic_masks, res.m13_online_mask, (e) => `${e.category}|${e.target}|${e.rule}`);
      const a13l = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M13"].linguistic_markers, res.linguistic_markers);
      NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M13"].contradictions, res.contradictions);

      await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap["M09"]);
      await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap["M11"]);
      await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap["M13"]);

      outText.textContent = [
        parsed.quantReport,
        `✅ 자동 분산 병합 완료: M09 +${a09} · M11 +${a11} · M13 가면 +${a13m} / 언어지문 +${a13l}`,
        "",
        "[분석 요약]",
        res.summary_report || ""
      ].join("\n");
      renderSidebar();
      showToast("유튜브 활동 M09/M11/M13 분류 병합 완료!");
    } catch (e) {
      outCard.style.display = "block";
      outText.textContent = `유튜브 분석 실패: ${e.message}`;
    }
  }

  async function handleAnalyzeSms() {
    const raw = $("smsRawInput").value.trim();
    const outCard = $("smsResultCard");
    const outText = $("smsResultText");
    if (!raw) return showToast("문자·통화 기록 파일 또는 텍스트를 입력하세요.");
    const cfg = NeuralApp.Storage.loadSettings();
    if (!cfg.apiKey.trim()) return showToast("[⚙️ 설정]에서 API 키를 먼저 입력하세요.");

    try {
      const parsed = NeuralApp.Parsers.parseSmsCallLogs(raw);
      outCard.style.display = "block";
      outText.textContent = `${parsed.quantReport}\n\nM05(인간관계 등급) · M13(연락 알고리즘) 추출 중...`;

      const res = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildSmsCallAnalysisPrompt(NeuralApp.State.stateMap, cfg),
        contents: [{ role: "user", parts: [{ text: parsed.digestText }] }],
        expectJson: true,
        routeContext: { taskType: "ingest_text" }
      });

      const a05f = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M05"].raw_facts, [parsed.quantReport, ...(res.m05_relations || [])]);
      const a05r = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M05"].if_then_rules, res.m05_rules, (r) => `${r.condition}|${r.action}`);
      const a13 = NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M13"].epistemic_masks, res.m13_contact_masks, (e) => `${e.category}|${e.target}|${e.rule}`);
      NeuralApp.Schema.dedupPush(NeuralApp.State.stateMap["M05"].contradictions, res.contradictions);

      await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap["M05"]);
      await NeuralApp.Storage.saveModule(NeuralApp.State.stateMap["M13"]);

      outText.textContent = [
        parsed.quantReport,
        `✅ 자동 병합 완료: M05 관계팩트 +${a05f} / 규칙 +${a05r} · M13 연락가면 +${a13}`,
        "",
        "[분석 요약]",
        res.summary_report || ""
      ].join("\n");
      renderSidebar();
      showToast("문자·통화 로그 M05/M13 병합 완료!");
    } catch (e) {
      outCard.style.display = "block";
      outText.textContent = `문자·통화 분석 실패: ${e.message}`;
    }
  }

  async function handleAnalyzeAudio() {
    const audio = NeuralApp.State.pendingAudio;
    if (!audio) return showToast("먼저 음성 녹음 파일(.m4a/.mp3/.wav/.ogg, 최대 15MB)을 선택하세요.");
    const cfg = NeuralApp.Storage.loadSettings();
    if (!cfg.apiKey.trim()) return showToast("[⚙️ 설정]에서 Google Gemini API 키를 입력하세요.");
    if (cfg.provider !== "gemini") return showToast("음성 멀티모달 직접 청취는 Google Gemini API 공급자에서만 지원됩니다.");

    const ctx = $("audioContextInput").value.trim() || "맥락 미기입";
    const outCard = $("audioResultCard");
    const outText = $("audioResultText");
    outCard.style.display = "block";
    outText.textContent = `[${NeuralApp.LLM.getEffectiveModel(cfg, "primary")}] 오디오(${audio.name}, ${audio.sizeMb}MB) 직접 청취 및 음성 지문 추출 중...`;

    try {
      const res = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildAudioVoiceAnalysisPrompt(NeuralApp.State.stateMap, cfg),
        contents: [
          {
            role: "user",
            parts: [
              { text: `[파일명] ${audio.name}\n[녹음 맥락] ${ctx}\n이 오디오를 직접 듣고 음성 지문(말속도/톤/한숨/떨림 Tell), 전사 텍스트, 감정·가면 규칙을 JSON으로 추출하라.` },
              { inlineData: { mimeType: audio.mimeType, data: audio.base64 } }
            ]
          }
        ],
        expectJson: true,
        routeContext: { taskType: "ingest_audio" }
      });

      const m13 = NeuralApp.State.stateMap["M13"];
      const addVoice = NeuralApp.Schema.dedupPush(m13.linguistic_markers, [
        ...(res.voice_fingerprint || []).map((v) => `[음성지문] ${v}`),
        ...(res.linguistic_markers || [])
      ]);
      const addMasks = NeuralApp.Schema.dedupPush(m13.epistemic_masks, res.mask_rules, (e) => `${e.category}|${e.target}|${e.rule}`);
      if (res.transcript) {
        NeuralApp.Schema.dedupPush(m13.raw_facts, [`[음성전사/${audio.name}] ${res.transcript}`]);
      }
      await NeuralApp.Storage.saveModule(m13);

      const { addRules, touched } = await distributeExtractedRules(res.extracted_rules, "M13");

      // Discard heavy audio binary from memory (never persisted to DB)
      NeuralApp.State.pendingAudio = null;
      $("audioFileInput").value = "";
      $("audioFileStatus").textContent = "✅ 분석 완료 (용량 보호를 위해 오디오 원본 바이너리는 폐기되고 텍스트·음성지문만 영구 저장됨)";


      outText.textContent = [
        `✅ 음성 청취 & 아카이빙 완료 (반영 모듈: ${Array.from(touched).join(", ")})`,
        `- 음성/언어 지문 +${addVoice}건 · 가면/Tell 규칙 +${addMasks}건 · 행동 규칙 +${addRules}건`,
        "",
        "[추출된 음성 지문]",
        (res.voice_fingerprint || []).map((v) => `- ${v}`).join("\n") || "(없음)",
        "",
        "[핵심 전사 텍스트]",
        res.transcript || "(없음)",
        "",
        "[분석 요약]",
        res.summary_report || ""
      ].join("\n");
      renderSidebar();
      showToast("음성 지문 및 전사 아카이빙 완료!");
    } catch (e) {
      outText.textContent = `음성 분석 실패: ${e.message}`;
    }
  }

  function renderPendingPhotosQueue() {
    const qWrap = $("pendingPhotosQueue");
    const acts = $("pendingPhotosActions");
    const list = NeuralApp.State.pendingBodyPhotos;
    if (!list.length) {
      qWrap.innerHTML = "";
      acts.style.display = "none";
      return;
    }
    acts.style.display = "flex";
    qWrap.innerHTML = list
      .map(
        (p, i) => `
      <div class="photo-queue-item">
        <img src="${p.dataUrl}" alt="${escapeHtml(p.origName)}" />
        <div>
          <div class="photo-queue-fields">
            <select data-pq-field="bodyPart" data-pq-idx="${i}">
              <option value="얼굴" ${p.bodyPart === "얼굴" ? "selected" : ""}>부위: 얼굴</option>
              <option value="체형" ${p.bodyPart === "체형" ? "selected" : ""}>부위: 체형</option>
              <option value="흉터·후유증" ${p.bodyPart === "흉터·후유증" ? "selected" : ""}>부위: 흉터·후유증</option>
              <option value="기타" ${p.bodyPart === "기타" ? "selected" : ""}>부위: 기타</option>
            </select>
            <input type="text" data-pq-field="takenDate" data-pq-idx="${i}" value="${escapeHtml(p.takenDate)}" placeholder="촬영 시기 (예: 2026-12)" />
            <input type="text" data-pq-field="comment" data-pq-idx="${i}" value="${escapeHtml(p.comment)}" placeholder="본인 코멘트 / 당시 맥락·감정" />
          </div>
          <div class="photo-meta-line">${escapeHtml(p.origName)} → 압축됨 (${p.width}×${p.height}px · ~${p.approxKb}KB)</div>
        </div>
        <button class="xs-btn danger" data-pq-remove="${i}">제거</button>
      </div>
    `
      )
      .join("");

    qWrap.oninput = (e) => {
      const idx = parseInt(e.target.dataset.pqIdx, 10);
      const field = e.target.dataset.pqField;
      if (!Number.isNaN(idx) && field && list[idx]) {
        list[idx][field] = e.target.value;
      }
    };
    qWrap.onclick = (e) => {
      const rem = e.target.dataset.pqRemove;
      if (rem !== undefined) {
        list.splice(parseInt(rem, 10), 1);
        renderPendingPhotosQueue();
      }
    };
  }

  async function renderBodyPhotoGallery() {
    const gallery = $("bodyPhotoGallery");
    const imgs = (await NeuralApp.Storage.dbGetAll("images")).filter((im) => im.moduleId === "M01");
    $("bodyGalleryCount").textContent = `${imgs.length}장`;
    if (!imgs.length) {
      gallery.innerHTML = `<div class="empty-note">아직 등록된 신체사진이 없습니다.</div>`;
      return;
    }
    gallery.innerHTML = imgs
      .map(
        (im) => `
      <div class="photo-card">
        <img src="${im.dataUrl}" alt="${escapeHtml(im.filename)}" />
        <div class="photo-card-body">
          <div><span class="badge green">${escapeHtml(im.bodyPart || "M01")}</span> <span>${escapeHtml(im.date || "")}</span></div>
          <div>${escapeHtml(im.caption || "(코멘트 없음)")}</div>
        </div>
      </div>
    `
      )
      .join("");
  }

  async function handleSaveBodyPhotos() {
    const list = NeuralApp.State.pendingBodyPhotos;
    if (!list.length) return;
    const m01 = NeuralApp.State.stateMap["M01"];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const ymd = (p.takenDate || new Date().toISOString().slice(0, 10)).replace(/[^\d]/g, "").slice(0, 8) || "00000000";
      const ext = p.mimeType.includes("webp") ? "webp" : "jpg";
      const stdName = `${ymd}_M01_${p.bodyPart.replace(/[^\w가-힣]/g, "")}_${i + 1}.${ext}`;
      const imgId = `M01_${Date.now()}_${i}`;
      const caption = p.comment.trim() || `${p.bodyPart} 기록`;

      await NeuralApp.Storage.dbPut("images", {
        id: imgId,
        moduleId: "M01",
        filename: stdName,
        bodyPart: p.bodyPart,
        dataUrl: p.dataUrl,
        caption,
        date: p.takenDate || new Date().toISOString().slice(0, 10)
      });
      m01.visual_assets.push({
        id: imgId,
        filename: stdName,
        bodyPart: p.bodyPart,
        date: p.takenDate || new Date().toISOString().slice(0, 10),
        caption
      });
      NeuralApp.Schema.dedupPush(m01.raw_facts, [`[신체사진/${p.bodyPart}/${p.takenDate}] ${caption} (${stdName})`]);
    }

    await NeuralApp.Storage.saveModule(m01);
    NeuralApp.State.pendingBodyPhotos = [];
    $("bodyPhotoMultiInput").value = "";
    renderPendingPhotosQueue();
    await renderBodyPhotoGallery();
    renderSidebar();
    showToast(`압축된 신체사진 ${list.length}장이 M01 및 visual_assets에 영구 등록되었습니다!`);
  }

  async function handleAnalyzeCorpus() {
    const raw = $("corpusRawInput").value.trim();
    if (!raw) return showToast("해부할 원문 텍스트를 붙여넣으세요.");
    const cfg = NeuralApp.Storage.loadSettings();
    if (!cfg.apiKey.trim()) return showToast("[⚙️ 설정]에서 API 키를 먼저 설정하세요.");

    const srcType = $("corpusSourceType").value;
    const ctx = $("corpusContextInput").value.trim() || "시기 미기입";
    const outCard = $("corpusResultCard");
    const outText = $("corpusResultText");
    outCard.style.display = "block";
    outText.textContent = "자유 원문 해부 및 관련 모듈 분산 병합 중...";

    try {
      const res = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildCorpusSystemPrompt(NeuralApp.State.stateMap, cfg),
        contents: [{ role: "user", parts: [{ text: `[출처/상대] ${srcType}\n[맥락] ${ctx}\n\n[원문 텍스트]\n${raw}` }] }],
        expectJson: true,
        routeContext: { taskType: "ingest_text" }
      });

      const m13 = NeuralApp.State.stateMap["M13"];
      const addLing = NeuralApp.Schema.dedupPush(m13.linguistic_markers, res.linguistic_markers);
      const addSamples = NeuralApp.Schema.dedupPush(m13.raw_facts, (res.raw_voice_samples || []).map((s) => `[원문샘플/${srcType}] ${s}`));
      const addMasks = NeuralApp.Schema.dedupPush(m13.epistemic_masks, res.mask_rules, (e) => `${e.category}|${e.target}|${e.rule}`);
      const addContra = NeuralApp.Schema.dedupPush(m13.contradictions, res.contradictions);
      await NeuralApp.Storage.saveModule(m13);

      const { addRules, touched } = await distributeExtractedRules(res.extracted_rules, "M13");

      outText.textContent = [
        `✅ 분산 아카이빙 완료 (반영 모듈: ${Array.from(touched).join(", ")})`,
        `- 언어 지문 +${addLing} · 샘플 +${addSamples} · 가면 +${addMasks} · 규칙 +${addRules} · 모순 +${addContra}`,
        "",
        "[분석 리포트]",
        res.summary_report || ""
      ].join("\n");
      $("corpusRawInput").value = "";
      renderSidebar();
      showToast("자유 원문 해부 및 분산 아카이빙 완료!");
    } catch (e) {
      outText.textContent = `원문 해부 실패: ${e.message}`;
    }
  }

  // =========================================================================
  // 6. SIMULATOR (AUTO-NEON) & SELF-CALIBRATION
  // =========================================================================
  async function runDigitalTwinSim() {
    const q = $("simPromptInput").value.trim();
    if (!q) return showToast("시뮬레이션할 상황을 입력하세요.");
    const cfg = NeuralApp.Storage.loadSettings();
    if (!cfg.apiKey.trim()) return showToast("[⚙️ 설정]에서 API 키를 먼저 설정하세요.");

    const socialCtx = $("simContextSelect").value;
    const internalState = $("simStateSelect").value;
    const loadTier = $("simLoadTier").value;
    const outCard = $("simOutputCard");
    const outText = $("simOutputText");
    const modelBadge = $("simModelBadge");

    const routeContext = { taskType: "simulator" };
    const preview = NeuralApp.LLM.resolveRoutedModel(cfg, "primary", routeContext);
    outCard.style.display = "block";
    modelBadge.textContent = preview.escalated ? `⚡ [Auto-Neon 승격] ${preview.model}` : preview.model;
    outText.textContent = `${modelBadge.textContent} · 13개 모듈 알고리즘 추론 중...`;

    try {
      const resText = await NeuralApp.LLM.callFrontierLLM({
        cfg,
        role: "primary",
        systemText: NeuralApp.Prompts.buildDigitalTwinSystemPrompt(socialCtx, internalState, loadTier, NeuralApp.State.stateMap, cfg, q),
        contents: [{ role: "user", parts: [{ text: q }] }],
        expectJson: false,
        routeContext
      });
      outText.textContent = resText;
    } catch (e) {
      outText.textContent = `시뮬레이션 실패: ${e.message}`;
    }
  }

  async function applyCalibrationFeedback() {
    const delta = $("calibDeltaInput").value.trim();
    if (!delta) return showToast("실제 나와의 차이점 또는 교정 규칙을 입력하세요.");
    const targetId = $("calibTargetMod").value;
    const mod = NeuralApp.MODULES.find((m) => m.id === targetId);
    const st = NeuralApp.State.stateMap[targetId];
    const socialCtx = $("simContextSelect").value;
    const internalState = $("simStateSelect").value;
    const simQ = $("simPromptInput").value.trim().slice(0, 60);

    st.if_then_rules.push({
      condition: `[오차교정/${socialCtx}] ${simQ || "유사 상황"}`,
      state: internalState,
      action: delta
    });
    await NeuralApp.Storage.saveModule(st);

    $("calibDeltaInput").value = "";
    renderAll();
    showToast(`${targetId} 모듈에 오차 교정 규칙이 영구 반영되었습니다.`);
  }

  // =========================================================================
  // 7. SETTINGS MODAL, PATCH NOTES HANDOFF & DATA MANAGEMENT MODAL
  // =========================================================================
  function hydrateModelDropdowns(cfg) {
    const pSel = $("cfgPrimaryModelSelect");
    const fSel = $("cfgFastModelSelect");
    const list = Array.isArray(cfg.discoveredModels) ? cfg.discoveredModels : [];
    const savedPrimary = (cfg.primaryModelManual || cfg.primaryModel || "").trim();
    const savedFast = (cfg.fastModelManual || cfg.fastModel || "").trim();

    const pOpts = [];
    if (!list.length) {
      if (savedPrimary) pOpts.push(`<option value="${escapeHtml(savedPrimary)}">✓ 저장됨: ${escapeHtml(savedPrimary)}</option>`);
      pOpts.push(`<option value="">(API 키 입력 후 [최신 모델 자동 조회] 또는 아래 직접 입력)</option>`);
    } else {
      if (savedPrimary && !list.some((m) => m.id === savedPrimary)) {
        pOpts.push(`<option value="${escapeHtml(savedPrimary)}">✓ 저장됨: ${escapeHtml(savedPrimary)}</option>`);
      }
      for (const m of list) pOpts.push(`<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)}</option>`);
    }
    pSel.innerHTML = pOpts.join("");
    if (savedPrimary) pSel.value = savedPrimary;

    const fOpts = [];
    if (!list.length) {
      if (savedFast) fOpts.push(`<option value="${escapeHtml(savedFast)}">✓ 저장됨: ${escapeHtml(savedFast)}</option>`);
      fOpts.push(`<option value="">(비우면 Primary 모델과 동일하게 사용)</option>`);
    } else {
      fOpts.push(`<option value="">(Primary 모델과 동일하게 사용)</option>`);
      if (savedFast && !list.some((m) => m.id === savedFast)) {
        fOpts.push(`<option value="${escapeHtml(savedFast)}">✓ 저장됨: ${escapeHtml(savedFast)}</option>`);
      }
      for (const m of list) fOpts.push(`<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)}</option>`);
    }
    fSel.innerHTML = fOpts.join("");
    if (savedFast) fSel.value = savedFast;
  }

  function hydrateDiagnosticsUI() {
    const u = NeuralApp.Usage.load();
    const cachedT = u.cachedTokens || 0;
    const cachePct = u.inputTokens > 0 && cachedT > 0 ? ` (캐시 ${Math.round((cachedT / u.inputTokens) * 100)}%)` : "";
    $("statCalls").textContent = `${u.calls.toLocaleString()}회`;
    $("statInTokens").textContent = `${u.inputTokens.toLocaleString()}${cachePct}`;
    $("statOutTokens").textContent = u.outputTokens.toLocaleString();
    $("statCostUsd").textContent = `$${u.estimatedCostUsd.toFixed(4)}`;

    const latestPn = NeuralApp.PatchNotes.getLatest();
    $("pnVersion").value = latestPn.version || APP_VER();
    $("pnPromptStatus").value = latestPn.promptStatus === "PENDING_EXECUTION" ? "PENDING_EXECUTION" : "EXECUTED";
    $("pnLastPrompt").value = latestPn.lastPrompt || "";
    $("pnModifiedFiles").value = latestPn.modifiedFiles || "";
    $("pnChangelog").value = latestPn.changelog || "";
    $("pnNextTodo").value = latestPn.nextTodo || "";

    $("debugLogViewer").textContent = NeuralApp.Logger.formatText(40);
    hydratePromptOverrideEditor();
    refreshSyncInfoStrips();
  }

  function hydratePromptOverrideEditor() {
    const cfg = NeuralApp.Storage.loadSettings();
    const target = $("promptOverrideTarget").value;
    const custom = (cfg.promptOverrides && cfg.promptOverrides[target]) || "";
    $("promptOverrideEditor").value = custom || NeuralApp.DEFAULT_PROMPT_HEADERS[target];
    $("promptOverrideStatus").textContent = custom
      ? `✅ 커스텀 오버라이드 적용 중 (${target})`
      : `기본 시스템 프롬프트 적용 중 (${target})`;
  }

  function openSettingsModal() {
    const cfg = NeuralApp.Storage.loadSettings();
    $("cfgProvider").value = cfg.provider;
    $("cfgBaseUrl").value = cfg.baseUrl;
    $("cfgApiKey").value = cfg.apiKey;
    $("cfgPrimaryModelManual").value = cfg.primaryModelManual || cfg.primaryModel || "";
    $("cfgFastModelManual").value = cfg.fastModelManual || cfg.fastModel || "";
    $("cfgCostMode").value = cfg.costMode || "eco";
    $("cfgThinkingMode").value = cfg.thinkingMode || "auto";
    $("cfgAutoEscalateNeon").checked = Boolean(cfg.autoEscalateNeon);
    $("cfgContextCompressTokens").value = cfg.contextCompressTokens || 3500;
    $("cfgCrossAudit").value = cfg.crossAudit;
    $("cfgDriveWebhook").value = cfg.driveWebhook;
    $("cfgDriveSecret").value = cfg.driveSecret;
    if ($("cfgGoogleOAuthClientId")) {
      $("cfgGoogleOAuthClientId").value = cfg.googleOAuthClientId || NeuralApp.Sync.DEFAULT_OAUTH_CLIENT_ID || "";
    }
    $("cfgVoiceTtsModel").value = cfg.voiceTtsModel || "gemini-2.5-flash-preview-tts";
    $("cfgVoiceName").value = cfg.voiceName || "Kore";
    $("cfgVoiceSilenceMs").value = String(cfg.voiceSilenceMs || 1600);
    $("cfgVoiceSpeed").value = String(cfg.voiceSpeed || 1.05);
    $("cfgVoiceSpeakObservation").checked = Boolean(cfg.voiceSpeakObservation);
    $("compatBaseUrlWrap").style.display = cfg.provider === "openai_compat" ? "block" : "none";

    hydrateModelDropdowns(cfg);
    hydrateDiagnosticsUI();
    updateGoogleAuthUI();
    $("settingsModalBg").classList.add("show");
  }

  function closeSettingsModal() {
    $("settingsModalBg").classList.remove("show");
  }

  function collectSettingsFromForm() {
    const cur = NeuralApp.Storage.loadSettings();
    const selPrimary = ($("cfgPrimaryModelSelect").value || "").trim();
    const manPrimary = ($("cfgPrimaryModelManual").value || "").trim();
    const selFast = ($("cfgFastModelSelect").value || "").trim();
    const manFast = ($("cfgFastModelManual").value || "").trim();
    const effectivePrimary = manPrimary || selPrimary || cur.primaryModel || "";
    const effectiveFast = manFast || selFast || cur.fastModel || "";

    return {
      ...cur,
      provider: $("cfgProvider").value,
      baseUrl: $("cfgBaseUrl").value.trim(),
      apiKey: $("cfgApiKey").value.trim(),
      primaryModel: effectivePrimary,
      primaryModelManual: effectivePrimary,
      fastModel: effectiveFast,
      fastModelManual: effectiveFast,
      costMode: $("cfgCostMode").value,
      thinkingMode: $("cfgThinkingMode").value,
      autoEscalateNeon: $("cfgAutoEscalateNeon").checked,
      contextCompressTokens: Math.max(1500, Math.min(40000, parseInt($("cfgContextCompressTokens").value, 10) || 3500)),
      crossAudit: $("cfgCrossAudit").value,
      googleOAuthClientId: ($("cfgGoogleOAuthClientId") && $("cfgGoogleOAuthClientId").value.trim()) || cur.googleOAuthClientId || NeuralApp.Sync.DEFAULT_OAUTH_CLIENT_ID || "",
      driveWebhook: $("cfgDriveWebhook").value.trim(),
      driveSecret: $("cfgDriveSecret").value.trim(),
      voiceTtsModel: $("cfgVoiceTtsModel").value,
      voiceName: $("cfgVoiceName").value,
      voiceSilenceMs: parseInt($("cfgVoiceSilenceMs").value, 10) || 1600,
      voiceSpeed: parseFloat($("cfgVoiceSpeed").value) || 1.05,
      voiceSpeakObservation: $("cfgVoiceSpeakObservation").checked,
      settingsUpdatedAt: new Date().toISOString()
    };
  }

  function openDataModal() {
    renderTopbar();
    refreshSyncInfoStrips();
    $("webBridgePreviewWrap").style.display = "none";
    $("dataModalBg").classList.add("show");
  }

  function closeDataModal() {
    $("dataModalBg").classList.remove("show");
  }

  function buildArchitectDiagnosticBriefing() {
    const cfg = NeuralApp.Storage.loadSettings();
    const u = NeuralApp.Usage.load();
    const pn = NeuralApp.PatchNotes.getLatest();
    const totalNodes = NeuralApp.MODULES.reduce((acc, m) => acc + NeuralApp.Schema.countModuleNodes(NeuralApp.State.stateMap[m.id]), 0);
    const modSummary = NeuralApp.MODULES.map((m) => {
      const s = NeuralApp.State.stateMap[m.id];
      const suff = NeuralApp.Schema.evaluateModuleSufficiency(s);
      return `- ${m.id}: ${suff.ready ? "✅완료(100%)" : s.progress + "%"} | 노드 ${suff.totalNodes}개(L3 ${suff.l3RatioPct}%) | 사각지대 ${suff.blindLeft}개`;
    }).join("\n");

    const pStatusLabel = pn.promptStatus === "PENDING_EXECUTION" ? "PENDING_EXECUTION (미실행 프롬프트)" : "EXECUTED (실행 완료)";
    return [
      `# NEURAL ARCHIVE ${APP_VER()} — 제미나이 ↔ 안티그래비티 통합 핸드오프 브리핑`,
      `생성 시각: ${new Date().toISOString()}`,
      "",
      NeuralApp.GOVERNANCE_PROMPT || "[AI 인계 확인 규칙] LAST_PROMPT가 PENDING_EXECUTION이면 사용자에게 실행 여부를 먼저 질문하라.",
      "",
      `## 1. 최신 패치노트 (${pn.version} · ${pn.updatedAt})`,
      `- 마지막 프롬프트 상태: ${pStatusLabel}`,
      `[LAST_PROMPT]`,
      pn.lastPrompt || "(없음)",
      "",
      `[수정 파일] ${pn.modifiedFiles}`,
      "[CHANGELOG]",
      pn.changelog,
      "",
      "[NEXT_TODO]",
      pn.nextTodo,
      "",
      "## 2. AI 엔진 & 토큰 최적화 라우팅 구성",
      `- Provider: ${cfg.provider} | CostMode: ${cfg.costMode || "eco"} | ZERO_PRIOR: ON`,
      `- Primary: ${NeuralApp.LLM.getEffectiveModel(cfg, "primary")} | Fast: ${NeuralApp.LLM.getEffectiveModel(cfg, "fast")}`,
      `- Thinking: ${cfg.thinkingMode || "auto"} | Auto-Neon 승격: ${cfg.autoEscalateNeon ? "ON" : "OFF"} (계정 Neon: ${NeuralApp.LLM.findNeonModelInAccount(cfg) || "미감지"})`,
      `- AI 기억 자동 압축 임계: ${cfg.contextCompressTokens || 3500}토큰`,
      "",
      "## 3. 누적 토큰 및 비용",
      `- 호출: ${u.calls}회 | 입력: ${u.inputTokens.toLocaleString()} (캐시 절감 ${(u.cachedTokens || 0).toLocaleString()}) | 출력+추론: ${u.outputTokens.toLocaleString()} | 실과금 추정: $${u.estimatedCostUsd.toFixed(4)}`,
      "",
      `## 4. 13-모듈 충족 현황 (총 ${totalNodes}개 노드)`,
      modSummary,
      "",
      "## 5. 최근 디버그·라우팅 로그 (최신 15건)",
      NeuralApp.Logger.formatText(15)
    ].join("\n");
  }

  // =========================================================================
  // 8. BOOTSTRAP & EVENT WIRING
  // =========================================================================
  async function init() {
    NeuralApp.State.onSyncStatusChange = updateSyncBadgeUI;

    await NeuralApp.Storage.openDB();
    for (const mod of NeuralApp.MODULES) {
      const existing = await NeuralApp.Storage.dbGet("modules", mod.id);
      if (existing) {
        NeuralApp.State.stateMap[mod.id] = NeuralApp.Schema.normalizeModuleState(existing, mod);
      } else {
        NeuralApp.State.stateMap[mod.id] = NeuralApp.Schema.createEmptyModuleState(mod);
        await NeuralApp.Storage.dbPut("modules", NeuralApp.State.stateMap[mod.id]);
      }
    }

    await NeuralApp.Storage.migrateLegacyIndexedDBIfNeeded();
    await NeuralApp.Storage.applyPreseedIfNeeded();

    const calibSel = $("calibTargetMod");
    calibSel.innerHTML = NeuralApp.MODULES.map((m) => `<option value="${m.id}">${m.id} · ${escapeHtml(m.title)}</option>`).join("");
    calibSel.value = "M13";

    // Navigation & Autopilot
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.onclick = () => switchView(btn.dataset.view);
    });
    document.querySelectorAll(".ingest-tab").forEach((btn) => {
      btn.onclick = () => switchIngestTab(btn.dataset.ingest);
    });
    $("btnAutopilotNext").onclick = jumpToAutopilotNextModule;
    $("btnNextIncompleteModule").onclick = jumpToAutopilotNextModule;

    // Topbar Actions (Google OAuth + One-touch Cloud Save + Update Banner + Compress + Data + Settings)
    if ($("btnGoogleAuth")) {
      $("btnGoogleAuth").onclick = async () => {
        if (NeuralApp.Sync.isOAuthSignedIn()) {
          const res = await NeuralApp.Sync.pullFromDrive({ force: false, silent: false, interactive: true });
          if (res.ok && res.updated) {
            renderAll();
            showToast(`☁️ 드라이브 최신 데이터 무손실 병합 완료 (${res.stats.restoredNodes}개 노드)`);
          } else if (res.ok) {
            showToast("🟢 Google Drive 연결 정상 · 로컬 데이터가 최신 상태입니다.");
          } else if (res.error) {
            showToast(`⚠️ 동기화 확인 오류: ${res.error}`);
          }
          refreshSyncInfoStrips();
        } else {
          await handleGoogleSignInFlow(false);
        }
      };
    }

    if ($("appVersionBtn")) {
      $("appVersionBtn").onclick = async () => {
        if (pendingRemoteVersion) {
          dismissedUpdateVersion = null;
          const banner = $("updateBanner");
          if (banner && !banner.classList.contains("show")) {
            refreshUpdateUI(true);
            if ($("btnApplyAppUpdate")) $("btnApplyAppUpdate").focus();
          } else {
            await applyAppUpdateNow();
          }
        } else {
          await checkAppVersionUpdate(true);
        }
      };
    }

    if ($("btnApplyAppUpdate")) $("btnApplyAppUpdate").onclick = applyAppUpdateNow;
    if ($("btnDismissUpdate")) {
      $("btnDismissUpdate").onclick = () => {
        dismissedUpdateVersion = pendingRemoteVersion;
        if ($("updateBanner")) $("updateBanner").classList.remove("show");
      };
    }

    $("btnQuickCloudSave").onclick = async () => {
      if (!NeuralApp.Sync.hasDriveConfig() && !NeuralApp.Sync.canUseOAuth()) {
        openSettingsModal();
        return showToast("먼저 [⚙️ 설정]에서 구글 드라이브를 연결하세요.");
      }
      const res = await NeuralApp.Sync.pushToDrive(null, { silent: false, fullSync: true, interactive: true });
      if (res.ok) showToast("☁️ 원터치 클라우드 저장 완료! (13개 모듈 + Master State + 직전 백업)");
      else showToast(`❌ 클라우드 저장 실패: ${res.error || "Google 로그인 또는 설정을 확인하세요."}`);
      refreshSyncInfoStrips();
    };

    $("btnForceRollover").onclick = async () => {
      const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
      const st = NeuralApp.State.stateMap[mod.id];
      const ok = await NeuralApp.LLM.compressOldContextInBackground(mod, st, true);
      if (ok) {
        renderAll();
        showToast(`${mod.id} 대화 맥락 요약 압축 완료!`);
      } else {
        showToast("압축할 활성 대화 내역이 아직 없습니다.");
      }
    };
    $("btnOpenDataModal").onclick = openDataModal;
    $("btnOpenSettingsModal").onclick = openSettingsModal;

    // Dedicated Save & Exit button (no confirm/cancel: auto-saves with loading overlay, then closes tab)
    $("btnSaveAndExit").onclick = async () => {
      VoiceController.stop();
      const modal = $("exitSaveModalBg");
      const spinner = $("exitSaveSpinner");
      const titleEl = $("exitSaveTitle");
      const descEl = $("exitSaveDesc");

      spinner.className = "exit-spinner";
      spinner.textContent = "";
      titleEl.textContent = "종료 전 현재 상태를 자동으로 저장합니다";
      descEl.textContent = NeuralApp.Sync.hasDriveConfig()
        ? "로컬 데이터 확인 및 구글 드라이브 클라우드 저장 중..."
        : "로컬 브라우저 저장소에 안전하게 보관 중...";
      modal.classList.add("show");

      let cloudOk = true;
      let errMsg = "";
      if (NeuralApp.Sync.hasDriveConfig()) {
        const res = await NeuralApp.Sync.pushToDrive(null, { silent: true, fullSync: true, interactive: true });
        cloudOk = Boolean(res && res.ok);
        errMsg = (res && res.error) || "";
      }

      if (cloudOk) {
        root.__naCleanExit = true;
        NeuralApp.State.hasUnsavedCloudChanges = false;
        spinner.className = "exit-spinner done";
        spinner.textContent = "✓";
        titleEl.textContent = "저장 완료! 창을 자동으로 종료합니다";
        descEl.textContent = NeuralApp.Sync.hasDriveConfig()
          ? "구글 드라이브 클라우드 및 로컬 저장이 완료되었습니다."
          : "로컬 저장이 완료되었습니다. (드라이브 미연결 상태)";

        setTimeout(() => {
          try {
            root.open("", "_self");
            root.close();
          } catch {}
          // Graceful message if browser security policy prevents script-closing a user-opened tab
          setTimeout(() => {
            descEl.textContent = "모든 저장이 안전하게 완료되었습니다. 브라우저 보안 정책으로 자동 닫기가 차단된 경우 이 탭을 직접 닫아주세요 (Ctrl+W).";
            modal.onclick = () => modal.classList.remove("show");
          }, 450);
        }, 650);
      } else {
        spinner.className = "exit-spinner done";
        spinner.style.borderColor = "var(--red)";
        spinner.style.color = "var(--red)";
        spinner.textContent = "!";
        titleEl.textContent = "클라우드 저장 중 오류가 발생했습니다";
        descEl.textContent = `로컬 데이터는 안전합니다. (${errMsg || "URL/네트워크 확인 필요"}) — 바깥을 클릭해 돌아가거나 탭을 닫으세요.`;
        modal.onclick = () => {
          modal.classList.remove("show");
          modal.onclick = null;
          spinner.style.borderColor = "";
          spinner.style.color = "";
        };
      }
    };

    root.addEventListener("beforeunload", (e) => {
      if (NeuralApp.State.hasUnsavedCloudChanges && !root.__naCleanExit && NeuralApp.Sync.hasDriveConfig()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });

    // Quick Commands
    document.querySelectorAll(".cmd-chip").forEach((chip) => {
      chip.onclick = () => {
        const box = $("answerInput");
        box.value = chip.dataset.cmd + (box.value ? " " + box.value : " ");
        box.focus();
      };
    });

    // Interview Send / Stop, Hands-Free Voice & Single Image Attach
    $("btnSend").onclick = () => {
      if (NeuralApp.State.isBusy) {
        abortCurrentGeneration();
      } else {
        handleSend();
      }
    };
    $("answerInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!NeuralApp.State.isBusy) handleSend();
      }
    });
    $("btnVoiceMode").onclick = () => VoiceController.toggle();
    $("btnVoiceOff").onclick = () => {
      VoiceController.stop();
      showToast("🎙️ 핸즈프리 보이스 모드를 종료했습니다.");
    };
    $("btnVoiceRetry").onclick = () => VoiceController.discardSpeech();
    $("btnVoiceSendNow").onclick = () => VoiceController.flushSpeech();
    $("btnVoiceAbort").onclick = () => abortCurrentGeneration();
    $("btnVoiceStopSpeak").onclick = () => VoiceController.stopSpeaking(true);
    $("btnVoiceReadLast").onclick = () => VoiceController.readLatestAiMessage();
    $("btnToggleBlindSpotBar").onclick = () => {
      blindSpotBarOpen = !blindSpotBarOpen;
      renderBlindSpotBar();
    };
    $("btnResolveTargetBlindSpot").onclick = () => {
      const modId = NeuralApp.State.activeModuleId;
      const target = activeTargetBlindSpot.get(modId);
      if (target) resolveBlindSpot(modId, target);
    };
    $("btnClearTargetBlindSpot").onclick = () => {
      clearTargetBlindSpot(NeuralApp.State.activeModuleId);
      showToast("사각지대 집중 모드를 해제했습니다.");
    };
    $("blindSpotList").addEventListener("click", (e) => {
      const modId = NeuralApp.State.activeModuleId;
      const st = NeuralApp.State.stateMap[modId];
      const blinds = Array.isArray(st && st.blind_spots) ? st.blind_spots.filter((x) => typeof x === "string" && x.trim()) : [];
      const resolveBtn = e.target.closest("[data-bs-resolve]");
      if (resolveBtn) {
        e.stopPropagation();
        const rIdx = parseInt(resolveBtn.dataset.bsResolve, 10);
        if (blinds[rIdx]) resolveBlindSpot(modId, blinds[rIdx]);
        return;
      }
      const item = e.target.closest("[data-bs-idx]");
      if (!item) return;
      const bIdx = parseInt(item.dataset.bsIdx, 10);
      if (blinds[bIdx]) selectBlindSpot(modId, blinds[bIdx]);
    });
    $("btnTestVoiceTts").onclick = async () => {
      const previewCfg = collectSettingsFromForm();
      showToast(`🔊 [${previewCfg.voiceName || "Kore"}] 목소리로 미리듣기를 생성합니다...`);
      await VoiceController.speakText(
        "안녕하세요. 뉴럴 아카이브 인터뷰어입니다. 지금 들리시는 목소리로 질문을 읽어드리겠습니다.",
        { cfgOverride: previewCfg }
      );
    };
    $("chatStream").addEventListener("click", (e) => {
      const editBtn = e.target.closest(".msg-edit-btn");
      if (editBtn) {
        editingUserMsgIdx = parseInt(editBtn.dataset.editIdx, 10);
        renderChat();
        return;
      }
      const editActBtn = e.target.closest("[data-edit-act]");
      if (editActBtn) {
        const act = editActBtn.dataset.editAct;
        if (act === "cancel") {
          editingUserMsgIdx = -1;
          renderChat();
        } else if (act === "save") {
          const box = $("inlineEditTextarea");
          if (box) commitEditLastUserMessage(box.value);
        }
        return;
      }
      const btn = e.target.closest(".msg-speak-btn");
      if (!btn) return;
      if (btn.classList.contains("playing")) {
        VoiceController.stopSpeaking(VoiceController.isActive());
        return;
      }
      const idx = parseInt(btn.dataset.speakIdx, 10);
      const st = NeuralApp.State.stateMap[NeuralApp.State.activeModuleId];
      const msg = st && st.ui_messages && st.ui_messages[idx];
      if (!msg || msg.role !== "ai") return;
      const cfg = NeuralApp.Storage.loadSettings();
      const speakBody = cfg.voiceSpeakObservation && msg.observation ? `${msg.observation} ${msg.text}` : msg.text;
      VoiceController.speakText(speakBody, {
        bubbleBtn: btn,
        onDone: () => {
          if (VoiceController.isActive() && NeuralApp.State.activeView === "interview") {
            VoiceController.resumeListening();
          }
        }
      });
    });
    $("chatStream").addEventListener("keydown", (e) => {
      if (e.target && e.target.id === "inlineEditTextarea") {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          commitEditLastUserMessage(e.target.value);
        } else if (e.key === "Escape") {
          e.preventDefault();
          editingUserMsgIdx = -1;
          renderChat();
        }
      }
    });
    $("btnAttachImg").onclick = () => $("imgFileInput").click();
    $("btnClearImg").onclick = clearPendingImage;
    $("imgFileInput").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        NeuralApp.State.pendingImage = {
          filename: file.name,
          dataUrl,
          mimeType: file.type || "image/jpeg",
          base64: String(dataUrl).split(",")[1]
        };
        $("imgPreviewEl").src = dataUrl;
        $("imgPreviewName").textContent = file.name;
        $("imgPreviewBar").classList.add("show");
      };
      reader.readAsDataURL(file);
    };

    // Multimodal Data Ingest Lab Bindings
    readTextFileToTextarea("kakaoFileInput", "kakaoRawInput");
    readTextFileToTextarea("ytFileInput", "ytRawInput");
    readTextFileToTextarea("smsFileInput", "smsRawInput");

    $("btnParseKakaoLocal").onclick = () => handleAnalyzeKakao(true);
    $("btnAnalyzeKakao").onclick = () => handleAnalyzeKakao(false);
    $("btnAnalyzeYoutube").onclick = handleAnalyzeYoutube;
    $("btnAnalyzeSms").onclick = handleAnalyzeSms;

    $("audioFileInput").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const maxBytes = 15 * 1024 * 1024;
      if (file.size > maxBytes) {
        $("audioFileInput").value = "";
        NeuralApp.State.pendingAudio = null;
        $("audioFileStatus").textContent = "❌ 파일 크기가 15MB를 초과합니다. 더 짧은 녹음을 선택하세요.";
        return showToast("음성 파일은 최대 15MB까지 지원합니다.");
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const ext = (file.name.split(".").pop() || "mp3").toLowerCase();
        const mimeMap = { m4a: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg" };
        NeuralApp.State.pendingAudio = {
          name: file.name,
          sizeMb: (file.size / (1024 * 1024)).toFixed(2),
          mimeType: file.type || mimeMap[ext] || "audio/mpeg",
          base64: dataUrl.split(",")[1]
        };
        $("audioFileStatus").textContent = `🎙️ 준비 완료: ${file.name} (${NeuralApp.State.pendingAudio.sizeMb}MB · ${NeuralApp.State.pendingAudio.mimeType})`;
      };
      reader.readAsDataURL(file);
    };
    $("btnAnalyzeAudio").onclick = handleAnalyzeAudio;

    $("bodyPhotoMultiInput").onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      showToast(`사진 ${files.length}장 Canvas 경량 압축 중...`);
      const today = new Date().toISOString().slice(0, 10);
      for (const file of files) {
        try {
          const comp = await NeuralApp.Parsers.compressBodyPhotoCanvas(file, 1280, 0.8);
          NeuralApp.State.pendingBodyPhotos.push({
            origName: file.name,
            bodyPart: "흉터·후유증",
            takenDate: today,
            comment: "",
            ...comp
          });
        } catch (err) {
          showToast(`${file.name} 압축 실패: ${err.message}`);
        }
      }
      renderPendingPhotosQueue();
      showToast(`사진 ${files.length}장 압축 완료! 부위와 코멘트를 입력해 등록하세요.`);
    };
    $("btnSaveBodyPhotos").onclick = handleSaveBodyPhotos;
    $("btnClearBodyPhotos").onclick = () => {
      NeuralApp.State.pendingBodyPhotos = [];
      $("bodyPhotoMultiInput").value = "";
      renderPendingPhotosQueue();
    };

    $("btnAnalyzeCorpus").onclick = handleAnalyzeCorpus;
    $("btnCopyCorpusPrompt").onclick = () => {
      const raw = $("corpusRawInput").value.trim() || "(여기에 원문 붙여넣기)";
      const srcType = $("corpusSourceType").value;
      const prompt =
        NeuralApp.Prompts.buildCorpusSystemPrompt(NeuralApp.State.stateMap, NeuralApp.Storage.loadSettings()) +
        `\n\n[출처/상대] ${srcType}\n[원문 텍스트]\n${raw}`;
      copyText(prompt, "원문 해부 프롬프트 복사 완료!");
    };

    // Vault Exports
    $("btnDownloadModMd").onclick = () => {
      const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
      downloadTextFile(`${mod.filePrefix}.md`, NeuralApp.Schema.buildModuleMarkdown(mod, NeuralApp.State.stateMap[mod.id], false));
    };
    $("btnCopyModMd").onclick = () => {
      const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
      copyText(NeuralApp.Schema.buildModuleMarkdown(mod, NeuralApp.State.stateMap[mod.id], false), `${mod.id} 마크다운 복사 완료!`);
    };

    // Simulator
    $("btnRunSim").onclick = runDigitalTwinSim;
    $("btnApplyCalibration").onclick = applyCalibrationFeedback;
    $("btnCopySimPrompt").onclick = () => {
      const q = $("simPromptInput").value.trim() || "(여기에 시뮬레이션 상황 입력)";
      const prompt =
        NeuralApp.Prompts.buildDigitalTwinSystemPrompt(
          $("simContextSelect").value,
          $("simStateSelect").value,
          $("simLoadTier").value,
          NeuralApp.State.stateMap,
          NeuralApp.Storage.loadSettings()
        ) +
        "\n\n[시뮬레이션 상황/질문]\n" +
        q;
      copyText(prompt, "제2의 나 13-모듈 통합 프롬프트 복사 완료!");
    };

    // DATA MANAGEMENT MODAL
    $("btnCloseDataModal").onclick = closeDataModal;
    $("btnCloseDataModalFoot").onclick = closeDataModal;
    $("dataModalBg").onclick = (e) => { if (e.target.id === "dataModalBg") closeDataModal(); };

    $("btnExportJsonBackup").onclick = async () => {
      const snapshot = await NeuralApp.Storage.buildMasterStateSnapshot();
      downloadTextFile(`NEURAL_ARCHIVE_${APP_VER()}_BACKUP_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(snapshot, null, 2), "application/json;charset=utf-8");
      showToast("전체 통합 백업(.json) 저장 완료!");
    };

    $("btnRestoreJson").onclick = () => $("restoreFileInput").click();
    $("restoreFileInput").onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const stats = await NeuralApp.Storage.importBackupPayload(JSON.parse(reader.result), { preserveLocalDriveCreds: false });
          renderAll();
          refreshSyncInfoStrips();
          showToast(`v${stats.version} 백업 복원 완료 (${stats.restoredModules}모듈 · ${stats.restoredNodes}노드 · 이미지 ${stats.restoredImages}건)`);
        } catch (err) {
          showToast("백업 복원 실패: " + err.message);
        } finally {
          $("restoreFileInput").value = "";
        }
      };
      reader.readAsText(file);
    };

    $("btnExportAllMd").onclick = () => {
      const bundle = NeuralApp.MODULES.map((m) => NeuralApp.Schema.buildModuleMarkdown(m, NeuralApp.State.stateMap[m.id], false)).join("\n\n---\n\n");
      downloadTextFile(`NEURAL_ARCHIVE_${APP_VER()}_FULL_${new Date().toISOString().slice(0, 10)}.md`, bundle);
      showToast("13개 모듈 통합 마크다운 다운로드 완료!");
    };

    if ($("btnGoogleAuthDataModal")) {
      $("btnGoogleAuthDataModal").onclick = async () => {
        await handleGoogleSignInFlow(false);
      };
    }

    $("btnDrivePullNow").onclick = async () => {
      const res = await NeuralApp.Sync.pullFromDrive({ force: true, silent: false, interactive: true });
      if (res.ok && res.updated) { renderAll(); showToast(`✅ 드라이브 무손실 병합 완료 (${res.stats.restoredNodes}개 노드)`); }
      else if (res.ok && res.empty) showToast("드라이브에 아직 저장된 Master State가 없습니다.");
      else if (res.skipped) showToast(res.reason || "먼저 Google 로그인 또는 드라이브 설정을 완료하세요.");
      else showToast(`❌ 불러오기 실패: ${res.error}`);
      refreshSyncInfoStrips();
    };

    $("btnDrivePushNow").onclick = async () => {
      const res = await NeuralApp.Sync.pushToDrive(null, { silent: false, fullSync: true, interactive: true });
      if (res.ok) showToast("✅ 전체 13모듈 및 Master State 드라이브 저장 완료! (직전 백업 포함)");
      else if (res.skipped) showToast(res.reason || "먼저 Google 로그인 또는 드라이브 설정을 완료하세요.");
      else showToast(`❌ 저장 실패: ${res.error}`);
      refreshSyncInfoStrips();
    };

    if ($("btnDriveRecoverRevisions")) {
      $("btnDriveRecoverRevisions").onclick = async () => {
        if (!NeuralApp.Sync.canUseOAuth()) {
          return showToast("과거 버전 복구는 https://parkman9999.github.io/neural-archive/ 웹 앱에서 지원됩니다.");
        }
        showToast("🕒 구글 드라이브 버전 기록 조회 중...");
        const listRes = await NeuralApp.Sync.listMasterRevisions(true);
        if (!listRes.ok) return showToast(`❌ 버전 기록 조회 실패: ${listRes.error}`);
        const revs = listRes.revisions || [];
        if (!revs.length) return showToast("조회된 과거 버전이 없습니다.");

        const rowsHtml = revs.map((r, idx) => {
          const dt = r.modifiedTime ? new Date(r.modifiedTime).toLocaleString("ko-KR") : "시간 미상";
          const kb = r.size ? `${(Number(r.size) / 1024).toFixed(1)} KB` : "크기 미상";
          const tag = idx === 0 ? ' <span class="badge green">최신</span>' : "";
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--surface-2);">
              <div>
                <div style="font-weight:700;font-size:12.5px;">${escapeHtml(dt)} · ${escapeHtml(kb)}${tag}</div>
                <div style="font-size:11px;color:var(--muted);">ID: ${escapeHtml(String(r.id).slice(0, 18))}…</div>
              </div>
              <button class="cyan-btn xs-btn" data-rev-id="${escapeHtml(r.id)}">무손실 합병 복구</button>
            </div>
          `;
        }).join("");

        openGenericModal(
          "🕒 구글 드라이브 과거 버전 무손실 복구",
          `
            <p class="help-text" style="margin-top:0;">
              원하는 과거 시점(예: <strong>176.4 KB</strong> 버전)을 선택하면 현재 데이터(M01~M03)를 지우지 않고 <strong>사라진 노드만 무손실 합집합 병합</strong>합니다. 복구 후 <strong>[☁️ 클라우드 저장]</strong>을 눌러 영구 반영하세요.
            </p>
            <div style="margin-bottom:10px;">
              <button id="btnScanMergeAllRevs" class="primary">⚡ 상위 주요 버전 자동 스캔 &amp; 일괄 무손실 합병</button>
            </div>
            <div id="revListWrap" style="max-height:360px;overflow-y:auto;">${rowsHtml}</div>
          `,
          [{ label: "닫기", cls: "", onClick: closeGenericModal }]
        );

        const wrap = $("revListWrap");
        if (wrap) {
          wrap.onclick = async (ev) => {
            const btn = ev.target.closest("button[data-rev-id]");
            if (!btn) return;
            const rid = btn.dataset.revId;
            btn.disabled = true;
            btn.textContent = "병합 중...";
            const mRes = await NeuralApp.Sync.mergeFromMasterRevision(rid, true);
            if (mRes.ok) {
              renderAll();
              btn.textContent = `✓ 완료 (+${mRes.addedNodes})`;
              showToast(`✅ 과거 버전 무손실 합병 완료! (${mRes.beforeTotal} → ${mRes.afterTotal}개 노드, +${mRes.addedNodes}개)`);
            } else {
              btn.disabled = false;
              btn.textContent = "재시도";
              showToast(`❌ 복구 실패: ${mRes.error}`);
            }
          };
        }

        const scanBtn = $("btnScanMergeAllRevs");
        if (scanBtn) {
          scanBtn.onclick = async () => {
            scanBtn.disabled = true;
            scanBtn.textContent = "⏳ 과거 버전 스캔 및 합병 중...";
            let totalAdded = 0;
            // Pick largest/distinct revisions (up to 6) to avoid redundant downloads
            const sortedBySize = revs.slice().sort((a, b) => (Number(b.size) || 0) - (Number(a.size) || 0));
            const targets = sortedBySize.slice(0, 6);
            for (const r of targets) {
              const mRes = await NeuralApp.Sync.mergeFromMasterRevision(r.id, true);
              if (mRes.ok) totalAdded += mRes.addedNodes || 0;
            }
            renderAll();
            scanBtn.textContent = `✅ 일괄 합병 완료 (+${totalAdded}개 노드)`;
            showToast(`✅ 주요 과거 버전 스캔 완료! 총 +${totalAdded}개 노드가 무손실 복구되었습니다. [☁️ 클라우드 저장]을 눌러주세요.`);
          };
        }
      };
    }

    $("btnCopyWebBridgePrompt").onclick = () => {
      const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
      copyText(NeuralApp.Prompts.buildBridgeWebPrompt(mod, NeuralApp.State.stateMap[mod.id], NeuralApp.State.stateMap, NeuralApp.Storage.loadSettings()), `${mod.id} 외부 웹 프롬프트 복사 완료!`);
    };

    $("btnPreviewWebBridgePrompt").onclick = () => {
      const wrap = $("webBridgePreviewWrap");
      if (wrap.style.display === "block") { wrap.style.display = "none"; return; }
      const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
      $("webBridgePreviewCode").textContent = NeuralApp.Prompts.buildBridgeWebPrompt(mod, NeuralApp.State.stateMap[mod.id], NeuralApp.State.stateMap, NeuralApp.Storage.loadSettings());
      wrap.style.display = "block";
    };

    $("btnManualMergeJson").onclick = async () => {
      const raw = $("manualMergeJsonArea").value.trim();
      if (!raw) return showToast("병합할 JSON을 붙여넣으세요.");
      try {
        const parsed = NeuralApp.LLM.extractJsonSafely(raw);
        const mod = NeuralApp.MODULES.find((m) => m.id === NeuralApp.State.activeModuleId);
        const st = NeuralApp.State.stateMap[mod.id];
        NeuralApp.Schema.mergePatchIntoState(st, parsed, parsed.progress_estimate, false);
        if (parsed.session_summary) st.session_summaries.push(parsed.session_summary);
        await NeuralApp.Storage.saveModule(st);
        $("manualMergeJsonArea").value = "";
        renderAll();
        showToast(`${mod.id} 모듈에 외부 JSON 병합 완료!`);
      } catch (err) {
        showToast("JSON 파싱 오류: " + err.message);
      }
    };

    // SETTINGS MODAL
    $("btnCloseSettingsModal").onclick = closeSettingsModal;
    $("btnCloseSettingsModalFoot").onclick = closeSettingsModal;
    $("settingsModalBg").onclick = (e) => { if (e.target.id === "settingsModalBg") closeSettingsModal(); };
    $("cfgProvider").onchange = (e) => { $("compatBaseUrlWrap").style.display = e.target.value === "openai_compat" ? "block" : "none"; };

    $("btnFetchModels").onclick = async () => {
      const statusEl = $("modelFetchStatus");
      statusEl.innerHTML = `<span class="spinner"></span> &nbsp;실시간 최신 모델 목록 조회 중...`;
      try {
        const res = await NeuralApp.LLM.discoverLatestModels({
          provider: $("cfgProvider").value,
          apiKey: $("cfgApiKey").value.trim(),
          baseUrl: $("cfgBaseUrl").value.trim()
        });
        const cur = collectSettingsFromForm();
        cur.discoveredModels = res.models;
        cur.primaryModel = res.recommendedPrimary;
        cur.fastModel = res.recommendedFast;
        if (cur.primaryModelManual === "gemini-4-hydrogen" && res.recommendedPrimary !== "gemini-4-hydrogen") {
          cur.primaryModelManual = "";
          $("cfgPrimaryModelManual").value = "";
        }
        if (cur.fastModelManual === "gemini-3.5-flash-lite" && res.recommendedFast !== "gemini-3.5-flash-lite") {
          cur.fastModelManual = "";
          $("cfgFastModelManual").value = "";
        }
        NeuralApp.Storage.saveSettings(cur);
        hydrateModelDropdowns(cur);
        updateModeBadge();
        statusEl.innerHTML = `✅ 총 <strong>${res.models.length}개</strong> 모델 감지 · Primary: <strong>${escapeHtml(res.recommendedPrimary)}</strong> · Neon 자동 승격: <strong>${res.hasNeon ? "활성 가능(감지됨)" : "계정 미보유"}</strong>`;
        showToast(`최신 모델 ${res.models.length}개 조회 완료!`);
      } catch (err) {
        statusEl.textContent = `❌ 조회 실패: ${err.message}`;
        showToast("모델 조회 실패: " + err.message);
      }
      hydrateDiagnosticsUI();
    };

    $("cfgPrimaryModelSelect").onchange = () => {
      const v = ($("cfgPrimaryModelSelect").value || "").trim();
      if (v) $("cfgPrimaryModelManual").value = v;
    };
    $("cfgFastModelSelect").onchange = () => {
      const v = ($("cfgFastModelSelect").value || "").trim();
      $("cfgFastModelManual").value = v;
    };

    $("btnSaveSettings").onclick = async () => {
      const updated = collectSettingsFromForm();
      const saved = NeuralApp.Storage.saveSettings(updated);
      updateModeBadge();
      renderContextMeter();
      refreshSyncInfoStrips();
      closeSettingsModal();
      if (NeuralApp.Sync.hasDriveConfig(saved)) {
        const res = await NeuralApp.Sync.pushSettingsToDrive(saved);
        showToast(
          res && res.ok
            ? `☁️ ${APP_VER()} 설정(Primary/Fast 모델 포함) 로컬 + 드라이브 저장 완료!`
            : `${APP_VER()} 설정이 로컬에 저장되었습니다. (드라이브 저장 보류)`
        );
      } else {
        showToast(`${APP_VER()} 설정이 저장되었습니다.`);
      }
    };

    $("btnTestConn").onclick = async () => {
      const updated = collectSettingsFromForm();
      NeuralApp.Storage.saveSettings(updated);
      updateModeBadge();
      try {
        const ping = await NeuralApp.LLM.callFrontierLLM({
          cfg: updated,
          role: "primary",
          systemText: 'Return pure JSON {"ok":true}',
          contents: [{ role: "user", parts: [{ text: "ok?" }] }],
          expectJson: true,
          routeContext: { taskType: "ping" }
        });
        const meta = NeuralApp.LLM.getLastCallMeta();
        showToast(`✅ 연결 성공! 테스트 모델: ${meta.model} (초경량 핑 완료 · ${ping.ok ? "OK" : "OK"})`);
      } catch (err) {
        showToast(`❌ API 연결 실패: ${err.message}`);
      }
      hydrateDiagnosticsUI();
    };

    if ($("btnGoogleAuthSettings")) {
      $("btnGoogleAuthSettings").onclick = async () => {
        const updated = collectSettingsFromForm();
        NeuralApp.Storage.saveSettings(updated, true);
        await handleGoogleSignInFlow(true);
      };
    }

    if ($("btnGoogleLogoutSettings")) {
      $("btnGoogleLogoutSettings").onclick = () => {
        NeuralApp.Sync.signOutGoogle();
        updateGoogleAuthUI();
        refreshSyncInfoStrips();
        showToast("Google 계정 로그아웃 완료 (로컬 데이터는 안전하게 유지됩니다).");
      };
    }

    if ($("btnCheckAppUpdate")) {
      $("btnCheckAppUpdate").onclick = async () => {
        await checkAppVersionUpdate(true);
      };
    }

    if ($("appsScriptFallbackDetails")) {
      $("appsScriptFallbackDetails").addEventListener("toggle", () => {
        $("appsScriptFallbackDetails").dataset.userToggled = "1";
      });
    }

    $("btnCopyAndOpenAppsScript").onclick = () => {
      const code = NeuralApp.APPS_SCRIPT_SOURCE || "";
      const url = NeuralApp.APPS_SCRIPT_URL || "https://script.google.com/d/1lcnDwiMBALtETcVooEYX_buoZPr8pg_gHOhRmdauQdtLP2GNEk_PhJcV/edit";
      if (!code) return showToast("동기화 스크립트 원문을 찾지 못했습니다.");
      copyText(code, "📋 동기화 스크립트 복사 완료! 열린 Apps Script 창에 Ctrl+A → Ctrl+V 하세요.");
      window.open(url, "_blank", "noopener,noreferrer");
    };

    $("btnCopyAppsScriptOnly").onclick = () => {
      const code = NeuralApp.APPS_SCRIPT_SOURCE || "";
      if (!code) return showToast("동기화 스크립트 원문을 찾지 못했습니다.");
      copyText(code, `📋 google_drive_auto_sync_${APP_VER()}.js 코드가 클립보드에 복사되었습니다!`);
    };

    $("btnSaveAndBootstrapDrive").onclick = async () => {
      const updated = collectSettingsFromForm();
      if (!updated.driveWebhook) return showToast("먼저 Apps Script 웹 앱 URL(.../exec)을 붙여넣으세요.");
      if (!updated.driveSecret) {
        updated.driveSecret = "MY_PERSONA_SYNC_KEY";
        $("cfgDriveSecret").value = updated.driveSecret;
      }
      NeuralApp.Storage.saveSettings(updated);
      showToast("구글 드라이브 양방향 동기화 개통 중...");
      const res = await NeuralApp.Sync.bootstrapDriveSync({ interactive: true });
      if (res.ok && res.bootstrappedPush) {
        renderAll();
        showToast("✅ 연결 성공! 최초 스냅샷이 드라이브에 자동 저장되었습니다.");
      } else if (res.ok && res.updated) {
        openSettingsModal();
        renderAll();
        showToast(`✅ 연결 성공! 드라이브 최신 데이터(${res.stats.restoredNodes}개 노드)를 불러왔습니다.`);
      } else if (res.ok) {
        renderAll();
        showToast("✅ 연결 성공! 로컬과 드라이브가 이미 최신 동기화 상태입니다.");
      } else {
        showToast(`❌ 연결 실패: ${res.error || "URL과 배포 권한(액세스: 모든 사용자)을 확인하세요."}`);
      }
      hydrateDiagnosticsUI();
    };

    $("btnDrivePullFromSettings").onclick = async () => {
      const updated = collectSettingsFromForm();
      NeuralApp.Storage.saveSettings(updated, true);
      const res = await NeuralApp.Sync.pullFromDrive({ force: true, silent: false, interactive: true });
      if (res.ok && res.updated) { openSettingsModal(); renderAll(); showToast(`✅ 드라이브 무손실 병합 완료 (${res.stats.restoredNodes}개 노드)`); }
      else if (res.ok && res.empty) showToast("드라이브에 아직 저장된 데이터가 없습니다.");
      else if (res.skipped) showToast(res.reason || "먼저 Google 로그인 또는 Apps Script 설정을 완료하세요.");
      else showToast(`❌ 가져오기 실패: ${res.error}`);
      hydrateDiagnosticsUI();
    };

    $("btnDrivePushFromSettings").onclick = async () => {
      const updated = collectSettingsFromForm();
      NeuralApp.Storage.saveSettings(updated);
      const res = await NeuralApp.Sync.pushToDrive(null, { silent: false, fullSync: true, interactive: true });
      if (res.ok) showToast("✅ 전체 상태 드라이브 저장 완료! (직전 백업 포함)");
      else if (res.skipped) showToast(res.reason || "먼저 Google 로그인 또는 Apps Script 설정을 완료하세요.");
      else showToast(`❌ 저장 실패: ${res.error}`);
      hydrateDiagnosticsUI();
    };

    // Patch Notes & Handoff Drive Push
    $("btnPushPatchNoteDrive").onclick = async () => {
      const entry = {
        version: $("pnVersion").value.trim() || APP_VER(),
        promptStatus: $("pnPromptStatus").value,
        lastPrompt: $("pnLastPrompt").value.trim(),
        modifiedFiles: $("pnModifiedFiles").value.trim(),
        changelog: $("pnChangelog").value.trim(),
        nextTodo: $("pnNextTodo").value.trim()
      };
      const res = await NeuralApp.Sync.pushPatchNoteToDrive(entry);
      if (res.ok) showToast(`✅ ${entry.version} 패치노트가 드라이브 문서 최상단에 누적 기록되었습니다!`);
      else if (res.skipped) showToast("로컬 백업에 저장되었습니다. (Google 로그인 시 구글 문서에 자동 기록됩니다.)");
      else showToast(`❌ 패치노트 전송 실패: ${res.error}`);
      hydrateDiagnosticsUI();
    };

    $("btnResetUsageStats").onclick = () => {
      if (!confirm("누적 토큰 및 예상 비용 통계를 초기화하시겠습니까?")) return;
      NeuralApp.Usage.reset();
      hydrateDiagnosticsUI();
      showToast("토큰/비용 통계가 초기화되었습니다.");
    };

    $("btnCopyArchitectBriefing").onclick = () => {
      copyText(buildArchitectDiagnosticBriefing(), "제미나이 ↔ 안티그래비티 통합 핸드오프 브리핑 복사 완료!");
    };

    $("promptOverrideTarget").onchange = hydratePromptOverrideEditor;
    $("btnSavePromptOverride").onclick = () => {
      const cfg = NeuralApp.Storage.loadSettings();
      const target = $("promptOverrideTarget").value;
      const val = $("promptOverrideEditor").value.trim();
      cfg.promptOverrides = cfg.promptOverrides || {};
      cfg.promptOverrides[target] = val === NeuralApp.DEFAULT_PROMPT_HEADERS[target] ? "" : val;
      NeuralApp.Storage.saveSettings(cfg);
      hydratePromptOverrideEditor();
      showToast("시스템 프롬프트 커스텀 오버라이드가 저장되었습니다.");
    };
    $("btnResetPromptOverride").onclick = () => {
      const cfg = NeuralApp.Storage.loadSettings();
      const target = $("promptOverrideTarget").value;
      cfg.promptOverrides = cfg.promptOverrides || {};
      cfg.promptOverrides[target] = "";
      NeuralApp.Storage.saveSettings(cfg);
      hydratePromptOverrideEditor();
      showToast("기본 시스템 프롬프트로 복원되었습니다.");
    };

    $("btnClearDebugLogs").onclick = () => {
      NeuralApp.Logger.clear();
      hydrateDiagnosticsUI();
      showToast("디버그 로그가 삭제되었습니다.");
    };

    $("btnWipeAll").onclick = async () => {
      if (!confirm("정말로 이 브라우저의 로컬 아카이브 데이터를 모두 초기화하시겠습니까?")) return;
      await NeuralApp.Storage.dbClearAll();
      for (const mod of NeuralApp.MODULES) {
        NeuralApp.State.stateMap[mod.id] = NeuralApp.Schema.createEmptyModuleState(mod);
        await NeuralApp.Storage.dbPut("modules", NeuralApp.State.stateMap[mod.id]);
      }
      NeuralApp.Storage.safeLS.removeItem("neural_archive_last_modified_v5");
      renderAll();
      showToast("로컬 아카이브 데이터가 초기화되었습니다.");
    };

    if ($("btnExportObsidianVault")) {
      $("btnExportObsidianVault").onclick = async () => {
        if (!NeuralApp.BrainGraph) return showToast("브레인 그래프 모듈이 로드되지 않았습니다.");
        const stats = await NeuralApp.BrainGraph.exportObsidianVaultZip(NeuralApp.State.stateMap);
        showToast(`🟣 Obsidian Vault (.zip) 내보내기 완료! (${stats.fileCount}개 .md 파일 · ${stats.totalEdges}개 연결선)`);
      };
    }

    if ($("btnOpenObsidianGuide")) {
      $("btnOpenObsidianGuide").onclick = () => {
        if (NeuralApp.GraphUI) NeuralApp.GraphUI.openObsidianGuideModal();
      };
    }

    // Theme Toggle (Dark / Light), Mobile Sidebar Drawer & Escape Key Close
    applyTheme(NeuralApp.Storage.safeLS.getItem(THEME_KEY) || "dark");
    if ($("btnThemeToggle")) {
      $("btnThemeToggle").onclick = () => {
        const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
        applyTheme(cur === "light" ? "dark" : "light");
        if (NeuralApp.State.activeView === "graph" && NeuralApp.GraphUI) {
          NeuralApp.GraphUI.draw();
        }
      };
    }
    if ($("btnMobileMenu")) $("btnMobileMenu").onclick = toggleMobileSidebar;
    if ($("sidebarBackdrop")) $("sidebarBackdrop").onclick = closeMobileSidebar;

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDataModal();
        closeSettingsModal();
        closeGenericModal();
        closeMobileSidebar();
      } else if (e.code === "Space" && VoiceController.isActive() && VoiceController.getPhase() === "speaking_ai") {
        const tag = (document.activeElement && document.activeElement.tagName || "").toUpperCase();
        if (tag !== "TEXTAREA" && tag !== "INPUT" && tag !== "SELECT") {
          e.preventDefault();
          VoiceController.stopSpeaking(true);
        }
      }
    });

    $("genericModalClose").onclick = closeGenericModal;
    $("genericModalBg").onclick = (e) => { if (e.target.id === "genericModalBg") closeGenericModal(); };

    renderAll();
    updateGoogleAuthUI();
    refreshUpdateUI(false);

    // Non-blocking multi-trigger live in-app update detector (runs immediately without waiting for OAuth!)
    if (NeuralApp.Sync.isOAuthSupportedOrigin()) {
      setTimeout(() => checkAppVersionUpdate(false), 500);
      setTimeout(() => checkAppVersionUpdate(false), 8000);
      setInterval(() => {
        if (document.visibilityState === "visible") checkAppVersionUpdate(false);
      }, 30 * 1000);
      root.addEventListener("focus", () => checkAppVersionUpdate(false));
      root.addEventListener("online", () => checkAppVersionUpdate(false));
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") checkAppVersionUpdate(false);
      });
    }

    // Auto-Pull & Auto-Bootstrap Push on startup (Direct OAuth first on web, Apps Script fallback on file://)
    if (NeuralApp.Sync.canUseOAuth()) {
      const oauthRes = await NeuralApp.Sync.trySilentOAuthBootstrap();
      updateGoogleAuthUI();
      if (oauthRes.ok && oauthRes.updated) {
        renderAll();
        showToast(`Google Drive 직접 자동 동기화 완료 (${oauthRes.stats.restoredNodes}개 노드)`);
      } else if (oauthRes.ok && oauthRes.bootstrappedPush) {
        renderAll();
        showToast("Google Drive 최초 스냅샷 자동 업로드 완료");
      } else if (oauthRes.needsLogin) {
        updateSyncBadgeUI("offline", "로그인 필요");
      }
    } else if (NeuralApp.Sync.hasDriveConfig()) {
      const syncRes = await NeuralApp.Sync.bootstrapDriveSync();
      if (NeuralApp.State.legacyAppsScriptDetected) {
        showToast("구버전 Apps Script 감지됨 · [설정]에서 최신 폴백 스크립트를 1회 재배포하세요.");
      } else if (syncRes.ok && syncRes.updated) {
        renderAll();
        showToast(`구글 드라이브 최신 상태 자동 동기화 완료 (${syncRes.stats.restoredNodes}개 노드)`);
      } else if (syncRes.ok && syncRes.bootstrappedPush) {
        renderAll();
        showToast("구글 드라이브 최초 스냅샷 자동 업로드 완료");
      }
    } else {
      updateSyncBadgeUI("offline", "오프라인");
    }
  }

  NeuralApp.UI = {
    renderAll,
    switchView,
    showToast,
    openDataModal,
    openSettingsModal,
    checkAppVersionUpdate,
    refreshUpdateUI
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
