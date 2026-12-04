import { PROGRAM_TEMPLATES } from "../data/templates.js";
import { DEFAULT_EQUIPMENT_PROFILE } from "../engine/plates.js";
import { createInitialExerciseState } from "../engine/progression.js";

const STORAGE_ROOT_KEY = "recomp_coach_multi_store_v1";
const CLOUD_CONFIG_KEY = "recomp_coach_cloud_cfg_v1";
export const DEFAULT_SUPABASE_URL = "https://yudolgzcrxdkyqdqihwm.supabase.co";
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UAUvtIB_nVM7qn3J8PHeUg_5UdiLQxW";

export function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function buildProfileFromTemplate(profileId, displayName, templateId) {
  const tpl =
    PROGRAM_TEMPLATES.find((t) => t.id === templateId) || PROGRAM_TEMPLATES[0];
  const program = cloneDeep(tpl);
  const exerciseStates = {};
  for (const day of program.days) {
    for (const ex of day.exercises) {
      exerciseStates[ex.id] = createInitialExerciseState(ex);
    }
  }

  const isFemalePreset = templateId === "female_38_vip_circuit";
  const equipmentProfile = isFemalePreset
    ? {
        fixedDumbbells: [2, 3, 5],
        kettlebells: [],
        platesPerHandle: [],
        barWeightKg: 0,
        hasBackpack: false,
        maxBackpackKg: 10
      }
    : cloneDeep(DEFAULT_EQUIPMENT_PROFILE);

  return {
    id: profileId,
    displayName,
    theme: "dark",
    activeProgram: program,
    currentWeek: Number(program.defaultStartWeek || 1),
    currentDayIndex: Number(program.defaultStartDayIndex || 0),
    exerciseStates,
    equipmentProfile,
    workoutLogs: [],
    bodyMetrics: [],
    dailyHabits: {},
    unlockedSkillTiers: {
      front_lever: "fl_2",
      handstand: "hs_2",
      lsit_support: "ls_1"
    },
    activeJointAlerts: [],
    pendingSync: false,
    updatedAt: new Date().toISOString()
  };
}

function createInitialStore() {
  const maleProfile = buildProfileFromTemplate(
    "local_v8_nam",
    "Nam 39+ (Recomp V8)",
    "recomp_v8_male_39"
  );
  const femaleProfile = buildProfileFromTemplate(
    "local_vip_nu",
    "Nữ 38+ (Độ Dáng VIP)",
    "female_38_vip_circuit"
  );
  return {
    activeProfileId: maleProfile.id,
    profiles: {
      [maleProfile.id]: maleProfile,
      [femaleProfile.id]: femaleProfile
    }
  };
}

export function loadAppStore() {
  const raw = localStorage.getItem(STORAGE_ROOT_KEY);
  if (!raw) {
    const initial = createInitialStore();
    saveAppStore(initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.profiles || Object.keys(parsed.profiles).length === 0) {
      const fallback = createInitialStore();
      saveAppStore(fallback);
      return fallback;
    }
    if (!parsed.profiles[parsed.activeProfileId]) {
      parsed.activeProfileId = Object.keys(parsed.profiles)[0];
    }
    return parsed;
  } catch (err) {
    throw new Error(
      `[Lưu trữ cục bộ] -> [Dữ liệu JSON bị hỏng: ${err.message}] -> [Dùng nút Khôi phục JSON ở mục Cài đặt hoặc xóa bộ nhớ trang]`
    );
  }
}

export function saveAppStore(store) {
  localStorage.setItem(STORAGE_ROOT_KEY, JSON.stringify(store));
}

export function getActiveProfile(store) {
  return store.profiles[store.activeProfileId];
}

export function updateActiveProfile(store, mutatorFn) {
  const profile = store.profiles[store.activeProfileId];
  mutatorFn(profile);
  profile.updatedAt = new Date().toISOString();
  profile.pendingSync = true;
  saveAppStore(store);
  pushCloudSnapshotQuietly(profile);
  return profile;
}

export function loadCloudConfig() {
  const defaults = {
    supabaseUrl: DEFAULT_SUPABASE_URL,
    supabaseAnonKey: DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    session: null
  };
  const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
  if (!raw) {
    return defaults;
  }
  try {
    const parsed = JSON.parse(raw);
    return {
      supabaseUrl: parsed.supabaseUrl || DEFAULT_SUPABASE_URL,
      supabaseAnonKey: parsed.supabaseAnonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
      session: parsed.session || null
    };
  } catch {
    return defaults;
  }
}

export function saveCloudConfig(cfg) {
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
}

function normalizeUsernameToEmail(username) {
  const clean = String(username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  if (clean.length < 2) {
    throw new Error(
      "[Đăng nhập Đám mây] -> [Tên tài khoản quá ngắn hoặc chứa ký tự đặc biệt] -> [Nhập tối thiểu 2 ký tự chữ/số không dấu]"
    );
  }
  return { clean, email: `${clean}@recomp-group.local` };
}

function validateCloudSetup(cfg) {
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    throw new Error(
      "[Đồng bộ Supabase] -> [Chưa cấu hình URL hoặc Anon Key] -> [Nhập Supabase Project URL và Anon Key ở mục Đám mây trước khi đăng nhập]"
    );
  }
  return cfg.supabaseUrl.replace(/\/+$/, "");
}

