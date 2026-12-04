export const DEFAULT_EQUIPMENT_PROFILE = {
  fixedDumbbells: [3, 5],
  kettlebells: [12],
  platesPerHandle: [5, 5, 2, 2],
  barWeightKg: 0,
  hasBackpack: true,
  maxBackpackKg: 24
};

function findSymmetricEndCombos(platesForOneHandle) {
  const counts = new Map();
  for (const p of platesForOneHandle) {
    counts.set(p, (counts.get(p) || 0) + 1);
  }
  const endPlates = [];
  for (const [weight, count] of counts.entries()) {
    const pairs = Math.floor(count / 2);
    for (let i = 0; i < pairs; i += 1) {
      endPlates.push(weight);
    }
  }
  endPlates.sort((a, b) => b - a);

  const combos = new Map();
  const totalMasks = 1 << endPlates.length;
  for (let mask = 1; mask < totalMasks; mask += 1) {
    const chosen = [];
    let endSum = 0;
    for (let bit = 0; bit < endPlates.length; bit += 1) {
      if (mask & (1 << bit)) {
        chosen.push(endPlates[bit]);
        endSum += endPlates[bit];
      }
    }
    if (chosen.length <= 3) {
      const handlePlatesTotal = Number((endSum * 2).toFixed(2));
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

function solveSubsetPlates(allLoosePlates, targetKg) {
  const sorted = [...allLoosePlates].sort((a, b) => b - a);
  const totalMasks = 1 << Math.min(sorted.length, 14);
  let bestChosen = null;
  let bestDiff = Infinity;

  for (let mask = 0; mask < totalMasks; mask += 1) {
    let sum = 0;
    const chosen = [];
    for (let i = 0; i < Math.min(sorted.length, 14); i += 1) {
      if (mask & (1 << i)) {
        sum += sorted[i];
        chosen.push(sorted[i]);
      }
    }
    const diff = Math.abs(sum - targetKg);
    if (diff < 0.01 && (!bestChosen || chosen.length < bestChosen.length)) {
      bestChosen = chosen;
      bestDiff = 0;
    } else if (sum <= targetKg && diff < bestDiff) {
      bestDiff = diff;
      bestChosen = chosen;
    }
  }
  return { chosen: bestChosen || [], diff: bestDiff };
}

export function computeLoadingHint(exercise, targetWeight, rawProfile) {
  const weight = Number(targetWeight || 0);
  if (weight <= 0) {
    return "";
  }

  const profile = { ...DEFAULT_EQUIPMENT_PROFILE, ...(rawProfile || {}) };
  const fixed = [...(profile.fixedDumbbells || [])].map(Number).sort((a, b) => a - b);
  const kbs = [...(profile.kettlebells || [])].map(Number).sort((a, b) => a - b);
  const perHandle = [...(profile.platesPerHandle || [])].map(Number);
  const allLoosePlates = [...perHandle, ...perHandle];
  const barKg = Number(profile.barWeightKg || 0);
  const symPerHandle = findSymmetricEndCombos(perHandle);
  const symSingleHandle = findSymmetricEndCombos(allLoosePlates);
  const eq = exercise.equipment || "";

  if (eq === "backpack" || eq === "belt_backpack" || eq === "rings_backpack") {
    const pack = solveSubsetPlates(allLoosePlates, weight);
    if (pack.diff < 0.01 && pack.chosen.length > 0) {
      return `Balo / Đai tạ: [${pack.chosen.join(" + ")} kg] = ${weight}kg`;
    }
    return `Balo / Đai tạ: Tổng ${weight}kg (ghép bánh tạ + tạ lẻ chèn sát lưng trên)`;
  }

  if (eq === "dumbbell_single" || eq === "kettlebell_or_single_db" || eq === "single_weight") {
    if (kbs.includes(weight)) {
      return `Cầm 1 quả Tạ ấm (Kettlebell) ${weight}kg`;
    }
    if (fixed.includes(weight)) {
      return `Cầm 1 quả Tạ đúc ${weight}kg`;
    }
    const neededPlateTotal = Number((weight - barKg).toFixed(2));
    if (symSingleHandle.has(neededPlateTotal)) {
      const side = formatEndSide(symSingleHandle.get(neededPlateTotal));
      return `Lắp 1 đòn đối xứng: [${side} | ${side}]${barKg > 0 ? ` + vỏ đòn ${barKg}kg` : ""} = ${weight}kg`;
    }
    return `Dùng 1 quả tạ / đòn cân đối tổng ${weight}kg`;
  }

  if (eq === "dumbbell_each") {
    if (fixed.includes(weight)) {
      return `Cầm 2 quả Tạ đúc ${weight}kg/tay (Tổng ${weight * 2}kg)`;
    }
    const neededPlateTotal = Number((weight - barKg).toFixed(2));
    if (symPerHandle.has(neededPlateTotal)) {
      const side = formatEndSide(symPerHandle.get(neededPlateTotal));
      return `Lắp 2 đòn đối xứng: [${side} | ${side}] mỗi tay = ${weight}kg/tay`;
    }
    return `Mỗi tay ${weight}kg (Lắp đối xứng 2 đầu đòn — không lắp lệch bên)`;
  }

  if (eq === "dumbbell_pair_total") {
    const pairOptions = [];
    for (const f of fixed) {
      pairOptions.push({
        total: f * 2,
        label: `Cầm 2 quả Tạ đúc ${f}kg`,
        usedPlates: []
      });
    }
    for (const [plateSum, chosenSide] of symPerHandle.entries()) {
      const oneHand = plateSum + barKg;
      const sideText = formatEndSide(chosenSide);
      const used = [...chosenSide, ...chosenSide, ...chosenSide, ...chosenSide];
      pairOptions.push({
        total: Number((oneHand * 2).toFixed(2)),
        label: `Cầm 2 đòn đối xứng [${sideText} | ${sideText}]`,
        usedPlates: used
      });
    }
    pairOptions.sort((a, b) => b.total - a.total);

    const exactPair = pairOptions.find((opt) => Math.abs(opt.total - weight) < 0.01);
    if (exactPair) {
      return `${exactPair.label} = Tổng ${weight}kg (Cân tay 100%)`;
    }

    if (profile.hasBackpack) {
      for (const opt of pairOptions) {
        if (opt.total < weight) {
          const remainder = Number((weight - opt.total).toFixed(2));
          if (remainder <= profile.maxBackpackKg) {
            const remainingPool = [...allLoosePlates];
            for (const u of opt.usedPlates) {
              const idx = remainingPool.indexOf(u);
              if (idx !== -1) {
                remainingPool.splice(idx, 1);
              }
            }
            const pack = solveSubsetPlates(remainingPool, remainder);
            if (pack.diff < 0.01) {
              return `${opt.label} + Balo [${pack.chosen.join("+")}kg] = Tổng ${weight}kg (Không lệch cổ tay)`;
            }
          }
        }
      }
    }
    return `Tổng tải 2 bên ${weight}kg (Giữ đối xứng 2 đầu đòn hoặc bù phần lẻ vào Balo)`;
  }

  return `Mức tạ mục tiêu: ${weight}kg`;
}
