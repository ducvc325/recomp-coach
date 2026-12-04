let audioCtx = null;
let wakeLockSentinel = null;
let activeIntervalId = null;
let tempoIntervalId = null;

export function unlockAudioAndWakeLock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) {
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }
  if ("wakeLock" in navigator && !wakeLockSentinel) {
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

export function playTone(freqHz = 660, durationMs = 110, waveType = "sine", gainVal = 0.18) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    return;
  }
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = waveType;
  osc.frequency.setValueAtTime(freqHz, audioCtx.currentTime);
  gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + durationMs / 1000);
}

export function stopActiveTimer() {
  if (activeIntervalId) {
    clearInterval(activeIntervalId);
    activeIntervalId = null;
  }
}

export function stopTempoPacemaker() {
  if (tempoIntervalId) {
    clearInterval(tempoIntervalId);
    tempoIntervalId = null;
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
    timeline.push({ label: `HẠ CHẬM (${i}s)`, freq: 420, dur: 95 });
  }
  for (let i = spec.bottomPause; i >= 1; i -= 1) {
    timeline.push({ label: `DỪNG ĐÁY (${i}s)`, freq: 520, dur: 95 });
  }
  const concSteps = Math.max(1, spec.concentric);
  for (let i = concSteps; i >= 1; i -= 1) {
    timeline.push({ label: "PHÁT LỰC LÊN!", freq: 880, dur: 150 });
  }
  for (let i = spec.topHold; i >= 1; i -= 1) {
    timeline.push({ label: `SIẾT ĐỈNH (${i}s)`, freq: 680, dur: 110 });
  }

  let stepIdx = 0;
  let repCount = 1;

  const fire = () => {
    const item = timeline[stepIdx];
    playTone(item.freq, item.dur, "triangle", 0.22);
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

export function startRestCountdown(initialSeconds, onUpdate, onDone) {
  stopActiveTimer();
  unlockAudioAndWakeLock();
  let remaining = Math.max(1, Math.round(initialSeconds));
  const controller = {
    adjust(deltaSec) {
      remaining = Math.max(1, remaining + deltaSec);
      onUpdate({ mode: "rest", label: "Nghỉ phục hồi", remaining, round: 1, totalRounds: 1 }, controller);
    }
  };
  onUpdate({ mode: "rest", label: "Nghỉ phục hồi", remaining, round: 1, totalRounds: 1 }, controller);

  activeIntervalId = setInterval(() => {
    remaining -= 1;
    if (remaining === 3 || remaining === 2 || remaining === 1) {
      playTone(540, 80, "sine", 0.15);
    }
    if (remaining <= 0) {
      stopActiveTimer();
      playTone(920, 260, "triangle", 0.28);
      onDone();
      return;
    }
    onUpdate({ mode: "rest", label: "Nghỉ phục hồi", remaining, round: 1, totalRounds: 1 }, controller);
  }, 1000);

  return controller;
}

export function startAutoSequenceTimer({
  rounds,
  workSec,
  restSec,
  title,
  onRoundWorkComplete,
  onUpdate,
  onAllComplete
}) {
  stopActiveTimer();
  unlockAudioAndWakeLock();

  let phase = "prep";
  let currentRound = 1;
  let remaining = 3;

  playTone(520, 90, "sine", 0.16);
  onUpdate({
    mode: "sequence",
    label: `${title} — Chuẩn bị vào hiệp 1`,
    remaining,
    round: currentRound,
    totalRounds: rounds
  });

  activeIntervalId = setInterval(() => {
    remaining -= 1;

    if (remaining > 0) {
      if (remaining <= 3) {
        playTone(520, 75, "sine", 0.14);
      }
      const phaseText =
        phase === "prep"
          ? `Chuẩn bị hiệp ${currentRound}/${rounds}`
          : phase === "work"
          ? `THỰC HIỆN — Hiệp ${currentRound}/${rounds}`
          : `NGHỈ — Chờ hiệp ${currentRound + 1}/${rounds}`;
      onUpdate({
        mode: "sequence",
        label: `${title}: ${phaseText}`,
        remaining,
        round: currentRound,
        totalRounds: rounds
      });
      return;
    }

    if (phase === "prep") {
      phase = "work";
      remaining = workSec;
      playTone(880, 220, "triangle", 0.26);
      onUpdate({
        mode: "sequence",
        label: `${title}: THỰC HIỆN — Hiệp ${currentRound}/${rounds}`,
        remaining,
        round: currentRound,
        totalRounds: rounds
      });
      return;
    }

    if (phase === "work") {
      if (onRoundWorkComplete) {
        onRoundWorkComplete(currentRound - 1);
      }
      if (currentRound >= rounds) {
        stopActiveTimer();
        playTone(980, 320, "triangle", 0.3);
        onAllComplete();
        return;
      }
      if (restSec > 0) {
        phase = "rest";
        remaining = restSec;
        playTone(440, 200, "sine", 0.22);
        onUpdate({
          mode: "sequence",
          label: `${title}: NGHỈ — Chờ hiệp ${currentRound + 1}/${rounds}`,
          remaining,
          round: currentRound,
          totalRounds: rounds
        });
      } else {
        currentRound += 1;
        phase = "work";
        remaining = workSec;
        playTone(880, 220, "triangle", 0.26);
        onUpdate({
          mode: "sequence",
          label: `${title}: THỰC HIỆN — Hiệp ${currentRound}/${rounds}`,
          remaining,
          round: currentRound,
          totalRounds: rounds
        });
      }
      return;
    }

    if (phase === "rest") {
      currentRound += 1;
      phase = "work";
      remaining = workSec;
      playTone(880, 220, "triangle", 0.26);
      onUpdate({
        mode: "sequence",
        label: `${title}: THỰC HIỆN — Hiệp ${currentRound}/${rounds}`,
        remaining,
        round: currentRound,
        totalRounds: rounds
      });
    }
  }, 1000);
}
