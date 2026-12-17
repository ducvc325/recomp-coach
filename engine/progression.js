import {
  resolveNextBuildableWeight,
  resolvePrevBuildableWeight
} from "./plates.js";

export function createInitialExerciseState(exercise) {
  return {
    weight: Number(exercise.weight || 0),
    reps: Number(exercise.reps || 1),
    workSec: Number(exercise.workSec || 0),
    restSec: Number(exercise.restSec || 60),
    stageIndex: 0,
    confirmCount: 0,
    failCount: 0,
    maintenanceSets: null,
    backOffReps: exercise.backOff ? Number(exercise.backOff.reps || 10) : 0
  };
}

export function isDeloadWeekActive(program, currentWeek) {
  return (
    program.deloadStrategy === "keep_weight_cut_volume" &&
    Number(program.deloadWeek) > 0 &&
    Number(currentWeek) === Number(program.deloadWeek)
  );
}

export function resolveTransitionRestSec(day, exercise, nextExercise, savedState, audioSettings) {
  if (!nextExercise) {
    return 0;
  }
  if (day && day.workoutStyle === "circuit") {
    return 15;
  }
  if (savedState && savedState.transitionSec !== undefined && savedState.transitionSec !== null) {
    return Math.max(0, Number(savedState.transitionSec));
  }
  if (exercise && exercise.transitionSec !== undefined && exercise.transitionSec !== null) {
    return Math.max(0, Number(exercise.transitionSec));
  }
  if (Number(exercise && exercise.targetRir) >= 3 && Number(nextExercise.targetRir) >= 3) {
    return 25;
  }
  if (exercise && exercise.trackingType === "emom") {
    return 120;
  }
  const curTags = Array.isArray(exercise && exercise.jointTags) ? exercise.jointTags : [];
  const nextTags = Array.isArray(nextExercise.jointTags) ? nextExercise.jointTags : [];
  const curLower = curTags.includes("squat") || curTags.includes("hinge");
  const nextLower = nextTags.includes("squat") || nextTags.includes("hinge");
  if (curLower && nextLower) {
    return 150;
  }
  const curRest = Number((savedState && savedState.restSec) ?? (exercise && exercise.restSec) ?? 60);
  const nextRest = Number(nextExercise.restSec ?? 60);
  const nextIsCardioOrCore =
    nextExercise.equipment === "jump_rope" ||
    nextExercise.trackingType === "interval" ||
    nextRest <= 75;
  if (curRest >= 150 || (exercise && exercise.backOff)) {
    return nextRest >= 120 ? 120 : 75;
  }
  if (curRest >= 120 && nextRest >= 120) {
    return 90;
  }
  if (nextIsCardioOrCore) {
    return curRest >= 120 ? 60 : 45;
  }
  const fallback =
    audioSettings && audioSettings.transitionSeconds !== undefined
      ? Number(audioSettings.transitionSeconds)
      : 75;
  return fallback > 0 ? fallback : 75;
}

