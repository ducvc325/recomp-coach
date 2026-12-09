const PERSISTED_REST_KEY = "recomp_active_rest_timer_v1";

let audioCtx = null;
let masterCompressor = null;
let wakeLockSentinel = null;
let activeIntervalId = null;
let tempoIntervalId = null;
let activeVisibilitySyncFn = null;
let activeSequenceExerciseId = null;
let tempoStoppedCallback = null;

export function onTempoPacemakerStopped(fn) {
  tempoStoppedCallback = typeof fn === "function" ? fn : null;
}

export function isAnyTimerRunning() {
  return Boolean(activeIntervalId || tempoIntervalId);
}

export function getActiveSequenceExerciseId() {
  return activeIntervalId ? activeSequenceExerciseId : null;
}

let audioPrefs = {
  melodyStyle: "victory_arp",
  volumeBoost: 1.25,
  prepSeconds: 7
};

export function configureAudioPreferences(prefs) {
  if (!prefs) {
    return;
  }
  if (prefs.melodyStyle) {
    audioPrefs.melodyStyle = prefs.melodyStyle;
  }
  if (prefs.volumeBoost !== undefined) {
    audioPrefs.volumeBoost = Number(prefs.volumeBoost) || 1.25;
  }
  if (prefs.prepSeconds !== undefined) {
    audioPrefs.prepSeconds = Math.max(3, Number(prefs.prepSeconds) || 7);
  }
}

// Why: navigator.audioSession="ambient" lets iOS mix cues over YouTube Music without pausing it
function ensureAudioContextReady() {
  if (typeof window === "undefined") {
    return null;
  }
  if ("audioSession" in navigator) {
    try {
      navigator.audioSession.type = "ambient";
    } catch {}
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new Ctx();
    masterCompressor = audioCtx.createDynamicsCompressor();
    masterCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
    masterCompressor.knee.setValueAtTime(18, audioCtx.currentTime);
    masterCompressor.ratio.setValueAtTime(6, audioCtx.currentTime);
    masterCompressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
    masterCompressor.release.setValueAtTime(0.15, audioCtx.currentTime);
    masterCompressor.connect(audioCtx.destination);
  }
  if (audioCtx.state !== "running") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudioAndWakeLock() {
  ensureAudioContextReady();
  if (
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    !wakeLockSentinel &&
    document.visibilityState === "visible"
  ) {
    navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        wakeLockSentinel = sentinel;
        sentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
        });
      })
      .catch(() => {});
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (audioCtx) {
        ensureAudioContextReady();
        unlockAudioAndWakeLock();
      }
      if (activeVisibilitySyncFn) {
        activeVisibilitySyncFn();
      }
    }
  });
}

function savePersistedRestState(data) {
  if (typeof localStorage === "undefined") {
    return;
  }
  try {
    if (!data) {
      localStorage.removeItem(PERSISTED_REST_KEY);
    } else {
      localStorage.setItem(PERSISTED_REST_KEY, JSON.stringify(data));
    }
  } catch {}
}

