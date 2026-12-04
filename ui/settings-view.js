import { PROGRAM_TEMPLATES } from "../data/templates.js";
import { configureAudioPreferences, playMusicalCue } from "../engine/audio-timers.js";
import {
  buildProfileFromTemplate,
  cloudSignUpOrSignIn,
  exportProfileJson,
  loadCloudConfig,
  saveAppStore,
  saveCloudConfig,
  syncWithSupabase
} from "../sync/storage-sync.js";
import { ICONS } from "./icons.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseNumberList(csvStr) {
  return String(csvStr || "")
    .split(/[,\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0);
}

export function renderSettingsView({
  container,
  store,
  profile,
  onMutateProfile,
  onFullReload
}) {
  const eq = profile.equipmentProfile || {};
  const audio = profile.audioSettings || {
    melodyStyle: "victory_arp",
    volumeBoost: 1.35,
    prepSeconds: 7,
    transitionSeconds: 75
  };
  const cloudCfg = loadCloudConfig();
  const profileEntries = Object.values(store.profiles);

  container.innerHTML = `
    <div id="settings-feedback"></div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Chuyển Đổi Người Dùng & Giao Diện</h2>
        <button type="button" class="btn btn-sm" data-action="toggle-theme">
          ${profile.theme === "light" ? ICONS.sun : ICONS.moon}
          <span>Giao diện: ${profile.theme === "light" ? "Sáng" : "Tối"}</span>
        </button>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div class="row-actions">
          ${profileEntries
            .map(
              (p) =>
                `<button type="button" class="chip-btn ${p.id === store.activeProfileId ? "selected" : ""}" data-action="switch-profile" data-pid="${p.id}">
                  ${p.id === store.activeProfileId ? "● " : ""}${escapeHtml(p.displayName)}
                </button>`
            )
            .join("")}
        </div>
        <div class="form-grid" style="border-top:1px solid var(--border-subtle);padding-top:12px;">
          <div class="field">
            <label class="field-label" for="inp-new-prof-name">Tạo thêm hồ sơ người tập mới</label>
            <input id="inp-new-prof-name" type="text" placeholder="Ví dụ: Bà xã / Anh Minh" />
          </div>
          <div class="field">
            <label class="field-label" for="sel-new-prof-tpl">Chọn giáo án khởi đầu</label>
            <select id="sel-new-prof-tpl">
              ${PROGRAM_TEMPLATES.map(
                (t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`
              ).join("")}
            </select>
          </div>
        </div>
        <div>
          <button type="button" class="btn btn-primary btn-sm" data-action="create-profile">+ Tạo Hồ Sơ Người Tập</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Nhạc Chuông Tính Giờ & Chuyển Bài (Chạy Cùng YouTube Music)</h2>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div style="font-size:13px;color:var(--text-secondary);">
          Hệ thống dùng kênh trộn <span class="mono">ambient</span> để phát giai điệu nhạc chuông chồng lên trên <strong>YouTube Music / Spotify</strong> mà không làm tắt nhạc nền.
        </div>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="sel-melody-style">Kiểu giai điệu báo hiệp</label>
            <select id="sel-melody-style">
              <option value="victory_arp" ${audio.melodyStyle === "victory_arp" ? "selected" : ""}>Giai điệu Thể thao Hào hứng (6 nốt)</option>
              <option value="boxing_bell" ${audio.melodyStyle === "boxing_bell" ? "selected" : ""}>Chuông Võ đài Boxing (Rõ nhất khi mở nhạc to)</option>
              <option value="zen_chime" ${audio.melodyStyle === "zen_chime" ? "selected" : ""}>Hòa âm Chuông Thiền / Yoga êm ái</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="sel-vol-boost">Độ lớn vượt nhạc nền</label>
            <select id="sel-vol-boost">
              <option value="1" ${Number(audio.volumeBoost) === 1 ? "selected" : ""}>Vừa phải (100%)</option>
              <option value="1.35" ${Number(audio.volumeBoost) === 1.35 ? "selected" : ""}>Rõ xuyên nhạc nền (135% - Khuyên dùng)</option>
              <option value="1.75" ${Number(audio.volumeBoost) === 1.75 ? "selected" : ""}>Cực đại (175%)</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="inp-prep-sec">Giây chuẩn bị vào tư thế đầu bài</label>
            <input id="inp-prep-sec" type="number" min="3" max="30" value="${audio.prepSeconds ?? 7}" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-trans-sec">Giây nghỉ chuyển sang bài mới</label>
            <input id="inp-trans-sec" type="number" min="0" max="300" value="${audio.transitionSeconds ?? 75}" />
          </div>
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="save-audio-prefs">Lưu Cài Đặt Âm Thanh & Giờ Chuyển</button>
          <button type="button" class="btn btn-sm" data-action="test-melody">${ICONS.music}<span>Nghe thử giai điệu ngay</span></button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Kho Tạ Cá Nhân Tại Nhà (Tính Lắp Đòn Đối Xứng)</h2>
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="inp-eq-fixed">Các cặp Tạ đúc cố định (kg, cách dấu phẩy)</label>
            <input id="inp-eq-fixed" type="text" value="${(eq.fixedDumbbells || []).join(", ")}" placeholder="Ví dụ: 3, 5" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-eq-kb">Tạ ấm Kettlebell (kg)</label>
            <input id="inp-eq-kb" type="text" value="${(eq.kettlebells || []).join(", ")}" placeholder="Ví dụ: 12" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-eq-plates">Các bánh tạ của 1 thanh đòn tháo lắp (kg)</label>
            <input id="inp-eq-plates" type="text" value="${(eq.platesPerHandle || []).join(", ")}" placeholder="Ví dụ: 5, 5, 2, 2" />
          </div>
          <div class="field">
            <label class="field-label" for="inp-eq-bar">Khối lượng vỏ thanh đòn (0 nếu chỉ tính bánh)</label>
            <input id="inp-eq-bar" type="number" step="0.5" min="0" value="${eq.barWeightKg || 0}" />
          </div>
        </div>
        <div class="row-actions">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
            <input id="chk-eq-backpack" type="checkbox" style="width:18px;min-height:18px;" ${eq.hasBackpack ? "checked" : ""} />
            Cho phép dùng Balo đeo bánh tạ lẻ làm cầu nối trung gian (không bị lệch cổ tay)
          </label>
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="save-equipment">Lưu Kho Tạ Cá Nhân</button>
          <button type="button" class="btn btn-sm" data-action="preset-add-15kg">Thử thêm 2 bánh 1.5kg/đòn (4 bánh tổng)</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Đồng Bộ Đám Mây Đa Thiết Bị (Supabase + Mã Nhóm)</h2>
        ${
          cloudCfg.session
            ? `<span class="badge badge-pass">Đã đăng nhập: ${escapeHtml(cloudCfg.session.username)}</span>`
            : `<span class="badge">Đang chạy Offline cục bộ</span>`
        }
      </div>
      <div class="panel-body" style="display:flex;flex-direction:column;gap:12px;">
        ${
          cloudCfg.session
            ? `<div class="banner banner-pass">
                <strong>Đã kết nối đồng bộ đám mây</strong> với tài khoản <span class="mono">${escapeHtml(cloudCfg.session.username)}</span>. Mọi buổi tập và thay đổi giáo án sẽ tự động lưu lên máy chủ Singapore.
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn-primary btn-sm" data-action="cloud-sync-now">${ICONS.refresh}<span>Đồng Bộ Ngay</span></button>
                <button type="button" class="btn btn-sm" data-action="cloud-logout">Đăng xuất khỏi thiết bị này</button>
              </div>`
            : `<div style="font-size:13px;color:var(--text-secondary);">
                Máy chủ đám mây Supabase (Singapore) đã được cấu hình sẵn. Nhập <strong>Tên tài khoản + Mật khẩu/PIN + Mã Nhóm</strong> để đăng ký hoặc đăng nhập đồng bộ trên iPhone, Android và Máy tính.
              </div>
              <div class="form-grid">
                <div class="field">
                  <label class="field-label" for="inp-auth-user">Tên tài khoản (không dấu)</label>
                  <input id="inp-auth-user" type="text" placeholder="Ví dụ: vuduc39 hoặc huong38" />
                </div>
                <div class="field">
                  <label class="field-label" for="inp-auth-pass">Mật khẩu / Mã PIN (>= 6 ký tự)</label>
                  <input id="inp-auth-pass" type="password" placeholder="••••••" />
                </div>
                <div class="field">
                  <label class="field-label" for="inp-auth-group">Mã Nhóm nội bộ (chỉ cần khi Đăng ký mới)</label>
                  <input id="inp-auth-group" type="password" placeholder="Nhập Mã Nhóm nội bộ" />
                </div>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn-primary btn-sm" data-action="cloud-signin">Đăng Nhập Đám Mây</button>
                <button type="button" class="btn btn-sm" data-action="cloud-signup">Đăng Ký Tài Khoản Mới</button>
              </div>`
        }

        <details style="border-top:1px solid var(--border-subtle);padding-top:10px;font-size:13px;">
          <summary style="cursor:pointer;color:var(--text-secondary);font-weight:600;">Cấu hình máy chủ Supabase nâng cao (Đã kết nối sẵn)</summary>
          <div class="form-grid" style="margin-top:10px;">
            <div class="field">
              <label class="field-label" for="inp-sb-url">Supabase Project URL</label>
              <input id="inp-sb-url" type="url" value="${escapeHtml(cloudCfg.supabaseUrl)}" />
            </div>
            <div class="field">
              <label class="field-label" for="inp-sb-key">Supabase Publishable Key</label>
              <input id="inp-sb-key" type="password" value="${escapeHtml(cloudCfg.supabaseAnonKey)}" />
            </div>
          </div>
          <div style="margin-top:10px;">
            <button type="button" class="btn btn-sm" data-action="save-sb-keys">Lưu máy chủ tùy chỉnh</button>
          </div>
        </details>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Sao Lưu & Khôi Phục Trực Tiếp Bằng File JSON</h2>
      </div>
      <div class="panel-body row-actions">
        <button type="button" class="btn btn-sm" data-action="backup-json">${ICONS.download}<span>Tải file Sao lưu (.json)</span></button>
        <label class="btn btn-sm" style="cursor:pointer;">
          ${ICONS.upload}
          <span>Khôi phục từ file (.json)</span>
          <input type="file" id="inp-restore-json" accept=".json" style="display:none;" />
        </label>
      </div>
    </div>
  `;

  const showFeedback = (type, msg) => {
    const box = container.querySelector("#settings-feedback");
    box.innerHTML = `<div class="banner banner-${type}">${escapeHtml(msg)}</div>`;
  };

  container.querySelector("#inp-restore-json").addEventListener("change", (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!imported.activeProgram || !imported.displayName) {
          throw new Error("Không đúng định dạng hồ sơ Recomp Coach");
        }
        const newId = imported.id || `prof_${Date.now()}`;
        imported.id = newId;
        store.profiles[newId] = imported;
        store.activeProfileId = newId;
        saveAppStore(store);
        onFullReload();
      } catch (err) {
        showFeedback(
          "blocked",
          `[Khôi phục JSON] -> [${err.message}] -> [Chọn đúng file sao lưu .json xuất từ ứng dụng]`
        );
      }
    };
    reader.readAsText(file);
  });

  container.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      return;
    }
    const action = btn.dataset.action;

    if (action === "toggle-theme") {
      onMutateProfile((p) => {
        p.theme = p.theme === "light" ? "dark" : "light";
      }, false);
      return;
    }

    if (action === "test-melody") {
      const style = container.querySelector("#sel-melody-style").value;
      const boost = Number(container.querySelector("#sel-vol-boost").value || 1.35);
      configureAudioPreferences({ melodyStyle: style, volumeBoost: boost });
      playMusicalCue("complete");
      return;
    }

    if (action === "save-audio-prefs") {
      const nextAudio = {
        melodyStyle: container.querySelector("#sel-melody-style").value,
        volumeBoost: Number(container.querySelector("#sel-vol-boost").value || 1.35),
        prepSeconds: Math.max(3, Number(container.querySelector("#inp-prep-sec").value || 7)),
        transitionSeconds: Math.max(0, Number(container.querySelector("#inp-trans-sec").value ?? 75))
      };
      configureAudioPreferences(nextAudio);
      onMutateProfile((p) => {
        p.audioSettings = nextAudio;
      }, false);
      playMusicalCue("start_work");
      showFeedback("pass", "Đã lưu giai điệu nhạc chuông và thời gian chuyển bài!");
      return;
    }

    if (action === "switch-profile") {
      store.activeProfileId = btn.dataset.pid;
      saveAppStore(store);
      onFullReload();
      return;
    }

    if (action === "create-profile") {
      const name = container.querySelector("#inp-new-prof-name").value.trim();
      const tplId = container.querySelector("#sel-new-prof-tpl").value;
      if (!name) {
        showFeedback(
          "blocked",
          "[Tạo Hồ Sơ] -> [Tên người tập đang để trống] -> [Nhập tên hiển thị trước khi bấm Tạo Hồ Sơ]"
        );
        return;
      }
      const newId = `prof_${Date.now()}`;
      store.profiles[newId] = buildProfileFromTemplate(newId, name, tplId);
      store.activeProfileId = newId;
      saveAppStore(store);
      onFullReload();
      return;
    }

    if (action === "preset-add-15kg") {
      container.querySelector("#inp-eq-plates").value = "5, 5, 2, 2, 1.5, 1.5";
      showFeedback(
        "info",
        "Đã điền thử tổ hợp có thêm 2 bánh 1.5kg/đòn (4 bánh tổng) — bấm 'Lưu Kho Tạ Cá Nhân' để áp dụng!"
      );
      return;
    }

    if (action === "save-equipment") {
      const fixed = parseNumberList(container.querySelector("#inp-eq-fixed").value);
      const kbs = parseNumberList(container.querySelector("#inp-eq-kb").value);
      const plates = parseNumberList(container.querySelector("#inp-eq-plates").value);
      const barKg = Math.max(0, Number(container.querySelector("#inp-eq-bar").value || 0));
      const hasBp = container.querySelector("#chk-eq-backpack").checked;

      onMutateProfile((p) => {
        p.equipmentProfile = {
          fixedDumbbells: fixed,
          kettlebells: kbs,
          platesPerHandle: plates,
          barWeightKg: barKg,
          hasBackpack: hasBp,
          maxBackpackKg: 24
        };
      }, false);
      showFeedback("pass", "Đã lưu Kho Tạ Cá Nhân! Gợi ý lắp tạ đối xứng ở màn hình Tập Luyện đã được cập nhật.");
      return;
    }

    if (action === "save-sb-keys") {
      const cfg = loadCloudConfig();
      cfg.supabaseUrl = container.querySelector("#inp-sb-url").value.trim();
      cfg.supabaseAnonKey = container.querySelector("#inp-sb-key").value.trim();
      saveCloudConfig(cfg);
      showFeedback("pass", "Đã lưu cấu hình kết nối Supabase trên thiết bị này.");
      return;
    }

    if (action === "cloud-signin" || action === "cloud-signup") {
      try {
        const cfg = loadCloudConfig();
        cfg.supabaseUrl = container.querySelector("#inp-sb-url").value.trim();
        cfg.supabaseAnonKey = container.querySelector("#inp-sb-key").value.trim();
        saveCloudConfig(cfg);

        const username = container.querySelector("#inp-auth-user").value;
        const password = container.querySelector("#inp-auth-pass").value;
        const groupCode = container.querySelector("#inp-auth-group").value;

        await cloudSignUpOrSignIn({
          mode: action === "cloud-signup" ? "signup" : "signin",
          username,
          password,
          groupCode
        });
        const syncRes = await syncWithSupabase(store);
        onFullReload();
        showFeedback(
          "pass",
          `Đăng nhập & đồng bộ thành công (${syncRes.direction === "pulled" ? "Đã tải dữ liệu từ đám mây về máy" : "Đã đẩy hồ sơ hiện tại lên đám mây"}).`
        );
      } catch (err) {
        showFeedback("blocked", err.message);
      }
      return;
    }

    if (action === "cloud-sync-now") {
      try {
        const syncRes = await syncWithSupabase(store);
        onFullReload();
        showFeedback(
          "pass",
          `Đồng bộ hoàn tất lúc ${new Date(syncRes.timestamp).toLocaleTimeString("vi-VN")}.`
        );
      } catch (err) {
        showFeedback("blocked", err.message);
      }
      return;
    }

    if (action === "cloud-logout") {
      const cfg = loadCloudConfig();
      cfg.session = null;
      saveCloudConfig(cfg);
      onFullReload();
      return;
    }

    if (action === "backup-json") {
      exportProfileJson(profile);
    }
  });
}
