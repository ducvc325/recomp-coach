import {
  configureAudioPreferences,
  stopActiveTimer,
  stopTempoPacemaker
} from "../engine/audio-timers.js";
import {
  buildSlotKey,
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
  updateActiveProfile
} from "../sync/storage-sync.js";
import { renderBuilderView } from "./builder-view.js";
import { ICONS } from "./icons.js";
import { renderProgressView } from "./progress-view.js";
import { renderSettingsView } from "./settings-view.js";
import { resolveActiveSessionDraft, renderWorkoutView } from "./workout-view.js";

let appStore = null;
let activeTab = "workout";
let sessionDraft = null;
let activeRestController = null;
let activeTimerTracker = { label: "", maxSec: 1 };

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMmSs(totalSec) {
  const sec = Math.max(0, Math.round(totalSec));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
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
  const profile = getActiveProfile(appStore);
  const cloudCfg = loadCloudConfig();
  applyTheme(profile.theme);
  configureAudioPreferences(profile.audioSettings);

  document.getElementById("hdr-profile-name").textContent = profile.displayName;
  const day =
    profile.activeProgram.days[
      Math.min(profile.currentDayIndex || 0, profile.activeProgram.days.length - 1)
    ];
  document.getElementById("hdr-sub-info").textContent = `Chu kỳ ${getCurrentCycle(profile)} · Tuần ${profile.currentWeek} · ${day ? day.name : ""}`;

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

function showTimerDock(timerState, controller) {
  activeRestController = controller || null;
  const slot = document.getElementById("timer-dock-slot");
  const canAdjust = Boolean(activeRestController);

  if (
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
      <div style="min-width:0;">
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          ${escapeHtml(timerState.label)}
        </div>
        <div class="timer-digits">${formatMmSs(timerState.remaining)}</div>
      </div>
      <div class="row-actions" style="gap:6px;flex-shrink:0;">
        ${
          canAdjust
            ? `<button type="button" class="tool-pill" id="dock-minus">-15s</button>
               <button type="button" class="tool-pill" id="dock-plus">+15s</button>`
            : ""
        }
        <button type="button" class="tool-pill primary" id="dock-stop">Bỏ qua</button>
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
  slot.querySelector("#dock-stop").addEventListener("click", () => {
    stopActiveTimer();
    clearTimerDock();
  });
}

function clearTimerDock() {
  activeRestController = null;
  activeTimerTracker = { label: "", maxSec: 1 };
  document.getElementById("timer-dock-slot").innerHTML = "";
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
    renderWorkoutView({
      container: viewRoot,
      profile,
      sessionDraft,
      onMutateProfile: handleMutate,
      onUpdateDraft(nextDraft) {
        sessionDraft = nextDraft;
        const activeProf = getActiveProfile(appStore);
        if (activeProf && nextDraft && !nextDraft.isReviewMode && !nextDraft.playgroundBackup) {
          const slotKey = buildSlotKey(
            nextDraft.programId,
            nextDraft.cycle || getCurrentCycle(activeProf),
            nextDraft.week,
            nextDraft.dayId
          );
          if (!activeProf.sessionDrafts || typeof activeProf.sessionDrafts !== "object") {
            activeProf.sessionDrafts = {};
          }
          if (hasDraftActivity(nextDraft)) {
            activeProf.sessionDrafts[slotKey] = serializeSessionDraft(nextDraft);
          } else {
            delete activeProf.sessionDrafts[slotKey];
          }
          saveAppStore(appStore);
        }
        renderActiveTab();
      },
      onShowTimerDock: showTimerDock,
      onClearTimerDock: clearTimerDock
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
    activeTab = btn.dataset.tab;
    renderActiveTab();
  });

  document.getElementById("btn-quick-profile").addEventListener("click", () => {
    const ids = Object.keys(appStore.profiles);
    if (ids.length <= 1) {
      return;
    }
    stopActiveTimer();
    stopTempoPacemaker();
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
      if (hadController && !reloadedForSw) {
        reloadedForSw = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }

  renderActiveTab();
}

document.addEventListener("DOMContentLoaded", initApp);
