export const DEFAULT_EQUIPMENT_PROFILE = {
  fixedDumbbells: [3, 5],
  kettlebells: [12],
  platesPerHandle: [5, 5, 2, 2],
  barWeightKg: 0,
  hasBackpack: true,
  maxBackpackKg: 24
};

function roundKg(val) {
  return Number(Number(val || 0).toFixed(2));
}

function findSymmetricEndCombos(platesPool) {
  const counts = new Map();
  for (const p of platesPool) {
    const w = roundKg(p);
    if (w > 0) {
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  const endPlates = [];
  for (const [weight, count] of counts.entries()) {
    const pairs = Math.floor(count / 2);
    for (let i = 0; i < pairs; i += 1) {
      endPlates.push(weight);
    }
  }
  endPlates.sort((a, b) => b - a);

  const limitedEnds = endPlates.slice(0, 10);
  const combos = new Map();
  const totalMasks = 1 << limitedEnds.length;
  for (let mask = 1; mask < totalMasks; mask += 1) {
    const chosen = [];
    let endSum = 0;
    for (let bit = 0; bit < limitedEnds.length; bit += 1) {
      if (mask & (1 << bit)) {
        chosen.push(limitedEnds[bit]);
        endSum += limitedEnds[bit];
      }
    }
    if (chosen.length <= 3) {
      const handlePlatesTotal = roundKg(endSum * 2);
      const existing = combos.get(handlePlatesTotal);
      if (!existing || chosen.length < existing.length) {
        combos.set(handlePlatesTotal, chosen);
      }
    }
  }
  return combos;
}

function formatEndSide(chosen) {
  return chosen.join("+");
}

function enumerateSubsetSums(platesPool, maxCapKg) {
  const sorted = [...platesPool]
    .map(roundKg)
    .filter((n) => n > 0)
    .sort((a, b) => b - a)
    .slice(0, 14);
  const map = new Map();
  const totalMasks = 1 << sorted.length;

  for (let mask = 1; mask < totalMasks; mask += 1) {
    let sum = 0;
    const chosen = [];
    for (let i = 0; i < sorted.length; i += 1) {
      if (mask & (1 << i)) {
        sum += sorted[i];
        chosen.push(sorted[i]);
      }
    }
    sum = roundKg(sum);
    if (sum <= maxCapKg) {
      const prev = map.get(sum);
      if (!prev || chosen.length < prev.length) {
        map.set(sum, chosen);
      }
    }
  }
  return map;
}

export function getBuildableLoadsMap(exercise, rawProfile) {
  const profile = { ...DEFAULT_EQUIPMENT_PROFILE, ...(rawProfile || {}) };
  const fixed = [...(profile.fixedDumbbells || [])].map(roundKg).filter((n) => n > 0);
  const kbs = [...(profile.kettlebells || [])].map(roundKg).filter((n) => n > 0);
  const perHandle = [...(profile.platesPerHandle || [])].map(roundKg).filter((n) => n > 0);
  const allLoosePlates = [...perHandle, ...perHandle];
  const barKg = roundKg(profile.barWeightKg || 0);
  const maxBp = roundKg(profile.maxBackpackKg || 24);

  const symPerHandle = findSymmetricEndCombos(perHandle);
  const symSingleHandle = findSymmetricEndCombos(allLoosePlates);
  const eq = exercise.equipment || "";
  const loads = new Map();

  loads.set(0, "Bodyweight (0kg)");

  if (eq === "backpack" || eq === "belt_backpack" || eq === "rings_backpack" || eq === "rings") {
    const bpPool = [...allLoosePlates, ...fixed, ...kbs];
    const subsets = enumerateSubsetSums(bpPool, Math.max(maxBp, Number(exercise.maxSafeWeight || 24)));
    for (const [sum, chosen] of subsets.entries()) {
      loads.set(sum, `Balo / Đai tạ: [${chosen.join(" + ")} kg] = ${sum}kg`);
    }
    return loads;
  }

  if (eq === "dumbbell_single" || eq === "kettlebell_or_single_db" || eq === "single_weight") {
    for (const f of fixed) {
      loads.set(f, `Cầm 1 quả Tạ đúc ${f}kg`);
    }
    for (const k of kbs) {
      loads.set(k, `Cầm 1 quả Tạ ấm (Kettlebell) ${k}kg`);
    }
    for (const [plateSum, sideArr] of symSingleHandle.entries()) {
      const total = roundKg(plateSum + barKg);
      if (!loads.has(total)) {
        const side = formatEndSide(sideArr);
        loads.set(
          total,
          `Lắp 1 đòn đối xứng: [${side} | ${side}]${barKg > 0 ? ` + vỏ đòn ${barKg}kg` : ""} = ${total}kg`
        );
      }
    }
    return loads;
  }

  if (eq === "dumbbell_each") {
    for (const f of fixed) {
      loads.set(f, `Cầm 2 quả Tạ đúc ${f}kg/tay (Tổng ${roundKg(f * 2)}kg)`);
    }
    for (const [plateSum, sideArr] of symPerHandle.entries()) {
      const oneHand = roundKg(plateSum + barKg);
      if (!loads.has(oneHand)) {
        const side = formatEndSide(sideArr);
        loads.set(
          oneHand,
          `Lắp 2 đòn đối xứng: [${side} | ${side}]${barKg > 0 ? ` + vỏ đòn ${barKg}kg` : ""} = ${oneHand}kg/tay`
        );
      }
    }
    return loads;
  }

  if (eq === "dumbbell_pair_total") {
    const pairOptions = [];
    for (const f of fixed) {
      pairOptions.push({
        total: roundKg(f * 2),
        label: `Cầm 2 quả Tạ đúc ${f}kg`,
        usedPlates: []
      });
    }
    for (const [plateSum, sideArr] of symPerHandle.entries()) {
      const oneHand = roundKg(plateSum + barKg);
      const sideText = formatEndSide(sideArr);
      const used = [...sideArr, ...sideArr, ...sideArr, ...sideArr];
      pairOptions.push({
        total: roundKg(oneHand * 2),
        label: `Cầm 2 đòn đối xứng [${sideText} | ${sideText}]${barKg > 0 ? ` (vỏ ${barKg}kg/đòn)` : ""}`,
        usedPlates: used
      });
    }
    pairOptions.sort((a, b) => a.total - b.total);

    for (const opt of pairOptions) {
      if (!loads.has(opt.total)) {
        loads.set(opt.total, `${opt.label} = Tổng ${opt.total}kg (Cân tay 100%)`);
      }
    }

    if (profile.hasBackpack) {
      for (const opt of pairOptions) {
        const remainingPool = [...allLoosePlates];
        for (const u of opt.usedPlates) {
          const idx = remainingPool.indexOf(u);
          if (idx !== -1) {
            remainingPool.splice(idx, 1);
          }
        }
        const bpSubsets = enumerateSubsetSums(remainingPool, maxBp);
        for (const [bpSum, bpChosen] of bpSubsets.entries()) {
          const combined = roundKg(opt.total + bpSum);
          if (!loads.has(combined)) {
            loads.set(
              combined,
              `${opt.label} + Balo [${bpChosen.join("+")}kg] = Tổng ${combined}kg (Không lệch cổ tay)`
            );
          }
        }
      }
    }
    return loads;
  }

  return loads;
}

export function resolveNextBuildableWeight(exercise, currentWeight, rawProfile) {
  const maxSafe = roundKg(exercise.maxSafeWeight || 0);
  const minStep = Math.max(0.5, roundKg(exercise.stepKg || 1));
  if (maxSafe <= 0 || currentWeight >= maxSafe) {
    return null;
  }
  const loads = getBuildableLoadsMap(exercise, rawProfile);
  if (loads.size <= 1) {
    const fallback = roundKg(currentWeight + minStep);
    return fallback <= maxSafe ? fallback : null;
  }
  const candidates = [...loads.keys()]
    .filter((w) => w >= roundKg(currentWeight + 0.25) && w <= maxSafe)
    .sort((a, b) => a - b);

  const stepped = candidates.find((w) => w >= roundKg(currentWeight + minStep - 0.25));
  if (stepped !== undefined) {
    return stepped;
  }
  return candidates.length > 0 ? candidates[0] : null;
}

export function resolvePrevBuildableWeight(exercise, currentWeight, rawProfile) {
  if (currentWeight <= 0) {
    return 0;
  }
  const minStep = Math.max(0.5, roundKg(exercise.stepKg || 1));
  const loads = getBuildableLoadsMap(exercise, rawProfile);
  if (loads.size <= 1) {
    return Math.max(0, roundKg(currentWeight - minStep));
  }
  const lower = [...loads.keys()]
    .filter((w) => w > 0 && w <= roundKg(currentWeight - 0.25))
    .sort((a, b) => b - a);
  return lower.length > 0 ? lower[0] : 0;
}

export function computeLoadingHint(exercise, targetWeight, rawProfile) {
  const weight = roundKg(targetWeight || 0);
  if (weight <= 0) {
    return "";
  }
  const loads = getBuildableLoadsMap(exercise, rawProfile);
  if (loads.has(weight)) {
    return loads.get(weight);
  }
  const lowerBuildable = [...loads.keys()]
    .filter((w) => w > 0 && w < weight)
    .sort((a, b) => b - a);
  const nearest = lowerBuildable[0];
  return nearest
    ? `⚠ Kho tạ hiện tại không lắp cân xứng được ${weight}kg (Mức cân xứng gần nhất: ${nearest}kg — kiểm tra Khối lượng vỏ thanh đòn ở Cài Đặt)`
    : `⚠ Kho tạ hiện tại chưa có tổ hợp cân xứng cho ${weight}kg`;
}
