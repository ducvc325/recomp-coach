import { JOINT_QRH_CATALOG } from "../data/qrh-joints.js";
import { computeLoadingHint } from "../engine/plates.js";
import {
  evaluateExerciseProgression,
  getEffectivePrescription,
  isDeloadWeekActive
} from "../engine/progression.js";
import {
  parseTempoSpec,
  startAutoSequenceTimer,
  startRestCountdown,
  startTempoPacemaker,
  stopActiveTimer,
  stopTempoPacemaker,
  unlockAudioAndWakeLock
} from "../engine/audio-timers.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
    const dlTag = w === Number(program.deloadWeek) ? " (Deload)" : "";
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
          <h2 class="panel-title">Báo Cáo Tăng Tiến Sau Buổi Tập Vừa Lưu</h2>
          <button class="btn btn-sm" data-action="dismiss-report">Đóng báo cáo</button>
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
      const loadingHint = computeLoadingHint(ex, presc.weight, profile.equipmentProfile);
      const hasTempo = Boolean(parseTempoSpec(ex.tempo));
      const isTempoPlaying = sessionDraft.activeTempoExerciseId === ex.id;
      const isActiveCircuitRow =
        isCircuit &&
        sessionDraft.activeCircuitPointer &&
        sessionDraft.activeCircuitPointer.exIdx === exIdx &&
        progressArr[sessionDraft.activeCircuitPointer.round] === null;

      const unitTarget =
        ex.trackingType === "timed_hold"
          ? `${presc.workSec}s`
          : ex.trackingType === "interval"
          ? `${ex.workSec}s|${ex.restSec}s`
          : `${presc.reps} reps`;

      const weightBadge =
        presc.weight > 0
          ? `<span class="badge badge-info">${presc.weight} kg${presc.atCeiling ? " · KHÓA TRẦN" : ""}</span>`
          : `<span class="badge">Bodyweight / Dây</span>`;

      const stageBadge =
        Array.isArray(ex.cues) && ex.cues.length > 1
          ? `<span class="badge badge-pass">Giai đoạn ${presc.stageIndex + 1}/${ex.cues.length}</span>`
          : "";

      const confirmBadge =
        ex.trackingType !== "interval" && ex.trackingType !== "emom" && !isDeload
          ? `<span class="badge">Xác nhận: ${presc.confirmCount}/${presc.confirmNeeded}</span>`
          : "";

      const setsButtons = progressArr
        .map((doneVal, setIdx) => {
          const targetNum =
            ex.trackingType === "timed_hold"
              ? presc.workSec
              : ex.trackingType === "interval"
              ? 1
              : presc.reps;
          let stateCls = "";
          let mainLabel = "";
          if (doneVal === null) {
            mainLabel =
              ex.trackingType === "timed_hold"
                ? `${presc.workSec}s`
                : ex.trackingType === "interval"
                ? `Vòng ${setIdx + 1}`
                : `${presc.reps}`;
          } else if (doneVal >= targetNum) {
            stateCls = "done";
            mainLabel =
              ex.trackingType === "timed_hold"
                ? `✓ ${doneVal}s`
                : ex.trackingType === "interval"
                ? `✓ Xong`
                : `✓ ${doneVal}`;
          } else {
            stateCls = "partial";
            mainLabel = `${doneVal}/${targetNum}`;
          }
          const subLabel = isCircuit ? `Vòng ${setIdx + 1}` : `Hiệp ${setIdx + 1}`;
          return `<button type="button" class="set-btn ${stateCls}" data-action="tap-set" data-ex-id="${ex.id}" data-ex-idx="${exIdx}" data-set-idx="${setIdx}">
            <span>${mainLabel}</span>
            <span class="set-sub">${subLabel}</span>
          </button>`;
        })
        .join("");

      const autoTimerBtn =
        ex.trackingType === "emom" ||
        ex.trackingType === "interval" ||
        ex.trackingType === "timed_hold"
          ? `<button type="button" class="btn btn-sm btn-primary" data-action="run-auto-timer" data-ex-id="${ex.id}">
              ▶ ${ex.unilateral ? `Tự động 2 Bên (${presc.sets} hiệp × Trái/Phải)` : `Chạy đồng hồ tự động (${presc.sets} hiệp)`}
            </button>`
          : "";

      const tempoBtn = hasTempo
        ? `<button type="button" class="btn btn-sm ${isTempoPlaying ? "btn-primary" : ""}" data-action="toggle-tempo" data-ex-id="${ex.id}" data-tempo="${escapeHtml(ex.tempo)}">
            ${isTempoPlaying ? `⏹ Dừng Tempo (${escapeHtml(sessionDraft.tempoStatusText)})` : `🔊 Nhịp Tempo ${escapeHtml(ex.tempo)}`}
          </button>`
        : "";

      const rirSelector =
        ex.trackingType !== "interval" && ex.trackingType !== "emom"
          ? `<div class="rir-bar">
              <span class="rir-label">RIR thực tế (Chuẩn RIR ${ex.targetRir ?? 1}):</span>
              <div class="rir-chips">
                ${[0, 1, 2, 3]
                  .map((r) => {
                    const sel = Number(sessionDraft.rirSelections[ex.id]) === r ? "selected" : "";
                    const txt = r === 3 ? "3+" : String(r);
                    return `<button type="button" class="chip-btn tabular ${sel}" data-action="pick-rir" data-ex-id="${ex.id}" data-rir="${r}">RIR ${txt}</button>`;
                  })
                  .join("")}
              </div>
            </div>`
          : "";

      return `<div class="exercise-row ${isActiveCircuitRow ? "active-circuit" : ""}">
        <div class="exercise-top">
          <div>
            <h3 class="exercise-name">${escapeHtml(ex.name)}</h3>
            <div class="exercise-meta">
              ${weightBadge}
              <span class="badge">${presc.sets} x ${escapeHtml(unitTarget)}</span>
              <span class="badge">Tempo: ${escapeHtml(ex.tempo || "Chuẩn")}</span>
              <span class="badge">${isCircuit ? (exIdx === day.exercises.length - 1 ? `Nghỉ vòng ${presc.restSec}s` : "Chuyển bài liền") : `Nghỉ ${presc.restSec}s`}</span>
              ${stageBadge}
              ${confirmBadge}
            </div>
          </div>
          <button type="button" class="btn btn-sm" data-action="quick-adjust-weight" data-ex-id="${ex.id}">Sửa kg</button>
        </div>
        ${loadingHint ? `<div class="plate-hint">${escapeHtml(loadingHint)}</div>` : ""}
        <div style="font-size:12px;font-weight:600;color:var(--state-pass-fg);">
          ↻ ${escapeHtml(presc.progressionPreview)}
        </div>
        ${presc.activeCue ? `<div class="cue-box">${escapeHtml(presc.activeCue)}</div>` : ""}
        <div class="row-actions">
          ${autoTimerBtn}
          ${tempoBtn}
        </div>
        <div class="sets-grid">${setsButtons}</div>
        ${rirSelector}
      </div>`;
    })
    .join("");

  const jointCheckHtml = JOINT_QRH_CATALOG.map((j) => {
    const checked = sessionDraft.selectedJointIssueIds.includes(j.id) ? "selected" : "";
    return `<button type="button" class="chip-btn ${checked}" data-action="toggle-joint" data-joint-id="${j.id}">
      ${escapeHtml(j.label)}
    </button>`;
  }).join("");

  container.innerHTML = `
    ${reportHtml}
    ${alertHtml}

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHtml(program.name)}</h2>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
            Ước tính ~${day.estimatedMinutes || 45} phút · Chạm ô hiệp để tích hoàn thành (chạm tiếp để giảm 1 rep nếu hụt)
          </div>
        </div>
        <div class="row-actions">
          ${isDeload ? `<span class="badge badge-caution">TUẦN DELOAD (-1/3 SETS & REPS · GIỮ 100% TẠ)</span>` : ""}
          ${isCircuit ? `<span class="badge badge-info">CHẾ ĐỘ CIRCUIT 1→2→3</span>` : ""}
        </div>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="sel-active-week">Chọn Tuần hiện tại</label>
            <select id="sel-active-week">${weekOptions}</select>
          </div>
          <div class="field">
            <label class="field-label" for="sel-active-day">Chọn Buổi tập hôm nay</label>
            <select id="sel-active-day">${dayOptions}</select>
          </div>
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-sm" data-action="toggle-warmup">
            ${sessionDraft.warmupOpen ? "▲ Thu gọn Khởi động bắt buộc" : "▼ Xem quy trình Khởi động 5-7 phút"}
          </button>
          <button type="button" class="btn btn-sm" data-action="simulate-pass-session" title="Chạy thử mô phỏng đạt chuẩn buổi này để xem tạ/reps tự động tăng mà không lưu vào lịch sử">
            ⚡ Mô phỏng đạt chuẩn +1 lần (Playground)
          </button>
          ${
            sessionDraft.playgroundBackup
              ? `<button type="button" class="btn btn-sm badge-caution" data-action="restore-playground">
                  ↺ Thoát Mô phỏng (Về số thực tế)
                </button>`
              : ""
          }
        </div>
        ${
          sessionDraft.warmupOpen
            ? `<ul style="margin:4px 0 0 18px;padding:0;font-size:13px;color:var(--text-secondary);">
                ${(program.warmup || []).map((w) => `<li>${escapeHtml(w)}</li>`).join("")}
              </ul>`
            : ""
        }
      </div>
    </div>

    <div class="panel divider-list">
      ${exercisesHtml}
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Trạm Kiểm Tra Khớp Cuối Buổi (QRH) & Lưu Nhật Ký</h2>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div style="font-size:13px;color:var(--text-secondary);">
          Nếu hôm nay có khớp nào hơi căng tức, hãy chạm đánh dấu để buổi tới hệ thống tự khóa tăng tạ và nhắc phương án bảo vệ (nếu êm ái hoàn toàn, để trống):
        </div>
        <div class="row-actions">${jointCheckHtml}</div>
        <button type="button" class="btn btn-primary btn-block" data-action="finish-workout">
          ✓ Hoàn Tất Buổi Tập & Chuyển Sang Buổi Kế Tiếp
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
      const backup = sessionDraft.playgroundBackup || JSON.stringify({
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
        window.alert("[Nhập mức tạ] -> [Giá trị không hợp lệ] -> [Nhập số không âm, ví dụ 17 hoặc 5]");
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
        const liveBtn = container.querySelector(
          `[data-action="toggle-tempo"][data-ex-id="${exId}"]`
        );
        if (liveBtn) {
          liveBtn.textContent = `⏹ Dừng (${sessionDraft.tempoStatusText})`;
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
        title: ex.name,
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

    if (action === "finish-workout") {
      stopActiveTimer();
      stopTempoPacemaker();
      onClearTimerDock();

      const anyLogged = Object.values(sessionDraft.exerciseProgress).some((arr) =>
        arr.some((v) => v !== null && v > 0)
      );
      if (!anyLogged) {
        window.alert(
          "[Lưu Buổi Tập] -> [Chưa có hiệp nào được tích hoàn thành] -> [Chạm vào các ô Hiệp 1, Hiệp 2... để ghi nhận trước khi hoàn tất]"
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

          const result = evaluateExerciseProgression({
            program,
            day,
            exercise: ex,
            savedState: curState,
            completedSetValues: normalizedArr,
            loggedRir: sessionDraft.rirSelections[ex.id],
            currentWeek,
            poorSleepRecent: poorSleep,
            activeJointAlertIds: activeJointTagList,
            equipmentProfile: p.equipmentProfile
          });

          p.exerciseStates[ex.id] = result.nextState;
          reportItems.push({ badgeType: result.badgeType, summary: result.summary });
          logExercises.push({
            exerciseId: ex.id,
            name: ex.name,
            weight: prescBefore.weight,
            sets: normalizedArr,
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
