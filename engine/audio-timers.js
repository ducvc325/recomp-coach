const PERSISTED_REST_KEY = "recomp_active_rest_timer_v1";

let audioCtx = null;
let masterCompressor = null;
let wakeLockSentinel = null;
let activeIntervalId = null;
let activeVisibilitySyncFn = null;
let activeRestSourceId = null;

export function isAnyTimerRunning() {
  return Boolean(activeIntervalId);
}

export function getActiveRestSourceId() {
  return activeIntervalId ? activeRestSourceId : null;
}

let audioPrefs = {
  melodyStyle: "victory_arp",
  volumeBoost: 1.25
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
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    window.speechSynthesis.getVoices
  ) {
    try {
      window.speechSynthesis.getVoices();
    } catch {}
  }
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

function cancelSpeechCountdown() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export function playCountdownNumber(digit) {
  const num = Number(digit);
  if (num !== 3 && num !== 2 && num !== 1) {
    return;
  }
  const ctx = ensureAudioContextReady();
  if (ctx) {
    const pitchMap = { 3: 587.33, 2: 659.25, 1: 783.99 };
    scheduleNote(ctx, pitchMap[num], 0, num === 1 ? 0.14 : 0.11, "triangle", 0.38);
  }
  if (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  ) {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices ? synth.getVoices() : [];
      const viVoice = voices.find((v) => /^vi\b/i.test(v.lang || ""));
      const viWords = { 3: "Ba", 2: "Hai", 1: "Một" };
      const utter = new SpeechSynthesisUtterance(viVoice ? viWords[num] : String(num));
      if (viVoice) {
        utter.voice = viVoice;
        utter.lang = viVoice.lang;
      } else {
        utter.lang = "en-US";
      }
      utter.rate = 1.35;
      utter.pitch = 1.05;
      utter.volume = 1;
      synth.speak(utter);
    } catch {}
  }
}

export function speakFinishCue() {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    typeof SpeechSynthesisUtterance === "undefined"
  ) {
    return;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = synth.getVoices ? synth.getVoices() : [];
    const enVoice = voices.find((v) => /^en\b/i.test(v.lang || ""));
    const utter = new SpeechSynthesisUtterance("Finish");
    if (enVoice) {
      utter.voice = enVoice;
      utter.lang = enVoice.lang;
    } else {
      utter.lang = "en-US";
    }
    utter.rate = 1.1;
    utter.pitch = 1.05;
    utter.volume = 1;
    synth.speak(utter);
  } catch {}
}

