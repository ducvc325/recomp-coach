import {
  configureAudioPreferences,
  stopActiveTimer,
  stopTempoPacemaker
} from "../engine/audio-timers.js";
import {
  getActiveProfile,
  loadAppStore,
  loadCloudConfig,
  pushCloudSnapshotQuietly,
  saveAppStore,
  updateActiveProfile
} from "../sync/storage-sync.js";
import { renderBuilderView } from "./builder-view.js";
import { renderProgressView } from "./progress-view.js";
import { renderSettingsView } from "./settings-view.js";
import { createWorkoutSessionDraft, renderWorkoutView } from "./workout-view.js";

let appStore = null;
let activeTab = "workout";
let sessionDraft = null;
let activeRestController = null;

function formatMmSs(totalSec) {
  const sec = Math.max(0, Math.round(totalSec));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme === "light" ? "light" : "dark");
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
  document.getElementById("hdr-sub-info").textContent = `Tuần ${profile.currentWeek} · ${day ? day.name : ""}`;

  const syncBadge = document.getElementById("hdr-sync-badge");
  if (cloudCfg.session) {
    syncBadge.textContent = navigator.onLine ? "☁ Đã đồng bộ" : "⚡ Offline (Chờ mạng)";
    syncBadge.className = navigator.onLine ? "badge badge-pass" : "badge badge-caution";
  } else {
    syncBadge.textContent = "Lưu trên máy";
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

  slot.innerHTML = `
    <div class="timer-dock">
      <div>
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);">
          ${timerState.label}
        </div>
        <div class="timer-digits">${formatMmSs(timerState.remaining)}</div>
      </div>
      <div class="row-actions">
        ${
          canAdjust
            ? `<button type="button" class="btn btn-sm" id="dock-minus">-15s</button>
               <button type="button" class="btn btn-sm" id="dock-plus">+15s</button>`
            : ""
        }
        <button type="button" class="btn btn-sm" id="dock-stop">Bỏ qua</button>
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
      sessionDraft = createWorkoutSessionDraft(getActiveProfile(appStore));
    }
    renderActiveTab();
  };

  if (activeTab === "workout") {
    if (!sessionDraft) {
      sessionDraft = createWorkoutSessionDraft(profile);
    }
    renderWorkoutView({
      container: viewRoot,
      profile,
      sessionDraft,
      onMutateProfile: handleMutate,
      onUpdateDraft(nextDraft) {
        sessionDraft = nextDraft;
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
        sessionDraft = createWorkoutSessionDraft(getActiveProfile(appStore));
      }
    });
    return;
  }

  if (activeTab === "progress") {
    renderProgressView({
      container: viewRoot,
      profile,
      onMutateProfile: handleMutate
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
        sessionDraft = createWorkoutSessionDraft(getActiveProfile(appStore));
        renderActiveTab();
      }
    });
  }
}

function initApp() {
  try {
    appStore = loadAppStore();
    sessionDraft = createWorkoutSessionDraft(getActiveProfile(appStore));
  } catch (err) {
    document.getElementById("main-view").innerHTML = `
      <div class="banner banner-blocked">${err.message}</div>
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
    sessionDraft = createWorkoutSessionDraft(getActiveProfile(appStore));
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
