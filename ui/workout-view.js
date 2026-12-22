import { JOINT_QRH_CATALOG } from "../data/qrh-joints.js";
import {
  getActiveRestSourceId,
  startIntervalWorkoutTimer,
  startRestCountdown,
  startTimedHoldTimer,
  stopActiveTimer,
  unlockAudioAndWakeLock
} from "../engine/audio-timers.js";
import { computeLoadingHint } from "../engine/plates.js";
import {
  createInitialExerciseState,
  evaluateExerciseProgression,
  getEffectivePrescription,
  isDeloadWeekActive,
  resolveTransitionRestSec
} from "../engine/progression.js";
import {
  buildSlotKey,
  computeTrainingOverview,
  evaluateLoggedExercise,
  findLatestLogForSlot,
  findLoggedExerciseForTemplate,
  formatElapsedSince,
  getCurrentCycle,
  hasDraftActivity,
  reconstructReviewDraftFromLog
} from "../engine/workout-history.js";
import { ICONS } from "./icons.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatRestCompact(sec) {
  const n = Number(sec || 0);
  if (n <= 0) {
    return "0s";
  }
  if (n >= 60) {
    const m = Math.floor(n / 60);
    const s = String(n % 60).padStart(2, "0");
    return `${m}:${s}`;
  }
  return `${n}s`;
}

function parseRestInputSeconds(rawInput) {
  const trimmed = String(rawInput ?? "").trim();
  if (!trimmed) {
    return null;
  }
  const mmSs = trimmed.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  if (mmSs) {
    const mins = Number(mmSs[1]);
    const secs = Number(mmSs[2]);
    if (secs >= 60) {
      return null;
    }
    const total = mins * 60 + secs;
    return total >= 0 && total <= 900 ? total : null;
  }
  const num = Number(trimmed);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0 || num > 900) {
    return null;
  }
  return Math.round(num);
}

function formatDateTimeShort(isoStr) {
  if (!isoStr) {
    return "";
  }
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getRecentPoorSleep(profile) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const hToday = profile.dailyHabits && profile.dailyHabits[today];
  const hYest = profile.dailyHabits && profile.dailyHabits[yesterday];
  if (hToday && hToday.sleepOk === false) {
    return true;
  }
  if (hYest && hYest.sleepOk === false) {
    return true;
  }
  return false;
}

export function createWorkoutSessionDraft(profile, options = {}) {
  const program = profile.activeProgram;
  const dayIndex = Math.min(profile.currentDayIndex || 0, program.days.length - 1);
  const day = program.days[dayIndex];
  const currentCycle = getCurrentCycle(profile);
  const currentWeek = Number(profile.currentWeek || 1);

  const exerciseProgress = {};
  const backOffProgress = {};
  const rirSelections = {};

  for (const ex of day.exercises) {
    const presc = getEffectivePrescription(
      program,
      day,
      ex,
      profile.exerciseStates[ex.id],
      currentWeek,
      profile.equipmentProfile
    );
    exerciseProgress[ex.id] = Array(presc.sets).fill(null);
    if (presc.backOff) {
      backOffProgress[ex.id] = null;
    }
    rirSelections[ex.id] = ex.targetRir ?? 1;
  }

  return {
    programId: program.id,
    cycle: currentCycle,
    week: currentWeek,
    dayIndex,
    dayId: day.id,
    startedAt: new Date().toISOString(),
    firstActionAt: null,
    manualClockStarted: false,
    warmupOpen: false,
    isReviewMode: false,
    isRetake: Boolean(options.isRetake),
    reviewLog: null,
    exerciseProgress,
    backOffProgress,
    rirSelections,
    selectedJointIssueIds: [],
    activeCircuitPointer: { round: 0, exIdx: 0 },
    lastReport: null
  };
}

export function resolveActiveSessionDraft(profile) {
  const program = profile.activeProgram;
  const dayIndex = Math.min(profile.currentDayIndex || 0, program.days.length - 1);
  const day = program.days[dayIndex];
  const currentCycle = getCurrentCycle(profile);
  const currentWeek = Number(profile.currentWeek || 1);
  const slotKey = buildSlotKey(program.id, currentCycle, currentWeek, day.id);

  const saved = profile.sessionDrafts && profile.sessionDrafts[slotKey];
  if (saved && (hasDraftActivity(saved) || saved.manualClockStarted)) {
    const fresh = createWorkoutSessionDraft(profile, { isRetake: Boolean(saved.isRetake) });
    for (const ex of day.exercises) {
      const expectedLen = fresh.exerciseProgress[ex.id].length;
      const savedArr = saved.exerciseProgress && saved.exerciseProgress[ex.id];
      if (Array.isArray(savedArr)) {
        fresh.exerciseProgress[ex.id] = Array.from({ length: expectedLen }, (_, idx) =>
          idx < savedArr.length ? savedArr[idx] : null
        );
      }
      if (fresh.backOffProgress[ex.id] !== undefined && saved.backOffProgress) {
        fresh.backOffProgress[ex.id] = saved.backOffProgress[ex.id] ?? null;
      }
      if (saved.rirSelections && saved.rirSelections[ex.id] !== undefined) {
        fresh.rirSelections[ex.id] = Number(saved.rirSelections[ex.id]);
      }
    }
    fresh.startedAt = saved.startedAt || fresh.startedAt;
    fresh.manualClockStarted = Boolean(saved.manualClockStarted);
    fresh.firstActionAt =
      hasDraftActivity(fresh) || fresh.manualClockStarted
        ? saved.firstActionAt || null
        : null;
    fresh.warmupOpen = Boolean(saved.warmupOpen);
    fresh.selectedJointIssueIds = [...(saved.selectedJointIssueIds || [])];
    fresh.activeCircuitPointer = saved.activeCircuitPointer
      ? { ...saved.activeCircuitPointer }
      : { round: 0, exIdx: 0 };
    return fresh;
  }

  const latestLog = findLatestLogForSlot(
    profile,
    program.id,
    currentCycle,
    currentWeek,
    day.id
  );
  if (latestLog) {
    return reconstructReviewDraftFromLog(
      profile,
      day,
      dayIndex,
      currentWeek,
      currentCycle,
      latestLog
    );
  }

  return createWorkoutSessionDraft(profile);
}

function findNextPendingSlot(overview, currentWeek, currentDayIndex) {
  const weeks = overview.weeksSummary || [];
  // First search forward from current position in current cycle
  for (let wIdx = currentWeek - 1; wIdx < weeks.length; wIdx += 1) {
    const wSum = weeks[wIdx];
    const startD = wIdx === currentWeek - 1 ? currentDayIndex + 1 : 0;
    for (let dIdx = startD; dIdx < wSum.daySlots.length; dIdx += 1) {
      const slot = wSum.daySlots[dIdx];
      if (slot.state === "draft" || slot.state === "pending") {
        return { week: wSum.week, dayIndex: slot.dayIndex, label: `Tuần ${wSum.week} · ${slot.shortCode}` };
      }
    }
  }
  // Then wrap from Week 1
  for (let wIdx = 0; wIdx < weeks.length; wIdx += 1) {
    const wSum = weeks[wIdx];
    for (let dIdx = 0; dIdx < wSum.daySlots.length; dIdx += 1) {
      const slot = wSum.daySlots[dIdx];
      if (slot.state === "draft" || slot.state === "pending") {
        return { week: wSum.week, dayIndex: slot.dayIndex, label: `Tuần ${wSum.week} · ${slot.shortCode}` };
      }
    }
  }
  return null;
}

function findOtherInProgressDraft(profile, currentSlotKey) {
  const drafts = (profile && profile.sessionDrafts) || {};
  const program = profile && profile.activeProgram;
  if (!program) {
    return null;
  }
  let best = null;
  let bestKey = "";
  let bestTime = 0;
  for (const [key, d] of Object.entries(drafts)) {
    if (key === currentSlotKey || !d || d.programId !== program.id) {
      continue;
    }
    if (!hasDraftActivity(d)) {
      continue;
    }
    const t = new Date(d.updatedAt || d.firstActionAt || 0).getTime();
    if (t >= bestTime) {
      bestTime = t;
      best = d;
      bestKey = key;
    }
  }
  if (!best) {
    return null;
  }
  const dayIdx = program.days.findIndex((item) => item.id === best.dayId);
  const resolvedDayIdx = dayIdx >= 0 ? dayIdx : Math.max(0, Number(best.dayIndex || 0));
  const dayObj = program.days[resolvedDayIdx];
  return {
    slotKey: bestKey,
    cycle: Math.max(1, Number(best.cycle || 1)),
    week: Math.max(1, Number(best.week || 1)),
    dayIndex: resolvedDayIdx,
    label: `Chu kỳ ${Math.max(1, Number(best.cycle || 1))} · Tuần ${best.week} · ${dayObj ? dayObj.name : ""}`
  };
}

