import { PROGRAM_TEMPLATES } from "../data/templates.js";
import { DEFAULT_EQUIPMENT_PROFILE } from "../engine/plates.js";
import { createInitialExerciseState } from "../engine/progression.js";
import { ensureCurrentCycleAligned, hasDraftActivity } from "../engine/workout-history.js";

const STORAGE_ROOT_KEY = "recomp_coach_multi_store_v1";
const CLOUD_CONFIG_KEY = "recomp_coach_cloud_cfg_v1";
export const DEFAULT_SUPABASE_URL = "https://yudolgzcrxdkyqdqihwm.supabase.co";
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UAUvtIB_nVM7qn3J8PHeUg_5UdiLQxW";

let activeRefreshPromise = null;
let draftSyncDebounceId = null;

export function mergeSessionDraftMaps(localDrafts, remoteDrafts) {
  const merged = {};
  const left = localDrafts && typeof localDrafts === "object" ? localDrafts : {};
  const right = remoteDrafts && typeof remoteDrafts === "object" ? remoteDrafts : {};
  const keys = new Set([...Object.keys(right), ...Object.keys(left)]);
  for (const key of keys) {
    const lDraft = left[key];
    const rDraft = right[key];
    const lValid = lDraft && hasDraftActivity(lDraft);
    const rValid = rDraft && hasDraftActivity(rDraft);
    if (lValid && rValid) {
      const lTime = new Date(lDraft.updatedAt || 0).getTime();
      const rTime = new Date(rDraft.updatedAt || 0).getTime();
      merged[key] = lTime >= rTime ? cloneDeep(lDraft) : cloneDeep(rDraft);
    } else if (lValid) {
      merged[key] = cloneDeep(lDraft);
    } else if (rValid) {
      merged[key] = cloneDeep(rDraft);
    }
  }
  return merged;
}

