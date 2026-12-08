import { JOINT_QRH_CATALOG } from "../data/qrh-joints.js";
import {
  parseTempoSpec,
  startAutoSequenceTimer,
  startRestCountdown,
  startTempoPacemaker,
  stopActiveTimer,
  stopTempoPacemaker,
  unlockAudioAndWakeLock
} from "../engine/audio-timers.js";
import { computeLoadingHint } from "../engine/plates.js";
import {
  evaluateExerciseProgression,
  getEffectivePrescription,
  isDeloadWeekActive
} from "../engine/progression.js";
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

export function createWorkoutSessionDraft(profile) {
  const program = profile.activeProgram;
  const dayIndex = Math.min(profile.currentDayIndex || 0, program.days.length - 1);
  const day = program.days[dayIndex];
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
    week: currentWeek,
    dayIndex,
    dayId: day.id,
    startedAt: new Date().toISOString(),
    warmupOpen: false,
    exerciseProgress,
    backOffProgress,
    rirSelections,
    selectedJointIssueIds: [],
    activeTempoExerciseId: null,
    tempoStatusText: "",
    activeCircuitPointer: { round: 0, exIdx: 0 },
    lastReport: null
  };
}

export function renderWorkoutView({
  container,
  profile,
  sessionDraft,
  onMutateProfile,
  onUpdateDraft,
  onShowTimerDock,
  onClearTimerDock
}) {
  const program = profile.activeProgram;
  const dayIndex = Math.min(profile.currentDayIndex || 0, program.days.length - 1);
  const day = program.days[dayIndex];
  const currentWeek = Number(profile.currentWeek || 1);
  const isDeload = isDeloadWeekActive(program, currentWeek);
  const isCircuit = day.workoutStyle === "circuit";

  if (
    !sessionDraft ||
    sessionDraft.programId !== program.id ||
    sessionDraft.week !== currentWeek ||
    sessionDraft.dayId !== day.id
  ) {
    onUpdateDraft(createWorkoutSessionDraft(profile));
    return;
  }

  const activeAlerts = (profile.activeJointAlerts || [])
    .map((id) => JOINT_QRH_CATALOG.find((j) => j.id === id))
    .filter(Boolean);

  const weekOptions = Array.from({ length: Math.max(1, program.cycleWeeks || 1) }, (_, idx) => {
    const w = idx + 1;
    const dlTag = w === Number(program.deloadWeek) ? " · Deload" : "";
    return `<option value="${w}" ${w === currentWeek ? "selected" : ""}>Tuần ${w}${dlTag}</option>`;
  }).join("");

  const dayOptions = program.days
    .map(
      (d, idx) =>
        `<option value="${idx}" ${idx === dayIndex ? "selected" : ""}>${escapeHtml(d.name)}</option>`
    )
    .join("");

  const alertHtml =
    activeAlerts.length > 0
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
      const mainSetsDone =
        progressArr.length > 0 && progressArr.every((v) => v !== null && Number(v) > 0);
      const isExComplete =
        mainSetsDone && (!hasBackOff || (backOffVal !== null && Number(backOffVal) > 0));
      const firstPendingIdx = progressArr.findIndex((v) => v === null);
      const loadingHint = computeLoadingHint(ex, presc.weight, profile.equipmentProfile);
      const hasTempo = Boolean(parseTempoSpec(ex.tempo));
      const isTempoPlaying = sessionDraft.activeTempoExerciseId === ex.id;
      const isActiveCircuitRow =
        isCircuit &&
        sessionDraft.activeCircuitPointer &&
        sessionDraft.activeCircuitPointer.exIdx === exIdx &&
        progressArr[sessionDraft.activeCircuitPointer.round] === null;

      const unitShort =
        ex.trackingType === "timed_hold"
          ? `${presc.workSec}s`
          : ex.trackingType === "interval"
          ? `${ex.workSec}s/${ex.restSec}s`
          : `${presc.reps}`;

      const restSpec = isCircuit
        ? exIdx === day.exercises.length - 1
          ? `Nghỉ vòng ${formatRestCompact(presc.restSec)}`
          : "Chuyển liền 15s"
        : ex.trackingType === "emom"
        ? "Mỗi đầu phút"
        : `Nghỉ ${formatRestCompact(presc.restSec)}`;

      const weightPillHtml =
        presc.weight > 0
          ? `<button type="button" class="weight-pill" data-action="quick-adjust-weight" data-ex-id="${ex.id}" title="Chạm để sửa mức tạ">
              <span>${presc.weight} kg${presc.atCeiling ? " · Trần" : ""}</span>
              ${ICONS.edit}
            </button>`
          : `<button type="button" class="weight-pill bodyweight" data-action="quick-adjust-weight" data-ex-id="${ex.id}" title="Chạm nếu thêm tạ">
              <span>Bodyweight</span>
              ${ICONS.edit}
            </button>`;

      const setsButtons = progressArr
        .map((doneVal, setIdx) => {
          const targetNum =
            ex.trackingType === "timed_hold"
              ? presc.workSec
              : ex.trackingType === "interval"
              ? 1
              : presc.reps;

          const isNextSet = isCircuit
            ? isActiveCircuitRow && sessionDraft.activeCircuitPointer.round === setIdx
            : setIdx === firstPendingIdx;

          let stateCls = "";
          let circleLabel = "";
          if (doneVal === null) {
            circleLabel =
              ex.trackingType === "timed_hold"
                ? `${presc.workSec}s`
                : ex.trackingType === "interval"
                ? `V${setIdx + 1}`
                : `${presc.reps}`;
          } else if (doneVal >= targetNum) {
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
            captionLabel = `H${setIdx + 1} · T/P`;
          } else if (presc.weight > 0) {
            captionLabel = `${presc.weight}kg`;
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
        const isNextBackOff = firstPendingIdx === -1 && backOffVal === null;
        let boStateCls = "";
        let boCircleLabel = `${boTarget}${presc.backOff.isAmrap ? "+" : ""}`;
        let boCaption = `${presc.backOff.weight}kg · Xả`;
        if (backOffVal !== null) {
          boCircleLabel = `${backOffVal}`;
          if (backOffVal >= boTarget) {
            boStateCls = "done";
          } else {
            boStateCls = "partial";
            boCaption = `${backOffVal}/${boTarget} · Xả`;
          }
        }
        backOffBtnHtml = `
          <span class="backoff-sep" aria-hidden="true"></span>
          <button type="button" class="set-slot backoff-slot ${boStateCls} ${isNextBackOff ? "next-up" : ""}" data-action="tap-backoff" data-ex-id="${ex.id}" data-ex-idx="${exIdx}" aria-label="Hiệp Back-off xả cơ" title="Hiệp Back-off xả cơ (Tempo ${escapeHtml(presc.backOff.tempo)}). Chạm lần 2 để sửa số reps thực tế.">
            <span class="set-circle">${boCircleLabel}</span>
            <span class="set-caption">${boCaption}</span>
          </button>`;
      }

      const backOffSpecText = hasBackOff
        ? ` + 1×${presc.backOff.reps}${presc.backOff.isAmrap ? "+" : ""} xả ${presc.backOff.weight}kg`
        : "";

      const autoTimerBtn =
        ex.trackingType === "emom" ||
        ex.trackingType === "interval" ||
        ex.trackingType === "timed_hold"
          ? `<button type="button" class="tool-pill primary" data-action="run-auto-timer" data-ex-id="${ex.id}">
              ${ICONS.play}
              <span>${ex.unilateral ? "Đếm 2 bên" : "Đếm giờ"}</span>
            </button>`
          : "";

      const tempoBtn = hasTempo
        ? `<button type="button" class="tool-pill tempo-pill ${isTempoPlaying ? "active" : ""}" data-action="toggle-tempo" data-ex-id="${ex.id}" data-tempo="${escapeHtml(ex.tempo)}" title="Bật/tắt tiếng đếm nhịp Tempo">
            ${isTempoPlaying ? ICONS.stop : ICONS.volume}
            <span class="tempo-btn-label">${escapeHtml(isTempoPlaying && sessionDraft.tempoStatusText ? sessionDraft.tempoStatusText : `Nhịp ${ex.tempo}`)}</span>
          </button>`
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
                      return `<button type="button" class="rir-seg-btn ${sel}" data-action="pick-rir" data-ex-id="${ex.id}" data-rir="${r}">${txt}</button>`;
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
            </h2>
            <div class="ex-spec-line">
              ${weightPillHtml}
              <span class="spec-dot">·</span>
              <span>${setRepSpecText}</span>
              <span class="spec-dot">·</span>
              <span>${restSpec}</span>
            </div>
          </div>
          <div class="ex-quick-tools">
            ${autoTimerBtn}
            ${tempoBtn}
          </div>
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
  const completedExercises = day.exercises.filter((ex) => {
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

  container.innerHTML = `
    ${reportHtml}
    ${alertHtml}

    <section class="session-strip" aria-label="Điều khiển buổi tập">
      <div class="session-selectors">
        <select id="sel-active-week" class="compact-select" aria-label="Chọn tuần hiện tại">${weekOptions}</select>
        <select id="sel-active-day" class="compact-select" aria-label="Chọn buổi tập hôm nay">${dayOptions}</select>
      </div>
      <div class="session-subbar">
        <div class="session-meta">
          <span class="badge ${completedExercises === totalExercises && totalExercises > 0 ? "badge-pass" : "badge-info"}">
            ${completedExercises === totalExercises && totalExercises > 0 ? ICONS.check : ""}
            <span>Đã xong ${completedExercises}/${totalExercises} bài</span>
          </span>
          <span>~${estimatedMinutes}p</span>
          ${isDeload ? `<span class="badge badge-caution">Deload -1/3 · 100% tạ</span>` : ""}
          ${isCircuit ? `<span class="badge badge-info">Circuit 1→2→3</span>` : ""}
        </div>
        <div class="row-actions" style="gap:6px;">
          <button type="button" class="tool-pill ${sessionDraft.warmupOpen ? "active" : ""}" data-action="toggle-warmup">
            ${ICONS.flame}
            <span>Khởi động</span>
          </button>
          <button type="button" class="tool-pill" data-action="simulate-pass-session" title="Chạy thử mô phỏng đạt chuẩn +1 buổi">
            ${ICONS.zap}
            <span>Tập thử +1</span>
          </button>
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

    <div class="panel divider-list">
      ${exercisesHtml}
    </div>

    <div class="panel">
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
          <span>Hoàn Tất Buổi Tập & Sang Buổi Kế Tiếp</span>
        </button>
      </div>
    </div>
  `;

  const weekSelect = container.querySelector("#sel-active-week");
  const daySelect = container.querySelector("#sel-active-day");

  weekSelect.addEventListener("change", (e) => {
    const nextW = Number(e.target.value);
    stopActiveTimer();
    stopTempoPacemaker();
    onClearTimerDock();
    onMutateProfile((p) => {
      p.currentWeek = nextW;
    }, true);
  });

  daySelect.addEventListener("change", (e) => {
    const nextD = Number(e.target.value);
    stopActiveTimer();
    stopTempoPacemaker();
    onClearTimerDock();
    onMutateProfile((p) => {
      p.currentDayIndex = nextD;
    }, true);
  });

  container.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      return;
    }
    const action = btn.dataset.action;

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
          currentWeek: profile.currentWeek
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
        p.currentWeek = parsed.currentWeek;
      }, true);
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

    if (action === "toggle-tempo") {
      const exId = btn.dataset.exId;
      const tempoStr = btn.dataset.tempo;
      if (sessionDraft.activeTempoExerciseId === exId) {
        stopTempoPacemaker();
        sessionDraft.activeTempoExerciseId = null;
        sessionDraft.tempoStatusText = "";
        onUpdateDraft(sessionDraft);
        return;
      }
      sessionDraft.activeTempoExerciseId = exId;
      startTempoPacemaker(tempoStr, ({ phaseLabel, repCount }) => {
        sessionDraft.tempoStatusText = `Rep ${repCount}: ${phaseLabel}`;
        const liveLabel = container.querySelector(
          `[data-action="toggle-tempo"][data-ex-id="${exId}"] .tempo-btn-label`
        );
        if (liveLabel) {
          liveLabel.textContent = sessionDraft.tempoStatusText;
        }
      });
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "run-auto-timer") {
      const exId = btn.dataset.exId;
      const exIdx = day.exercises.findIndex((item) => item.id === exId);
      const ex = day.exercises[exIdx];
      const presc = getEffectivePrescription(
        program,
        day,
        ex,
        profile.exerciseStates[ex.id],
        currentWeek,
        profile.equipmentProfile
      );
      const workSec =
        ex.trackingType === "timed_hold" ? presc.workSec : Number(ex.workSec || 40);
      const restSec =
        ex.trackingType === "emom" ? 0 : Number(ex.restSec ?? presc.restSec ?? 20);
      const transitionSec = Number(
        (profile.audioSettings && profile.audioSettings.transitionSeconds) || 75
      );

      startAutoSequenceTimer({
        rounds: presc.sets,
        workSec,
        restSec,
        unilateral: Boolean(ex.unilateral),
        switchSideSec: Number(ex.switchSideSec || 10),
        title:
          ex.trackingType === "emom"
            ? `${ex.name} (${presc.reps} reps/phút)`
            : ex.name,
        onRoundWorkComplete(roundZeroIdx) {
          const targetNum =
            ex.trackingType === "timed_hold"
              ? presc.workSec
              : ex.trackingType === "interval"
              ? 1
              : presc.reps;
          sessionDraft.exerciseProgress[ex.id][roundZeroIdx] = targetNum;
          onUpdateDraft(sessionDraft);
        },
        onUpdate(timerState) {
          onShowTimerDock(timerState, null);
        },
        onAllComplete() {
          const nextEx = day.exercises[exIdx + 1];
          if (nextEx && transitionSec > 0) {
            startRestCountdown(
              transitionSec,
              `Chuyển bài → ${nextEx.name}`,
              (st, ctrl) => onShowTimerDock(st, ctrl),
              () => onClearTimerDock()
            );
          } else {
            onClearTimerDock();
          }
          onUpdateDraft(sessionDraft);
        }
      });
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

      if (cur === null && nextVal !== null) {
        const transitionSec = Number(
          (profile.audioSettings && profile.audioSettings.transitionSeconds) || 75
        );
        const allSetsDone = sessionDraft.exerciseProgress[exId].every(
          (val) => val !== null && val > 0
        );
        const nextEx = day.exercises[exIdx + 1];

        if (isCircuit) {
          const isLastExInCircuit = exIdx === day.exercises.length - 1;
          if (!isLastExInCircuit) {
            sessionDraft.activeCircuitPointer = { round: setIdx, exIdx: exIdx + 1 };
            startRestCountdown(
              15,
              `Chuyển tư thế → ${nextEx.name}`,
              (st, ctrl) => onShowTimerDock(st, ctrl),
              () => onClearTimerDock()
            );
          } else {
            sessionDraft.activeCircuitPointer = { round: setIdx + 1, exIdx: 0 };
            if (presc.restSec > 0) {
              startRestCountdown(
                presc.restSec,
                `Nghỉ cuối vòng ${setIdx + 1}`,
                (st, ctrl) => onShowTimerDock(st, ctrl),
                () => onClearTimerDock()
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
            () => onClearTimerDock()
          );
        } else if (allSetsDone && nextEx && transitionSec > 0) {
          startRestCountdown(
            Math.max(transitionSec, presc.restSec || 0),
            `Chuyển bài → ${nextEx.name}`,
            (st, ctrl) => onShowTimerDock(st, ctrl),
            () => onClearTimerDock()
          );
        } else if (presc.restSec > 0) {
          startRestCountdown(
            presc.restSec,
            `Nghỉ hiệp ${setIdx + 1} · ${ex.name}`,
            (st, ctrl) => onShowTimerDock(st, ctrl),
            () => onClearTimerDock()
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
        sessionDraft.backOffProgress[exId] = presc.backOff.reps;
        const transitionSec = Number(
          (profile.audioSettings && profile.audioSettings.transitionSeconds) || 75
        );
        const nextEx = day.exercises[exIdx + 1];
        if (nextEx && transitionSec > 0) {
          startRestCountdown(
            transitionSec,
            `Chuyển bài → ${nextEx.name}`,
            (st, ctrl) => onShowTimerDock(st, ctrl),
            () => onClearTimerDock()
          );
        }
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
      }
      onUpdateDraft(sessionDraft);
      return;
    }

    if (action === "finish-workout") {
      stopActiveTimer();
      stopTempoPacemaker();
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

          const result = evaluateExerciseProgression({
            program,
            day,
            exercise: ex,
            savedState: curState,
            completedSetValues: normalizedArr,
            completedBackOffReps: boRaw,
            loggedRir: sessionDraft.rirSelections[ex.id],
            currentWeek,
            poorSleepRecent: poorSleep,
            activeJointAlertIds: activeJointTagList,
            equipmentProfile: p.equipmentProfile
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
            rir: sessionDraft.rirSelections[ex.id]
          });
        }

        p.activeJointAlerts = [...sessionDraft.selectedJointIssueIds];
        p.workoutLogs.unshift({
          id: `log_${Date.now()}`,
          date: new Date().toISOString(),
          programName: program.name,
          week: currentWeek,
          isDeload,
          dayName: day.name,
          jointIssues: [...sessionDraft.selectedJointIssueIds],
          exercises: logExercises
        });
        if (p.workoutLogs.length > 120) {
          p.workoutLogs.length = 120;
        }

        const totalDays = program.days.length;
        const totalWeeks = Math.max(1, Number(program.cycleWeeks || 1));
        if (dayIndex + 1 < totalDays) {
          p.currentDayIndex = dayIndex + 1;
        } else {
          p.currentDayIndex = 0;
          p.currentWeek = currentWeek + 1 > totalWeeks ? 1 : currentWeek + 1;
        }
      }, false);

      const nextDraft = createWorkoutSessionDraft(profile);
      nextDraft.lastReport = reportItems;
      onUpdateDraft(nextDraft);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}