export function playMusicalCue(cueType = "complete") {
  const ctx = ensureAudioContextReady();
  if (!ctx) {
    return;
  }
  const style = audioPrefs.melodyStyle || "victory_arp";

  if (cueType === "rest_start") {
    scheduleNote(ctx, 783.99, 0, 0.2, "sine", 0.38);
    scheduleNote(ctx, 523.25, 0.22, 0.38, "sine", 0.4);
    return;
  }

  if (cueType === "start_work") {
    if (style === "boxing_bell") {
      scheduleNote(ctx, 880, 0, 0.42, "sawtooth", 0.34);
      scheduleNote(ctx, 1318.5, 0, 0.42, "triangle", 0.34);
      scheduleNote(ctx, 880, 0.22, 0.5, "sawtooth", 0.38);
      return;
    }
    if (style === "zen_chime") {
      scheduleNote(ctx, 523.25, 0, 0.42, "sine", 0.38);
      scheduleNote(ctx, 783.99, 0.2, 0.6, "sine", 0.4);
      return;
    }
    const startArp = [
      { f: 523.25, t: 0, d: 0.15 },
      { f: 659.25, t: 0.14, d: 0.15 },
      { f: 783.99, t: 0.28, d: 0.16 },
      { f: 1046.5, t: 0.44, d: 0.42 }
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
  activeRestSourceId = null;
  cancelSpeechCountdown();
  savePersistedRestState(null);
}

export function startRestCountdown(
  initialSeconds,
  customLabel,
  onUpdate,
  onDone,
  resumedEndsAt = null,
  resumedTotalSec = null,
  sourceId = null
) {
  stopActiveTimer();
  if (!resumedEndsAt) {
    unlockAudioAndWakeLock();
  }
  const titleLabel = customLabel || "Nghỉ phục hồi";
  let totalSec = Math.max(1, Math.round(resumedTotalSec || initialSeconds));
  let endsAt = resumedEndsAt || Date.now() + Math.max(1, Math.round(initialSeconds)) * 1000;
  let lastReportedSec = -1;
  activeRestSourceId = sourceId || null;

  savePersistedRestState({ label: titleLabel, endsAt, totalSec, sourceId: activeRestSourceId });

  const controller = {
    adjust(deltaSec) {
      endsAt = Math.max(Date.now() + 1000, endsAt + deltaSec * 1000);
      const nextRem = Math.max(1, Math.ceil((endsAt - Date.now()) / 1000));
      totalSec = Math.max(totalSec, nextRem);
      lastReportedSec = nextRem;
      savePersistedRestState({ label: titleLabel, endsAt, totalSec, sourceId: activeRestSourceId });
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
      if (
        (!resumedEndsAt || lastReportedSec !== -1) &&
        (remaining === 3 || remaining === 2 || remaining === 1)
      ) {
        playCountdownNumber(remaining);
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
    saved.totalSec || remaining,
    saved.sourceId || null
  );
}

export function startIntervalWorkoutTimer({
  exerciseId,
  startRoundIdx = 0,
  totalDisplayRounds = 1,
  rounds = 1,
  workSec = 60,
  restSec = 30,
  prepSec = 5,
  title = "Nhảy dây",
  onRoundWorkComplete,
  onUpdate,
  onAllComplete
}) {
  stopActiveTimer();
  unlockAudioAndWakeLock();
  activeRestSourceId = exerciseId ? `jumprope::${exerciseId}` : "jumprope";

  const totalShownRounds = Math.max(1, Number(totalDisplayRounds || startRoundIdx + rounds));
  const totalRoundsToRun = Math.max(1, Number(rounds || 1));
  const cleanWorkSec = Math.max(5, Math.round(Number(workSec || 60)));
  const cleanRestSec = Math.max(0, Math.round(Number(restSec ?? 30)));
  const shortTitle = String(title || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || title;

  let phase = "prep";
  let currentRound = 1;
  let phaseDurSec = Math.max(3, Math.round(Number(prepSec || 5)));
  let phaseEndsAt = Date.now() + phaseDurSec * 1000;
  let lastReportedSec = -1;

  const formatLabel = () => {
    const dispRound = startRoundIdx + currentRound;
    if (phase === "prep") {
      return `Chuẩn bị cầm dây · Vòng ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work") {
      return `ĐANG NHẢY · Vòng ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    return `NGHỈ XEN KẼ · Chờ Vòng ${dispRound + 1}/${totalShownRounds} — ${shortTitle}`;
  };

  const advancePhase = () => {
    cancelSpeechCountdown();
    if (phase === "prep") {
      phase = "work";
      phaseDurSec = cleanWorkSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "work") {
      if (onRoundWorkComplete) {
        onRoundWorkComplete(startRoundIdx + currentRound - 1);
      }
      if (currentRound >= totalRoundsToRun) {
        stopActiveTimer();
        playMusicalCue("complete");
        if (onAllComplete) {
          onAllComplete();
        }
        return true;
      }
      if (cleanRestSec > 0) {
        phase = "rest";
        phaseDurSec = cleanRestSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("rest_start");
      } else {
        currentRound += 1;
        phase = "work";
        phaseDurSec = cleanWorkSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("start_work");
      }
      return false;
    }
    if (phase === "rest") {
      currentRound += 1;
      phase = "work";
      phaseDurSec = cleanWorkSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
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
      if (!transitioned && (remaining === 3 || remaining === 2 || remaining === 1)) {
        playCountdownNumber(remaining);
      }
      lastReportedSec = remaining;
      onUpdate(
        {
          mode: "interval",
          exerciseId,
          phase,
          label: formatLabel(),
          remaining,
          totalSec: phaseDurSec,
          round: startRoundIdx + currentRound,
          totalRounds: totalShownRounds
        },
        controller
      );
    }
  };

  syncSequence();
  activeVisibilitySyncFn = syncSequence;
  activeIntervalId = setInterval(syncSequence, 200);
  return controller;
}

export function startTimedHoldTimer({
  exerciseId,
  startRoundIdx = 0,
  totalDisplayRounds = 1,
  rounds = 1,
  workSec = 20,
  restSec = 60,
  unilateral = false,
  switchSideSec = 10,
  prepSec = 6,
  title = "Giữ tĩnh",
  onRoundWorkComplete,
  onUpdate,
  onAllComplete
}) {
  stopActiveTimer();
  unlockAudioAndWakeLock();
  activeRestSourceId = exerciseId ? `hold::${exerciseId}` : "hold";

  const totalShownRounds = Math.max(1, Number(totalDisplayRounds || startRoundIdx + rounds));
  const totalRoundsToRun = Math.max(1, Number(rounds || 1));
  const cleanWorkSec = Math.max(5, Math.round(Number(workSec || 20)));
  const cleanRestSec = Math.max(0, Math.round(Number(restSec ?? 60)));
  const cleanSwitchSec = Math.max(5, Math.round(Number(switchSideSec || 10)));
  const cleanPrepSec = Math.max(4, Math.round(Number(prepSec || 6)));
  const shortTitle = String(title || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || title;

  let phase = "prep";
  let currentRound = 1;
  let phaseDurSec = cleanPrepSec;
  let phaseEndsAt = Date.now() + phaseDurSec * 1000;
  let lastReportedSec = -1;

  const formatLabel = () => {
    const dispRound = startRoundIdx + currentRound;
    if (phase === "prep") {
      return `Vào tư thế${unilateral ? " BÊN TRÁI" : ""} · Hiệp ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work_left") {
      return `GIỮ BÊN TRÁI · Hiệp ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "switch_side") {
      return `ĐỔI SANG BÊN PHẢI · Hiệp ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work_right") {
      return `GIỮ BÊN PHẢI · Hiệp ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    if (phase === "work") {
      return `ĐANG GIỮ · Hiệp ${dispRound}/${totalShownRounds} — ${shortTitle}`;
    }
    return `Nghỉ giữa hiệp · Chờ Hiệp ${dispRound + 1}/${totalShownRounds} — ${shortTitle}`;
  };

  const advancePhase = () => {
    cancelSpeechCountdown();
    if (phase === "prep") {
      phase = unilateral ? "work_left" : "work";
      phaseDurSec = cleanWorkSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "work_left") {
      phase = "switch_side";
      phaseDurSec = cleanSwitchSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("rest_start");
      speakFinishCue();
      return false;
    }
    if (phase === "switch_side") {
      phase = "work_right";
      phaseDurSec = cleanWorkSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("start_work");
      return false;
    }
    if (phase === "work" || phase === "work_right") {
      if (onRoundWorkComplete) {
        onRoundWorkComplete(startRoundIdx + currentRound - 1, cleanWorkSec);
      }
      if (currentRound >= totalRoundsToRun) {
        stopActiveTimer();
        playMusicalCue("complete");
        speakFinishCue();
        if (onAllComplete) {
          onAllComplete();
        }
        return true;
      }
      if (cleanRestSec > 0) {
        phase = "rest";
        phaseDurSec = cleanRestSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("rest_start");
        speakFinishCue();
      } else {
        currentRound += 1;
        phase = "prep";
        phaseDurSec = cleanPrepSec;
        phaseEndsAt = Date.now() + phaseDurSec * 1000;
        playMusicalCue("rest_start");
        speakFinishCue();
      }
      return false;
    }
    if (phase === "rest") {
      currentRound += 1;
      phase = "prep";
      phaseDurSec = cleanPrepSec;
      phaseEndsAt = Date.now() + phaseDurSec * 1000;
      playMusicalCue("complete");
      return false;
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
      if (!transitioned && (remaining === 3 || remaining === 2 || remaining === 1)) {
        playCountdownNumber(remaining);
      }
      lastReportedSec = remaining;
      onUpdate(
        {
          mode: "hold",
          exerciseId,
          phase,
          label: formatLabel(),
          remaining,
          totalSec: phaseDurSec,
          round: startRoundIdx + currentRound,
          totalRounds: totalShownRounds
        },
        controller
      );
    }
  };

  syncSequence();
  activeVisibilitySyncFn = syncSequence;
  activeIntervalId = setInterval(syncSequence, 200);
  return controller;
}
