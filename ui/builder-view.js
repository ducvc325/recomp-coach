import { PROGRAM_TEMPLATES } from "../data/templates.js";
import { createInitialExerciseState } from "../engine/progression.js";
import { cloneDeep, stampTemplateSyncMetadata } from "../sync/storage-sync.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderBuilderView({ container, profile, onMutateProfile, onResetDraft }) {
  const program = profile.activeProgram;

  const templatesHtml = PROGRAM_TEMPLATES.map(
    (tpl) => `
      <div class="exercise-row">
        <div class="exercise-top">
          <div>
            <h3 class="exercise-name">${escapeHtml(tpl.name)}</h3>
            <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">${escapeHtml(tpl.audience)}</div>
            <div class="exercise-meta">
              <span class="badge">${tpl.days.length} buổi/tuần</span>
              <span class="badge">${tpl.deloadWeek > 0 ? `Chu kỳ ${tpl.cycleWeeks - 1}:1 Deload` : "Không cần Deload"}</span>
            </div>
          </div>
          <button type="button" class="btn btn-sm ${tpl.id === program.id ? "" : "btn-primary"}" data-action="apply-template" data-tpl-id="${tpl.id}">
            ${tpl.id === program.id ? "Đang áp dụng (Nạp lại)" : "Áp dụng mẫu này"}
          </button>
        </div>
      </div>
    `
  ).join("");

  const daysBuilderHtml = program.days
    .map(
      (day, dayIdx) => `
      <div class="panel">
        <div class="panel-header">
          <div style="flex:1;min-width:200px;">
            <input type="text" value="${escapeHtml(day.name)}" data-action="rename-day" data-day-idx="${dayIdx}" aria-label="Tên buổi tập" />
          </div>
          <div class="row-actions">
            <select style="width:auto;" data-action="change-day-style" data-day-idx="${dayIdx}" aria-label="Kiểu tập trong buổi">
              <option value="straight" ${day.workoutStyle !== "circuit" ? "selected" : ""}>Từng bài truyền thống (Straight Sets)</option>
              <option value="circuit" ${day.workoutStyle === "circuit" ? "selected" : ""}>Vòng liên hoàn (Circuit 1→2→3)</option>
            </select>
            <button type="button" class="btn btn-sm btn-primary" data-action="open-ex-modal" data-day-idx="${dayIdx}" data-ex-idx="-1">+ Thêm bài</button>
            <button type="button" class="btn btn-sm" data-action="delete-day" data-day-idx="${dayIdx}">Xóa buổi</button>
          </div>
        </div>
        <div class="divider-list">
          ${day.exercises
            .map(
              (ex, exIdx) => `
              <div style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div>
                  <strong>${escapeHtml(ex.name)}</strong>
                  <div style="font-size:12px;color:var(--text-secondary);">
                    ${ex.trackingType === "emom" ? `${ex.sets} phút × ${ex.reps} reps` : `${ex.sets} hiệp × ${ex.trackingType === "timed_hold" ? `${ex.workSec}s` : `${ex.reps} reps`}`}${ex.backOff ? ` + 1 hiệp Back-off xả cơ (${ex.backOff.reps}+ reps @ ${ex.backOff.weight || 0}kg)` : ""} ·
                    Tạ gốc: ${ex.weight || 0}kg (Bước +${ex.stepKg || 0}kg, Trần ${ex.maxSafeWeight || 0}kg) ·
                    Tempo: ${escapeHtml(ex.tempo || "Chuẩn")}
                  </div>
                </div>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm" data-action="open-ex-modal" data-day-idx="${dayIdx}" data-ex-idx="${exIdx}">Sửa</button>
                  <button type="button" class="btn btn-sm" data-action="delete-ex" data-day-idx="${dayIdx}" data-ex-idx="${exIdx}">Xóa</button>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
    `
    )
    .join("");

  container.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Kho 4 Giáo Án Mẫu Chuẩn Tiếng Việt</h2>
        <div class="row-actions">
          <button type="button" class="btn btn-sm" data-action="export-program-file">Chia sẻ file Giáo án</button>
          <label class="btn btn-sm" style="cursor:pointer;">
            Nhập file Giáo án
            <input type="file" id="inp-import-program" accept=".json" style="display:none;" />
          </label>
        </div>
      </div>
      <div class="divider-list">${templatesHtml}</div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Cấu Hình Chu Kỳ & Deload (Không Cần Code)</h2>
      </div>
      <div class="panel-body">
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="inp-prog-name">Tên giáo án hiện tại</label>
            <input id="inp-prog-name" type="text" value="${escapeHtml(program.name)}" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-cycle-weeks">Tổng số tuần 1 chu kỳ</label>
            <input id="inp-cycle-weeks" type="number" min="1" max="12" value="${program.cycleWeeks || 4}" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-deload-week">Tuần tự động Deload (0 = Tắt)</label>
            <input id="inp-deload-week" type="number" min="0" max="12" value="${program.deloadWeek ?? 4}" />
          </div>
        </div>
        <div style="margin-top:12px;">
          <button type="button" class="btn btn-primary btn-sm" data-action="save-cycle-meta">Lưu cấu hình chu kỳ</button>
          <button type="button" class="btn btn-sm" data-action="add-new-day">+ Thêm Buổi Tập Mới Trong Tuần</button>
        </div>
      </div>
    </div>

    ${daysBuilderHtml}
    <div id="ex-modal-slot"></div>
  `;

  const importInp = container.querySelector("#inp-import-program");
  importInp.addEventListener("change", (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const importedProg = JSON.parse(String(reader.result));
        if (!importedProg.days || !Array.isArray(importedProg.days)) {
          throw new Error("Thiếu danh sách days[]");
        }
        onMutateProfile((p) => {
          p.activeProgram = importedProg;
          p.currentWeek = 1;
          p.currentDayIndex = 0;
          p.exerciseStates = {};
          for (const d of importedProg.days) {
            for (const ex of d.exercises) {
              p.exerciseStates[ex.id] = createInitialExerciseState(ex);
            }
          }
        }, true);
        onResetDraft();
      } catch (err) {
        window.alert(
          `[Nhập Giáo Án] -> [File không đúng cấu trúc: ${err.message}] -> [Chọn đúng file giáo án .json xuất từ ứng dụng]`
        );
      }
    };
    reader.readAsText(file);
  });

  container.querySelectorAll('[data-action="rename-day"]').forEach((inp) => {
    inp.addEventListener("change", (ev) => {
      const idx = Number(ev.target.dataset.dayIdx);
      onMutateProfile((p) => {
        p.activeProgram.days[idx].name = ev.target.value.trim() || `Buổi ${idx + 1}`;
      }, false);
    });
  });

  container.querySelectorAll('[data-action="change-day-style"]').forEach((sel) => {
    sel.addEventListener("change", (ev) => {
      const idx = Number(ev.target.dataset.dayIdx);
      onMutateProfile((p) => {
        p.activeProgram.days[idx].workoutStyle = ev.target.value;
        if (ev.target.value === "circuit" && !p.activeProgram.days[idx].circuitRestSec) {
          p.activeProgram.days[idx].circuitRounds = 3;
          p.activeProgram.days[idx].circuitRestSec = 90;
          p.activeProgram.days[idx].minCircuitRestSec = 60;
        }
      }, true);
      onResetDraft();
    });
  });

  container.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      return;
    }
    const action = btn.dataset.action;

    if (action === "export-program-file") {
      const blob = new Blob([JSON.stringify(program, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `giao-an-${program.id || "custom"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    if (action === "apply-template") {
      const tplId = btn.dataset.tplId;
      const tpl = PROGRAM_TEMPLATES.find((t) => t.id === tplId);
      if (!tpl) {
        return;
      }
      if (
        !window.confirm(
          `Áp dụng mẫu "${tpl.name}" cho hồ sơ "${profile.displayName}"? (Lịch sử nhật ký cũ vẫn được giữ nguyên)`
        )
      ) {
        return;
      }
      onMutateProfile((p) => {
        p.activeProgram = stampTemplateSyncMetadata(cloneDeep(tpl), tpl);
        p.currentWeek = Number(tpl.defaultStartWeek || 1);
        p.currentDayIndex = Number(tpl.defaultStartDayIndex || 0);
        p.exerciseStates = {};
        for (const d of p.activeProgram.days) {
          for (const ex of d.exercises) {
            p.exerciseStates[ex.id] = createInitialExerciseState(ex);
          }
        }
      }, true);
      onResetDraft();
      return;
    }

    if (action === "save-cycle-meta") {
      const newName = container.querySelector("#inp-prog-name").value.trim();
      const cWeeks = Math.max(1, Number(container.querySelector("#inp-cycle-weeks").value || 4));
      const dWeek = Math.max(0, Number(container.querySelector("#inp-deload-week").value || 0));
      onMutateProfile((p) => {
        p.activeProgram.name = newName || p.activeProgram.name;
        p.activeProgram.cycleWeeks = cWeeks;
        p.activeProgram.deloadWeek = dWeek;
        p.activeProgram.deloadStrategy = dWeek > 0 ? "keep_weight_cut_volume" : "none";
        if (p.currentWeek > cWeeks) {
          p.currentWeek = 1;
        }
      }, true);
      onResetDraft();
      return;
    }

    if (action === "add-new-day") {
      onMutateProfile((p) => {
        p.activeProgram.days.push({
          id: `day_${Date.now()}`,
          name: `Buổi ${p.activeProgram.days.length + 1}: Buổi Tập Mới`,
          workoutStyle: "straight",
          estimatedMinutes: 40,
          exercises: []
        });
      }, true);
      onResetDraft();
      return;
    }

    if (action === "delete-day") {
      const dIdx = Number(btn.dataset.dayIdx);
      if (program.days.length <= 1) {
        window.alert("[Xóa Buổi Tập] -> [Giáo án phải có tối thiểu 1 buổi] -> [Sửa bài tập bên trong buổi thay vì xóa buổi cuối cùng]");
        return;
      }
      if (!window.confirm(`Xóa "${program.days[dIdx].name}"?`)) {
        return;
      }
      onMutateProfile((p) => {
        p.activeProgram.days.splice(dIdx, 1);
        if (p.currentDayIndex >= p.activeProgram.days.length) {
          p.currentDayIndex = 0;
        }
      }, true);
      onResetDraft();
      return;
    }

    if (action === "delete-ex") {
      const dIdx = Number(btn.dataset.dayIdx);
      const exIdx = Number(btn.dataset.exIdx);
      onMutateProfile((p) => {
        p.activeProgram.days[dIdx].exercises.splice(exIdx, 1);
      }, true);
      onResetDraft();
      return;
    }

    if (action === "open-ex-modal") {
      const dIdx = Number(btn.dataset.dayIdx);
      const exIdx = Number(btn.dataset.exIdx);
      openExerciseEditorModal({
        slot: container.querySelector("#ex-modal-slot"),
        existing: exIdx >= 0 ? program.days[dIdx].exercises[exIdx] : null,
        onSave(savedEx) {
          onMutateProfile((p) => {
            if (exIdx >= 0) {
              const prevEx = p.activeProgram.days[dIdx].exercises[exIdx];
              const prevState = p.exerciseStates[savedEx.id];
              p.activeProgram.days[dIdx].exercises[exIdx] = savedEx;
              if (!prevState) {
                p.exerciseStates[savedEx.id] = createInitialExerciseState(savedEx);
              } else {
                if (Number(savedEx.weight) !== Number(prevEx.weight)) {
                  prevState.weight = Number(savedEx.weight || 0);
                }
                if (Number(savedEx.reps) !== Number(prevEx.reps)) {
                  prevState.reps = Number(savedEx.reps || 1);
                }
                if (Number(savedEx.workSec) !== Number(prevEx.workSec)) {
                  prevState.workSec = Number(savedEx.workSec || 0);
                }
                if (Number(savedEx.restSec) !== Number(prevEx.restSec)) {
                  prevState.restSec = Number(savedEx.restSec || 60);
                }
                if (savedEx.backOff && !prevState.backOffReps) {
                  prevState.backOffReps = Number(savedEx.backOff.reps || 10);
                }
              }
            } else {
              p.activeProgram.days[dIdx].exercises.push(savedEx);
              p.exerciseStates[savedEx.id] = createInitialExerciseState(savedEx);
            }
          }, true);
          onResetDraft();
        }
      });
    }
  });
}

function openExerciseEditorModal({ slot, existing, onSave }) {
  const ex = existing || {
    id: `ex_${Date.now()}`,
    name: "",
    trackingType: "weighted_reps",
    equipment: "dumbbell_each",
    sets: 3,
    reps: 10,
    minReps: 8,
    maxReps: 12,
    workSec: 30,
    maxWorkSec: 45,
    weight: 0,
    stepKg: 2,
    maxSafeWeight: 16,
    restSec: 90,
    tempo: "3-0-1-0",
    targetRir: 1,
    confirmNeeded: 2,
    cues: [""]
  };

  slot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-panel">
        <h3 style="margin:0;">${existing ? "Chỉnh Sửa Bài Tập" : "Thêm Bài Tập Mới"}</h3>
        <div class="field">
          <label class="field-label" for="m-ex-name">Tên bài tập</label>
          <input id="m-ex-name" type="text" value="${escapeHtml(ex.name)}" placeholder="Ví dụ: Ring Push-up hoặc Goblet Squat" />
        </div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="m-ex-type">Kiểu theo dõi</label>
            <select id="m-ex-type">
              <option value="weighted_reps" ${ex.trackingType === "weighted_reps" ? "selected" : ""}>Tạ + Số lần (Reps)</option>
              <option value="bw_reps" ${ex.trackingType === "bw_reps" ? "selected" : ""}>Bodyweight / Dây (Reps)</option>
              <option value="circuit_reps" ${ex.trackingType === "circuit_reps" ? "selected" : ""}>Bài trong vòng Circuit</option>
              <option value="timed_hold" ${ex.trackingType === "timed_hold" ? "selected" : ""}>Giữ tĩnh đếm giây (Skill/Plank)</option>
              <option value="emom" ${ex.trackingType === "emom" ? "selected" : ""}>EMOM mỗi phút</option>
              <option value="interval" ${ex.trackingType === "interval" ? "selected" : ""}>Interval Nhảy dây / Cardio</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-eq">Dụng cụ tính tạ</label>
            <select id="m-ex-eq">
              <option value="bodyweight" ${ex.equipment === "bodyweight" ? "selected" : ""}>Tay không / Thảm</option>
              <option value="rings" ${ex.equipment === "rings" ? "selected" : ""}>Gymnastic Rings</option>
              <option value="rings_backpack" ${ex.equipment === "rings_backpack" ? "selected" : ""}>Gymnastic Rings + Balo đeo tạ</option>
              <option value="belt_backpack" ${ex.equipment === "belt_backpack" || ex.equipment === "backpack" ? "selected" : ""}>Balo / Đai đeo tạ</option>
              <option value="dumbbell_each" ${ex.equipment === "dumbbell_each" ? "selected" : ""}>2 Tạ đơn (Ghi kg MỖI TAY)</option>
              <option value="dumbbell_pair_total" ${ex.equipment === "dumbbell_pair_total" ? "selected" : ""}>2 Tạ đơn + Balo (Ghi TỔNG kg)</option>
              <option value="dumbbell_single" ${ex.equipment === "dumbbell_single" || ex.equipment === "kettlebell_or_single_db" ? "selected" : ""}>1 Tạ đơn / Tạ ấm Kettlebell</option>
              <option value="band" ${ex.equipment === "band" || ex.equipment === "miniband" ? "selected" : ""}>Dây kháng lực / Miniband</option>
              <option value="jump_rope" ${ex.equipment === "jump_rope" ? "selected" : ""}>Dây nhảy (Jump Rope)</option>
            </select>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="m-ex-sets">Số hiệp (Sets / Vòng)</label>
            <input id="m-ex-sets" type="number" min="1" max="20" value="${ex.sets || 3}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-reps">Số Reps khởi điểm</label>
            <input id="m-ex-reps" type="number" min="1" max="50" value="${ex.reps || 10}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-maxreps">Trần Reps trước khi tăng kg</label>
            <input id="m-ex-maxreps" type="number" min="1" max="60" value="${ex.maxReps || ex.reps || 12}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-worksec">Giây thực hiện (nếu đếm giờ)</label>
            <input id="m-ex-worksec" type="number" min="0" max="600" value="${ex.workSec || 30}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="m-ex-weight">Mức tạ hiện tại (kg)</label>
            <input id="m-ex-weight" type="number" min="0" step="0.5" value="${ex.weight || 0}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-step">Bước tăng tạ (+kg)</label>
            <input id="m-ex-step" type="number" min="0" step="0.5" value="${ex.stepKg || 0}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-maxw">Trần Max An Toàn (kg)</label>
            <input id="m-ex-maxw" type="number" min="0" step="0.5" value="${ex.maxSafeWeight || 0}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-rest">Giờ nghỉ (giây)</label>
            <input id="m-ex-rest" type="number" min="0" max="600" value="${ex.restSec ?? 90}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="m-ex-tempo">Tempo (VD: 3-0-1-1)</label>
            <input id="m-ex-tempo" type="text" value="${escapeHtml(ex.tempo || "3-0-1-0")}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-rir">RIR chuẩn an toàn</label>
            <input id="m-ex-rir" type="number" min="0" max="4" value="${ex.targetRir ?? 1}" />
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-confirm">Số buổi xác nhận kép</label>
            <input id="m-ex-confirm" type="number" min="1" max="4" value="${ex.confirmNeeded || 2}" />
          </div>
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
            <input id="m-ex-unilateral" type="checkbox" style="width:18px;min-height:18px;" ${ex.unilateral ? "checked" : ""} />
            Bài đếm giờ Từng Bên (Tự đếm Bên Trái → 10s đổi bên → Bên Phải cho mỗi hiệp, ví dụ Side Plank)
          </label>
        </div>
        <div class="form-grid">
          <div class="field">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;margin-top:6px;">
              <input id="m-ex-backoff" type="checkbox" style="width:18px;min-height:18px;" ${ex.backOff ? "checked" : ""} />
              Thêm 1 hiệp Back-off xả cơ 0kg ở cuối bài
            </label>
          </div>
          <div class="field">
            <label class="field-label" for="m-ex-backoff-reps">Mục tiêu Reps hiệp Back-off</label>
            <input id="m-ex-backoff-reps" type="number" min="4" max="40" value="${(ex.backOff && ex.backOff.reps) || 10}" />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="m-ex-cue">Ghi chú kỹ thuật (mỗi giai đoạn 1 dòng)</label>
          <textarea id="m-ex-cue" rows="3">${escapeHtml((ex.cues || [""]).join("\n"))}</textarea>
        </div>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="button" class="btn" id="m-btn-cancel">Hủy</button>
          <button type="button" class="btn btn-primary" id="m-btn-save">Lưu bài tập</button>
        </div>
      </div>
    </div>
  `;

  slot.querySelector("#m-btn-cancel").addEventListener("click", () => {
    slot.innerHTML = "";
  });

  slot.querySelector("#m-btn-save").addEventListener("click", () => {
    const name = slot.querySelector("#m-ex-name").value.trim();
    if (!name) {
      window.alert("[Thêm/Sửa Bài Tập] -> [Tên bài tập trống] -> [Nhập tên bài tập trước khi lưu]");
      return;
    }
    const repsVal = Math.max(1, Number(slot.querySelector("#m-ex-reps").value || 10));
    const maxRepsVal = Math.max(repsVal, Number(slot.querySelector("#m-ex-maxreps").value || repsVal));
    const cuesLines = slot
      .querySelector("#m-ex-cue")
      .value.split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const hasBackOffChecked = slot.querySelector("#m-ex-backoff").checked;
    const backOffRepsVal = Math.max(4, Number(slot.querySelector("#m-ex-backoff-reps").value || 10));

    onSave({
      ...ex,
      name,
      trackingType: slot.querySelector("#m-ex-type").value,
      unilateral: slot.querySelector("#m-ex-unilateral").checked,
      switchSideSec: 10,
      backOff: hasBackOffChecked
        ? {
            reps: backOffRepsVal,
            weight: 0,
            restBeforeSec: 90,
            tempo: "1-0-1-0"
          }
        : null,
      equipment: slot.querySelector("#m-ex-eq").value,
      sets: Math.max(1, Number(slot.querySelector("#m-ex-sets").value || 3)),
      reps: repsVal,
      minReps: Math.min(ex.minReps || repsVal, repsVal),
      maxReps: maxRepsVal,
      workSec: Math.max(0, Number(slot.querySelector("#m-ex-worksec").value || 30)),
      maxWorkSec: Math.max(30, Number(slot.querySelector("#m-ex-worksec").value || 30) + 15),
      weight: Math.max(0, Number(slot.querySelector("#m-ex-weight").value || 0)),
      stepKg: Math.max(0, Number(slot.querySelector("#m-ex-step").value || 0)),
      maxSafeWeight: Math.max(0, Number(slot.querySelector("#m-ex-maxw").value || 0)),
      restSec: Math.max(0, Number(slot.querySelector("#m-ex-rest").value ?? 90)),
      tempo: slot.querySelector("#m-ex-tempo").value.trim() || "Chuẩn",
      targetRir: Math.max(0, Number(slot.querySelector("#m-ex-rir").value ?? 1)),
      confirmNeeded: Math.max(1, Number(slot.querySelector("#m-ex-confirm").value || 2)),
      cues: cuesLines.length > 0 ? cuesLines : ["Giữ chuẩn kỹ thuật và kiểm soát nhịp thở."]
    });
    slot.innerHTML = "";
  });
}
