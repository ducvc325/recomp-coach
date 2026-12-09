import {
  configureAudioPreferences,
  isAnyTimerRunning,
  onTempoPacemakerStopped,
  resumePersistedRestTimer,
  startTempoPacemaker,
  stopActiveTimer,
  stopTempoPacemaker
} from "../engine/audio-timers.js";
import {
  buildSlotKey,
  formatElapsedSince,
  getCurrentCycle,
  hasDraftActivity,
  serializeSessionDraft
} from "../engine/workout-history.js";
import {
  getActiveProfile,
  loadAppStore,
  loadCloudConfig,
  pushCloudSnapshotQuietly,
  saveAppStore,
  saveDraftAndQueueCloudSync,
  updateActiveProfile
} from "../sync/storage-sync.js";
import { renderBuilderView } from "./builder-view.js";
import { ICONS } from "./icons.js";
import { renderProgressView } from "./progress-view.js";
import { renderSettingsView } from "./settings-view.js";
import { renderWorkoutView, resolveActiveSessionDraft } from "./workout-view.js";

const appBootTimeMs = Date.now();
let appStore = null;
let activeTab = "workout";
let sessionDraft = null;
let activeRestController = null;
let activeCountdownVisible = false;
let activeTimerTracker = { label: "", maxSec: 1 };
let activeTempoState = null;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMmSs(totalSec) {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${s}`;
  }
  return `${String(m).padStart(2, "0")}:${s}`;
}

function findActiveTimedDraft(profile) {
  if (sessionDraft && !sessionDraft.isReviewMode && sessionDraft.firstActionAt) {
    return sessionDraft;
  }
  const drafts = (profile && profile.sessionDrafts) || {};
  let best = null;
  let bestTime = 0;
  for (const d of Object.values(drafts)) {
    if (d && d.firstActionAt && hasDraftActivity(d)) {
      const t = new Date(d.updatedAt || d.firstActionAt).getTime();
      if (t >= bestTime) {
        bestTime = t;
        best = d;
      }
    }
  }
  return best;
}

function hasAnyActiveDraft(profile) {
  const drafts = (profile && profile.sessionDrafts) || {};
  return Object.values(drafts).some((d) => d && hasDraftActivity(d));
}

function applyTheme(theme) {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
  const metaTheme = document.getElementById("meta-theme-color");
  if (metaTheme) {
    metaTheme.setAttribute("content", isLight ? "#ffffff" : "#12161d");
  }
}

function updateTopbar() {
  if (!appStore) {
    return;
  }
  const profile = getActiveProfile(appStore);
  const cloudCfg = loadCloudConfig();
  applyTheme(profile.theme);
  configureAudioPreferences(profile.audioSettings);

  document.getElementById("hdr-profile-name").textContent = profile.displayName;
  const day =
    profile.activeProgram.days[
      Math.min(profile.currentDayIndex || 0, profile.activeProgram.days.length - 1)
    ];
  const timedDraft = findActiveTimedDraft(profile);
  const elapsedPrefix = timedDraft
    ? `Đang tập ${formatElapsedSince(timedDraft.firstActionAt)} · `
    : "";
  document.getElementById("hdr-sub-info").textContent = `${elapsedPrefix}Chu kỳ ${getCurrentCycle(profile)} · Tuần ${profile.currentWeek} · ${day ? day.name : ""}`;

  const syncBadge = document.getElementById("hdr-sync-badge");
  if (cloudCfg.session) {
    syncBadge.innerHTML = navigator.onLine
      ? `${ICONS.cloudCheck}<span>Đã lưu mây</span>`
      : `${ICONS.cloudWait}<span>Chờ mạng</span>`;
    syncBadge.className = navigator.onLine ? "badge badge-pass" : "badge badge-caution";
  } else {
    syncBadge.innerHTML = `${ICONS.hardDrive}<span>Trên máy</span>`;
    syncBadge.className = "badge";
  }

  const quickSwitchBtn = document.getElementById("btn-quick-profile");
  const allIds = Object.keys(appStore.profiles);
  quickSwitchBtn.style.display = allIds.length > 1 ? "inline-flex" : "none";
}

function renderTempoDockIfIdle() {
  if (activeCountdownVisible) {
    return;
  }
  const slot = document.getElementById("timer-dock-slot");
  if (!activeTempoState) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <div class="timer-dock">
      <div style="font-size:12px;font-weight:600;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        Nhịp ${escapeHtml(activeTempoState.tempoStr)} · ${escapeHtml(activeTempoState.exName)}
      </div>
      <div class="timer-dock-main">
        <div class="timer-digits" id="dock-tempo-status" style="font-size:18px;">${escapeHtml(activeTempoState.statusText || "Đang đếm nhịp...")}</div>
        <div class="row-actions" style="gap:6px;flex-shrink:0;">
          <button type="button" class="tool-pill primary" id="dock-stop-tempo">Dừng nhịp</button>
        </div>
      </div>
    </div>
  `;
  slot.querySelector("#dock-stop-tempo").addEventListener("click", () => {
    stopGlobalTempo();
  });
}