export async function cloudSignUpOrSignIn({ mode, username, password, groupCode }) {
  const cfg = loadCloudConfig();
  const baseUrl = validateCloudSetup(cfg);
  const { clean, email } = normalizeUsernameToEmail(username);

  if (!password || String(password).length < 6) {
    throw new Error(
      "[Đăng nhập Đám mây] -> [Mật khẩu/PIN dưới 6 ký tự] -> [Nhập mật khẩu hoặc mã PIN từ 6 ký tự trở lên]"
    );
  }

  const endpoint =
    mode === "signup"
      ? `${baseUrl}/auth/v1/signup`
      : `${baseUrl}/auth/v1/token?grant_type=password`;

  const body =
    mode === "signup"
      ? {
          email,
          password: String(password),
          data: { username: clean, group_code: String(groupCode || "").trim() }
        }
      : {
          email,
          password: String(password)
        };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: cfg.supabaseAnonKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data.msg || data.error_description || data.message || `HTTP ${res.status}`;
    throw new Error(
      `[Xác thực Supabase] -> [${reason}] -> [Kiểm tra lại Tên tài khoản, Mật khẩu/PIN, Mã Nhóm nội bộ và tắt Confirm Email trên Supabase]`
    );
  }

  const accessToken = data.access_token || (data.session && data.session.access_token);
  const userObj = data.user || (data.session && data.session.user);
  if (!accessToken || !userObj) {
    throw new Error(
      "[Xác thực Supabase] -> [Tài khoản chờ xác nhận Email] -> [Vào Supabase Dashboard -> Authentication -> Providers -> Email -> Tắt Confirm Email]"
    );
  }

  cfg.session = {
    accessToken,
    refreshToken: data.refresh_token || "",
    userId: userObj.id,
    username: clean
  };
  saveCloudConfig(cfg);
  return cfg.session;
}

export async function syncWithSupabase(store) {
  const cfg = loadCloudConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.session) {
    throw new Error(
      "[Đồng bộ Đám mây] -> [Chưa có phiên đăng nhập hoạt động] -> [Đăng nhập tài khoản ở mục Đám mây trước khi đồng bộ]"
    );
  }

  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, "");
  const headers = {
    apikey: cfg.supabaseAnonKey,
    Authorization: `Bearer ${cfg.session.accessToken}`,
    "Content-Type": "application/json"
  };

  const getRes = await fetch(
    `${baseUrl}/rest/v1/user_snapshots?user_id=eq.${cfg.session.userId}&select=payload,updated_at`,
    { method: "GET", headers }
  );

  if (!getRes.ok) {
    throw new Error(
      `[Tải dữ liệu Supabase] -> [HTTP ${getRes.status}] -> [Kiểm tra đã chạy file supabase_schema.sql hoặc đăng nhập lại]`
    );
  }

  const rows = await getRes.json();
  const localProfile = getActiveProfile(store);

  if (rows.length > 0 && rows[0].payload && rows[0].payload.id) {
    const remotePayload = rows[0].payload;
    const remoteTime = new Date(rows[0].updated_at || remotePayload.updatedAt || 0).getTime();
    const localTime = new Date(localProfile.updatedAt || 0).getTime();

    if (remoteTime > localTime && !localProfile.pendingSync) {
      remotePayload.pendingSync = false;
      store.profiles[remotePayload.id] = remotePayload;
      store.activeProfileId = remotePayload.id;
      saveAppStore(store);
      return { direction: "pulled", timestamp: rows[0].updated_at };
    }
  }

  const cleanPayload = cloneDeep(localProfile);
  cleanPayload.pendingSync = false;

  const upsertRes = await fetch(`${baseUrl}/rest/v1/user_snapshots`, {
    method: "POST",
    headers: {
      ...headers,
      Prefer: "resolution=merge-duplicates"
    },
    body: JSON.stringify({
      user_id: cfg.session.userId,
      username: cfg.session.username,
      payload: cleanPayload,
      updated_at: new Date().toISOString()
    })
  });

  if (!upsertRes.ok) {
    throw new Error(
      `[Đẩy dữ liệu Supabase] -> [HTTP ${upsertRes.status}] -> [Kiểm tra kết nối mạng hoặc quyền RLS bảng user_snapshots]`
    );
  }

  localProfile.pendingSync = false;
  saveAppStore(store);
  return { direction: "pushed", timestamp: new Date().toISOString() };
}

export function pushCloudSnapshotQuietly(profile) {
  const cfg = loadCloudConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.session || !navigator.onLine) {
    return;
  }
  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, "");
  const cleanPayload = cloneDeep(profile);
  cleanPayload.pendingSync = false;

  fetch(`${baseUrl}/rest/v1/user_snapshots`, {
    method: "POST",
    headers: {
      apikey: cfg.supabaseAnonKey,
      Authorization: `Bearer ${cfg.session.accessToken}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates"
    },
    body: JSON.stringify({
      user_id: cfg.session.userId,
      username: cfg.session.username,
      payload: cleanPayload,
      updated_at: new Date().toISOString()
    })
  })
    .then((res) => {
      if (res.ok) {
        profile.pendingSync = false;
      }
    })
    .catch(() => {});
}

export function exportProfileJson(profile) {
  const blob = new Blob([JSON.stringify(profile, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `recomp-backup-${profile.displayName.replace(/\s+/g, "_")}-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