export function describeNextProgressionRule(
  program,
  day,
  exercise,
  savedState,
  currentWeek,
  equipmentProfile
) {
  const state = { ...createInitialExerciseState(exercise), ...(savedState || {}) };
  if (isDeloadWeekActive(program, currentWeek)) {
    if (exercise.trackingType === "interval") {
      return "Tuần Deload tự động: Giảm 1/3 số vòng Cardio để xả mỏi khớp cổ chân và đầu gối.";
    }
    const deloadConfirmNeed = Number(
      exercise.confirmNeeded || (exercise.trackingType === "emom" ? 3 : 2)
    );
    return `Tuần Deload tự động: Giữ nguyên 100% mức tạ, giảm 1/3 hiệp & reps — bảo lưu nguyên mốc xác nhận (${state.confirmCount || 0}/${deloadConfirmNeed} buổi) sang chu kỳ kế tiếp.`;
  }

  if (exercise.trackingType === "interval") {
    return "Nhịp Cardio tự động: Hoàn thành đủ số vòng theo đồng hồ ngắt quãng.";
  }

  const confirmNeeded = Number(exercise.confirmNeeded || 2);
  const remainingConfirm = Math.max(1, confirmNeeded - (state.confirmCount || 0));

  if (exercise.trackingType === "emom") {
    const maxR = Number(exercise.maxReps || state.reps);
    if (state.reps < maxR) {
      return `Tự động EMOM: Hoàn thành đủ tất cả các phút thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự nâng lên ${state.reps + 1} reps/phút (Trần ${maxR} reps/phút).`;
    }
    return `Tự động EMOM: Đã chạm trần ${maxR} reps/phút — giữ duy trì thể lực bền bỉ.`;
  }

  if (exercise.trackingType === "timed_hold") {
    const maxSec = Number(exercise.maxWorkSec || state.workSec);
    if (state.workSec < maxSec) {
      return `Tự động Giữ tĩnh: Đạt đủ ${state.workSec}s tất cả các hiệp thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự cộng lên ${Math.min(maxSec, state.workSec + 5)}s (Trần ${maxSec}s).`;
    }
    return `Đã đạt đỉnh ${maxSec}s — sẵn sàng mở khóa bậc Skill tiếp theo trong tab Tiến Độ!`;
  }

  const nextBuildableW = resolveNextBuildableWeight(
    exercise,
    state.weight,
    equipmentProfile
  );

  if (day.workoutStyle === "circuit") {
    const minRest = Number(day.minCircuitRestSec || 60);
    const maxReps = Number(exercise.maxReps || state.reps);
    const maxW = Number(exercise.maxSafeWeight || 0);

    if (state.restSec > minRest) {
      return `Tự động Circuit: Đạt chuẩn thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự rút giờ nghỉ vòng xuống ${Math.max(minRest, state.restSec - 15)}s (ưu tiên giảm nghỉ trước khi tăng tạ).`;
    }
    if (state.reps < maxReps) {
      return `Tự động Circuit: Đã gọn giờ nghỉ (${state.restSec}s) · Đạt chuẩn thêm ${remainingConfirm} buổi → Tự nâng lên ${state.reps + 1} reps/vòng.`;
    }
    if (nextBuildableW !== null) {
      return `Tự động Circuit: Đã đạt trần ${maxReps} reps · Đạt chuẩn thêm ${remainingConfirm} buổi → Tự nâng lên mức tạ lắp được tiếp theo ${nextBuildableW}kg (Trần ${maxW}kg).`;
    }
    return "Tự động Circuit: Đã chạm đỉnh tạ lắp được trong kho cá nhân — giữ duy trì phong độ!";
  }

  const minReps = Number(exercise.minReps || state.reps);
  const maxReps = Number(exercise.maxReps || state.reps);
  const maxW = Number(exercise.maxSafeWeight || 0);
  const totalStages = Array.isArray(exercise.cues) ? exercise.cues.length : 1;
  const rirReq = Number(exercise.targetRir ?? 0);

  if (state.stageIndex === 0) {
    if (state.reps < maxReps) {
      const weightNote =
        nextBuildableW !== null
          ? ` (Đủ ${maxReps} reps sẽ lên mức cân xứng tiếp theo: ${nextBuildableW}kg)`
          : maxW > 0
          ? " (Đã kịch mức tạ đối xứng lắp được trong kho cá nhân)"
          : "";
      return `Tự động Tăng tiến: Đạt đủ ${state.reps} reps (RIR≥${rirReq}) thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự nâng lên ${state.reps + 1} reps${weightNote}.`;
    }
    if (nextBuildableW !== null) {
      return `Tự động Tăng tạ: Đang ở đỉnh khung ${maxReps} reps · Đạt chuẩn thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự nâng lên mức đối xứng ${nextBuildableW}kg & lùi về ${minReps} reps (Trần ${maxW}kg).`;
    }
    if (totalStages >= 2) {
      return `Kịch mức tạ đối xứng lắp được (${state.weight}kg): Đạt chuẩn thêm ${remainingConfirm} buổi (${state.confirmCount || 0}/${confirmNeeded}) → Tự mở khóa Giai đoạn 2 (Phá trần không cần tăng kg)!`;
    }
  } else if (state.stageIndex === 1) {
    if (state.reps < maxReps) {
      return `Giai đoạn 2 (Phá trần không tăng kg): Đạt chuẩn thêm ${remainingConfirm} buổi → Tự nâng lên ${state.reps + 1}/${maxReps} reps.`;
    }
    if (totalStages >= 3) {
      return `Đỉnh Giai đoạn 2: Đạt chuẩn thêm ${remainingConfirm} buổi → Tự chuyển sang Giai đoạn 3 (Bảo toàn phong độ 2-3 hiệp)!`;
    }
  }

  return `Đỉnh mức tạ lắp được trong kho cá nhân (${state.weight}kg) — giữ duy trì kỹ thuật sắc nét!`;
}