function showTimerDock(timerState, controller) {
  activeCountdownVisible = true;
  activeRestController = controller || null;
  const slot = document.getElementById("timer-dock-slot");
  const canAdjust = Boolean(activeRestController && typeof activeRestController.adjust === "function");
  const canSkipPhase = Boolean(
    activeRestController && typeof activeRestController.skipPhase === "function"
  );

  if (timerState.totalSec && timerState.totalSec >= timerState.remaining) {
    activeTimerTracker = {
      label: timerState.label,
      maxSec: Math.max(1, Number(timerState.totalSec) || 1)
    };
  } else if (
    activeTimerTracker.label !== timerState.label ||
    timerState.remaining > activeTimerTracker.maxSec
  ) {
    activeTimerTracker = {
      label: timerState.label,
      maxSec: Math.max(1, Number(timerState.remaining) || 1)
    };
  }
  const pct = Math.max(
    0,
    Math.min(100, Math.round((timerState.remaining / activeTimerTracker.maxSec) * 100))
  );

  slot.innerHTML = `
    <div class="timer-dock">
      <div class="timer-progress-track">
        <div class="timer-progress-fill" style="width:${pct}%;"></div>
      </div>
      <div style="font-size:12px;font-weight:600;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${escapeHtml(timerState.label)}
      </div>
      <div class="timer-dock-main">
        <div class="timer-digits">${formatMmSs(timerState.remaining)}</div>
        <div class="row-actions" style="gap:6px;flex-shrink:0;">
          ${
            canAdjust
              ? `<button type="button" class="tool-pill" id="dock-minus">-15s</button>
                 <button type="button" class="tool-pill" id="dock-plus">+15s</button>`
              : ""
          }
          ${
            canSkipPhase
              ? `<button type="button" class="tool-pill" id="dock-skip-phase">Qua pha</button>`
              : ""
          }
          <button type="button" class="tool-pill primary" id="dock-stop">${canSkipPhase ? "Dừng" : "Bỏ qua"}</button>
        </div>
      </div>
    </div>
  `;

  if (canAdjust) {
    slot.querySelector("#dock-minus").addEventListener("click", () => {
      activeRestController.adjust(-15);
    });
    slot.querySelector("#dock-plus").addEventListener("click", () => {
      activeRestController.adjust(15);
    });
  }
  if (canSkipPhase) {
    slot.querySelector("#dock-skip-phase").addEventListener("click", () => {
      activeRestController.skipPhase();
    });
  }
  slot.querySelector("#dock-stop").addEventListener("click", () => {
    stopActiveTimer();
    clearTimerDock();
    if (activeTab === "workout") {
      renderActiveTab();
    }
  });
}

function clearTimerDock() {
  activeCountdownVisible = false;
  activeRestController = null;
  activeTimerTracker = { label: "", maxSec: 1 };
  if (activeTempoState) {
    renderTempoDockIfIdle();
  } else {
    document.getElementById("timer-dock-slot").innerHTML = "";
  }
}

