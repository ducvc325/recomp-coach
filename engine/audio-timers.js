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

export function playMusicalCue() {
  const ctx = ensureAudioContextReady();
  if (!ctx) {
    return;
  }
  const style = audioPrefs.melodyStyle || "victory_arp";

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
