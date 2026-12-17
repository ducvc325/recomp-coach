import { getEffectivePrescription } from "./progression.js";

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function getCurrentCycle(profile) {
  return Math.max(1, Number((profile && profile.currentCycle) || 1));
}

export function formatElapsedSince(isoStr) {
  if (!isoStr) {
    return "00:00";
  }
  const startMs = new Date(isoStr).getTime();
  if (Number.isNaN(startMs)) {
    return "00:00";
  }
  const sec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${s}`;
  }
  return `${String(m).padStart(2, "0")}:${s}`;
}

export function buildSlotKey(programId, cycle, week, dayId) {
  return `${programId}::c${Math.max(1, Number(cycle || 1))}::w${Math.max(1, Number(week || 1))}::${dayId}`;
}

export function getDayShortCode(day, idx) {
  const name = String((day && day.name) || "").trim();
  const thuMatch = name.match(/^Thứ\s*([2-7])/i);
  if (thuMatch) {
    return `T${thuMatch[1]}`;
  }
  if (/^(Chủ\s*nhật|CN\b)/i.test(name)) {
    return "CN";
  }
  const buoiMatch = name.match(/^Buổi\s*(\d+)/i);
  if (buoiMatch) {
    return `B${buoiMatch[1]}`;
  }
  return `B${idx + 1}`;
}

export function hasDraftActivity(draft) {
  if (!draft) {
    return false;
  }
  if (draft.isRetake) {
    return true;
  }
  const exProg = draft.exerciseProgress || {};
  for (const arr of Object.values(exProg)) {
    if (Array.isArray(arr) && arr.some((v) => v !== null && v !== undefined)) {
      return true;
    }
  }
  const boProg = draft.backOffProgress || {};
  for (const v of Object.values(boProg)) {
    if (v !== null && v !== undefined) {
      return true;
    }
  }
  if (Array.isArray(draft.selectedJointIssueIds) && draft.selectedJointIssueIds.length > 0) {
    return true;
  }
  return false;
}

export function serializeSessionDraft(draft) {
  return {
    programId: draft.programId,
    cycle: Math.max(1, Number(draft.cycle || 1)),
    week: Math.max(1, Number(draft.week || 1)),
    dayIndex: Math.max(0, Number(draft.dayIndex || 0)),
    dayId: draft.dayId,
    startedAt: draft.startedAt || new Date().toISOString(),
    firstActionAt: draft.firstActionAt || null,
    manualClockStarted: Boolean(draft.manualClockStarted),
    warmupOpen: Boolean(draft.warmupOpen),
    isRetake: Boolean(draft.isRetake),
    exerciseProgress: cloneData(draft.exerciseProgress || {}),
    backOffProgress: cloneData(draft.backOffProgress || {}),
    rirSelections: cloneData(draft.rirSelections || {}),
    selectedJointIssueIds: [...(draft.selectedJointIssueIds || [])],
    activeCircuitPointer: cloneData(draft.activeCircuitPointer || { round: 0, exIdx: 0 }),
    updatedAt: new Date().toISOString()
  };
}

export function evaluateLoggedExercise({
  exercise,
  prescBefore,
  normalizedArr,
  boRaw,
  loggedRir,
  isDeload
}) {
  const targetVal =
    exercise.trackingType === "timed_hold"
      ? Number(prescBefore.workSec || 0)
      : exercise.trackingType === "interval"
      ? 1
      : Number(prescBefore.reps || 1);

  const arr = Array.isArray(normalizedArr) ? normalizedArr : [];
  const anyMainAttempted = arr.some((v) => Number(v) > 0);
  const hasBackOff = Boolean(prescBefore.backOff);
  const boNum = boRaw !== null && boRaw !== undefined ? Number(boRaw) : 0;
  const boDone = !hasBackOff || boNum > 0;
  const anyAttempted = anyMainAttempted || (hasBackOff && boNum > 0);

  if (!anyAttempted) {
    return { status: "skipped", targetVal, failReason: "Bỏ qua" };
  }

  const hitAllMain =
    arr.length >= Number(prescBefore.sets || 1) &&
    arr.every((v) => Number(v) >= targetVal);

  if (hitAllMain && boDone) {
    return { status: "pass", targetVal, failReason: "" };
  }

  let failReason = "";
  if (!hitAllMain) {
    if (exercise.trackingType === "timed_hold") {
      failReason = "Chưa đủ giây mục tiêu";
    } else if (exercise.trackingType === "interval") {
      failReason = "Chưa đủ số vòng";
    } else {
      failReason = "Chưa đủ reps mục tiêu";
    }
  } else {
    failReason = "Thiếu hiệp Back-off xả cơ";
  }

  return { status: "partial", targetVal, failReason };
}

function parseNumericSetValue(val) {
  if (typeof val === "number") {
    return Number.isNaN(val) ? 0 : val;
  }
  const m = String(val ?? "").match(/^\s*(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

function isBackOffSetEntry(val) {
  return typeof val === "string" && val.includes("xả");
}

function normalizeCompareText(str) {
  return String(str ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function doesLegacyLogMatchProgram(safeLog, activeProgram) {
  if (!activeProgram) {
    return false;
  }
  if (!safeLog.programName || safeLog.programName === activeProgram.name) {
    return true;
  }
  const days = Array.isArray(activeProgram.days) ? activeProgram.days : [];
  const exIdSet = new Set();
  const exNameSet = new Set();
  for (const d of days) {
    for (const ex of d.exercises || []) {
      if (ex.id) {
        exIdSet.add(ex.id);
      }
      if (ex.name) {
        exNameSet.add(normalizeCompareText(ex.name));
      }
    }
  }
  const rawExercises = Array.isArray(safeLog.exercises) ? safeLog.exercises : [];
  for (const item of rawExercises) {
    if (item && item.exerciseId && exIdSet.has(item.exerciseId)) {
      return true;
    }
    if (item && item.name && exNameSet.has(normalizeCompareText(item.name))) {
      return true;
    }
  }
  if (safeLog.dayId && days.some((d) => d.id === safeLog.dayId)) {
    return true;
  }
  return false;
}

function extractBaseExerciseTitle(name) {
  return normalizeCompareText(String(name || "").split(/[(—]/)[0]);
}

export function findLoggedExerciseForTemplate(normExercises, templateEx, dayExercises = []) {
  const list = Array.isArray(normExercises) ? normExercises : [];
  if (!templateEx || list.length === 0) {
    return null;
  }
  const byId = list.find((item) => item && item.exerciseId && item.exerciseId === templateEx.id);
  if (byId) {
    return byId;
  }
  const targetFull = normalizeCompareText(templateEx.name);
  const byExactName = list.find((item) => item && normalizeCompareText(item.name) === targetFull);
  if (byExactName) {
    return byExactName;
  }
  const targetBase = extractBaseExerciseTitle(templateEx.name);
  if (targetBase) {
    const sameBaseTemplateCount = (dayExercises || []).filter(
      (dEx) => extractBaseExerciseTitle(dEx && dEx.name) === targetBase
    ).length;
    if (sameBaseTemplateCount <= 1) {
      const byBase = list.find(
        (item) => item && extractBaseExerciseTitle(item.name) === targetBase
      );
      if (byBase) {
        return byBase;
      }
    }
  }
  if (templateEx.equipment === "jump_rope" || templateEx.trackingType === "interval") {
    const jrCandidates = list.filter((item) =>
      normalizeCompareText(item && item.name).includes("nhảy dây")
    );
    if (jrCandidates.length === 1) {
      return jrCandidates[0];
    }
  }
  return null;
}

export function normalizeWorkoutLog(log, activeProgram) {
  const safeLog = log || {};
  const cycle = Math.max(1, Number(safeLog.cycle || 1));
  const week = Math.max(1, Number(safeLog.week || 1));
  const programId =
    safeLog.programId ||
    (doesLegacyLogMatchProgram(safeLog, activeProgram) ? activeProgram.id : "other");

  let dayId = safeLog.dayId || null;
  let dayIndex = typeof safeLog.dayIndex === "number" ? safeLog.dayIndex : -1;

  if (activeProgram && Array.isArray(activeProgram.days)) {
    if (dayId) {
      const idx = activeProgram.days.findIndex((d) => d.id === dayId);
      if (idx >= 0) {
        dayIndex = idx;
      }
    }
    if (dayIndex < 0 && safeLog.dayName) {
      const exactIdx = activeProgram.days.findIndex((d) => d.name === safeLog.dayName);
      if (exactIdx >= 0) {
        dayIndex = exactIdx;
        dayId = activeProgram.days[exactIdx].id;
      } else {
        const prefix = String(safeLog.dayName).split(":")[0].trim().toLowerCase();
        const prefIdx = activeProgram.days.findIndex(
          (d) => String(d.name || "").split(":")[0].trim().toLowerCase() === prefix
        );
        if (prefIdx >= 0) {
          dayIndex = prefIdx;
          dayId = activeProgram.days[prefIdx].id;
        }
      }
    } else if (!dayId && dayIndex >= 0 && activeProgram.days[dayIndex]) {
      dayId = activeProgram.days[dayIndex].id;
    }
    if (dayIndex < 0 && Array.isArray(safeLog.exercises) && safeLog.exercises.length > 0) {
      const loggedNames = new Set(
        safeLog.exercises.map((item) => normalizeCompareText(item && item.name)).filter(Boolean)
      );
      const loggedIds = new Set(
        safeLog.exercises.map((item) => item && item.exerciseId).filter(Boolean)
      );
      let bestIdx = -1;
      let bestScore = 0;
      for (let idx = 0; idx < activeProgram.days.length; idx += 1) {
        let score = 0;
        for (const ex of activeProgram.days[idx].exercises || []) {
          if (loggedIds.has(ex.id) || loggedNames.has(normalizeCompareText(ex.name))) {
            score += 1;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
      if (bestIdx >= 0 && bestScore > 0) {
        dayIndex = bestIdx;
        dayId = activeProgram.days[bestIdx].id;
      }
    }
  }

  const rawExercises = Array.isArray(safeLog.exercises) ? safeLog.exercises : [];
  const normExercises = rawExercises.map((e) => {
    const setsArr = Array.isArray(e.sets) ? e.sets : [];
    const mainNums = setsArr
      .filter((s) => !isBackOffSetEntry(s))
      .map(parseNumericSetValue);
    const boEntry = setsArr.find(isBackOffSetEntry);
    const boNum = boEntry ? parseNumericSetValue(boEntry) : null;

    let status = e.status;
    let failReason = e.failReason || "";
    if (
      status === "partial" &&
      /^RIR\b/i.test(failReason) &&
      mainNums.length > 0 &&
      mainNums.every((n) => n > 0)
    ) {
      status = "pass";
      failReason = "";
    }
    if (status !== "pass" && status !== "partial" && status !== "skipped") {
      if (mainNums.length === 0 || mainNums.every((n) => n <= 0)) {
        status = "skipped";
        failReason = "Bỏ qua";
      } else if (mainNums.every((n) => n > 0)) {
        status = "pass";
        failReason = "";
      } else {
        status = "partial";
        failReason = "Chưa đủ hiệp";
      }
    }

    return {
      exerciseId: e.exerciseId || null,
      name: e.name || "",
      weight: Number(e.weight || 0),
      sets: setsArr,
      mainNums,
      backOffReps: boNum,
      targetVal:
        e.targetVal !== undefined && e.targetVal !== null ? Number(e.targetVal) : null,
      backOffTarget:
        e.backOffTarget !== undefined && e.backOffTarget !== null
          ? Number(e.backOffTarget)
          : null,
      rir: e.rir,
      targetRir: e.targetRir,
      status,
      failReason
    };
  });

  const totalCount =
    normExercises.length > 0 ? normExercises.length : Number(safeLog.totalCount || 0);
  const passedCount =
    normExercises.length > 0
      ? normExercises.filter((e) => e.status === "pass").length
      : Number(safeLog.passedCount || 0);

  const sessionStatus =
    normExercises.length > 0
      ? passedCount === totalCount
        ? "pass"
        : "partial"
      : safeLog.sessionStatus === "pass" || safeLog.sessionStatus === "partial"
      ? safeLog.sessionStatus
      : totalCount > 0 && passedCount === totalCount
      ? "pass"
      : "partial";

  return {
    raw: safeLog,
    id: safeLog.id || `log_legacy_${cycle}_${week}_${dayId || "unknown"}`,
    date: safeLog.date || "",
    cycle,
    week,
    isDeload: Boolean(safeLog.isDeload),
    programId,
    programName: safeLog.programName || "",
    dayId,
    dayIndex,
    dayName: safeLog.dayName || "",
    totalCount,
    passedCount,
    sessionStatus,
    jointIssues: Array.isArray(safeLog.jointIssues) ? safeLog.jointIssues : [],
    exercises: normExercises
  };
}

export function normalizeProfileWorkoutLogs(rawLogs, activeProgram) {
  const list = Array.isArray(rawLogs) ? rawLogs : [];
  if (list.length === 0) {
    return [];
  }
  const preliminary = list.map((l) => normalizeWorkoutLog(l, activeProgram));
  const progId = activeProgram && activeProgram.id;

  let runningCycle = 1;
  const lastSlotTimeInCycle = new Map();

  for (let i = preliminary.length - 1; i >= 0; i -= 1) {
    const item = preliminary[i];
    if (progId && item.programId !== progId) {
      continue;
    }
    const rawHasExplicitCycle =
      item.raw && item.raw.cycle !== undefined && item.raw.cycle !== null;
    const tMs = item.date ? new Date(item.date).getTime() : 0;
    const slotId = `${item.week}::${item.dayId || item.dayIndex}`;

    if (rawHasExplicitCycle) {
      const explicitC = Math.max(1, Number(item.raw.cycle || 1));
      if (explicitC !== runningCycle) {
        runningCycle = explicitC;
        lastSlotTimeInCycle.clear();
      }
    } else {
      const prevSlotMs = lastSlotTimeInCycle.get(slotId) || 0;
      const repeatedSameSlotNextCycle =
        prevSlotMs > 0 && tMs > 0 && tMs - prevSlotMs > 14 * 24 * 3600 * 1000;
      if (repeatedSameSlotNextCycle) {
        runningCycle += 1;
        lastSlotTimeInCycle.clear();
      }
      item.cycle = runningCycle;
      item.id = item.raw.id || `log_legacy_${runningCycle}_${item.week}_${item.dayId || "unknown"}`;
    }

    lastSlotTimeInCycle.set(slotId, tMs > 0 ? tMs : Date.now());
  }

  return preliminary;
}

export function ensureCurrentCycleAligned(profile) {
  if (!profile || !profile.activeProgram) {
    return false;
  }
  const program = profile.activeProgram;
  const normLogs = normalizeProfileWorkoutLogs(profile.workoutLogs || [], program).filter(
    (l) => l.programId === program.id
  );
  if (normLogs.length === 0) {
    return false;
  }
  let changed = false;
  const maxInferredCycle = normLogs.reduce((mx, l) => Math.max(mx, l.cycle), 1);
  const curCycle = getCurrentCycle(profile);

  if (curCycle < maxInferredCycle) {
    profile.currentCycle = maxInferredCycle;
    changed = true;
  } else if (curCycle > maxInferredCycle) {
    const hasLogInCurCycle = normLogs.some((l) => l.cycle === curCycle);
    const drafts = profile.sessionDrafts || {};
    const hasDraftInCurCycle = Object.values(drafts).some(
      (d) =>
        d &&
        d.programId === program.id &&
        Math.max(1, Number(d.cycle || 1)) === curCycle &&
        (hasDraftActivity(d) || d.firstActionAt)
    );
    const explicitlyStarted = Number(profile.explicitCycleStart || 0) === curCycle;
    if (!hasLogInCurCycle && !hasDraftInCurCycle && !explicitlyStarted) {
      profile.currentCycle = maxInferredCycle;
      changed = true;
    }
  }
  return changed;
}

export function findLatestLogForSlot(profile, programId, cycle, week, dayId) {
  const activeProgram = profile && profile.activeProgram;
  const normLogs = normalizeProfileWorkoutLogs((profile && profile.workoutLogs) || [], activeProgram);
  const targetCycle = Math.max(1, Number(cycle || 1));
  const targetWeek = Math.max(1, Number(week || 1));
  for (const norm of normLogs) {
    if (
      norm.programId === programId &&
      norm.cycle === targetCycle &&
      norm.week === targetWeek &&
      norm.dayId === dayId
    ) {
      return norm;
    }
  }
  return null;
}

export function reconstructReviewDraftFromLog(profile, day, dayIndex, week, cycle, normLog) {
  const program = profile.activeProgram;
  const exerciseProgress = {};
  const backOffProgress = {};
  const rirSelections = {};
  const snap = normLog && normLog.raw && normLog.raw.snapshot;

  for (const ex of day.exercises) {
    const presc = getEffectivePrescription(
      program,
      day,
      ex,
      profile.exerciseStates && profile.exerciseStates[ex.id],
      week,
      profile.equipmentProfile
    );
    const loggedEx = findLoggedExerciseForTemplate(normLog.exercises, ex, day.exercises);

    if (snap && snap.exerciseProgress && Array.isArray(snap.exerciseProgress[ex.id])) {
      exerciseProgress[ex.id] = [...snap.exerciseProgress[ex.id]];
    } else if (loggedEx && loggedEx.mainNums.length > 0) {
      exerciseProgress[ex.id] = [...loggedEx.mainNums];
    } else if (loggedEx) {
      exerciseProgress[ex.id] = Array(presc.sets).fill(0);
    } else {
      exerciseProgress[ex.id] = Array(presc.sets).fill(null);
    }

    if (presc.backOff) {
      if (
        snap &&
        snap.backOffProgress &&
        snap.backOffProgress[ex.id] !== undefined &&
        snap.backOffProgress[ex.id] !== null
      ) {
        backOffProgress[ex.id] = snap.backOffProgress[ex.id];
      } else if (loggedEx && loggedEx.backOffReps !== null) {
        backOffProgress[ex.id] = loggedEx.backOffReps;
      } else if (
        loggedEx &&
        loggedEx.status === "partial" &&
        /back-off/i.test(loggedEx.failReason || "")
      ) {
        backOffProgress[ex.id] = 0;
      } else {
        backOffProgress[ex.id] = null;
      }
    }

    if (snap && snap.rirSelections && snap.rirSelections[ex.id] !== undefined) {
      rirSelections[ex.id] = snap.rirSelections[ex.id];
    } else if (loggedEx && loggedEx.rir !== undefined && loggedEx.rir !== null) {
      rirSelections[ex.id] = Number(loggedEx.rir);
    } else {
      rirSelections[ex.id] = ex.targetRir ?? 1;
    }
  }

  return {
    programId: program.id,
    cycle: Math.max(1, Number(cycle || 1)),
    week: Math.max(1, Number(week || 1)),
    dayIndex,
    dayId: day.id,
    startedAt: normLog.date || new Date().toISOString(),
    warmupOpen: false,
    isReviewMode: true,
    isRetake: false,
    reviewLog: normLog,
    exerciseProgress,
    backOffProgress,
    rirSelections,
    selectedJointIssueIds: [
      ...((snap && snap.selectedJointIssueIds) || normLog.jointIssues || [])
    ],
    activeCircuitPointer: { round: 0, exIdx: 0 },
    lastReport: null
  };
}

export function computeTrainingOverview(profile) {
  const program = profile.activeProgram;
  const rawLogs = (profile && profile.workoutLogs) || [];
  const allNormalizedLogs = normalizeProfileWorkoutLogs(rawLogs, program);
  const programLogs = allNormalizedLogs.filter((l) => l.programId === program.id);

  const totalLogged = programLogs.length;
  const totalPassed = programLogs.filter((l) => l.sessionStatus === "pass").length;
  const totalPartial = totalLogged - totalPassed;

  const currentCycle = getCurrentCycle(profile);
  const maxLogCycle = programLogs.reduce((mx, l) => Math.max(mx, l.cycle), 1);
  const maxCycle = Math.max(currentCycle, maxLogCycle, 1);

  const totalWeeks = Math.max(1, Number(program.cycleWeeks || 1));
  const days = Array.isArray(program.days) ? program.days : [];
  const daysPerWeek = days.length;
  const cycleTargetSessions = totalWeeks * daysPerWeek;

  const cycleSlotSets = new Map();
  const slotLogMap = new Map();
  for (const norm of programLogs) {
    if (!norm.dayId) {
      continue;
    }
    const key = `${norm.week}::${norm.dayId}`;
    if (!cycleSlotSets.has(norm.cycle)) {
      cycleSlotSets.set(norm.cycle, new Set());
    }
    cycleSlotSets.get(norm.cycle).add(key);
    if (norm.cycle === currentCycle && !slotLogMap.has(key)) {
      slotLogMap.set(key, norm);
    }
  }
  const cycleDoneMap = {};
  for (let c = 1; c <= maxCycle; c += 1) {
    cycleDoneMap[c] = cycleSlotSets.has(c) ? cycleSlotSets.get(c).size : 0;
  }

  const weeksSummary = [];
  let cycleDoneSlots = 0;
  let cyclePassedSlots = 0;
  let cyclePartialSlots = 0;

  for (let w = 1; w <= totalWeeks; w += 1) {
    const isDeload =
      program.deloadStrategy === "keep_weight_cut_volume" &&
      Number(program.deloadWeek) > 0 &&
      w === Number(program.deloadWeek);

    let doneDays = 0;
    let passedDays = 0;
    let partialDays = 0;
    let draftDays = 0;
    const daySlots = [];

    for (let dayIdx = 0; dayIdx < daysPerWeek; dayIdx += 1) {
      const day = days[dayIdx];
      const slotKey = buildSlotKey(program.id, currentCycle, w, day.id);
      const savedDraft = profile.sessionDrafts && profile.sessionDrafts[slotKey];
      const latestLog = slotLogMap.get(`${w}::${day.id}`) || null;

      if (latestLog) {
        doneDays += 1;
        if (latestLog.sessionStatus === "pass") {
          passedDays += 1;
        } else {
          partialDays += 1;
        }
      }

      let state = "pending";
      if (savedDraft && hasDraftActivity(savedDraft)) {
        state = "draft";
        draftDays += 1;
      } else if (latestLog) {
        state = latestLog.sessionStatus;
      }

      daySlots.push({
        dayIndex: dayIdx,
        dayId: day.id,
        shortCode: getDayShortCode(day, dayIdx),
        name: day.name,
        state,
        latestLog
      });
    }

    cycleDoneSlots += doneDays;
    cyclePassedSlots += passedDays;
    cyclePartialSlots += partialDays;

    weeksSummary.push({
      week: w,
      isDeload,
      totalDays: daysPerWeek,
      doneDays,
      passedDays,
      partialDays,
      draftDays,
      daySlots
    });
  }

  return {
    allLogsCount: rawLogs.length,
    totalLogged,
    totalPassed,
    totalPartial,
    currentCycle,
    maxCycle,
    totalWeeks,
    daysPerWeek,
    cycleTargetSessions,
    cycleDoneSlots,
    cycleDoneMap,
    cyclePassedSlots,
    cyclePartialSlots,
    weeksSummary,
    programLogs,
    allNormalizedLogs
  };
}