function toggleGlobalTempo({ exId, exName, tempoStr }) {
  if (activeTempoState && activeTempoState.exId === exId) {
    stopGlobalTempo();
    return;
  }
  stopActiveTimer();
  activeCountdownVisible = false;
  activeRestController = null;
  activeTimerTracker = { label: "", maxSec: 1 };
  stopTempoPacemaker();
  activeTempoState = {
    exId,
    exName,
    tempoStr,
    statusText: ""
  };
  if (sessionDraft && !sessionDraft.isReviewMode) {
    sessionDraft.activeTempoExerciseId = exId;
    if (!sessionDraft.firstActionAt) {
      sessionDraft.firstActionAt = new Date().toISOString();
      persistDraftToStore(sessionDraft);
    }
  }
  const ok = startTempoPacemaker(tempoStr, ({ phaseLabel, repCount }) => {
    if (!activeTempoState || activeTempoState.exId !== exId) {
      return;
    }
    const txt = `Rep ${repCount}: ${phaseLabel}`;
    activeTempoState.statusText = txt;
    if (sessionDraft) {
      sessionDraft.activeTempoExerciseId = exId;
      sessionDraft.tempoStatusText = txt;
    }
    const liveBtnLabel = document.querySelector(
      `[data-action="toggle-tempo"][data-ex-id="${exId}"] .tempo-btn-label`
    );
    if (liveBtnLabel) {
      liveBtnLabel.textContent = txt;
    }
    const dockTempoEl = document.getElementById("dock-tempo-status");
    if (dockTempoEl) {
      dockTempoEl.textContent = txt;
    } else if (!activeCountdownVisible) {
      renderTempoDockIfIdle();
    }
  });
  if (!ok) {
    activeTempoState = null;
    return;
  }
  renderTempoDockIfIdle();
  if (activeTab === "workout") {
    renderActiveTab();
  }
}

function stopGlobalTempo() {
  stopTempoPacemaker();
  activeTempoState = null;
  if (sessionDraft) {
    sessionDraft.activeTempoExerciseId = null;
    sessionDraft.tempoStatusText = "";
  }
  if (!activeCountdownVisible) {
    document.getElementById("timer-dock-slot").innerHTML = "";
  }
  if (activeTab === "workout") {
    renderActiveTab();
  }
}

function persistDraftToStore(draftObj) {
  const activeProf = getActiveProfile(appStore);
  if (!activeProf || !draftObj || draftObj.isReviewMode || draftObj.playgroundBackup) {
    return;
  }
  const slotKey = buildSlotKey(
    draftObj.programId,
    draftObj.cycle || getCurrentCycle(activeProf),
    draftObj.week,
    draftObj.dayId
  );
  if (!activeProf.sessionDrafts || typeof activeProf.sessionDrafts !== "object") {
    activeProf.sessionDrafts = {};
  }
  if (hasDraftActivity(draftObj) || draftObj.firstActionAt) {
    activeProf.sessionDrafts[slotKey] = serializeSessionDraft(draftObj);
  } else {
    delete activeProf.sessionDrafts[slotKey];
  }
  saveDraftAndQueueCloudSync(appStore);
}

