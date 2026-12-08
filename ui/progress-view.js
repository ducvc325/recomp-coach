import { JOINT_QRH_CATALOG, SKILL_TREES } from "../data/qrh-joints.js";
import { computeTrainingOverview } from "../engine/workout-history.js";
import { ICONS } from "./icons.js";

let historyFilter = {
  status: "all",
  week: "all"
};
let historyLimit = 30;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatLogExerciseHtml(ex) {
  const weightTag = ex.weight > 0 ? ` @ ${ex.weight}kg` : "";
  if (ex.status === "skipped") {
    return `<span class="history-ex-item is-partial">⚠ ${escapeHtml(ex.name)}: <strong>Bỏ qua</strong></span>`;
  }
  if (ex.status === "partial") {
    const reasonTag = ex.failReason ? ` (${escapeHtml(ex.failReason)})` : "";
    return `<span class="history-ex-item is-partial">⚠ ${escapeHtml(ex.name)}: <strong>[${ex.sets.join(", ")}]</strong>${weightTag}${reasonTag}</span>`;
  }
  return `<span class="history-ex-item is-pass">✓ ${escapeHtml(ex.name)}: <strong>[${ex.sets.join(", ")}]</strong>${weightTag}</span>`;
}

export function renderProgressView({
  container,
  profile,
  onMutateProfile,
  onOpenWorkoutSlot
}) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayHabit = (profile.dailyHabits && profile.dailyHabits[todayKey]) || {
    proteinOk: false,
    sleepOk: true,
    jointsOk: true
  };

  const overview = computeTrainingOverview(profile);
  const allNormLogs = overview.allNormalizedLogs || [];
  const totalAllLogs = allNormLogs.length;
  const totalAllPassed = allNormLogs.filter((l) => l.sessionStatus === "pass").length;
  const totalAllPartial = totalAllLogs - totalAllPassed;
  const passRatePct = totalAllLogs > 0 ? Math.round((totalAllPassed / totalAllLogs) * 100) : 0;

  const filteredLogs = allNormLogs.filter((norm) => {
    if (historyFilter.status !== "all" && norm.sessionStatus !== historyFilter.status) {
      return false;
    }
    if (historyFilter.week !== "all" && Number(norm.week) !== Number(historyFilter.week)) {
      return false;
    }
    return true;
  });

  const latestMetric = profile.bodyMetrics && profile.bodyMetrics[0];
  const firstMetric =
    profile.bodyMetrics && profile.bodyMetrics[profile.bodyMetrics.length - 1];

  const weightDelta =
    latestMetric && firstMetric && profile.bodyMetrics.length > 1
      ? (latestMetric.weightKg - firstMetric.weightKg).toFixed(1)
      : null;
  const waistDelta =
    latestMetric &&
    firstMetric &&
    latestMetric.waistCm &&
    firstMetric.waistCm &&
    profile.bodyMetrics.length > 1
      ? (latestMetric.waistCm - firstMetric.waistCm).toFixed(1)
      : null;

  const skillHtml = SKILL_TREES.map((tree) => {
    const unlockedId =
      (profile.unlockedSkillTiers && profile.unlockedSkillTiers[tree.id]) || tree.tiers[0].id;
    return `
      <div class="exercise-row">
        <h3 class="exercise-name">${escapeHtml(tree.name)}</h3>
        <div class="row-actions">
          ${tree.tiers
            .map((t) => {
              const isCur = t.id === unlockedId;
              return `<button type="button" class="chip-btn ${isCur ? "selected" : ""}" data-action="set-skill-tier" data-tree-id="${tree.id}" data-tier-id="${t.id}">
                ${escapeHtml(t.name)} (${escapeHtml(t.target)})
              </button>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }).join("");

  const totalCycleWeeks = Math.max(1, Number((profile.activeProgram && profile.activeProgram.cycleWeeks) || 4));
  const weekFilterChips = [
    `<button type="button" class="chip-btn ${historyFilter.week === "all" ? "selected" : ""}" data-action="filter-log-week" data-week="all">Mọi tuần</button>`,
    ...Array.from({ length: totalCycleWeeks }, (_, idx) => {
      const w = idx + 1;
      const isDl = w === Number(profile.activeProgram && profile.activeProgram.deloadWeek);
      return `<button type="button" class="chip-btn ${String(historyFilter.week) === String(w) ? "selected" : ""}" data-action="filter-log-week" data-week="${w}">Tuần ${w}${isDl ? " (DL)" : ""}</button>`;
    })
  ].join("");

  const visibleLogs = filteredLogs.slice(0, historyLimit);
  const logsHtml =
    visibleLogs.length > 0
      ? visibleLogs
          .map((norm) => {
            const dStr = norm.date
              ? new Date(norm.date).toLocaleDateString("vi-VN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric"
                })
              : "—";
            const isPass = norm.sessionStatus === "pass";
            const canJump =
              Boolean(onOpenWorkoutSlot) &&
              profile.activeProgram &&
              norm.programId === profile.activeProgram.id &&
              norm.dayIndex >= 0;

            return `
              <div class="exercise-row">
                <div class="exercise-top">
                  <div>
                    <strong>${escapeHtml(norm.dayName)}</strong>
                    <div style="font-size:12px;color:var(--text-secondary);">
                      Ngày ${dStr} · Chu kỳ ${norm.cycle} · Tuần ${norm.week}${norm.isDeload ? " (Deload)" : ""}
                    </div>
                  </div>
                  <div class="row-actions" style="gap:6px;">
                    <span class="badge ${isPass ? "badge-pass" : "badge-caution"}">
                      ${isPass ? ICONS.check : ICONS.alert}
                      <span>${isPass ? `Đạt chuẩn (${norm.passedCount}/${norm.totalCount})` : `Chưa đạt (${norm.passedCount}/${norm.totalCount} bài đạt)`}</span>
                    </span>
                    ${
                      canJump
                        ? `<button type="button" class="tool-pill" data-action="jump-to-log" data-cycle="${norm.cycle}" data-week="${norm.week}" data-day-idx="${norm.dayIndex}">Xem bảng tập</button>`
                        : ""
                    }
                  </div>
                </div>
                <div class="history-ex-list">
                  ${norm.exercises.map(formatLogExerciseHtml).join("")}
                </div>
              </div>
            `;
          })
          .join("") +
        (filteredLogs.length > historyLimit
          ? `<div class="panel-body" style="text-align:center;">
              <button type="button" class="btn btn-sm" data-action="load-more-logs">Xem thêm (${filteredLogs.length - historyLimit} buổi còn lại)</button>
            </div>`
          : "")
      : `<div class="panel-body" style="color:var(--text-secondary);">${
          totalAllLogs === 0
            ? "Chưa có buổi tập nào được lưu."
            : "Không có buổi tập nào khớp bộ lọc đang chọn."
        }</div>`;

  const metricsRowsHtml =
    profile.bodyMetrics && profile.bodyMetrics.length > 0
      ? `<table class="data-table">
          <thead>
            <tr>
              <th>Ngày ghi</th>
              <th class="num">Cân nặng (kg)</th>
              <th class="num">Vòng eo rốn (cm)</th>
            </tr>
          </thead>
          <tbody>
            ${profile.bodyMetrics
              .slice(0, 10)
              .map(
                (m) => `<tr>
                  <td>${escapeHtml(m.date)}</td>
                  <td class="num">${m.weightKg}</td>
                  <td class="num">${m.waistCm || "—"}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : "";

  const qrhRowsHtml = JOINT_QRH_CATALOG.map(
    (q) => `<tr>
      <td><strong>${escapeHtml(q.label)}</strong><br><span style="color:var(--text-secondary);">${escapeHtml(q.symptom)}</span></td>
      <td>${escapeHtml(q.cause)}</td>
      <td>${q.actions.map((a) => `• ${escapeHtml(a)}`).join("<br>")}</td>
    </tr>`
  ).join("");

  container.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Tổng Quan Chuyên Cần & Kết Quả Tập Luyện</h2>
        <span class="badge badge-info">Chu kỳ ${overview.currentCycle}: ${overview.cycleDoneSlots}/${overview.cycleTargetSessions} buổi</span>
      </div>
      <div class="panel-body">
        <div class="metrics-row">
          <div class="metric-cell">
            <div class="metric-label">Tổng buổi đã tập</div>
            <div class="metric-val">${totalAllLogs}</div>
          </div>
          <div class="metric-cell">
            <div class="metric-label">Buổi Đạt chuẩn</div>
            <div class="metric-val" style="color:var(--state-pass-fg);">${totalAllPassed}</div>
            ${totalAllLogs > 0 ? `<div style="font-size:12px;color:var(--text-secondary);">Tỷ lệ đạt: ${passRatePct}%</div>` : ""}
          </div>
          <div class="metric-cell">
            <div class="metric-label">Buổi Chưa đạt đủ</div>
            <div class="metric-val" style="color:${totalAllPartial > 0 ? "var(--state-caution-fg)" : "var(--text-primary)"};">${totalAllPartial}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Nhật Ký Buổi Tập (${filteredLogs.length}/${totalAllLogs})</h2>
      </div>
      <div class="panel-body history-filter-wrap">
        <div class="history-filter-bar" role="group" aria-label="Lọc theo kết quả buổi tập">
          <button type="button" class="chip-btn ${historyFilter.status === "all" ? "selected" : ""}" data-action="filter-log-status" data-status="all">Tất cả (${totalAllLogs})</button>
          <button type="button" class="chip-btn ${historyFilter.status === "pass" ? "selected" : ""}" data-action="filter-log-status" data-status="pass">✓ Đạt chuẩn (${totalAllPassed})</button>
          <button type="button" class="chip-btn ${historyFilter.status === "partial" ? "selected" : ""}" data-action="filter-log-status" data-status="partial">⚠ Chưa đạt (${totalAllPartial})</button>
        </div>
        <div class="history-filter-bar" role="group" aria-label="Lọc theo tuần">
          ${weekFilterChips}
        </div>
      </div>
      <div class="divider-list">${logsHtml}</div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">3 Ô Tích Thói Quen Phục Hồi (3 Giây — Hôm nay ${todayKey})</h2>
      </div>
      <div class="panel-body">
        <div class="habit-grid">
          <button type="button" class="habit-toggle ${todayHabit.proteinOk ? "checked" : ""}" data-action="toggle-habit" data-field="proteinOk">
            ${todayHabit.proteinOk ? ICONS.check : ""}<span>Đủ đạm 3 bữa chính</span>
          </button>
          <button type="button" class="habit-toggle ${todayHabit.sleepOk ? "checked" : ""}" data-action="toggle-habit" data-field="sleepOk">
            ${todayHabit.sleepOk ? ICONS.check : ICONS.alert}<span>Ngủ đủ >= 7 tiếng</span>
          </button>
          <button type="button" class="habit-toggle ${todayHabit.jointsOk ? "checked" : ""}" data-action="toggle-habit" data-field="jointsOk">
            ${todayHabit.jointsOk ? ICONS.check : ICONS.alert}<span>Khớp & Cột sống êm ái</span>
          </button>
        </div>
        <div style="font-size:12px;color:var(--text-secondary);margin-top:8px;">
          Nếu hôm nay tắt ô "Ngủ đủ >= 7 tiếng", thuật toán tăng tiến sẽ tự động bảo lưu mức tạ nếu bạn lỡ hụt reps (không hạ tạ oan).
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Theo Dõi Recomposition (Tăng Cơ – Giảm Mỡ Hàng Tuần)</h2>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div class="metrics-row">
          <div class="metric-cell">
            <div class="metric-label">Cân nặng mới nhất</div>
            <div class="metric-val">${latestMetric ? `${latestMetric.weightKg} kg` : "—"}</div>
            ${weightDelta !== null ? `<div style="font-size:12px;color:var(--text-secondary);">Biến thiên: ${weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg</div>` : ""}
          </div>
          <div class="metric-cell">
            <div class="metric-label">Vòng eo ngang rốn</div>
            <div class="metric-val">${latestMetric && latestMetric.waistCm ? `${latestMetric.waistCm} cm` : "—"}</div>
            ${waistDelta !== null ? `<div style="font-size:12px;color:var(--state-pass-fg);">Biến thiên: ${waistDelta > 0 ? `+${waistDelta}` : waistDelta} cm</div>` : ""}
          </div>
          <div class="metric-cell">
            <div class="metric-label">Tổng buổi đã hoàn tất</div>
            <div class="metric-val">${totalAllLogs}</div>
          </div>
        </div>

        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="inp-body-weight">Cân nặng sáng sớm (kg)</label>
            <input id="inp-body-weight" type="number" step="0.1" min="30" max="150" placeholder="Ví dụ: 70.0 hoặc 54.0" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-body-waist">Vòng eo ngang rốn (cm - tùy chọn)</label>
            <input id="inp-body-waist" type="number" step="0.5" min="45" max="130" placeholder="Ví dụ: 79.5" />
          </div>
        </div>
        <div>
          <button type="button" class="btn btn-primary btn-sm" data-action="log-body-metric">Ghi chỉ số tuần này</button>
        </div>
        ${metricsRowsHtml}
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Cây Mở Khóa Bậc Kỹ Năng (Calisthenics Skill Tree)</h2>
      </div>
      <div class="divider-list">${skillHtml}</div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Sổ Tay Tra Cứu Nhanh Bảo Vệ Khớp (QRH)</h2>
      </div>
      <div style="overflow-x:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Triệu chứng</th>
              <th>Nguyên nhân gốc</th>
              <th>Thao tác khắc phục</th>
            </tr>
          </thead>
          <tbody>${qrhRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;

  container.onclick = (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      return;
    }
    const action = btn.dataset.action;

    if (action === "filter-log-status") {
      historyFilter.status = btn.dataset.status || "all";
      historyLimit = 30;
      renderProgressView({ container, profile, onMutateProfile, onOpenWorkoutSlot });
      return;
    }

    if (action === "filter-log-week") {
      historyFilter.week = btn.dataset.week || "all";
      historyLimit = 30;
      renderProgressView({ container, profile, onMutateProfile, onOpenWorkoutSlot });
      return;
    }

    if (action === "load-more-logs") {
      historyLimit += 30;
      renderProgressView({ container, profile, onMutateProfile, onOpenWorkoutSlot });
      return;
    }

    if (action === "jump-to-log") {
      if (onOpenWorkoutSlot) {
        onOpenWorkoutSlot({
          cycle: Number(btn.dataset.cycle || 1),
          week: Number(btn.dataset.week || 1),
          dayIndex: Number(btn.dataset.dayIdx || 0)
        });
      }
      return;
    }

    if (action === "toggle-habit") {
      const field = btn.dataset.field;
      onMutateProfile((p) => {
        if (!p.dailyHabits) {
          p.dailyHabits = {};
        }
        const cur = p.dailyHabits[todayKey] || {
          proteinOk: false,
          sleepOk: true,
          jointsOk: true
        };
        cur[field] = !cur[field];
        p.dailyHabits[todayKey] = cur;
      }, true);
      return;
    }

    if (action === "log-body-metric") {
      const wVal = Number(container.querySelector("#inp-body-weight").value);
      const waistRaw = container.querySelector("#inp-body-waist").value;
      const waistVal = waistRaw ? Number(waistRaw) : null;
      if (!wVal || Number.isNaN(wVal) || wVal < 30 || wVal > 160) {
        window.alert(
          "[Ghi Chỉ Số Cơ Thể] -> [Cân nặng chưa nhập hoặc nằm ngoài 30-160kg] -> [Nhập cân nặng hợp lệ, ví dụ 69.5]"
        );
        return;
      }
      onMutateProfile((p) => {
        if (!p.bodyMetrics) {
          p.bodyMetrics = [];
        }
        p.bodyMetrics.unshift({
          date: todayKey,
          weightKg: Number(wVal.toFixed(1)),
          waistCm: waistVal ? Number(waistVal.toFixed(1)) : null
        });
      }, true);
      return;
    }

    if (action === "set-skill-tier") {
      const treeId = btn.dataset.treeId;
      const tierId = btn.dataset.tierId;
      onMutateProfile((p) => {
        if (!p.unlockedSkillTiers) {
          p.unlockedSkillTiers = {};
        }
        p.unlockedSkillTiers[treeId] = tierId;
      }, true);
    }
  };
}