export function renderWorkoutView({
  container,
  profile,
  sessionDraft,
  onMutateProfile,
  onUpdateDraft,
  onShowTimerDock,
  onClearTimerDock,
  onRecordIntervalRound
}) {
  const program = profile.activeProgram;
  const dayIndex = Math.min(profile.currentDayIndex || 0, program.days.length - 1);
  const day = program.days[dayIndex];
  const currentCycle = getCurrentCycle(profile);
  const currentWeek = Number(profile.currentWeek || 1);
  const isDeload = isDeloadWeekActive(program, currentWeek);
  const isCircuit = day.workoutStyle === "circuit";
  const slotKey = buildSlotKey(program.id, currentCycle, currentWeek, day.id);

  if (
    !sessionDraft ||
    sessionDraft.programId !== program.id ||
    Number(sessionDraft.cycle || 1) !== currentCycle ||
    sessionDraft.week !== currentWeek ||
    sessionDraft.dayId !== day.id
  ) {
    onUpdateDraft(resolveActiveSessionDraft(profile));
    return;
  }

  const isReviewMode = Boolean(sessionDraft.isReviewMode && sessionDraft.reviewLog);
  const reviewLog = sessionDraft.reviewLog || null;
  const overview = computeTrainingOverview(profile);
  const activeWeekSummary =
    overview.weeksSummary[Math.min(currentWeek - 1, overview.weeksSummary.length - 1)] ||
    overview.weeksSummary[0];
  const existingSlotLog = findLatestLogForSlot(
    profile,
    program.id,
    currentCycle,
    currentWeek,
    day.id
  );
  const nextPendingSlot = findNextPendingSlot(overview, currentWeek, dayIndex);
  const otherActiveDraft = findOtherInProgressDraft(profile, slotKey);
  const otherDraftBannerHtml = otherActiveDraft
    ? `<div class="banner banner-info review-mode-banner">
        <div class="review-banner-top">
          <div>
            <strong>Đang tập dở buổi khác:</strong> ${escapeHtml(otherActiveDraft.label)} (đã tự lưu các hiệp đã tập).
          </div>
          <div class="row-actions" style="gap:6px;">
            <button type="button" class="tool-pill primary" data-action="jump-active-draft" data-cycle="${otherActiveDraft.cycle}" data-week="${otherActiveDraft.week}" data-day-idx="${otherActiveDraft.dayIndex}">
              Quay về buổi đang tập
            </button>
            <button type="button" class="tool-pill caution" data-action="discard-other-draft" data-slot-key="${escapeHtml(otherActiveDraft.slotKey)}" title="Xóa bản nháp tập thử của buổi kia">
              Hủy buổi đó
            </button>
          </div>
        </div>
      </div>`
    : "";

  const activeAlerts = (profile.activeJointAlerts || [])
    .map((id) => JOINT_QRH_CATALOG.find((j) => j.id === id))
    .filter(Boolean);

  const cycleOptions = Array.from({ length: Math.max(1, overview.maxCycle) }, (_, idx) => {
    const c = idx + 1;
    const doneCount =
      overview.cycleDoneMap && overview.cycleDoneMap[c] !== undefined
        ? overview.cycleDoneMap[c]
        : c === currentCycle
        ? overview.cycleDoneSlots
        : 0;
    return `<option value="${c}" ${c === currentCycle ? "selected" : ""}>Chu kỳ ${c} (${doneCount}/${overview.cycleTargetSessions})</option>`;
  }).join("");

  const weekTabsHtml = overview.weeksSummary
    .map((wSum) => {
      const isCur = wSum.week === currentWeek;
      let statusCls = "";
      if (wSum.totalDays > 0 && wSum.passedDays === wSum.totalDays) {
        statusCls = "is-pass";
      } else if (wSum.partialDays > 0) {
        statusCls = "is-partial";
      } else if (wSum.draftDays > 0) {
        statusCls = "is-draft";
      }
      let subText = `${wSum.doneDays}/${wSum.totalDays} buổi`;
      if (wSum.totalDays > 0 && wSum.passedDays === wSum.totalDays) {
        subText += " ✓";
      } else if (wSum.partialDays > 0) {
        subText += ` · ${wSum.partialDays} chưa đạt`;
      } else if (wSum.draftDays > 0) {
        subText += " · đang tập";
      }
      return `<button type="button" class="week-tab-btn ${isCur ? "active" : ""} ${statusCls}" data-action="select-week" data-week="${wSum.week}">
        <span class="week-tab-title">Tuần ${wSum.week}${wSum.isDeload ? " · DL" : ""}</span>
        <span class="week-tab-sub">${subText}</span>
      </button>`;
    })
    .join("");

  const dayPillsHtml = (activeWeekSummary ? activeWeekSummary.daySlots : [])
    .map((slot) => {
      const isCur = slot.dayIndex === dayIndex;
      const stateIcon =
        slot.state === "pass"
          ? "✓"
          : slot.state === "partial"
          ? "!"
          : slot.state === "draft"
          ? "●"
          : "○";
      const stateTitle =
        slot.state === "pass"
          ? "Đã hoàn tất — Đạt chuẩn"
          : slot.state === "partial"
          ? "Đã tập — Chưa đạt đủ chỉ tiêu"
          : slot.state === "draft"
          ? "Đang tập dở (đã tự lưu)"
          : "Chưa tập";
      return `<button type="button" class="day-pill-btn ${isCur ? "active" : ""} state-${slot.state}" data-action="select-day" data-day-idx="${slot.dayIndex}" title="${escapeHtml(slot.name)} (${stateTitle})">
        <span class="day-pill-code">${escapeHtml(slot.shortCode)}</span>
        <span class="day-pill-mark" aria-hidden="true">${stateIcon}</span>
      </button>`;
    })
    .join("");

  const alertHtml =
    !isReviewMode && activeAlerts.length > 0
      ? `<div class="banner banner-caution">
          <strong>Cảnh báo Bảo vệ Khớp từ buổi trước:</strong>
          <ul style="margin:6px 0 0 18px;padding:0;">
            ${activeAlerts
              .map(
                (a) =>
                  `<li><strong>${escapeHtml(a.label)}:</strong> ${escapeHtml(a.actions[0])}</li>`
              )
              .join("")}
          </ul>
        </div>`
      : "";

  const reportHtml = sessionDraft.lastReport
    ? `<div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Báo Cáo Tăng Tiến Sau Buổi Tập</h2>
          <button type="button" class="tool-pill" data-action="dismiss-report">Đóng</button>
        </div>
        <div class="panel-body" style="display:flex;flex-direction:column;gap:8px;">
          ${sessionDraft.lastReport
            .map(
              (item) =>
                `<div class="banner banner-${item.badgeType}">${escapeHtml(item.summary)}</div>`
            )
            .join("")}
        </div>
      </div>`
    : "";

  let reviewBannerHtml = "";
  if (isReviewMode && reviewLog) {
    const isPass = reviewLog.sessionStatus === "pass";
    const dtLabel = formatDateTimeShort(reviewLog.date);
    const missedExercises = (reviewLog.exercises || []).filter((e) => e.status !== "pass");
    const missedSummaryHtml =
      !isPass && missedExercises.length > 0
        ? `<div class="review-missed-list">
            Chưa đạt: ${missedExercises
              .map((m) => `${escapeHtml(m.name)} (${escapeHtml(m.failReason || "Chưa đạt")})`)
              .join(" · ")}
          </div>`
        : "";
    reviewBannerHtml = `<div class="banner ${isPass ? "banner-pass" : "banner-caution"} review-mode-banner">
      <div class="review-banner-top">
        <div>
          <strong>${
            isPass
              ? `✓ Đã hoàn tất buổi này${dtLabel ? ` (${dtLabel})` : ""} — ĐẠT CHUẨN (${reviewLog.passedCount}/${reviewLog.totalCount} bài)`
              : `⚠ Đã lưu buổi này${dtLabel ? ` (${dtLabel})` : ""} — CHƯA ĐẠT ĐỦ (${reviewLog.passedCount}/${reviewLog.totalCount} bài đạt)`
          }</strong>
          ${missedSummaryHtml}
        </div>
        <div class="row-actions" style="gap:6px;">
          <button type="button" class="tool-pill primary" data-action="retake-slot">
            ${ICONS.refresh}
            <span>Tập lại / Ghi lại</span>
          </button>
        </div>
      </div>
    </div>`;
  } else if (sessionDraft.isRetake && existingSlotLog) {
    reviewBannerHtml = `<div class="banner banner-info review-mode-banner">
      <div class="review-banner-top">
        <div>
          <strong>Đang ghi lại kết quả mới</strong> cho ${escapeHtml(day.name)} (Chu kỳ ${currentCycle} · Tuần ${currentWeek}).
        </div>
        <button type="button" class="tool-pill" data-action="cancel-retake">Hủy ghi lại</button>
      </div>
    </div>`;
  }

  const exercisesHtml = day.exercises
    .map((ex, exIdx) => {
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const progressArr = sessionDraft.exerciseProgress[ex.id] || Array(presc.sets).fill(null);
      const hasBackOff = Boolean(presc.backOff);
      const backOffVal =
        hasBackOff && sessionDraft.backOffProgress
          ? sessionDraft.backOffProgress[ex.id] ?? null
          : null;
      const loggedExReview = isReviewMode
        ? findLoggedExerciseForTemplate(reviewLog.exercises, ex, day.exercises)
        : null;
      const displayWeight =
        isReviewMode && loggedExReview ? Number(loggedExReview.weight || 0) : presc.weight;

      const mainSetsDone =
        progressArr.length > 0 && progressArr.every((v) => v !== null && Number(v) > 0);
      const isExComplete = isReviewMode
        ? loggedExReview
          ? loggedExReview.status === "pass"
          : false
        : mainSetsDone && (!hasBackOff || (backOffVal !== null && Number(backOffVal) > 0));
      const firstPendingIdx = isReviewMode ? -1 : progressArr.findIndex((v) => v === null);
      const loadingHint = computeLoadingHint(ex, displayWeight, profile.equipmentProfile);
      const isActiveCircuitRow =
        !isReviewMode &&
        isCircuit &&
        sessionDraft.activeCircuitPointer &&
        sessionDraft.activeCircuitPointer.exIdx === exIdx &&
        progressArr[sessionDraft.activeCircuitPointer.round] === null;

      const unitShort =
        ex.trackingType === "timed_hold"
          ? `${presc.workSec}s`
          : ex.trackingType === "interval"
          ? `${ex.workSec}s/${presc.restSec}s`
          : `${presc.reps}`;

      const restSpec = isCircuit
        ? exIdx === day.exercises.length - 1
          ? `Nghỉ vòng ${formatRestCompact(presc.restSec)}`
          : "Chuyển liền 15s"
        : ex.trackingType === "emom"
        ? "Mỗi đầu phút"
        : `Nghỉ ${formatRestCompact(presc.restSec)}`;

      const reviewDisAttr = isReviewMode ? "disabled" : "";
      const canEditRest = isCircuit
        ? exIdx === day.exercises.length - 1
        : ex.trackingType !== "emom";
      const restSpecHtml = canEditRest
        ? `<button type="button" class="weight-pill bodyweight" data-action="quick-adjust-rest" data-ex-id="${ex.id}" ${reviewDisAttr} title="${isReviewMode ? "Thời gian nghỉ" : "Chạm để sửa nhanh thời gian nghỉ"}">
            <span>${restSpec}</span>
            ${isReviewMode ? "" : ICONS.edit}
          </button>`
        : `<span>${restSpec}</span>`;
      const weightPillHtml =
        displayWeight > 0
          ? `<button type="button" class="weight-pill" data-action="quick-adjust-weight" data-ex-id="${ex.id}" ${reviewDisAttr} title="${isReviewMode ? "Mức tạ đã lưu" : "Chạm để sửa mức tạ"}">
              <span>${displayWeight} kg${!isReviewMode && presc.atCeiling ? " · Trần" : ""}</span>
              ${isReviewMode ? "" : ICONS.edit}
            </button>`
          : `<button type="button" class="weight-pill bodyweight" data-action="quick-adjust-weight" data-ex-id="${ex.id}" ${reviewDisAttr} title="${isReviewMode ? "Bodyweight" : "Chạm nếu thêm tạ"}">
              <span>Bodyweight</span>
              ${isReviewMode ? "" : ICONS.edit}
            </button>`;

      const setsButtons = progressArr
        .map((doneVal, setIdx) => {
          const liveTargetNum =
            ex.trackingType === "timed_hold"
              ? presc.workSec
              : ex.trackingType === "interval"
              ? 1
              : presc.reps;
          const targetNum =
            isReviewMode && loggedExReview && loggedExReview.targetVal
              ? loggedExReview.targetVal
              : liveTargetNum;
          const reviewSetPassed =
            isReviewMode &&
            loggedExReview &&
            loggedExReview.status === "pass" &&
            doneVal !== null &&
            Number(doneVal) > 0;

          const isNextSet =
            !isReviewMode &&
            (isCircuit
              ? isActiveCircuitRow && sessionDraft.activeCircuitPointer.round === setIdx
              : setIdx === firstPendingIdx);

          let stateCls = "";
          let circleLabel = "";
          if (doneVal === null) {
            circleLabel =
              ex.trackingType === "timed_hold"
                ? `${presc.workSec}s`
                : ex.trackingType === "interval"
                ? `V${setIdx + 1}`
                : `${presc.reps}`;
          } else if (reviewSetPassed || doneVal >= targetNum) {
            stateCls = "done";
            circleLabel =
              ex.trackingType === "timed_hold"
                ? `${doneVal}s`
                : ex.trackingType === "interval"
                ? "✓"
                : `${doneVal}`;
          } else {
            stateCls = "partial";
            circleLabel = `${doneVal}`;
          }

          let captionLabel = `Hiệp ${setIdx + 1}`;
          if (stateCls === "partial") {
            captionLabel = `${doneVal}/${targetNum}`;
          } else if (isCircuit) {
            captionLabel = `Vòng ${setIdx + 1}`;
          } else if (ex.trackingType === "emom") {
            captionLabel = `Phút ${setIdx + 1}`;
          } else if (ex.unilateral) {
            captionLabel = displayWeight > 0 ? `${displayWeight}kg · T/P` : `H${setIdx + 1} · T/P`;
          } else if (displayWeight > 0) {
            captionLabel = `${displayWeight}kg`;
          }

          return `<button type="button" class="set-slot ${stateCls} ${isNextSet ? "next-up" : ""}" data-action="tap-set" data-ex-id="${ex.id}" data-ex-idx="${exIdx}" data-set-idx="${setIdx}" aria-label="Hiệp ${setIdx + 1}">
            <span class="set-circle">${circleLabel}</span>
            <span class="set-caption">${captionLabel}</span>
          </button>`;
        })
        .join("");

      let backOffBtnHtml = "";
      if (hasBackOff) {
        const boTarget = presc.backOff.reps;
        const baseBoFloor = isDeload
          ? Math.max(4, Math.round((Number((ex.backOff && ex.backOff.reps) || 10) * 2) / 3))
          : Number((ex.backOff && ex.backOff.reps) || 10);
        const boPassThreshold =
          isReviewMode && loggedExReview && loggedExReview.backOffTarget
            ? loggedExReview.backOffTarget
            : baseBoFloor;
        const reviewBoPassed =
          isReviewMode &&
          loggedExReview &&
          loggedExReview.status === "pass" &&
          backOffVal !== null &&
          Number(backOffVal) > 0;
        const isNextBackOff = !isReviewMode && firstPendingIdx === -1 && backOffVal === null;
        let boStateCls = "";
        let boCircleLabel = `${boTarget}${presc.backOff.isAmrap ? "+" : ""}`;
        let boCaption = `${presc.backOff.weight}kg · Xả`;
        if (backOffVal !== null) {
          boCircleLabel = `${backOffVal}`;
          if (reviewBoPassed || backOffVal >= boPassThreshold) {
            boStateCls = "done";
          } else {
            boStateCls = "partial";
            boCaption = `${backOffVal}/${boPassThreshold} · Xả`;
          }
        }
        backOffBtnHtml = `
          <span class="backoff-sep" aria-hidden="true"></span>
          <button type="button" class="set-slot backoff-slot ${boStateCls} ${isNextBackOff ? "next-up" : ""}" data-action="tap-backoff" data-ex-id="${ex.id}" data-ex-idx="${exIdx}" aria-label="Hiệp Back-off xả cơ" title="Hiệp Back-off xả cơ. Chạm lần 2 để sửa số reps thực tế.">
            <span class="set-circle">${boCircleLabel}</span>
            <span class="set-caption">${boCaption}</span>
          </button>`;
      }

      const backOffSpecText = hasBackOff
        ? ` + 1×${presc.backOff.reps}${presc.backOff.isAmrap ? "+" : ""} xả ${presc.backOff.weight}kg`
        : "";

      const isIntervalCardio =
        ex.equipment === "jump_rope" ||
        ex.trackingType === "interval" ||
        /nhảy\s*dây|jump\s*rope/i.test(ex.name || "");
      const isTimedHold = ex.trackingType === "timed_hold";
      const isFirstExOfDay = exIdx === 0;
      const prevExInDay = !isFirstExOfDay ? day.exercises[exIdx - 1] : null;
      const transitionRestSec = prevExInDay
        ? resolveTransitionRestSec(
            day,
            prevExInDay,
            ex,
            profile.exerciseStates[prevExInDay.id],
            profile.audioSettings
          )
        : 0;
      const transitionSourceId = `transition::${ex.id}`;
      const isTransitionRunning = getActiveRestSourceId() === transitionSourceId;
      const transitionBtnHtml =
        !isFirstExOfDay && transitionRestSec > 0
          ? `<button type="button" class="tool-pill ${isTransitionRunning ? "caution" : ""}" data-action="start-transition-rest" data-ex-id="${ex.id}" title="Nghỉ chuyển từ ${escapeHtml(prevExInDay.name)} sang ${escapeHtml(ex.name)}">
              ${isTransitionRunning ? ICONS.stop : ICONS.clock}
              <span>${isTransitionRunning ? "Dừng nghỉ" : `Nghỉ chuyển ${formatRestCompact(transitionRestSec)}`}</span>
            </button>`
          : "";
      const jrSourceId = `jumprope::${ex.id}`;
      const isJrRunning = getActiveRestSourceId() === jrSourceId;
      const jrWorkSec = Number(ex.workSec || presc.workSec || 60);
      const jrRestSec = Number(presc.restSec ?? ex.restSec ?? 30);
      const jrTotalSec = presc.sets * (jrWorkSec + jrRestSec);
      const jrBtnLabel = isJrRunning
        ? "Dừng đếm"
        : jrTotalSec >= 60
        ? `Đếm bài ${Math.round(jrTotalSec / 60)}p`
        : "Đếm bài";
      const jrBtnHtml = `<button type="button" class="tool-pill ${isJrRunning ? "caution" : "primary"}" data-action="start-jump-rope-timer" data-ex-id="${ex.id}" title="Tự động đếm thời gian bài nhảy dây xen kẽ nghỉ (kèm đếm ngược 3-2-1)">
          ${isJrRunning ? ICONS.stop : ICONS.play}
          <span>${jrBtnLabel}</span>
        </button>`;
      const holdSourceId = `hold::${ex.id}`;
      const isHoldRunning = getActiveRestSourceId() === holdSourceId;
      const holdBtnLabel = isHoldRunning
        ? "Dừng giữ"
        : ex.unilateral
        ? `Đếm 2 bên ${presc.workSec}s`
        : `Đếm giữ ${presc.workSec}s`;
      const holdBtnHtml = `<button type="button" class="tool-pill ${isHoldRunning ? "caution" : "primary"}" data-action="start-timed-hold" data-ex-id="${ex.id}" title="Đếm đồng hồ giữ tĩnh kèm tiếng đếm ngược 3-2-1 và báo Finish">
          ${isHoldRunning ? ICONS.stop : ICONS.play}
          <span>${holdBtnLabel}</span>
        </button>`;
      let quickActionBtn = transitionBtnHtml;
      let stackQuickTools = false;
      if (isIntervalCardio) {
        if (transitionBtnHtml) {
          quickActionBtn = `${jrBtnHtml}${transitionBtnHtml}`;
          stackQuickTools = true;
        } else {
          quickActionBtn = jrBtnHtml;
        }
      } else if (isTimedHold) {
        if (transitionBtnHtml) {
          quickActionBtn = `${holdBtnHtml}${transitionBtnHtml}`;
          stackQuickTools = true;
        } else {
          quickActionBtn = holdBtnHtml;
        }
      }

      const exVerdictBadgeHtml = isReviewMode
        ? loggedExReview
          ? loggedExReview.status === "pass"
            ? `<span class="badge badge-pass ex-verdict-tag">${ICONS.check}<span>Đạt</span></span>`
            : `<span class="badge badge-caution ex-verdict-tag">${ICONS.alert}<span>${escapeHtml(loggedExReview.failReason || "Chưa đạt")}</span></span>`
          : `<span class="badge ex-verdict-tag">Chưa có lúc lưu</span>`
        : "";

      const rirInlineHtml =
        ex.trackingType !== "interval" && ex.trackingType !== "emom"
          ? isDeload
            ? `<span class="deload-rir-note">Deload: Dừng nhẹ dư 3–4 nhịp (Không chấm RIR)</span>`
            : `<div class="rir-inline">
                <span class="rir-tag" title="Chuẩn mục tiêu: RIR ${ex.targetRir ?? 1}">RIR (chuẩn ${ex.targetRir ?? 1})</span>
                <div class="rir-seg" role="group" aria-label="RIR thực tế">
                  ${[0, 1, 2, 3]
                    .map((r) => {
                      const sel = Number(sessionDraft.rirSelections[ex.id]) === r ? "selected" : "";
                      const txt = r === 3 ? "3+" : String(r);
                      return `<button type="button" class="rir-seg-btn ${sel}" data-action="pick-rir" data-ex-id="${ex.id}" data-rir="${r}" ${reviewDisAttr}>${txt}</button>`;
                    })
                    .join("")}
                </div>
              </div>`
          : `<span></span>`;

      const stageShort =
        Array.isArray(ex.cues) && ex.cues.length > 1
          ? `GĐ ${presc.stageIndex + 1}/${ex.cues.length} · `
          : "";
      const confirmNeedDisplay =
        ex.trackingType === "emom" ? Number(ex.confirmNeeded || 3) : presc.confirmNeeded;
      const confirmShort =
        ex.trackingType !== "interval"
          ? isDeload
            ? `Bảo lưu XN ${presc.confirmCount}/${confirmNeedDisplay} · `
            : `XN ${presc.confirmCount}/${confirmNeedDisplay} · `
          : "";

      const setRepSpecText =
        ex.trackingType === "emom"
          ? `${presc.sets} phút × ${presc.reps} reps`
          : `${presc.sets}×${escapeHtml(unitShort)}${ex.unilateral ? "/bên" : ""}${backOffSpecText}`;

      return `<div class="exercise-row ${isActiveCircuitRow ? "active-circuit" : ""}">
        <div class="ex-header">
          <div class="ex-title-wrap">
            <h2 class="exercise-name">
              <span class="ex-index ${isExComplete ? "done" : ""}">${isExComplete ? "✓" : exIdx + 1}</span>
              <span>${escapeHtml(ex.name)}</span>
              ${exVerdictBadgeHtml}
            </h2>
            <div class="ex-spec-line">
              ${weightPillHtml}
              <span class="spec-dot">·</span>
              <span>${setRepSpecText}</span>
              <span class="spec-dot">·</span>
              ${restSpecHtml}
            </div>
          </div>
          ${
            quickActionBtn
              ? `<div class="ex-quick-tools ${stackQuickTools ? "stacked" : ""}">
                  ${quickActionBtn}
                </div>`
              : ""
          }
        </div>
        ${loadingHint ? `<div class="plate-hint">${escapeHtml(loadingHint)}</div>` : ""}
        ${presc.activeCue ? `<p class="ex-cue">${escapeHtml(presc.activeCue)}</p>` : ""}
        <div class="sets-track">${setsButtons}${backOffBtnHtml}</div>
        <div class="ex-footer">
          ${rirInlineHtml}
          <details class="prog-details" ${sessionDraft.playgroundBackup ? "open" : ""}>
            <summary class="prog-summary">
              ${ICONS.refresh}
              <span>${stageShort}${confirmShort}Tăng tiến ▾</span>
            </summary>
            <div class="prog-rule-body">${escapeHtml(presc.progressionPreview)}</div>
          </details>
        </div>
      </div>`;
    })
    .join("");

  const totalExercises = day.exercises.length;
  const displayTotalExercises = isReviewMode
    ? Number(reviewLog.totalCount || totalExercises)
    : totalExercises;
  const completedExercises = isReviewMode
    ? reviewLog.passedCount
    : day.exercises.filter((ex) => {
        const arr = sessionDraft.exerciseProgress[ex.id];
        const mainDone =
          Array.isArray(arr) && arr.length > 0 && arr.every((v) => v !== null && Number(v) > 0);
        if (!mainDone) {
          return false;
        }
        if (ex.backOff) {
          const bo = sessionDraft.backOffProgress ? sessionDraft.backOffProgress[ex.id] : null;
          return bo !== null && bo !== undefined && Number(bo) > 0;
        }
        return true;
      }).length;
  const estimatedMinutes = isDeload
    ? Math.max(15, Math.round(((day.estimatedMinutes || 45) * 2) / 3))
    : day.estimatedMinutes || 45;

  const jointCheckHtml = JOINT_QRH_CATALOG.map((j) => {
    const checked = sessionDraft.selectedJointIssueIds.includes(j.id) ? "selected" : "";
    return `<button type="button" class="chip-btn ${checked}" data-action="toggle-joint" data-joint-id="${j.id}">
      ${escapeHtml(j.label)}
    </button>`;
  }).join("");

  const bottomCardHtml = isReviewMode
    ? `<div class="panel">
        <div class="panel-body" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="font-size:13px;color:var(--text-secondary);">
            Buổi tập này đã được lưu trong lịch sử Chu kỳ ${currentCycle}. Chuyển sang buổi khác trên thanh phía trên hoặc bấm "Tập lại" nếu muốn ghi đè kết quả mới.
          </div>
          <div class="row-actions" style="gap:8px;">
            ${
              nextPendingSlot
                ? `<button type="button" class="btn btn-primary btn-sm" data-action="jump-next-pending" data-week="${nextPendingSlot.week}" data-day-idx="${nextPendingSlot.dayIndex}">
                    Đi tới buổi chưa tập (${escapeHtml(nextPendingSlot.label)})
                  </button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-action="start-next-cycle">
                    Hoàn tất chu kỳ → Sang Chu kỳ ${Math.max(currentCycle, overview.maxCycle) + 1}
                  </button>`
            }
          </div>
        </div>
      </div>`
    : `<div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Kiểm Tra Khớp Cuối Buổi (QRH) & Lưu Nhật Ký</h2>
        </div>
        <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-size:12.5px;color:var(--text-secondary);">
            Nếu có khớp hơi căng tức, chạm đánh dấu để buổi tới tự khóa tăng tạ và bật cảnh báo bảo vệ (êm ái hoàn toàn thì để trống):
          </div>
          <div class="row-actions">${jointCheckHtml}</div>
          <button type="button" class="btn btn-primary btn-block" data-action="finish-workout">
            ${ICONS.check}
            <span>${sessionDraft.isRetake ? "Lưu Kết Quả Ghi Lại & Sang Buổi Kế Tiếp" : "Hoàn Tất Buổi Tập & Sang Buổi Kế Tiếp"}</span>
          </button>
        </div>
      </div>`;

  container.innerHTML = `
    ${otherDraftBannerHtml}
    ${reportHtml}
    ${alertHtml}

    <section class="session-strip" aria-label="Điều khiển buổi tập và tiến độ tuần">
      <div class="training-kpi-bar">
        <div class="training-kpi-badges">
          <span class="badge badge-info">Đã tập: ${overview.totalLogged} buổi</span>
          <span class="badge badge-pass">✓ ${overview.totalPassed} đạt</span>
          <span class="badge ${overview.totalPartial > 0 ? "badge-caution" : ""}">${overview.totalPartial > 0 ? `⚠ ${overview.totalPartial} chưa đạt` : "0 chưa đạt"}</span>
        </div>
        <div class="cycle-controls">
          <select id="sel-active-cycle" class="compact-select cycle-select" aria-label="Chọn chu kỳ">${cycleOptions}</select>
          <button type="button" class="tool-pill" data-action="start-next-cycle" title="Sang chu kỳ mới (toàn bộ lịch sử cũ được giữ nguyên)">+ Chu kỳ mới</button>
        </div>
      </div>

      <div class="week-tabs-grid" role="tablist" aria-label="Chọn tuần trong chu kỳ">
        ${weekTabsHtml}
      </div>

      <div class="day-pills-grid" role="tablist" aria-label="Chọn buổi tập trong tuần">
        ${dayPillsHtml}
      </div>

      <div class="active-day-heading">${escapeHtml(day.name)}</div>

      <div class="session-subbar">
        <div class="session-meta">
          <span class="badge ${
            isReviewMode
              ? reviewLog.sessionStatus === "pass"
                ? "badge-pass"
                : "badge-caution"
              : completedExercises === totalExercises && totalExercises > 0
              ? "badge-pass"
              : "badge-info"
          }">
            ${
              (isReviewMode && reviewLog.sessionStatus === "pass") ||
              (!isReviewMode && completedExercises === totalExercises && totalExercises > 0)
                ? ICONS.check
                : ""
            }
            <span>${isReviewMode ? `Đạt ${completedExercises}/${displayTotalExercises} bài` : `Đã xong ${completedExercises}/${totalExercises} bài`}</span>
          </span>
          ${
            !isReviewMode && sessionDraft.firstActionAt
              ? `<button type="button" class="tool-pill active" data-action="stop-session-clock" title="Chạm để dừng và tắt đồng hồ đếm giờ buổi tập này">
                  ${ICONS.clock}
                  <span id="live-workout-elapsed">${formatElapsedSince(sessionDraft.firstActionAt)}</span>
                  <span>✕</span>
                </button>`
              : !isReviewMode
              ? `<button type="button" class="tool-pill" data-action="start-session-clock" title="Bấm để bắt đầu tính giờ buổi tập (hoặc tự động chạy ngay khi tích hiệp đầu tiên)">
                  ${ICONS.clock}
                  <span>Tính giờ tập</span>
                </button>`
              : ""
          }
          <span>~${estimatedMinutes}p</span>
          ${isDeload ? `<span class="badge badge-caution">Deload -1/3 · 100% tạ</span>` : ""}
          ${isCircuit ? `<span class="badge badge-info">Circuit 1→2→3</span>` : ""}
        </div>
        <div class="row-actions" style="gap:6px;">
          ${
            !isReviewMode &&
            !sessionDraft.playgroundBackup &&
            (hasDraftActivity(sessionDraft) || sessionDraft.firstActionAt)
              ? `<button type="button" class="tool-pill caution" data-action="reset-session-draft" title="Xóa các hiệp bấm thử và đặt lại buổi này về chưa tập">
                  ${ICONS.rotateCcw}
                  <span>Reset buổi</span>
                </button>`
              : ""
          }
          <button type="button" class="tool-pill ${sessionDraft.warmupOpen ? "active" : ""}" data-action="toggle-warmup">
            ${ICONS.flame}
            <span>Khởi động</span>
          </button>
          ${
            !isReviewMode
              ? `<button type="button" class="tool-pill" data-action="simulate-pass-session" title="Chạy thử mô phỏng đạt chuẩn +1 buổi">
                  ${ICONS.zap}
                  <span>Tập thử +1</span>
                </button>`
              : ""
          }
          ${
            sessionDraft.playgroundBackup
              ? `<button type="button" class="tool-pill caution" data-action="restore-playground">
                  ${ICONS.rotateCcw}
                  <span>Thoát thử</span>
                </button>`
              : ""
          }
        </div>
      </div>
      ${
        sessionDraft.warmupOpen
          ? `<ul class="warmup-drawer">
              ${(program.warmup || []).map((w) => `<li>${escapeHtml(w)}</li>`).join("")}
            </ul>`
          : ""
      }
    </section>

    ${reviewBannerHtml}

    <div class="panel divider-list">
      ${exercisesHtml}
    </div>

    ${bottomCardHtml}
  `;

  const cycleSelect = container.querySelector("#sel-active-cycle");
  if (cycleSelect) {
    cycleSelect.addEventListener("change", (e) => {
      const nextC = Math.max(1, Number(e.target.value || 1));
      onMutateProfile((p) => {
        p.currentCycle = nextC;
        p.explicitCycleStart = nextC;
      }, true);
    });
  }

  const ensureUnlockedDraft = () => {
    if (!isReviewMode) {
      return sessionDraft;
    }
    return createWorkoutSessionDraft(profile, { isRetake: true });
  };

  container.onclick = (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || btn.disabled) {
      return;
    }
    const action = btn.dataset.action;

    if (action === "jump-active-draft") {
      const targetC = Math.max(1, Number(btn.dataset.cycle || 1));
      const targetW = Math.max(1, Number(btn.dataset.week || 1));
      const targetD = Math.max(0, Number(btn.dataset.dayIdx || 0));
      onMutateProfile((p) => {
        p.currentCycle = targetC;
        p.currentWeek = targetW;
        p.currentDayIndex = targetD;
      }, true);
      return;
    }

    if (action === "start-session-clock") {
      unlockAudioAndWakeLock();
      sessionDraft.firstActionAt = new Date().toISOString();
      sessionDraft.manualClockStarted = true;
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "stop-session-clock") {
      sessionDraft.firstActionAt = null;
      sessionDraft.manualClockStarted = false;
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "reset-session-draft") {
      if (
        hasDraftActivity(sessionDraft) &&
        !window.confirm("Xóa các hiệp đã tích và đặt lại buổi này về trạng thái chưa tập?")
      ) {
        return;
      }
      stopActiveTimer();
      onClearTimerDock(false);
      onMutateProfile((p) => {
        if (p.sessionDrafts) {
          delete p.sessionDrafts[slotKey];
        }
      }, true);
      return;
    }

    if (action === "discard-other-draft") {
      const targetKey = btn.dataset.slotKey;
      if (!targetKey) {
        return;
      }
      if (!window.confirm("Hủy bản nháp đang tập dở của buổi kia và đặt lại về chưa tập?")) {
        return;
      }
      onMutateProfile((p) => {
        if (p.sessionDrafts) {
          delete p.sessionDrafts[targetKey];
        }
      }, false);
      return;
    }

    if (action === "select-week") {
      const nextW = Number(btn.dataset.week);
      if (nextW === currentWeek) {
        return;
      }
      onMutateProfile((p) => {
        p.currentWeek = nextW;
      }, true);
      return;
    }

    if (action === "select-day") {
      const nextD = Number(btn.dataset.dayIdx);
      if (nextD === dayIndex) {
        return;
      }
      onMutateProfile((p) => {
        p.currentDayIndex = nextD;
      }, true);
      return;
    }

    if (action === "jump-next-pending") {
      const targetW = Number(btn.dataset.week);
      const targetD = Number(btn.dataset.dayIdx);
      onMutateProfile((p) => {
        p.currentWeek = targetW;
        p.currentDayIndex = targetD;
      }, true);
      return;
    }

    if (action === "start-next-cycle") {
      const nextC = Math.max(currentCycle, overview.maxCycle) + 1;
      if (
        !window.confirm(
          `Bắt đầu Chu kỳ ${nextC} (từ Tuần 1)? Toàn bộ lịch sử tập của các chu kỳ trước vẫn được lưu nguyên vẹn.`
        )
      ) {
        return;
      }
      stopActiveTimer();
      onClearTimerDock();
      onMutateProfile((p) => {
        p.currentCycle = nextC;
        p.explicitCycleStart = nextC;
        p.currentWeek = 1;
        p.currentDayIndex = 0;
      }, true);
      return;
    }

    if (action === "retake-slot") {
      const freshRetake = createWorkoutSessionDraft(profile, { isRetake: true });
      freshRetake.firstActionAt = new Date().toISOString();
      onUpdateDraft(freshRetake);
      return;
    }

    if (action === "cancel-retake") {
      onMutateProfile((p) => {
        if (p.sessionDrafts) {
          delete p.sessionDrafts[slotKey];
        }
      }, true);
      return;
    }

    if (action === "dismiss-report") {
      sessionDraft.lastReport = null;
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "toggle-warmup") {
      sessionDraft.warmupOpen = !sessionDraft.warmupOpen;
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "simulate-pass-session") {
      const backup =
        sessionDraft.playgroundBackup ||
        JSON.stringify({
          exerciseStates: profile.exerciseStates,
          currentCycle: getCurrentCycle(profile),
          currentWeek: profile.currentWeek,
          sessionDrafts: profile.sessionDrafts || {}
        });
      const simReports = [];
      onMutateProfile((p) => {
        if (isDeloadWeekActive(program, p.currentWeek)) {
          p.currentWeek = 1;
        }
        for (const ex of day.exercises) {
          const curState = p.exerciseStates[ex.id];
          const prescSim = getEffectivePrescription(
            program,
            day,
            ex,
            curState,
            p.currentWeek,
            p.equipmentProfile
          );
          const targetVal =
            ex.trackingType === "timed_hold"
              ? prescSim.workSec
              : ex.trackingType === "interval"
              ? 1
              : prescSim.reps;
          const perfectSets = Array(prescSim.sets).fill(targetVal);
          const res = evaluateExerciseProgression({
            program,
            day,
            exercise: ex,
            savedState: curState,
            completedSetValues: perfectSets,
            completedBackOffReps: prescSim.backOff ? prescSim.backOff.reps : null,
            loggedRir: ex.targetRir ?? 1,
            currentWeek: p.currentWeek,
            poorSleepRecent: false,
            activeJointAlertIds: [],
            equipmentProfile: p.equipmentProfile
          });
          p.exerciseStates[ex.id] = res.nextState;
          simReports.push({ badgeType: res.badgeType, summary: `[Mô phỏng] ${res.summary}` });
        }
      }, false);
      const refreshed = createWorkoutSessionDraft(profile);
      refreshed.playgroundBackup = backup;
      refreshed.lastReport = simReports;
      onUpdateDraft(refreshed);
      return;
    }

    if (action === "restore-playground") {
      if (!sessionDraft.playgroundBackup) {
        return;
      }
      const parsed = JSON.parse(sessionDraft.playgroundBackup);
      onMutateProfile((p) => {
        p.exerciseStates = parsed.exerciseStates;
        p.currentCycle = parsed.currentCycle || 1;
        p.currentWeek = parsed.currentWeek;
        p.sessionDrafts = parsed.sessionDrafts || {};
      }, true);
      return;
    }

    if (action === "start-timed-hold") {
      const exId = btn.dataset.exId;
      const sourceId = `hold::${exId}`;
      if (getActiveRestSourceId() === sourceId) {
        stopActiveTimer();
        onClearTimerDock(false);
        onUpdateDraft(sessionDraft);
        return;
      }
      const exIdx = day.exercises.findIndex((item) => item.id === exId);
      const ex = day.exercises[exIdx];
      if (!ex) {
        return;
      }
      let workingDraft = sessionDraft;
      if (isReviewMode) {
        if (
          !window.confirm(
            "Buổi tập này đã có bản lưu trong chu kỳ hiện tại. Mở khóa để tập lại / ghi lại buổi này?"
          )
        ) {
          return;
        }
        workingDraft = ensureUnlockedDraft();
      }
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const curProgress = workingDraft.exerciseProgress[ex.id] || [];
      const firstPending = curProgress.findIndex((v) => v === null);
      let startRoundIdx = firstPending;
      if (firstPending === -1) {
        workingDraft.exerciseProgress[ex.id] = Array(presc.sets).fill(null);
        startRoundIdx = 0;
      }
      const roundsToRun = Math.max(1, presc.sets - startRoundIdx);
      const originSnapshot = {
        programId: workingDraft.programId,
        cycle: workingDraft.cycle,
        week: workingDraft.week,
        dayIndex: workingDraft.dayIndex,
        dayId: workingDraft.dayId,
        startedAt: workingDraft.startedAt,
        firstActionAt: workingDraft.firstActionAt,
        isRetake: workingDraft.isRetake,
        exerciseProgress: workingDraft.exerciseProgress,
        backOffProgress: workingDraft.backOffProgress,
        rirSelections: workingDraft.rirSelections,
        selectedJointIssueIds: workingDraft.selectedJointIssueIds,
        activeCircuitPointer: workingDraft.activeCircuitPointer
      };
      startTimedHoldTimer({
        exerciseId: ex.id,
        startRoundIdx,
        totalDisplayRounds: presc.sets,
        rounds: roundsToRun,
        workSec: Number(presc.workSec || ex.workSec || 20),
        restSec: isCircuit ? 0 : Number(presc.restSec ?? ex.restSec ?? 60),
        unilateral: Boolean(ex.unilateral),
        switchSideSec: Number(ex.switchSideSec || 10),
        prepSec: 6,
        title: ex.name,
        onRoundWorkComplete(roundZeroIdx, completedSec) {
          if (onRecordIntervalRound) {
            onRecordIntervalRound({
              originDraft: originSnapshot,
              exId: ex.id,
              roundZeroIdx,
              completedValue: completedSec
            });
          } else {
            workingDraft.exerciseProgress[ex.id][roundZeroIdx] = completedSec;
            onUpdateDraft(workingDraft);
          }
        },
        onUpdate(st, ctrl) {
          onShowTimerDock(st, ctrl);
        },
        onAllComplete() {
          onClearTimerDock(true);
        }
      });
      onUpdateDraft(workingDraft);
      return;
    }

    if (action === "start-jump-rope-timer") {
      const exId = btn.dataset.exId;
      const sourceId = `jumprope::${exId}`;
      if (getActiveRestSourceId() === sourceId) {
        stopActiveTimer();
        onClearTimerDock(false);
        onUpdateDraft(sessionDraft);
        return;
      }
      const exIdx = day.exercises.findIndex((item) => item.id === exId);
      const ex = day.exercises[exIdx];
      if (!ex) {
        return;
      }
      let workingDraft = sessionDraft;
      if (isReviewMode) {
        if (
          !window.confirm(
            "Buổi tập này đã có bản lưu trong chu kỳ hiện tại. Mở khóa để tập lại / ghi lại buổi này?"
          )
        ) {
          return;
        }
        workingDraft = ensureUnlockedDraft();
      }
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const curProgress = workingDraft.exerciseProgress[ex.id] || [];
      const firstPending = curProgress.findIndex((v) => v === null);
      let startRoundIdx = firstPending;
      if (firstPending === -1) {
        workingDraft.exerciseProgress[ex.id] = Array(presc.sets).fill(null);
        startRoundIdx = 0;
      }
      const roundsToRun = Math.max(1, presc.sets - startRoundIdx);
      const originSnapshot = {
        programId: workingDraft.programId,
        cycle: workingDraft.cycle,
        week: workingDraft.week,
        dayIndex: workingDraft.dayIndex,
        dayId: workingDraft.dayId,
        startedAt: workingDraft.startedAt,
        firstActionAt: workingDraft.firstActionAt,
        isRetake: workingDraft.isRetake,
        exerciseProgress: workingDraft.exerciseProgress,
        backOffProgress: workingDraft.backOffProgress,
        rirSelections: workingDraft.rirSelections,
        selectedJointIssueIds: workingDraft.selectedJointIssueIds,
        activeCircuitPointer: workingDraft.activeCircuitPointer
      };
      startIntervalWorkoutTimer({
        exerciseId: ex.id,
        startRoundIdx,
        totalDisplayRounds: presc.sets,
        rounds: roundsToRun,
        workSec: Number(ex.workSec || presc.workSec || 60),
        restSec: Number(presc.restSec ?? ex.restSec ?? 30),
        prepSec: 5,
        title: ex.name,
        onRoundWorkComplete(roundZeroIdx) {
          if (onRecordIntervalRound) {
            onRecordIntervalRound({
              originDraft: originSnapshot,
              exId: ex.id,
              roundZeroIdx,
              completedValue: 1
            });
          } else {
            workingDraft.exerciseProgress[ex.id][roundZeroIdx] = 1;
            onUpdateDraft(workingDraft);
          }
        },
        onUpdate(st, ctrl) {
          onShowTimerDock(st, ctrl);
        },
        onAllComplete() {
          onClearTimerDock(true);
        }
      });
      onUpdateDraft(workingDraft);
      return;
    }

    if (action === "start-transition-rest") {
      const exId = btn.dataset.exId;
      const sourceId = `transition::${exId}`;
      if (getActiveRestSourceId() === sourceId) {
        stopActiveTimer();
        onClearTimerDock(false);
        onUpdateDraft(sessionDraft);
        return;
      }
      const exIdx = day.exercises.findIndex((item) => item.id === exId);
      const ex = day.exercises[exIdx];
      if (!ex) {
        return;
      }
      const prevEx = exIdx > 0 ? day.exercises[exIdx - 1] : null;
      if (!prevEx) {
        return;
      }
      const transSec =
        resolveTransitionRestSec(
          day,
          prevEx,
          ex,
          profile.exerciseStates[prevEx.id],
          profile.audioSettings
        ) || 60;
      const dockLabel = `Nghỉ chuyển bài → ${ex.name}`;
      startRestCountdown(
        transSec,
        dockLabel,
        (st, ctrl) => onShowTimerDock(st, ctrl),
        () => onClearTimerDock(true),
        null,
        null,
        sourceId
      );
      onUpdateDraft(sessionDraft);
      return;
    }

    if (isReviewMode && (action === "tap-set" || action === "tap-backoff")) {
      if (
        !window.confirm(
          "Buổi tập này đã có bản lưu trong chu kỳ hiện tại. Mở khóa để tập lại / ghi lại buổi này?"
        )
      ) {
        return;
      }
      const unlocked = ensureUnlockedDraft();
      onUpdateDraft(unlocked);
      return;
    }

    if (isReviewMode) {
      return;
    }

    if (action === "pick-rir") {
      const exId = btn.dataset.exId;
      sessionDraft.rirSelections[exId] = Number(btn.dataset.rir);
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "toggle-joint") {
      const jId = btn.dataset.jointId;
      const idx = sessionDraft.selectedJointIssueIds.indexOf(jId);
      if (idx === -1) {
        sessionDraft.selectedJointIssueIds.push(jId);
      } else {
        sessionDraft.selectedJointIssueIds.splice(idx, 1);
      }
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "quick-adjust-weight") {
      const exId = btn.dataset.exId;
      const ex = day.exercises.find((item) => item.id === exId);
      const currentState = profile.exerciseStates[exId] || { weight: ex.weight || 0 };
      const input = window.prompt(
        `Nhập mức tạ hiện tại (kg) cho bài "${ex.name}":`,
        String(currentState.weight ?? ex.weight ?? 0)
      );
      if (input === null) {
        return;
      }
      const parsed = Number(input);
      if (Number.isNaN(parsed) || parsed < 0) {
        window.alert(
          "[Nhập mức tạ] -> [Giá trị không hợp lệ] -> [Nhập số không âm, ví dụ 17 hoặc 5]"
        );
        return;
      }
      onMutateProfile((p) => {
        if (!p.exerciseStates[exId]) {
          p.exerciseStates[exId] = { weight: parsed, reps: ex.reps || 1 };
        } else {
          p.exerciseStates[exId].weight = parsed;
        }
      }, false);
      return;
    }

    if (action === "quick-adjust-rest") {
      const exId = btn.dataset.exId;
      const exIdx = day.exercises.findIndex((item) => item.id === exId);
      const ex = day.exercises[exIdx];
      if (!ex) {
        return;
      }
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const input = window.prompt(
        `Nhập thời gian nghỉ cho "${ex.name}" (số giây như 60, 90, 120 hoặc phút:giây như 1:30):`,
        String(presc.restSec ?? ex.restSec ?? 60)
      );
      if (input === null) {
        return;
      }
      const parsedSec = parseRestInputSeconds(input);
      if (parsedSec === null) {
        window.alert(
          "[Nhập thời gian nghỉ] -> [Giá trị không hợp lệ] -> [Nhập số giây từ 0 đến 900 (ví dụ 60, 90, 120) hoặc phút:giây (ví dụ 1:30)]"
        );
        return;
      }
      onMutateProfile((p) => {
        const pDay = p.activeProgram.days[dayIndex];
        const pEx = pDay && pDay.exercises.find((item) => item.id === exId);
        if (isCircuit && pDay) {
          const safeCircuitRest = Math.max(15, parsedSec);
          pDay.circuitRestSec = safeCircuitRest;
          if (pEx) {
            pEx.restSec = safeCircuitRest;
          }
          for (const cEx of pDay.exercises) {
            if (!p.exerciseStates[cEx.id]) {
              p.exerciseStates[cEx.id] = createInitialExerciseState(cEx);
            }
            p.exerciseStates[cEx.id].restSec = safeCircuitRest;
          }
        } else {
          if (pEx) {
            pEx.restSec = parsedSec;
          }
          if (!p.exerciseStates[exId]) {
            p.exerciseStates[exId] = createInitialExerciseState(pEx || ex);
          }
          p.exerciseStates[exId].restSec = parsedSec;
        }
      }, false);
      return;
    }

    if (action === "tap-set") {
      unlockAudioAndWakeLock();
      const exId = btn.dataset.exId;
      const exIdx = Number(btn.dataset.exIdx);
      const setIdx = Number(btn.dataset.setIdx);
      const ex = day.exercises[exIdx];
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const targetNum =
        ex.trackingType === "timed_hold"
          ? presc.workSec
          : ex.trackingType === "interval"
          ? 1
          : presc.reps;

      const cur = sessionDraft.exerciseProgress[exId][setIdx];
      let nextVal;
      if (cur === null) {
        nextVal = targetNum;
      } else if (cur > 1 && ex.trackingType !== "interval") {
        nextVal = cur - 1;
      } else {
        nextVal = null;
      }
      sessionDraft.exerciseProgress[exId][setIdx] = nextVal;

      if (nextVal === null && !hasDraftActivity(sessionDraft) && !sessionDraft.manualClockStarted) {
        sessionDraft.firstActionAt = null;
      }

      if (cur === null && nextVal !== null) {
        if (!sessionDraft.firstActionAt) {
          sessionDraft.firstActionAt = new Date().toISOString();
        }
        const allSetsDone = sessionDraft.exerciseProgress[exId].every(
          (val) => val !== null && val > 0
        );
        const nextEx = day.exercises[exIdx + 1];

        if (isCircuit) {
          const isLastExInCircuit = exIdx === day.exercises.length - 1;
          if (!isLastExInCircuit && nextEx) {
            sessionDraft.activeCircuitPointer = { round: setIdx, exIdx: exIdx + 1 };
            startRestCountdown(
              15,
              `Chuyển tư thế → ${nextEx.name}`,
              (st, ctrl) => onShowTimerDock(st, ctrl),
              () => onClearTimerDock(true)
            );
          } else {
            sessionDraft.activeCircuitPointer = { round: setIdx + 1, exIdx: 0 };
            if (!allSetsDone && presc.restSec > 0) {
              startRestCountdown(
                presc.restSec,
                `Nghỉ cuối vòng ${setIdx + 1}`,
                (st, ctrl) => onShowTimerDock(st, ctrl),
                () => onClearTimerDock(true)
              );
            }
          }
        } else if (
          allSetsDone &&
          presc.backOff &&
          (!sessionDraft.backOffProgress ||
            sessionDraft.backOffProgress[exId] === null ||
            sessionDraft.backOffProgress[exId] === undefined)
        ) {
          startRestCountdown(
            presc.backOff.restBeforeSec,
            `Nghỉ tháo tạ → Back-off ${presc.backOff.weight}kg · ${ex.name}`,
            (st, ctrl) => onShowTimerDock(st, ctrl),
            () => onClearTimerDock(true)
          );
        } else if (!allSetsDone && presc.restSec > 0) {
          startRestCountdown(
            presc.restSec,
            `Nghỉ hiệp ${setIdx + 1} · ${ex.name}`,
            (st, ctrl) => onShowTimerDock(st, ctrl),
            () => onClearTimerDock(true)
          );
        }
      }

      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "tap-backoff") {
      unlockAudioAndWakeLock();
      const exId = btn.dataset.exId;
      const exIdx = Number(btn.dataset.exIdx);
      const ex = day.exercises[exIdx];
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      if (!presc.backOff) {
        return;
      }
      if (!sessionDraft.backOffProgress) {
        sessionDraft.backOffProgress = {};
      }
      const curBo = sessionDraft.backOffProgress[exId] ?? null;
      if (curBo === null) {
        if (!sessionDraft.firstActionAt) {
          sessionDraft.firstActionAt = new Date().toISOString();
        }
        sessionDraft.backOffProgress[exId] = presc.backOff.reps;
      } else {
        const input = window.prompt(
          `Nhập số reps Back-off (${presc.backOff.weight}kg) thực tế đạt được (nhập 0 để bỏ tích):`,
          String(curBo)
        );
        if (input === null) {
          return;
        }
        const parsed = Math.round(Number(input));
        if (Number.isNaN(parsed) || parsed < 0) {
          window.alert(
            "[Hiệp Back-off] -> [Số reps không hợp lệ] -> [Nhập số nguyên không âm, hoặc 0 để bỏ tích]"
          );
          return;
        }
        sessionDraft.backOffProgress[exId] = parsed === 0 ? null : parsed;
        if (!hasDraftActivity(sessionDraft) && !sessionDraft.manualClockStarted) {
          sessionDraft.firstActionAt = null;
        }
      }
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "finish-workout") {
      stopActiveTimer();
      onClearTimerDock();

      const anyMainLogged = Object.values(sessionDraft.exerciseProgress).some((arr) =>
        arr.some((v) => v !== null && v > 0)
      );
      const anyBackOffLogged = Object.values(sessionDraft.backOffProgress || {}).some(
        (v) => v !== null && v > 0
      );
      if (!anyMainLogged && !anyBackOffLogged) {
        window.alert(
          "[Lưu Buổi Tập] -> [Chưa có hiệp nào được tích hoàn thành] -> [Chạm vào các vòng tròn Hiệp 1, Hiệp 2... để ghi nhận trước khi hoàn tất]"
        );
        return;
      }

      const activeJointTagList = [];
      for (const jId of sessionDraft.selectedJointIssueIds) {
        const jObj = JOINT_QRH_CATALOG.find((j) => j.id === jId);
        if (jObj) {
          activeJointTagList.push(...jObj.affectedTags);
        }
      }

      const poorSleep = getRecentPoorSleep(profile);
      const reportItems = [];
      const logExercises = [];

      onMutateProfile((p) => {
        for (const ex of day.exercises) {
          const rawArr = sessionDraft.exerciseProgress[ex.id] || [];
          const normalizedArr = rawArr.map((v) => (v === null ? 0 : Number(v)));
          const curState = p.exerciseStates[ex.id];
          const prescBefore = getEffectivePrescription(
            program,
            day,
            ex,
            curState,
            currentWeek,
            p.equipmentProfile
          );

          const boRaw = sessionDraft.backOffProgress
            ? sessionDraft.backOffProgress[ex.id] ?? null
            : null;
          const loggedRir = sessionDraft.rirSelections[ex.id];

          const result = evaluateExerciseProgression({
            program,
            day,
            exercise: ex,
            savedState: curState,
            completedSetValues: normalizedArr,
            completedBackOffReps: boRaw,
            loggedRir,
            currentWeek,
            poorSleepRecent: poorSleep,
            activeJointAlertIds: activeJointTagList,
            equipmentProfile: p.equipmentProfile
          });

          const outcome = evaluateLoggedExercise({
            exercise: ex,
            prescBefore,
            normalizedArr,
            boRaw,
            loggedRir,
            isDeload
          });

          p.exerciseStates[ex.id] = result.nextState;
          reportItems.push({ badgeType: result.badgeType, summary: result.summary });
          const loggedSets =
            prescBefore.backOff && boRaw !== null && Number(boRaw) > 0
              ? [...normalizedArr, `${boRaw} (xả ${prescBefore.backOff.weight}kg)`]
              : normalizedArr;
          logExercises.push({
            exerciseId: ex.id,
            name: ex.name,
            weight: prescBefore.weight,
            sets: loggedSets,
            targetVal: outcome.targetVal,
            backOffTarget: prescBefore.backOff ? prescBefore.backOff.reps : null,
            rir: loggedRir,
            targetRir: ex.targetRir ?? 0,
            status: outcome.status,
            failReason: outcome.failReason
          });
        }

        const passedCount = logExercises.filter((item) => item.status === "pass").length;
        const totalCount = day.exercises.length;
        const sessionStatus = totalCount > 0 && passedCount === totalCount ? "pass" : "partial";

        const normalizedSnapshotProgress = {};
        for (const ex of day.exercises) {
          const arr = sessionDraft.exerciseProgress[ex.id] || [];
          normalizedSnapshotProgress[ex.id] = arr.map((v) => (v === null ? 0 : Number(v)));
        }
        const normalizedBackOff = {};
        for (const [k, v] of Object.entries(sessionDraft.backOffProgress || {})) {
          normalizedBackOff[k] = v === null || v === undefined ? 0 : Number(v);
        }

        p.activeJointAlerts = [...sessionDraft.selectedJointIssueIds];
        if (!Array.isArray(p.workoutLogs)) {
          p.workoutLogs = [];
        }
        p.workoutLogs.unshift({
          id: `log_${Date.now()}`,
          date: new Date().toISOString(),
          programId: program.id,
          programName: program.name,
          cycle: currentCycle,
          week: currentWeek,
          isDeload,
          dayIndex,
          dayId: day.id,
          dayName: day.name,
          sessionStatus,
          passedCount,
          totalCount,
          jointIssues: [...sessionDraft.selectedJointIssueIds],
          exercises: logExercises,
          snapshot: {
            exerciseProgress: normalizedSnapshotProgress,
            backOffProgress: normalizedBackOff,
            rirSelections: { ...(sessionDraft.rirSelections || {}) },
            selectedJointIssueIds: [...sessionDraft.selectedJointIssueIds]
          }
        });
        if (p.workoutLogs.length > 360) {
          p.workoutLogs.length = 360;
        }

        if (p.sessionDrafts && p.sessionDrafts[slotKey]) {
          delete p.sessionDrafts[slotKey];
        }

        const totalDays = program.days.length;
        const totalWeeks = Math.max(1, Number(program.cycleWeeks || 1));
        if (dayIndex + 1 < totalDays) {
          p.currentDayIndex = dayIndex + 1;
        } else {
          p.currentDayIndex = 0;
          if (currentWeek + 1 > totalWeeks) {
            p.currentWeek = 1;
            p.currentCycle = currentCycle + 1;
            p.explicitCycleStart = currentCycle + 1;
          } else {
            p.currentWeek = currentWeek + 1;
          }
        }
      }, false);

      const nextDraft = resolveActiveSessionDraft(profile);
      nextDraft.lastReport = reportItems;
      onUpdateDraft(nextDraft);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
}