function recordAutoTimerRound({ originDraft, exId, roundZeroIdx, targetNum }) {
  const activeProf = getActiveProfile(appStore);
  if (!activeProf || !originDraft) {
    return;
  }
  const slotKey = buildSlotKey(
    originDraft.programId,
    originDraft.cycle || getCurrentCycle(activeProf),
    originDraft.week,
    originDraft.dayId
  );
  if (!activeProf.sessionDrafts || typeof activeProf.sessionDrafts !== "object") {
    activeProf.sessionDrafts = {};
  }
  const targetDraft =
    sessionDraft &&
    buildSlotKey(
      sessionDraft.programId,
      sessionDraft.cycle || getCurrentCycle(activeProf),
      sessionDraft.week,
      sessionDraft.dayId
    ) === slotKey &&
    !sessionDraft.isReviewMode
      ? sessionDraft
      : activeProf.sessionDrafts[slotKey] || serializeSessionDraft(originDraft);

  if (!targetDraft.firstActionAt) {
    targetDraft.firstActionAt = new Date().toISOString();
  }
  if (!Array.isArray(targetDraft.exerciseProgress[exId])) {
    targetDraft.exerciseProgress[exId] = [];
  }
  targetDraft.exerciseProgress[exId][roundZeroIdx] = targetNum;
  activeProf.sessionDrafts[slotKey] = serializeSessionDraft(targetDraft);
  saveDraftAndQueueCloudSync(appStore);

  if (targetDraft === sessionDraft && activeTab === "workout") {
    renderActiveTab();
  } else {
    updateTopbar();
  }
}

function recordAutoTimerBackOff({ originDraft, exId, targetReps }) {
  const activeProf = getActiveProfile(appStore);
  if (!activeProf || !originDraft) {
    return;
  }
  const slotKey = buildSlotKey(
    originDraft.programId,
    originDraft.cycle || getCurrentCycle(activeProf),
    originDraft.week,
    originDraft.dayId
  );
  if (!activeProf.sessionDrafts || typeof activeProf.sessionDrafts !== "object") {
    activeProf.sessionDrafts = {};
  }
  const targetDraft =
    sessionDraft &&
    buildSlotKey(
      sessionDraft.programId,
      sessionDraft.cycle || getCurrentCycle(activeProf),
      sessionDraft.week,
      sessionDraft.dayId
    ) === slotKey &&
    !sessionDraft.isReviewMode
      ? sessionDraft
      : activeProf.sessionDrafts[slotKey] || serializeSessionDraft(originDraft);

  if (!targetDraft.backOffProgress || typeof targetDraft.backOffProgress !== "object") {
    targetDraft.backOffProgress = {};
  }
  targetDraft.backOffProgress[exId] = targetReps;
  activeProf.sessionDrafts[slotKey] = serializeSessionDraft(targetDraft);
  saveDraftAndQueueCloudSync(appStore);

  if (targetDraft === sessionDraft && activeTab === "workout") {
    renderActiveTab();
  } else {
    updateTopbar();
  }
}

function tickLiveWorkoutElapsedUi() {
  if (!appStore) {
    return;
  }
  const profile = getActiveProfile(appStore);
  const liveEl = document.getElementById("live-workout-elapsed");
  if (liveEl && sessionDraft && !sessionDraft.isReviewMode && sessionDraft.firstActionAt) {
    liveEl.textContent = formatElapsedSince(sessionDraft.firstActionAt);
  }
  if (findActiveTimedDraft(profile)) {
    updateTopbar();
  }
}