function loadPersistedRestState() {
  if (typeof localStorage === "undefined") {
    return null;
  }
  try {
    const raw = localStorage.getItem(PERSISTED_REST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function scheduleNote(ctx, freqHz, startOffsetSec, durationSec, waveType = "triangle", baseGain = 0.36) {
  const startTime = ctx.currentTime + startOffsetSec;
  const peakGain = Math.min(0.95, baseGain * audioPrefs.volumeBoost);

  const oscMain = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();
  const noteGain = ctx.createGain();

  oscMain.type = waveType;
  oscMain.frequency.setValueAtTime(freqHz, startTime);

  oscHarmonic.type = "sine";
  oscHarmonic.frequency.setValueAtTime(freqHz * 2, startTime);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.35, startTime);

  noteGain.gain.setValueAtTime(0.001, startTime);
  noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
  noteGain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

  oscMain.connect(noteGain);
  oscHarmonic.connect(harmGain);
  harmGain.connect(noteGain);
  noteGain.connect(masterCompressor || ctx.destination);

  oscMain.start(startTime);
  oscHarmonic.start(startTime);
  oscMain.stop(startTime + durationSec + 0.02);
  oscHarmonic.stop(startTime + durationSec + 0.02);
}

export function playTone(freqHz = 660, durationMs = 130, waveType = "triangle", gainVal = 0.3) {
  const ctx = ensureAudioContextReady();
  if (!ctx || ctx.state !== "running") {
    return;
  }
  scheduleNote(ctx, freqHz, 0, durationMs / 1000, waveType, gainVal);
}

export function playMusicalCue(cueType = "complete") {
  const ctx = ensureAudioContextReady();
  if (!ctx) {
    return;
  }
  const style = audioPrefs.melodyStyle || "victory_arp";

  if (cueType === "countdown") {
    scheduleNote(ctx, style === "boxing_bell" ? 740 : 659.25, 0, 0.12, "triangle", 0.32);
    return;
  }

  if (cueType === "switch_side") {
    const switchNotes = [
      { f: 783.99, t: 0, d: 0.18 },
      { f: 659.25, t: 0.2, d: 0.18 },
      { f: 880.0, t: 0.4, d: 0.34 }
    ];
    for (const n of switchNotes) {
      scheduleNote(ctx, n.f, n.t, n.d, "triangle", 0.42);
    }
    return;
  }

  if (cueType === "start_work") {
    if (style === "boxing_bell") {
      scheduleNote(ctx, 880, 0, 0.45, "sawtooth", 0.34);
      scheduleNote(ctx, 1318.5, 0, 0.45, "triangle", 0.34);
      scheduleNote(ctx, 880, 0.24, 0.55, "sawtooth", 0.38);
      return;
    }
    if (style === "zen_chime") {
      scheduleNote(ctx, 523.25, 0, 0.45, "sine", 0.38);
      scheduleNote(ctx, 783.99, 0.22, 0.65, "sine", 0.4);
      return;
    }
    const startArp = [
      { f: 523.25, t: 0, d: 0.16 },
      { f: 659.25, t: 0.15, d: 0.16 },
      { f: 783.99, t: 0.3, d: 0.18 },
      { f: 1046.5, t: 0.46, d: 0.45 }
    ];
    for (const n of startArp) {
      scheduleNote(ctx, n.f, n.t, n.d, "triangle", 0.42);
    }
    return;
  }

  if (style === "boxing_bell") {
    const bellHits = [0, 0.28, 0.56];
    for (const t of bellHits) {
      scheduleNote(ctx, 932.33, t, 0.42, "sawtooth", 0.36);
      scheduleNote(ctx, 1396.91, t, 0.45, "triangle", 0.36);
    }
    return;
  }

  if (style === "zen_chime") {
    const zenNotes = [
      { f: 587.33, t: 0, d: 0.5 },
      { f: 739.99, t: 0.28, d: 0.5 },
      { f: 880.0, t: 0.56, d: 0.55 },
      { f: 1174.66, t: 0.86, d: 0.9 }
    ];
    for (const n of zenNotes) {
      scheduleNote(ctx, n.f, n.t, n.d, "sine", 0.4);
    }
    return;
  }

  const victoryMelody = [
    { f: 523.25, t: 0.0, d: 0.18 },
    { f: 659.25, t: 0.18, d: 0.18 },
    { f: 783.99, t: 0.36, d: 0.18 },
    { f: 659.25, t: 0.56, d: 0.16 },
    { f: 783.99, t: 0.74, d: 0.2 },
    { f: 1046.5, t: 0.96, d: 0.65 }
  ];
  for (const n of victoryMelody) {
    scheduleNote(ctx, n.f, n.t, n.d, "triangle", 0.44);
  }
}

export function stopActiveTimer() {
  if (activeIntervalId) {
    clearInterval(activeIntervalId);
    activeIntervalId = null;
  }
  activeVisibilitySyncFn = null;
  activeSequenceExerciseId = null;
  savePersistedRestState(null);
}

export function stopTempoPacemaker() {
  const wasRunning = Boolean(tempoIntervalId);
  if (tempoIntervalId) {
    clearInterval(tempoIntervalId);
    tempoIntervalId = null;
  }
  if (wasRunning && tempoStoppedCallback) {
    tempoStoppedCallback();
  }
}

export function parseTempoSpec(tempoStr) {
  const match = String(tempoStr || "").match(/^(\d+)-(\d+)-(\d+)-(\d+)$/);
  if (!match) {
    return null;
  }
  return {
    eccentric: Number(match[1]),
    bottomPause: Number(match[2]),
    concentric: Number(match[3]),
    topHold: Number(match[4])
  };
}

export function startTempoPacemaker(tempoStr, onTick) {
  stopTempoPacemaker();
  unlockAudioAndWakeLock();
  const spec = parseTempoSpec(tempoStr);
  if (!spec) {
    return false;
  }

  const timeline = [];
  for (let i = spec.eccentric; i >= 1; i -= 1) {
    timeline.push({ label: `HẠ CHẬM (${i}s)`, freq: 440, dur: 115 });
  }
  for (let i = spec.bottomPause; i >= 1; i -= 1) {
    timeline.push({ label: `DỪNG ĐÁY (${i}s)`, freq: 554.37, dur: 115 });
  }
  const concSteps = Math.max(1, spec.concentric);
  for (let i = concSteps; i >= 1; i -= 1) {
    timeline.push({ label: "PHÁT LỰC LÊN!", freq: 880, dur: 180 });
  }
  for (let i = spec.topHold; i >= 1; i -= 1) {
    timeline.push({ label: `SIẾT ĐỈNH (${i}s)`, freq: 659.25, dur: 130 });
  }

  let stepIdx = 0;
  let repCount = 1;

  const fire = () => {
    const item = timeline[stepIdx];
    playTone(item.freq, item.dur, "triangle", 0.36);
    onTick({ phaseLabel: item.label, repCount });
    stepIdx += 1;
    if (stepIdx >= timeline.length) {
      stepIdx = 0;
      repCount += 1;
    }
  };

  fire();
  tempoIntervalId = setInterval(fire, 1000);
  return true;
}

export function startRestCountdown(
  initialSeconds,
  customLabel,
  onUpdate,
  onDone,
  resumedEndsAt = null,
  resumedTotalSec = null
) {
  stopActiveTimer();
  stopTempoPacemaker();
  if (!resumedEndsAt) {
    unlockAudioAndWakeLock();
  }
  const titleLabel = customLabel || "Nghỉ phục hồi";
  let totalSec = Math.max(1, Math.round(resumedTotalSec || initialSeconds));
  let endsAt = resumedEndsAt || Date.now() + Math.max(1, Math.round(initialSeconds)) * 1000;
  let lastReportedSec = -1;

  savePersistedRestState({ label: titleLabel, endsAt, totalSec });

  const controller = {
    adjust(deltaSec) {
      endsAt = Math.max(Date.now() + 1000, endsAt + deltaSec * 1000);
      const nextRem = Math.max(1, Math.ceil((endsAt - Date.now()) / 1000));
      totalSec = Math.max(totalSec, nextRem);
      lastReportedSec = nextRem;
      savePersistedRestState({ label: titleLabel, endsAt, totalSec });
      onUpdate(
        { mode: "rest", label: titleLabel, remaining: nextRem, totalSec, round: 1, totalRounds: 1 },
        controller
      );
    }
  };

  const syncTick = () => {
    const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    if (remaining <= 0) {
      stopActiveTimer();
      playMusicalCue("complete");
      onDone();
      return;
    }
    if (remaining !== lastReportedSec) {
      if (lastReportedSec !== -1 && (remaining === 3 || remaining === 2 || remaining === 1)) {
        playMusicalCue("countdown");
      }
      lastReportedSec = remaining;
      onUpdate(
        { mode: "rest", label: titleLabel, remaining, totalSec, round: 1, totalRounds: 1 },
        controller
      );
    }
  };

  activeVisibilitySyncFn = syncTick;
  syncTick();
  activeIntervalId = setInterval(syncTick, 250);

  return controller;
}

export function resumePersistedRestTimer(onUpdate, onDone) {
  const saved = loadPersistedRestState();
  if (!saved || !saved.endsAt) {
    return null;
  }
  const remaining = Math.ceil((saved.endsAt - Date.now()) / 1000);
  if (remaining <= 0) {
    savePersistedRestState(null);
    return null;
  }
  return startRestCountdown(
    remaining,
    saved.label || "Nghỉ phục hồi",
    onUpdate,
    onDone,
    saved.endsAt,
    saved.totalSec || remaining
  );
}

function buildRepStepTimeline(tempoStr) {
  const spec = parseTempoSpec(tempoStr);
  if (!spec) {
    return null;
  }
  const steps = [];
  for (let i = spec.eccentric; i >= 1; i -= 1) {
    steps.push({ label: "Hạ chậm", freq: 440, dur: 105 });
  }
  for (let i = spec.bottomPause; i >= 1; i -= 1) {
    steps.push({ label: "Giữ đáy", freq: 554.37, dur: 105 });
  }
  const concSteps = Math.max(1, spec.concentric);
  for (let i = concSteps; i >= 1; i -= 1) {
    steps.push({ label: "Phát lực", freq: 880, dur: 165 });
  }
  for (let i = spec.topHold; i >= 1; i -= 1) {
    steps.push({ label: "Siết đỉnh", freq: 659.25, dur: 120 });
  }
  return steps.length > 0 ? steps : null;
}

export function computeRepWorkSeconds(reps, tempoStr) {
  const cleanReps = Math.max(1, Number(reps || 1));
  const steps = buildRepStepTimeline(tempoStr);
  if (steps) {
    return cleanReps * steps.length;
  }
  return Math.max(12, Math.round(cleanReps * 2.5));
}

export function startAutoSequenceTimer({
  exerciseId = null,
  startRoundIdx = 0,
  totalDisplayRounds = null,
  rounds,
  workSec,
  restSec,
  unilateral = false,
  switchSideSec = 10,
  targetReps = 0,
  tempoStr = "",
  backOff = null,
  title,
  onRoundWorkComplete,
  onBackOffComplete,
  onUpdate,
  onAllComplete
}) {
  stopActiveTimer();
  stopTempoPacemaker();
  unlockAudioAndWakeLock();
  activeSequenceExerciseId = exerciseId;

  const totalShownRounds = totalDisplayRounds || startRoundIdx + rounds;
  const mainRepSteps = targetReps > 0 ? buildRepStepTimeline(tempoStr) : null;
  const boRepSteps =
    backOff && backOff.reps > 0 ? buildRepStepTimeline(backOff.tempo || "1-0-1-0") : null;

  let phase = "prep";
  let currentRound = 1;
  let phaseDurSec = audioPrefs.prepSeconds || 7;
  let phaseEndsAt = Date.now() + phaseDurSec * 1000;
  let lastReportedSec = -1;

  const isWorkPhase = () =>
    phase === "work" ||
    phase === "work_left" ||
    phase === "work_right" ||
    phase === "backoff_work";

  const getRepHintAndPlayTick = (remainingSec, shouldPlayTick) => {
    const isBo = phase === "backoff_work";
    const repsGoal = isBo ? Number((backOff && backOff.reps) || 0) : Number(targetReps || 0);
    if (repsGoal <= 0) {
      return "";
    }
    const steps = isBo ? boRepSteps : mainRepSteps;
    const elapsed = Math.max(0, phaseDurSec - remainingSec);
    if (steps && steps.length > 0) {
      const repNum = Math.min(repsGoal, Math.floor(elapsed / steps.length) + 1);
      const stepObj = steps[elapsed % steps.length];
      if (shouldPlayTick && remainingSec > 3) {
        playTone(stepObj.freq, stepObj.dur, "triangle", 0.28);
      }
      return ` · Rep ${repNum}/${repsGoal} (${stepObj.label})`;
    }
    const approxRep = Math.min(
      repsGoal,
      Math.floor((elapsed / Math.max(1, phaseDurSec)) * repsGoal) + 1
    );
    return ` · Nhịp ${approxRep}/${repsGoal}`;
  };

  const shortTitle = String(title || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || title;
  const formatLabel = (repHint = "") => {
    const dispRound = startRoundIdx + currentRound;
    if (phase === "prep") {
      return `Chuẩn bị ${unilateral ? "BÊN TRÁI · " : ""}H${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work_left") {
      return `BÊN TRÁI · H${dispRound}/${totalShownRounds}${repHint} — ${shortTitle}`;
    }
    if (phase === "switch_side") {
      return `ĐỔI BÊN PHẢI · H${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work_right") {
      return `BÊN PHẢI · H${dispRound}/${totalShownRounds}${repHint} — ${shortTitle}`;
    }
    if (phase === "work") {
      return `HIỆP ${dispRound}/${totalShownRounds}${repHint} — ${shortTitle}`;
    }
    if (phase === "backoff_rest") {
      return `Nghỉ tháo tạ → Back-off ${backOff.weight || 0}kg — ${shortTitle}`;
    }
    if (phase === "backoff_prep") {
      return `Chuẩn bị Back-off ${backOff.weight || 0}kg — ${shortTitle}`;
    }
    if (phase === "backoff_work") {
      return `BACK-OFF ${backOff.weight || 0}kg${repHint} — ${shortTitle}`;
    }
    return `Nghỉ giữa hiệp → Chờ H${dispRound + 1}/${totalShownRounds} — ${shortTitle}`;
  };

  const advancePhase = () => {
    if (phase === "prep") {
      phase = unilateral ? "work_left" : "work";
      phaseDurSec = workSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "work_left") {
      phase = "switch_side";
      phaseDurSec = Math.max(5, switchSideSec || 10);
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("switch_side");
      return false;
    }
    if (phase === "switch_side") {
      phase = "work_right";
      phaseDurSec = workSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "work" || phase === "work_right") {
      if (onRoundWorkComplete) {
        onRoundWorkComplete(startRoundIdx + currentRound - 1);
      }
      if (currentRound >= rounds) {
        if (backOff && Number(backOff.workSec) > 0) {
          phase = "backoff_rest";
          phaseDurSec = Math.max(10, Number(backOff.restBeforeSec || 90));
          phaseEndsAt = Date.now() + phaseDurSec * 1000;
          playMusicalCue("complete");
          return false;
        }
        stopActiveTimer();
        playMusicalCue("complete");
        onAllComplete();
        return true;
      }
      if (restSec > 0) {
        phase = "rest";
        phaseDurSec = restSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("complete");
      } else {
        currentRound += 1;
        phase = unilateral ? "work_left" : "work";
        phaseDurSec = workSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("start_work");
      }
      return false;
    }
    if (phase === "rest") {
      currentRound += 1;
      phase = unilateral ? "work_left" : "work";
      phaseDurSec = workSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "backoff_rest") {
      phase = "backoff_prep";
      phaseDurSec = audioPrefs.prepSeconds || 7;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("countdown");
      return false;
    }
    if (phase === "backoff_prep") {
      phase = "backoff_work";
      phaseDurSec = Math.max(10, Number(backOff.workSec || 20));
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "backoff_work") {
      if (onBackOffComplete) {
        onBackOffComplete();
      }
      stopActiveTimer();
      playMusicalCue("complete");
      onAllComplete();
      return true;
    }
    return false;
  };

  let syncSequence = null;
  const controller = {
    adjust(deltaSec) {
      phaseEndsAt = Math.max(Date.now() + 1000, phaseEndsAt + deltaSec * 1000);
      const nextRem = Math.max(1, Math.ceil((phaseEndsAt - Date.now()) / 1000));
      phaseDurSec = Math.max(phaseDurSec, nextRem);
      lastReportedSec = -1;
      if (syncSequence) {
        syncSequence();
      }
    },
    skipPhase() {
      phaseEndsAt = Date.now();
      lastReportedSec = -1;
      if (syncSequence) {
        syncSequence();
      }
    }
  };

  syncSequence = () => {
    const now = Date.now();
    let transitioned = false;
    while (now >= phaseEndsAt) {
      transitioned = true;
      const done = advancePhase();
      if (done) {
        return;
      }
    }
    const remaining = Math.max(1, Math.ceil((phaseEndsAt - Date.now()) / 1000));
    if (transitioned || remaining !== lastReportedSec) {
      if (!transitioned && remaining <= 3) {
        playMusicalCue("countdown");
      }
      const repHint = isWorkPhase()
        ? getRepHintAndPlayTick(remaining, lastReportedSec !== -1)
        : "";
      lastReportedSec = remaining;
      onUpdate(
        {
          mode: "sequence",
          exerciseId,
          phase,
          label: formatLabel(repHint),
          remaining,
          totalSec: phaseDurSec,
          round: startRoundIdx + currentRound,
          totalRounds: totalShownRounds
        },
        controller
      );
    }
  };

  playMusicalCue("countdown");
  syncSequence();
  activeVisibilitySyncFn = syncSequence;
  activeIntervalId = setInterval(syncSequence, 250);
  return controller;
}
