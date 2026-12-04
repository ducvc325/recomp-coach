import { JOINT_QRH_CATALOG, SKILL_TREES } from "../data/qrh-joints.js";
import { ICONS } from "./icons.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderProgressView({ container, profile, onMutateProfile }) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayHabit = (profile.dailyHabits && profile.dailyHabits[todayKey]) || {
    proteinOk: false,
    sleepOk: true,
    jointsOk: true
  };

  const latestMetric = profile.bodyMetrics && profile.bodyMetrics[0];
  const firstMetric =
    profile.bodyMetrics && profile.bodyMetrics[profile.bodyMetrics.length - 1];

  const weightDelta =
    latestMetric && firstMetric && profile.bodyMetrics.length > 1
      ? (latestMetric.weightKg - firstMetric.weightKg).toFixed(1)
      : null;
  const waistDelta =
    latestMetric && firstMetric && latestMetric.waistCm && firstMetric.waistCm && profile.bodyMetrics.length > 1
      ? (latestMetric.waistCm - firstMetric.waistCm).toFixed(1)
      : null;

  const skillHtml = SKILL_TREES.map((tree) => {
    const unlockedId = (profile.unlockedSkillTiers && profile.unlockedSkillTiers[tree.id]) || tree.tiers[0].id;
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

  const logsHtml =
    profile.workoutLogs && profile.workoutLogs.length > 0
      ? profile.workoutLogs
          .slice(0, 15)
          .map((log) => {
            const dStr = new Date(log.date).toLocaleDateString("vi-VN", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric"
            });
            return `
              <div class="exercise-row">
                <div class="exercise-top">
                  <div>
                    <strong>${escapeHtml(log.dayName)}</strong>
                    <div style="font-size:12px;color:var(--text-secondary);">
                      Ngày ${dStr} · Tuần ${log.week}${log.isDeload ? " (Deload)" : ""}
                    </div>
                  </div>
                  <span class="badge badge-pass">${log.exercises.length} bài</span>
                </div>
                <div style="font-size:13px;color:var(--text-secondary);">
                  ${log.exercises
                    .map(
                      (e) =>
                        `${escapeHtml(e.name)}: <strong>[${e.sets.join(", ")}]</strong>${e.weight > 0 ? ` @ ${e.weight}kg` : ""}`
                    )
                    .join(" · ")}
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="panel-body" style="color:var(--text-secondary);">Chưa có buổi tập nào được lưu.</div>`;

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
            <div class="metric-val">${(profile.workoutLogs || []).length}</div>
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
        <h2 class="panel-title">Nhật Ký Buổi Tập Gần Nhất</h2>
      </div>
      <div class="divider-list">${logsHtml}</div>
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

  container.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      return;
    }
    const action = btn.dataset.action;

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
        window.alert("[Ghi Chỉ Số Cơ Thể] -> [Cân nặng chưa nhập hoặc nằm ngoài 30-160kg] -> [Nhập cân nặng hợp lệ, ví dụ 69.5]");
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
  });
}