export function mergeWorkoutLogs(localLogs, remoteLogs) {
  const byKey = new Map();
  const addLog = (entry) => {
    if (!entry || typeof entry !== "object") {
      return;
    }
    const key = entry.id
      ? `id::${entry.id}`
      : `sig::${entry.date || ""}|${entry.week || 1}|${entry.dayId || entry.dayName || ""}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, cloneDeep(entry));
      return;
    }
    const existingRichness = (existing.snapshot ? 2 : 0) + Object.keys(existing).length;
    const incomingRichness = (entry.snapshot ? 2 : 0) + Object.keys(entry).length;
    if (incomingRichness > existingRichness) {
      byKey.set(key, cloneDeep(entry));
    }
  };
  for (const item of Array.isArray(remoteLogs) ? remoteLogs : []) {
    addLog(item);
  }
  for (const item of Array.isArray(localLogs) ? localLogs : []) {
    addLog(item);
  }
  return Array.from(byKey.values())
    .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
    .slice(0, 360);
}

export function mergeBodyMetrics(localMetrics, remoteMetrics) {
  const byKey = new Map();
  for (const item of Array.isArray(remoteMetrics) ? remoteMetrics : []) {
    if (item && (item.id || item.date)) {
      byKey.set(String(item.id || item.date), cloneDeep(item));
    }
  }
  for (const item of Array.isArray(localMetrics) ? localMetrics : []) {
    if (item && (item.id || item.date)) {
      byKey.set(String(item.id || item.date), cloneDeep(item));
    }
  }
  return Array.from(byKey.values()).sort(
    (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
  );
}

export function mergeDailyHabits(localHabits, remoteHabits) {
  const merged = {};
  const right = remoteHabits && typeof remoteHabits === "object" ? remoteHabits : {};
  const left = localHabits && typeof localHabits === "object" ? localHabits : {};
  for (const [k, v] of Object.entries(right)) {
    merged[k] = cloneDeep(v);
  }
  for (const [k, v] of Object.entries(left)) {
    merged[k] = merged[k] ? { ...merged[k], ...cloneDeep(v) } : cloneDeep(v);
  }
  return merged;
}

export function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function collectTemplateIds(tpl) {
  const dayIds = [];
  const exerciseIds = [];
  for (const day of tpl.days || []) {
    if (day && day.id) {
      dayIds.push(day.id);
    }
    for (const ex of day.exercises || []) {
      if (ex && ex.id) {
        exerciseIds.push(ex.id);
      }
    }
  }
  return { dayIds, exerciseIds };
}

export function stampTemplateSyncMetadata(program, tpl) {
  const { dayIds, exerciseIds } = collectTemplateIds(tpl || program);
  program.syncedTemplateDayIds = dayIds;
  program.syncedTemplateExerciseIds = exerciseIds;
  return program;
}

export function upgradeProfileBuiltInTemplate(profile) {
  if (!profile || !profile.activeProgram) {
    return false;
  }
  const tpl = PROGRAM_TEMPLATES.find((t) => t.id === profile.activeProgram.id);
  if (!tpl || !tpl.templateVersion) {
    return false;
  }
  const curVer = Number(profile.activeProgram.templateVersion || 0);
  if (curVer >= tpl.templateVersion) {
    return false;
  }

  profile.activeProgram.templateVersion = tpl.templateVersion;
  profile.activeProgram.warmup = cloneDeep(tpl.warmup || profile.activeProgram.warmup);

  const hasTrackedDays = Array.isArray(profile.activeProgram.syncedTemplateDayIds);
  const trackedDaySet = new Set(profile.activeProgram.syncedTemplateDayIds || []);
  const hasTrackedExercises = Array.isArray(profile.activeProgram.syncedTemplateExerciseIds);
  const trackedExerciseSet = new Set(profile.activeProgram.syncedTemplateExerciseIds || []);

  if (!Array.isArray(profile.activeProgram.days)) {
    profile.activeProgram.days = [];
  }
  if (!profile.exerciseStates) {
    profile.exerciseStates = {};
  }

  if (tpl.id === "recomp_v8_male_39" && curVer < 17) {
    const d4 = profile.activeProgram.days.find((d) => d.id === "v8_d4");
    const tplD4 = tpl.days.find((d) => d.id === "v8_d4");
    if (d4 && tplD4) {
      if (!Array.isArray(d4.exercises)) {
        d4.exercises = [];
      }
      d4.exercises = d4.exercises.filter((e) => e.id !== "v8_hollow");
      const tplLsit = tplD4.exercises.find((e) => e.id === "v8_lsit");
      if (tplLsit && !d4.exercises.some((e) => e.id === "v8_lsit")) {
        d4.exercises.unshift(cloneDeep(tplLsit));
        if (!profile.exerciseStates.v8_lsit) {
          profile.exerciseStates.v8_lsit = createInitialExerciseState(tplLsit);
        }
      }
      if (d4.name === "Thứ 5: Lower B — Chuỗi Sau & Paused Squat Phá Trần") {
        d4.name = tplD4.name;
      }
    }
    if (!profile.unlockedSkillTiers) {
      profile.unlockedSkillTiers = {};
    }
    if (!profile.unlockedSkillTiers.lsit_support || profile.unlockedSkillTiers.lsit_support === "ls_1") {
      profile.unlockedSkillTiers.lsit_support = "ls_4";
    }
  }

  if (tpl.id === "recomp_v8_male_39" && curVer < 18) {
    const d2 = profile.activeProgram.days.find((d) => d.id === "v8_d2");
    const tplD2 = tpl.days.find((d) => d.id === "v8_d2");
    if (d2 && tplD2) {
      if (!Array.isArray(d2.exercises)) {
        d2.exercises = [];
      }
      const tplLatD2 = tplD2.exercises.find((e) => e.id === "v8_lat_d2");
      if (tplLatD2 && !d2.exercises.some((e) => e.id === "v8_lat_d2")) {
        const pallofIdx = d2.exercises.findIndex((e) => e.id === "v8_pallof");
        const insertAt = pallofIdx >= 0 ? pallofIdx : d2.exercises.length;
        d2.exercises.splice(insertAt, 0, cloneDeep(tplLatD2));
        if (!profile.exerciseStates.v8_lat_d2) {
          const baseLatState = createInitialExerciseState(tplLatD2);
          const existingLat = profile.exerciseStates.v8_lat;
          if (existingLat) {
            baseLatState.weight = Number(existingLat.weight ?? baseLatState.weight);
            baseLatState.reps = Number(existingLat.reps ?? baseLatState.reps);
            baseLatState.stageIndex = Number(existingLat.stageIndex ?? 0);
            baseLatState.restSec = Number(existingLat.restSec ?? baseLatState.restSec);
            baseLatState.maintenanceSets = existingLat.maintenanceSets ?? null;
          }
          profile.exerciseStates.v8_lat_d2 = baseLatState;
        }
      }
      if (d2.name === "Thứ 3: Lower A — Đùi Trước & Mông (Không Nén Lưng)") {
        d2.name = tplD2.name;
      }
      d2.estimatedMinutes = tplD2.estimatedMinutes;
    }
  }

  if (tpl.id === "recomp_v8_male_39" && curVer < 19) {
    const d3 = profile.activeProgram.days.find((d) => d.id === "v8_d3");
    const hkr = d3 && Array.isArray(d3.exercises)
      ? d3.exercises.find((e) => e.id === "v8_hkr")
      : null;
    if (hkr && hkr.tempo === "2-1-3-0") {
      hkr.tempo = "3-0-2-1";
    }
  }

  if (tpl.id === "recomp_v8_male_39" && curVer < 21) {
    const d1 = profile.activeProgram.days.find((d) => d.id === "v8_d1");
    const tplD1 = tpl.days.find((d) => d.id === "v8_d1");
    if (d1 && tplD1) {
      d1.estimatedMinutes = tplD1.estimatedMinutes;
    }
    const d5 = profile.activeProgram.days.find((d) => d.id === "v8_d5");
    const tplD5 = tpl.days.find((d) => d.id === "v8_d5");
    if (d5 && tplD5) {
      d5.estimatedMinutes = tplD5.estimatedMinutes;
    }
    const d6 = profile.activeProgram.days.find((d) => d.id === "v8_d6");
    const tplD6 = tpl.days.find((d) => d.id === "v8_d6");
    if (d6 && tplD6) {
      d6.estimatedMinutes = tplD6.estimatedMinutes;
      if (d6.name === "Thứ 7: Nghỉ Chủ Động (~20p: Wall Handstand, Prehab & ~100 kcal)") {
        d6.name = tplD6.name;
      }
    }
    const jrSpecs = {
      v8_jr1: { workSec: 90, restSec: 30, oldRest: 30 },
      v8_jr2: { workSec: 90, restSec: 30, oldRest: 25 },
      v8_jr3: { workSec: 120, restSec: 30, oldRest: 20 }
    };
    for (const [jrId, spec] of Object.entries(jrSpecs)) {
      const st = profile.exerciseStates[jrId];
      if (st) {
        st.workSec = spec.workSec;
        if (!st.restSec || st.restSec === spec.oldRest) {
          st.restSec = spec.restSec;
        }
      }
    }
  }

  if (tpl.id === "recomp_v8_male_39" && curVer < 22) {
    const restMigrations = {
      v8_rpu: { oldRest: 150, newRest: 120 },
      v8_rfp: { oldRest: 90, newRest: 60 },
      v8_calf: { oldRest: 90, newRest: 75 },
      v8_dip: { oldRest: 120, newRest: 150 },
      v8_hkr: { oldRest: 90, newRest: 75 },
      v8_goblet: { oldRest: 120, newRest: 150 },
      v8_slbridge: { oldRest: 75, newRest: 60 },
      v8_diamond: { oldRest: 90, newRest: 120 },
      v8_hs: { oldRest: 75, newRest: 90 }
    };
    for (const [exId, spec] of Object.entries(restMigrations)) {
      const st = profile.exerciseStates[exId];
      if (st && (st.stageIndex || 0) === 0 && st.restSec === spec.oldRest) {
        st.restSec = spec.newRest;
      }
    }
  }

  if (tpl.id === "male_home_foundation" && curVer < 3) {
    const stBridge = profile.exerciseStates.mhf_bridge;
    if (stBridge && (stBridge.stageIndex || 0) === 0 && stBridge.restSec === 75) {
      stBridge.restSec = 60;
    }
  }

  for (let dayIdx = 0; dayIdx < tpl.days.length; dayIdx += 1) {
    const tplDay = tpl.days[dayIdx];
    let targetDay = profile.activeProgram.days.find((d) => d.id === tplDay.id);
    if (!targetDay) {
      if (hasTrackedDays && !trackedDaySet.has(tplDay.id)) {
        const newDay = cloneDeep(tplDay);
        const insertAt = Math.min(dayIdx, profile.activeProgram.days.length);
        profile.activeProgram.days.splice(insertAt, 0, newDay);
        for (const newEx of newDay.exercises || []) {
          if (!profile.exerciseStates[newEx.id]) {
            profile.exerciseStates[newEx.id] = createInitialExerciseState(newEx);
          }
        }
        targetDay = newDay;
      } else {
        continue;
      }
    }
    if (!Array.isArray(targetDay.exercises)) {
      targetDay.exercises = [];
    }

    for (let exIdx = 0; exIdx < tplDay.exercises.length; exIdx += 1) {
      const tplEx = tplDay.exercises[exIdx];
      const targetEx = targetDay.exercises.find((e) => e.id === tplEx.id);
      if (!targetEx) {
        if (hasTrackedExercises && !trackedExerciseSet.has(tplEx.id)) {
          const insertAt = Math.min(exIdx, targetDay.exercises.length);
          targetDay.exercises.splice(insertAt, 0, cloneDeep(tplEx));
          if (!profile.exerciseStates[tplEx.id]) {
            profile.exerciseStates[tplEx.id] = createInitialExerciseState(tplEx);
          }
        }
        continue;
      }
      const oldSets = targetEx.sets;
      targetEx.name = tplEx.name;
      targetEx.equipment = tplEx.equipment;
      targetEx.trackingType = tplEx.trackingType;
      targetEx.unilateral = Boolean(tplEx.unilateral);
      targetEx.switchSideSec = Number(tplEx.switchSideSec || 10);
      targetEx.sets = tplEx.sets;
      targetEx.minReps = tplEx.minReps;
      targetEx.maxReps = tplEx.maxReps;
      if (tplEx.workSec !== undefined) {
        targetEx.workSec = tplEx.workSec;
      }
      if (tplEx.maxWorkSec !== undefined) {
        targetEx.maxWorkSec = tplEx.maxWorkSec;
      }
      targetEx.stepKg = tplEx.stepKg;
      targetEx.maxSafeWeight = tplEx.maxSafeWeight;
      targetEx.restSec = tplEx.restSec;
      if (tplEx.transitionSec !== undefined) {
        targetEx.transitionSec = tplEx.transitionSec;
      }
      targetEx.confirmNeeded = tplEx.confirmNeeded;
      if (tplEx.skillTreeId !== undefined) {
        targetEx.skillTreeId = tplEx.skillTreeId;
      }
      if (Array.isArray(tplEx.jointTags)) {
        targetEx.jointTags = cloneDeep(tplEx.jointTags);
      }
      targetEx.backOff = tplEx.backOff ? cloneDeep(tplEx.backOff) : null;
      targetEx.cues = cloneDeep(tplEx.cues);

      const st = profile.exerciseStates[tplEx.id];
      if (!st) {
        profile.exerciseStates[tplEx.id] = createInitialExerciseState(tplEx);
      } else {
        if (tplEx.id === "v8_wpu" && oldSets === 6 && st.reps < 4) {
          st.reps = tplEx.reps;
        }
        if (tplEx.backOff && !st.backOffReps) {
          st.backOffReps = Number(tplEx.backOff.reps || 10);
        }
      }
    }
  }

  const { dayIds, exerciseIds } = collectTemplateIds(tpl);
  profile.activeProgram.syncedTemplateDayIds = Array.from(
    new Set([...trackedDaySet, ...dayIds])
  );
  profile.activeProgram.syncedTemplateExerciseIds = Array.from(
    new Set([...trackedExerciseSet, ...exerciseIds])
  );

  return true;
}

export function buildProfileFromTemplate(profileId, displayName, templateId) {
  const tpl =
    PROGRAM_TEMPLATES.find((t) => t.id === templateId) || PROGRAM_TEMPLATES[0];
  const program = stampTemplateSyncMetadata(cloneDeep(tpl), tpl);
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
    currentCycle: 1,
    currentWeek: Number(program.defaultStartWeek || 1),
    currentDayIndex: Number(program.defaultStartDayIndex || 0),
    exerciseStates,
    sessionDrafts: {},
    equipmentProfile,
    audioSettings: {
      melodyStyle: "victory_arp",
      volumeBoost: 1.35,
      prepSeconds: 7,
      transitionSeconds: 75
    },
    workoutLogs: [],
    bodyMetrics: [],
    dailyHabits: {},
    unlockedSkillTiers: {
      front_lever: "fl_2",
      handstand: "hs_2",
      lsit_support: templateId === "recomp_v8_male_39" ? "ls_4" : "ls_1"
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
    let upgradedAny = false;
    for (const prof of Object.values(parsed.profiles)) {
      if (!prof.currentCycle || Number(prof.currentCycle) < 1) {
        prof.currentCycle = 1;
      }
      if (!prof.sessionDrafts || typeof prof.sessionDrafts !== "object") {
        prof.sessionDrafts = {};
      }
      for (const [dKey, dVal] of Object.entries(prof.sessionDrafts)) {
        if (!dVal || (!hasDraftActivity(dVal) && !dVal.manualClockStarted)) {
          delete prof.sessionDrafts[dKey];
          upgradedAny = true;
        }
      }
      if (upgradeProfileBuiltInTemplate(prof)) {
        upgradedAny = true;
      }
      if (ensureCurrentCycleAligned(prof)) {
        upgradedAny = true;
      }
    }
    if (upgradedAny) {
      saveAppStore(parsed);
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

export function saveDraftAndQueueCloudSync(store) {
  const profile = store.profiles[store.activeProfileId];
  if (!profile) {
    return;
  }
  profile.updatedAt = new Date().toISOString();
  profile.pendingSync = true;
  saveAppStore(store);
  if (draftSyncDebounceId) {
    clearTimeout(draftSyncDebounceId);
  }
  draftSyncDebounceId = setTimeout(() => {
    draftSyncDebounceId = null;
    pushCloudSnapshotQuietly(profile);
  }, 1500);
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
      "[Đồng bộ Supabase] -> [Chưa cấu hình URL hoặc Publishable Key] -> [Mở Cấu hình nâng cao ở mục Cài Đặt để kiểm tra]"
    );
  }
  return cfg.supabaseUrl.replace(/\/+$/, "");
}

async function refreshCloudSessionToken(cfg) {
  if (!cfg.session || !cfg.session.refreshToken) {
    cfg.session = null;
    saveCloudConfig(cfg);
    throw new Error(
      "[Phiên đám mây hết hạn] -> [Thiếu Refresh Token làm mới tự động] -> [Đăng nhập lại 1 lần ở mục Cài Đặt]"
    );
  }

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const baseUrl = validateCloudSetup(cfg);
  activeRefreshPromise = (async () => {
    try {
      const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnonKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh_token: cfg.session.refreshToken })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) {
        cfg.session = null;
        saveCloudConfig(cfg);
        throw new Error(
          "[Phiên đám mây hết hạn] -> [Phiên đăng nhập cũ đã hết hiệu lực] -> [Nhập lại mật khẩu bấm Đăng Nhập Đám Mây 1 lần]"
        );
      }

      const expiresInSec = Number(data.expires_in || 3600);
      cfg.session = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || cfg.session.refreshToken,
        expiresAt: Date.now() + expiresInSec * 1000,
        userId: (data.user && data.user.id) || cfg.session.userId,
        username: cfg.session.username
      };
      saveCloudConfig(cfg);
      return cfg;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function ensureValidCloudSession() {
  const cfg = loadCloudConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !cfg.session) {
    throw new Error(
      "[Đồng bộ Đám mây] -> [Chưa có phiên đăng nhập hoạt động] -> [Đăng nhập tài khoản ở mục Cài Đặt trước khi đồng bộ]"
    );
  }
  if (!cfg.session.expiresAt || Date.now() >= cfg.session.expiresAt - 120000) {
    return refreshCloudSessionToken(cfg);
  }
  return cfg;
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
      `[Xác thực Supabase] -> [${reason}] -> [Kiểm tra lại Tên tài khoản, Mật khẩu/PIN và Mã Nhóm nội bộ]`
    );
  }

  const accessToken = data.access_token || (data.session && data.session.access_token);
  const refreshToken = data.refresh_token || (data.session && data.session.refresh_token) || "";
  const expiresInSec = Number(
    data.expires_in || (data.session && data.session.expires_in) || 3600
  );
  const userObj = data.user || (data.session && data.session.user);
  if (!accessToken || !userObj) {
    throw new Error(
      "[Xác thực Supabase] -> [Tài khoản chờ xác nhận Email] -> [Vào Supabase Dashboard -> Authentication -> Providers -> Email -> Tắt Confirm Email]"
    );
  }

  cfg.session = {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + expiresInSec * 1000,
    userId: userObj.id,
    username: clean
  };
  saveCloudConfig(cfg);
  return cfg.session;
}

async function fetchWithAutoRefresh(urlFactory, optionsFactory) {
  let cfg = await ensureValidCloudSession();
  let res = await fetch(urlFactory(cfg), optionsFactory(cfg));
  if (res.status === 401 && cfg.session && cfg.session.refreshToken) {
    cfg = await refreshCloudSessionToken(cfg);
    res = await fetch(urlFactory(cfg), optionsFactory(cfg));
  }
  return { res, cfg };
}

export async function syncWithSupabase(store) {
  const { res: getRes, cfg } = await fetchWithAutoRefresh(
    (c) =>
      `${c.supabaseUrl.replace(/\/+$/, "")}/rest/v1/user_snapshots?user_id=eq.${c.session.userId}&select=payload,updated_at`,
    (c) => ({
      method: "GET",
      headers: {
        apikey: c.supabaseAnonKey,
        Authorization: `Bearer ${c.session.accessToken}`,
        "Content-Type": "application/json"
      }
    })
  );

  if (!getRes.ok) {
    throw new Error(
      `[Tải dữ liệu Supabase] -> [HTTP ${getRes.status}] -> [Đăng xuất rồi đăng nhập lại ở mục Cài Đặt]`
    );
  }

  const rows = await getRes.json();
  const localProfile = getActiveProfile(store);
  upgradeProfileBuiltInTemplate(localProfile);
  ensureCurrentCycleAligned(localProfile);

  if (rows.length > 0 && rows[0].payload && rows[0].payload.id) {
    const remotePayload = rows[0].payload;
    upgradeProfileBuiltInTemplate(remotePayload);
    const remoteTime = new Date(remotePayload.updatedAt || rows[0].updated_at || 0).getTime();
    const localTime = new Date(localProfile.updatedAt || 0).getTime();
    const mergedDrafts = mergeSessionDraftMaps(
      localProfile.sessionDrafts,
      remotePayload.sessionDrafts
    );
    const mergedLogs = mergeWorkoutLogs(
      localProfile.workoutLogs,
      remotePayload.workoutLogs
    );
    const mergedMetrics = mergeBodyMetrics(
      localProfile.bodyMetrics,
      remotePayload.bodyMetrics
    );
    const mergedHabits = mergeDailyHabits(
      localProfile.dailyHabits,
      remotePayload.dailyHabits
    );

    if (remoteTime > localTime && !localProfile.pendingSync) {
      remotePayload.sessionDrafts = mergedDrafts;
      remotePayload.workoutLogs = mergedLogs;
      remotePayload.bodyMetrics = mergedMetrics;
      remotePayload.dailyHabits = mergedHabits;
      ensureCurrentCycleAligned(remotePayload);
      remotePayload.pendingSync = false;
      store.profiles[remotePayload.id] = remotePayload;
      store.activeProfileId = remotePayload.id;
      saveAppStore(store);
      return { direction: "pulled", timestamp: rows[0].updated_at };
    }
    localProfile.sessionDrafts = mergedDrafts;
    localProfile.workoutLogs = mergedLogs;
    localProfile.bodyMetrics = mergedMetrics;
    localProfile.dailyHabits = mergedHabits;
    ensureCurrentCycleAligned(localProfile);
  }

  const syncStamp = localProfile.updatedAt || new Date().toISOString();
  localProfile.updatedAt = syncStamp;
  const cleanPayload = cloneDeep(localProfile);
  cleanPayload.pendingSync = false;

  const { res: upsertRes } = await fetchWithAutoRefresh(
    (c) => `${c.supabaseUrl.replace(/\/+$/, "")}/rest/v1/user_snapshots`,
    (c) => ({
      method: "POST",
      headers: {
        apikey: c.supabaseAnonKey,
        Authorization: `Bearer ${c.session.accessToken}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates"
      },
      body: JSON.stringify({
        user_id: c.session.userId,
        username: c.session.username,
        payload: cleanPayload,
        updated_at: syncStamp
      })
    })
  );

  if (!upsertRes.ok) {
    throw new Error(
      `[Đẩy dữ liệu Supabase] -> [HTTP ${upsertRes.status}] -> [Kiểm tra kết nối mạng hoặc thử lại]`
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
  const syncStamp = profile.updatedAt || new Date().toISOString();
  profile.updatedAt = syncStamp;
  const cleanPayload = cloneDeep(profile);
  cleanPayload.pendingSync = false;

  fetchWithAutoRefresh(
    (c) => `${c.supabaseUrl.replace(/\/+$/, "")}/rest/v1/user_snapshots`,
    (c) => ({
      method: "POST",
      headers: {
        apikey: c.supabaseAnonKey,
        Authorization: `Bearer ${c.session.accessToken}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates"
      },
      body: JSON.stringify({
        user_id: c.session.userId,
        username: c.session.username,
        payload: cleanPayload,
        updated_at: syncStamp
      })
    })
  )
    .then(({ res }) => {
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