export function getEffectivePrescription(
  program,
  day,
  exercise,
  savedState,
  currentWeek,
  equipmentProfile
) {
  const state = { ...createInitialExerciseState(exercise), ...(savedState || {}) };
  const isDeload = isDeloadWeekActive(program, currentWeek);
  const cuesList = Array.isArray(exercise.cues) && exercise.cues.length > 0 ? exercise.cues : [""];
  const stageIdx = Math.min(state.stageIndex || 0, cuesList.length - 1);
  const nextBuildableW = resolveNextBuildableWeight(
    exercise,
    state.weight,
    equipmentProfile
  );

  let baseSets = day.workoutStyle === "circuit"
    ? Number(day.circuitRounds || exercise.sets || 3)
    : Number(state.maintenanceSets || exercise.sets || 3);
  let targetReps = Number(state.reps || exercise.reps || 1);
  let targetWorkSec = Number(state.workSec || exercise.workSec || 0);
  let targetRestSec = day.workoutStyle === "circuit"
    ? Number(state.restSec || day.circuitRestSec || 90)
    : Number(state.restSec ?? exercise.restSec ?? 60);

  if (isDeload) {
    baseSets = Math.max(1, Math.round((baseSets * 2) / 3));
    if (exercise.trackingType === "timed_hold") {
      targetWorkSec = Math.max(10, Math.round((targetWorkSec * 2) / 3));
    } else if (exercise.trackingType !== "interval") {
      targetReps = Math.max(1, Math.round((targetReps * 2) / 3));
    }
  }

  const rawBackOffReps = Number(
    state.backOffReps || (exercise.backOff && exercise.backOff.reps) || 10
  );
  const effectiveBackOff = exercise.backOff
    ? {
        reps: isDeload ? Math.max(4, Math.round((rawBackOffReps * 2) / 3)) : rawBackOffReps,
        weight: Number(exercise.backOff.weight || 0),
        restBeforeSec: Number(exercise.backOff.restBeforeSec || 90),
        tempo: exercise.backOff.tempo || "1-0-1-0",
        isAmrap: !isDeload
      }
    : null;

  return {
    sets: baseSets,
    reps: targetReps,
    weight: Number(state.weight || 0),
    workSec: targetWorkSec,
    restSec: targetRestSec,
    backOff: effectiveBackOff,
    stageIndex: stageIdx,
    activeCue: cuesList[stageIdx],
    confirmCount: state.confirmCount || 0,
    confirmNeeded: Number(exercise.confirmNeeded || 2),
    isDeload,
    progressionPreview: describeNextProgressionRule(
      program,
      day,
      exercise,
      savedState,
      currentWeek,
      equipmentProfile
    ),
    atCeiling:
      Number(exercise.maxSafeWeight || 0) > 0 && nextBuildableW === null
  };
}

function applyBackOffProgression(exercise, nextState, completedBackOffReps) {
  if (!exercise.backOff || completedBackOffReps === null || completedBackOffReps === undefined) {
    return "";
  }
  const doneBo = Number(completedBackOffReps);
  if (Number.isNaN(doneBo) || doneBo <= 0) {
    return "";
  }
  const curBo = Number(nextState.backOffReps || exercise.backOff.reps || 10);
  if (doneBo > curBo) {
    nextState.backOffReps = doneBo;
  } else if (doneBo >= curBo) {
    nextState.backOffReps = curBo + 1;
  } else {
    nextState.backOffReps = curBo;
  }
  return ` · Back-off 0kg: ${doneBo} reps (mục tiêu tới ${nextState.backOffReps}+)`;
}

export function evaluateExerciseProgression({
  program,
  day,
  exercise,
  savedState,
  completedSetValues,
  completedBackOffReps = null,
  loggedRir,
  currentWeek,
  poorSleepRecent,
  activeJointAlertIds,
  equipmentProfile
}) {
  const res = evaluateMainExerciseProgression({
    program,
    day,
    exercise,
    savedState,
    completedSetValues,
    loggedRir,
    currentWeek,
    poorSleepRecent,
    activeJointAlertIds,
    equipmentProfile
  });
  if (!isDeloadWeekActive(program, currentWeek)) {
    const boNote = applyBackOffProgression(exercise, res.nextState, completedBackOffReps);
    if (boNote) {
      res.summary += boNote;
    }
  }
  return res;
}