function renderActiveTab() {
  updateTopbar();
  const mainEl = document.getElementById("main-view");
  mainEl.innerHTML = "";
  const viewRoot = document.createElement("div");
  viewRoot.className = "view-root";
  mainEl.appendChild(viewRoot);

  const profile = getActiveProfile(appStore);

  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === activeTab);
  });

  const handleMutate = (mutatorFn, resetSession = false) => {
    updateActiveProfile(appStore, mutatorFn);
    if (resetSession) {
      sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
    }
    renderActiveTab();
  };

  if (activeTab === "workout") {
    if (!sessionDraft) {
      sessionDraft = resolveActiveSessionDraft(profile);
    }
    if (activeTempoState) {
      sessionDraft.activeTempoExerciseId = activeTempoState.exId;
      sessionDraft.tempoStatusText = activeTempoState.statusText;
    } else {
      sessionDraft.activeTempoExerciseId = null;
      sessionDraft.tempoStatusText = "";
    }
    renderWorkoutView({
      container: viewRoot,
      profile,
      sessionDraft,
      onMutateProfile: handleMutate,
      onUpdateDraft(nextDraft) {
        sessionDraft = nextDraft;
        persistDraftToStore(nextDraft);
        renderActiveTab();
      },
      onShowTimerDock: showTimerDock,
      onClearTimerDock: clearTimerDock,
      onToggleGlobalTempo: toggleGlobalTempo,
      onStopGlobalTempo: stopGlobalTempo,
      onRecordAutoTimerRound: recordAutoTimerRound,
      onRecordAutoTimerBackOff: recordAutoTimerBackOff
    });
    return;
  }

  if (activeTab === "builder") {
    renderBuilderView({
      container: viewRoot,
      profile,
      onMutateProfile: handleMutate,
      onResetDraft() {
        sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
      }
    });
    return;
  }

  if (activeTab === "progress") {
    renderProgressView({
      container: viewRoot,
      profile,
      onMutateProfile: handleMutate,
      onOpenWorkoutSlot({ cycle, week, dayIndex }) {
        if (sessionDraft && !sessionDraft.isReviewMode) {
          persistDraftToStore(sessionDraft);
        }
        updateActiveProfile(appStore, (p) => {
          p.currentCycle = Math.max(1, Number(cycle || 1));
          p.currentWeek = Math.max(1, Number(week || 1));
          p.currentDayIndex = Math.max(0, Number(dayIndex || 0));
        });
        activeTab = "workout";
        sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
        renderActiveTab();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    return;
  }

  if (activeTab === "settings") {
    renderSettingsView({
      container: viewRoot,
      store: appStore,
      profile,
      onMutateProfile: handleMutate,
      onFullReload() {
        sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
        renderActiveTab();
      }
    });
  }
}

function initApp() {
  try {
    appStore = loadAppStore();
    sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
  } catch (err) {
    document.getElementById("main-view").innerHTML = `
      <div class="banner banner-blocked">${escapeHtml(err.message)}</div>
    `;
    return;
  }

  document.querySelector(".bottom-nav-inner").addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-btn");
    if (!btn) {
      return;
    }
    if (sessionDraft && !sessionDraft.isReviewMode) {
      persistDraftToStore(sessionDraft);
    }
    activeTab = btn.dataset.tab;
    renderActiveTab();
  });

  document.getElementById("btn-quick-profile").addEventListener("click", () => {
    const ids = Object.keys(appStore.profiles);
    if (ids.length <= 1) {
      return;
    }
    if (sessionDraft && !sessionDraft.isReviewMode) {
      persistDraftToStore(sessionDraft);
    }
    stopActiveTimer();
    stopGlobalTempo();
    clearTimerDock();
    const curIdx = ids.indexOf(appStore.activeProfileId);
    appStore.activeProfileId = ids[(curIdx + 1) % ids.length];
    saveAppStore(appStore);
    sessionDraft = resolveActiveSessionDraft(getActiveProfile(appStore));
    renderActiveTab();
  });

  window.addEventListener("online", () => {
    const profile = getActiveProfile(appStore);
    if (profile && profile.pendingSync) {
      pushCloudSnapshotQuietly(profile);
    }
    updateTopbar();
  });

  window.addEventListener("offline", () => {
    updateTopbar();
  });

  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedForSw = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      const safeToReloadImmediately =
        hadController &&
        !reloadedForSw &&
        !isAnyTimerRunning() &&
        Date.now() - appBootTimeMs < 3500 &&
        !hasAnyActiveDraft(getActiveProfile(appStore));
      if (safeToReloadImmediately) {
        reloadedForSw = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }

  onTempoPacemakerStopped(() => {
    activeTempoState = null;
    if (sessionDraft) {
      sessionDraft.activeTempoExerciseId = null;
      sessionDraft.tempoStatusText = "";
    }
  });

  renderActiveTab();
  resumePersistedRestTimer(showTimerDock, clearTimerDock);
  setInterval(tickLiveWorkoutElapsedUi, 1000);
}

document.addEventListener("DOMContentLoaded", initApp);