function evaluateMainExerciseProgression({
  program,
  day,
  exercise,
  savedState,
  completedSetValues,
  loggedRir,
  currentWeek,
  poorSleepRecent,
  activeJointAlertIds,
  equipmentProfile
}) {
  const next = { ...createInitialExerciseState(exercise), ...(savedState || {}) };

  if (isDeloadWeekActive(program, currentWeek)) {
    return {
      nextState: next,
      badgeType: "info",
      summary: `${exercise.name}: Hoàn thành Tuần Deload — giữ nguyên mốc tạ đỉnh sang chu kỳ mới.`
    };
  }

  if (exercise.trackingType === "interval") {
    const finishedAll = completedSetValues.every((val) => val > 0);
    return {
      nextState: next,
      badgeType: finishedAll ? "pass" : "caution",
      summary: finishedAll
        ? `${exercise.name}: Đạt chuẩn Cardio (${completedSetValues.length} vòng).`
        : `${exercise.name}: Ghi nhận Cardio một phần.`
    };
  }

  if (exercise.trackingType === "emom") {
    const hitEmom =
      completedSetValues.length > 0 &&
      completedSetValues.every((v) => Number(v) >= Number(next.reps));
    if (!hitEmom) {
      next.confirmCount = 0;
      return {
        nextState: next,
        badgeType: "caution",
        summary: `${exercise.name}: Chưa đủ toàn bộ các phút EMOM -> Giữ mức ${next.reps} reps/phút.`
      };
    }
    const need = Number(exercise.confirmNeeded || 3);
    next.confirmCount = (next.confirmCount || 0) + 1;
    const maxEmomReps = Number(exercise.maxReps || next.reps);
    if (next.confirmCount >= need && next.reps < maxEmomReps) {
      next.confirmCount = 0;
      next.reps += 1;
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Vững ${need} buổi EMOM -> Tự động nâng lên ${next.reps} reps/phút!`
      };
    }
    return {
      nextState: next,
      badgeType: "pass",
      summary:
        next.reps < maxEmomReps
          ? `${exercise.name}: Xác nhận EMOM ${next.confirmCount}/${need} buổi.`
          : `${exercise.name}: Đạt đỉnh EMOM ${maxEmomReps} reps/phút!`
    };
  }

  const jointHit = (exercise.jointTags || []).some((tag) =>
    (activeJointAlertIds || []).includes(tag)
  );
  if (jointHit) {
    next.confirmCount = 0;
    return {
      nextState: next,
      badgeType: "caution",
      summary: `${exercise.name}: Khớp liên quan đang báo mỏi -> Khóa tăng tải buổi tới để bảo vệ gân.`
    };
  }

  const targetVal =
    exercise.trackingType === "timed_hold" ? next.workSec : next.reps;
  const hitAllSets =
    completedSetValues.length > 0 &&
    completedSetValues.every((v) => Number(v) >= Number(targetVal));
  const targetRir = Number(exercise.targetRir ?? 0);
  const actualRir = loggedRir === null || loggedRir === undefined ? targetRir : Number(loggedRir);
  const cleanRir = actualRir >= targetRir;

  if (hitAllSets && !cleanRir) {
    return {
      nextState: next,
      badgeType: "info",
      summary: `${exercise.name}: Đủ số lượng nhưng RIR ${actualRir} thấp hơn chuẩn RIR ${targetRir} -> Giữ nguyên mức hiện tại thêm 1 buổi cho vững form.`
    };
  }

  if (!hitAllSets) {
    next.confirmCount = 0;
    if (poorSleepRecent) {
      return {
        nextState: next,
        badgeType: "info",
        summary: `${exercise.name}: Hụt chỉ tiêu do thiếu ngủ (<7h) -> Giữ nguyên mức tạ, không hạ tạ oan.`
      };
    }
    next.failCount = (next.failCount || 0) + 1;
    const prevW = resolvePrevBuildableWeight(exercise, next.weight, equipmentProfile);
    if (next.failCount >= 2 && next.weight > 0 && prevW < next.weight) {
      next.failCount = 0;
      next.weight = prevW;
      return {
        nextState: next,
        badgeType: "caution",
        summary: `${exercise.name}: Hụt chỉ tiêu 2 buổi liên tiếp -> Tự động lùi về mức tạ đối xứng liền trước (${next.weight}kg) để xả mỏi cục bộ.`
      };
    }
    return {
      nextState: next,
      badgeType: "caution",
      summary: `${exercise.name}: Chưa chạm mục tiêu tất cả các hiệp -> Cày lại mức hiện tại buổi sau.`
    };
  }

  next.failCount = 0;
  next.confirmCount = (next.confirmCount || 0) + 1;
  const confirmNeeded = Number(exercise.confirmNeeded || 2);

  if (next.confirmCount < confirmNeeded) {
    return {
      nextState: next,
      badgeType: "pass",
      summary: `${exercise.name}: Xác nhận sạch ${next.confirmCount}/${confirmNeeded} buổi — thêm ${confirmNeeded - next.confirmCount} buổi chuẩn nữa sẽ nâng bậc.`
    };
  }

  next.confirmCount = 0;

  if (exercise.trackingType === "timed_hold") {
    const maxSec = Number(exercise.maxWorkSec || next.workSec);
    if (next.workSec < maxSec) {
      next.workSec = Math.min(maxSec, next.workSec + 5);
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Đủ ${confirmNeeded} buổi giữ tĩnh vững -> Tăng thời gian giữ lên ${next.workSec}s!`
      };
    }
    return {
      nextState: next,
      badgeType: "info",
      summary: `${exercise.name}: Đã chạm trần giữ tĩnh ${maxSec}s — sẵn sàng mở khóa bậc Skill tiếp theo trong Cây Kỹ Năng!`
    };
  }

  const nextBuildableW = resolveNextBuildableWeight(
    exercise,
    next.weight,
    equipmentProfile
  );

  if (day.workoutStyle === "circuit") {
    const minRest = Number(day.minCircuitRestSec || 60);
    const maxReps = Number(exercise.maxReps || next.reps);

    if (next.restSec > minRest) {
      next.restSec = Math.max(minRest, next.restSec - 15);
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Tăng tiến Circuit an toàn -> Rút thời gian nghỉ cuối vòng còn ${next.restSec}s (chưa tăng tạ vội).`
      };
    }
    if (next.reps < maxReps) {
      next.reps += 1;
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Đã gọn giờ nghỉ -> Tăng lên ${next.reps} reps mỗi vòng.`
      };
    }
    if (nextBuildableW !== null) {
      next.weight = nextBuildableW;
      next.reps = Number(exercise.minReps || next.reps);
      next.restSec = Number(day.circuitRestSec || 90);
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Hoàn thành trần Reps & Nghỉ -> Nâng lên mức tạ lắp được ${next.weight}kg (lùi về ${next.reps} reps).`
      };
    }
    return {
      nextState: next,
      badgeType: "info",
      summary: `${exercise.name}: Đã đạt đỉnh tạ lắp được trong kho cá nhân — duy trì phong độ!`
    };
  }

  const minReps = Number(exercise.minReps || next.reps);
  const maxReps = Number(exercise.maxReps || next.reps);
  const totalStages = Array.isArray(exercise.cues) ? exercise.cues.length : 1;

  if (next.stageIndex === 0) {
    if (next.reps < maxReps) {
      next.reps += 1;
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Đạt chuẩn ${confirmNeeded} buổi -> Nâng mục tiêu lên ${next.reps} reps!`
      };
    }
    if (nextBuildableW !== null) {
      next.weight = nextBuildableW;
      next.reps = minReps;
      return {
        nextState: next,
        badgeType: "pass",
        summary: `${exercise.name}: Gân khớp đã sẵn sàng -> Nâng lên mức tạ đối xứng ${next.weight}kg (lùi về ${next.reps} reps)!`
      };
    }
    if (totalStages >= 2) {
      next.stageIndex = 1;
      next.reps = minReps;
      next.restSec = Math.max(60, next.restSec - 30);
      return {
        nextState: next,
        badgeType: "info",
        summary: `${exercise.name}: Kịch mức tạ đối xứng lắp được (${next.weight}kg) -> Tự động mở khóa Giai đoạn 2 (Phá trần không tăng kg & rút nghỉ còn ${next.restSec}s)!`
      };
    }
  } else if (stateStageIsOne(next) && next.reps < maxReps) {
    next.reps += 1;
    return {
      nextState: next,
      badgeType: "pass",
      summary: `${exercise.name} [Giai đoạn 2]: Nâng lên ${next.reps} reps!`
    };
  } else if (stateStageIsOne(next) && totalStages >= 3) {
    next.stageIndex = 2;
    next.maintenanceSets = Number(exercise.sets) >= 6 ? 3 : 2;
    return {
      nextState: next,
      badgeType: "info",
      summary: `${exercise.name}: Chinh phục trọn vẹn Giai đoạn 2 -> Chuyển sang Giai đoạn 3 Bảo Toàn Phong Độ (${next.maintenanceSets} hiệp chất lượng)!`
    };
  }

  return {
    nextState: next,
    badgeType: "info",
    summary: `${exercise.name}: Đang ở đỉnh tạ lắp được (${next.weight}kg) — giữ phong độ chuẩn kỹ thuật!`
  };
}

function stateStageIsOne(stateObj) {
  return Number(stateObj.stageIndex) === 1;
}
