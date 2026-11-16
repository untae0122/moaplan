// ===== DCOM-4 규칙 엔진 (순수 함수) · 기준값은 RULES 한 곳 (rules.json v1) =====
const RULES = {
  version: "v1",
  price: 1000,
  emergencyMonths: { employee: 3, freelancer: 6 },
  emergencyFillMonths: 6,
  spendCap: 0.8,
  types: [
    { key: "stable",     name: "안정형",     max: 20,  risk: 0,  coin: 0,  desc: "원금을 지키는 것이 가장 중요해요. 손실은 되도록 피하고 싶어요." },
    { key: "stableplus", name: "안정추구형", max: 40,  risk: 20, coin: 0,  desc: "원금은 지키면서 예금보다 조금 더 나은 수익을 바라요." },
    { key: "neutral",    name: "위험중립형", max: 60,  risk: 40, coin: 0,  desc: "예금보다 나은 수익을 위해 어느 정도 손실은 감수해요." },
    { key: "active",     name: "적극투자형", max: 80,  risk: 60, coin: 10, desc: "더 큰 수익을 위해 꽤 큰 손실도 견딜 수 있어요." },
    { key: "aggressive", name: "공격투자형", max: 100, risk: 80, coin: 10, desc: "시장보다 큰 수익을 위해 큰 손실도 감수해요." }
  ],
  overseasRatio: 60,
  bondRatio: 40, // 장기 투자 안전자산 중 채권형 비율 (나머지 예적금)
  indexMin: 70,
  stockMax: 20,
  goalShortMonths: 36,
  goalMidMonths: 84,
  returns: { safe: 3, risky: { bear: 0, base: 5, bull: 8 } },
  driftAlert: 10,
  checkinAlertDays: 35,
  points: { purchase: 20, checkin: 2, ask: 1, apply: 3 }
};

const ceil = Math.ceil, round = Math.round;

function classifyRisk(answers) {
  const score = answers.reduce((a, b) => a + b, 0);
  let idx;
  if (answers[2] === 5 && score <= 40) idx = 0;
  else if (score <= 20) idx = 0;
  else if (score <= 40) idx = 1;
  else if (score <= 60) idx = 2;
  else if (score <= 80) idx = 3;
  else idx = 4;
  return { score, typeIndex: idx, type: RULES.types[idx] };
}

function fvMonthly(v0, c, annualPct, months) {
  const r = annualPct / 100 / 12;
  if (r === 0) return v0 + c * months;
  const g = Math.pow(1 + r, months);
  return v0 * g + c * (g - 1) / r;
}

// RQ-1 무료 진단
function diagnose(income, spend, saved) {
  const S = income - spend;
  const spendFirst = S <= 0 || spend > income * RULES.spendCap;
  const tenYear = S > 0 ? fvMonthly(saved, S, RULES.returns.safe, 120) : saved;
  return { S, spendFirst, tenYear: round(tenYear) };
}

function goalRiskPct(months, typeRisk) {
  if (months <= RULES.goalShortMonths) return 0;
  if (months <= RULES.goalMidMonths) return typeRisk / 2;
  return typeRisk;
}

function defaultOpts() {
  return { overseas: RULES.overseasRatio, stockPct: 0, coinPct: 0, riskPct: null, longTerm: null, goalMonthly: null };
}

// RQ-7 설계도 계산 (SSRD A.2 순서)
function computeBlueprint(input) {
  const { profile: p, assets: a, risk, goal } = input;
  const opts = Object.assign(defaultOpts(), input.opts || {});
  const type = RULES.types[risk.typeIndex];
  const living = p.fixed + p.living;
  const S = p.income - p.fixed - p.living - (p.debt || 0);
  const out = { rulesVersion: RULES.version, S, typeIndex: risk.typeIndex, typeName: type.name, opts, basis: [] };
  out.basis.push(`월 여유자금 = 세후 ${p.income} − 고정 ${p.fixed} − 생활비 ${p.living} − 대출 ${p.debt || 0} = ${S}만 원`);
  if (S <= 0 || living > p.income * RULES.spendCap) {
    out.status = "spend_first";
    out.spendRatio = round(living / p.income * 100);
    return out;
  }
  const k = RULES.emergencyMonths[p.incomeType] || 3;
  const E = living * k;
  const savings = a.savings || 0;
  const emergencyMet = savings >= E;
  const A = Math.max(0, savings - E);
  out.E = E; out.k = k; out.savings = savings; out.emergencyMet = emergencyMet; out.A = A;
  out.basis.push(`비상금 목표 = 생활비 합계 ${living} × ${k}개월(${p.incomeType === "freelancer" ? "프리랜서·자영업" : "직장인"}) = ${E}만 원 → 예적금 ${savings}만 원으로 ${emergencyMet ? "이미 충족" : "부족 " + (E - savings) + "만 원"}`);

  // 목표
  let P = 0;
  out.goal = null;
  if (goal && goal.amount > 0 && goal.months > 0) {
    const need = Math.max(0, goal.amount - A - (goal.deposited || 0));
    P = ceil(need / goal.months);
    if (opts.goalMonthly != null) P = Math.max(P, opts.goalMonthly);
    if (P > S) {
      out.status = "goal_infeasible";
      out.alternatives = {
        need: P,
        extendMonths: ceil(need / S),
        reduceAmount: A + (goal.deposited || 0) + S * goal.months
      };
      return out;
    }
    const gr = goalRiskPct(goal.months, type.risk);
    const gRisky = round(P * gr / 100);
    out.goal = { name: goal.name, amount: goal.amount, months: goal.months, monthly: P, riskPct: gr, safe: P - gRisky, risky: gRisky, existing: A + (goal.deposited || 0) };
    out.basis.push(`목표 월저축 = ⌈(${goal.amount} − 기존 ${A + (goal.deposited || 0)}) ÷ ${goal.months}개월⌉ = ${P}만 원 · 기한 ${goal.months}개월 → 위험자산 ${gr}%`);
  }

  // 비상금 적립
  const emerg = emergencyMet ? 0 : Math.min(S - P, ceil((E - savings) / RULES.emergencyFillMonths));
  out.emergMonthly = emerg;
  if (!emergencyMet) out.basis.push(`비상금 적립 = min(남는 돈 ${S - P}, ⌈부족분 ${E - savings} ÷ 6⌉) = ${emerg}만 원`);

  // 장기 투자
  const room = S - P - emerg;
  let L = room;
  if (opts.longTerm != null) L = Math.min(Math.max(0, opts.longTerm), room);
  out.room = room; out.L = L; out.free = room - L;
  const capRisk = type.risk;
  const riskPct = opts.riskPct != null ? Math.min(opts.riskPct, capRisk) : capRisk;
  const R = round(L * riskPct / 100);
  const coinPct = Math.min(opts.coinPct, type.coin);
  const stockPct = Math.min(opts.stockPct, RULES.stockMax);
  const coin = round(R * coinPct / 100);
  const stock = round(R * stockPct / 100);
  const index = R - coin - stock;
  const overseas = round(index * opts.overseas / 100);
  const domestic = index - overseas;
  const bond = round((L - R) * RULES.bondRatio / 100);
  Object.assign(out, { riskPct, capRisk, safe: L - R, safeDeposit: L - R - bond, bond, risky: R, overseas, domestic, stock, coin, coinPct, stockPct });
  out.basis.push(`장기 투자 = 남은 돈 ${L}만 원 → ${type.name} 위험자산 ${riskPct}% (상한 ${capRisk}%) = 위험 ${R} · 안전 ${L - R}`);
  out.basis.push(`안전자산 ${L - R} = 예적금 ${L - R - bond} + 채권형 ${bond} (${100 - RULES.bondRatio} : ${RULES.bondRatio})`);
  out.basis.push(`위험자산 ${R} = 지수형(해외 ${opts.overseas} : 국내 ${100 - opts.overseas}) ${index}` + (stock ? ` + 개별 주식 ${stock}` : "") + (coin ? ` + 코인 ${coin}` : "") + ` · 지수형 ${RULES.indexMin}% 이상 유지`);
  out.status = "ok";

  const order = [];
  order.push(emergencyMet ? { text: `비상금 ${E}만 원`, done: true, note: "완료" } : { text: `비상금 매달 ${emerg}만 원씩 ${E}만 원까지 채우기`, done: false });
  if (out.goal) order.push({ text: `월급날 ${out.goal.name} ${P}만 원 따로 떼기`, done: false });
  if (L > 0) order.push({ text: `장기 투자 ${L}만 원 매달 나눠 사기`, done: false });
  out.order = order;
  return out;
}

// 버킷 목록 (체크인·비교에 사용)
function buckets(bp) {
  const list = [];
  if (bp.emergMonthly > 0) list.push({ key: "emergency", label: "비상금", plan: bp.emergMonthly });
  if (bp.goal) list.push({ key: "goal", label: bp.goal.name, plan: bp.goal.monthly });
  const dep = bp.safeDeposit != null ? bp.safeDeposit : bp.safe, bond = bp.bond || 0;
  if (dep > 0) list.push({ key: "safe", label: "예적금", plan: dep });
  if (bond > 0) list.push({ key: "bond", label: "채권형", plan: bond });
  if (bp.overseas > 0) list.push({ key: "overseas", label: "해외 지수형", plan: bp.overseas });
  if (bp.domestic > 0) list.push({ key: "domestic", label: "국내 지수형", plan: bp.domestic });
  if (bp.stock > 0) list.push({ key: "stock", label: "개별 주식", plan: bp.stock });
  if (bp.coin > 0) list.push({ key: "coin", label: "코인", plan: bp.coin });
  return list;
}

// RQ-9 미래 자산 (장기 투자 버킷 기준, 월 복리)
function simulateFuture(bp, months, longTermOverride) {
  const L = longTermOverride != null ? longTermOverride : bp.L;
  const riskPct = bp.riskPct;
  const R = round(L * riskPct / 100), Sf = L - R;
  const res = { months, L, safe: Sf, risky: R, series: { bear: [], base: [], bull: [] }, paid: [] };
  for (let m = 0; m <= months; m++) {
    const safeV = fvMonthly(0, Sf, RULES.returns.safe, m);
    for (const sc of ["bear", "base", "bull"]) res.series[sc].push(safeV + fvMonthly(0, R, RULES.returns.risky[sc], m));
    res.paid.push(L * m);
  }
  res.at = (m, sc) => round(res.series[sc][m]);
  return res;
}

// RQ-10 체크인 조정안
function adjustAfterCheckin(bp, rec, goalState) {
  const diffs = buckets(bp).map(b => ({ ...b, actual: rec[b.key] != null ? rec[b.key] : b.plan, diff: (rec[b.key] != null ? rec[b.key] : b.plan) - b.plan }));
  const short = diffs.filter(d => d.diff < 0);
  const options = [];
  const goalD = diffs.find(d => d.key === "goal");
  if (goalD && goalD.diff < 0 && bp.goal) {
    const lack = -goalD.diff;
    const remainMonths = Math.max(1, goalState.monthsLeft);
    const remain = bp.goal.amount - goalState.existing - goalState.depositedAfter;
    const newMonthly = ceil(remain / remainMonths);
    options.push({ id: "spread", title: `다음 달부터 ${bp.goal.name} 월 ${newMonthly}`, desc: `남은 ${remain}만 원을 ${remainMonths}개월에 나눠 채우기`, apply: { goalMonthly: newMonthly } });
    if (bp.L >= lack) options.push({ id: "borrow", title: `다음 달만 장기 투자 ${bp.L - lack}`, desc: `${bp.goal.name}에 ${lack} 먼저 채우기`, apply: { nextMonth: { goal: bp.goal.monthly + lack, longTermCut: lack } } });
  } else if (short.length) {
    const lack = short.reduce((s, d) => s - d.diff, 0);
    options.push({ id: "fill", title: `다음 달에 ${lack}만 원 더 채우기`, desc: short.map(s => s.label).join(", ") + "에 나눠 넣기", apply: { nextMonth: { extra: lack } } });
    options.push({ id: "skip", title: "이번 달은 그대로 두기", desc: "장기 투자는 쉬어 가도 괜찮아요. 꾸준함이 더 중요해요.", apply: {} });
  }
  return { diffs, short, options };
}

// RQ-12 / ONRQ-5 조정 요청 검사 (AI 도구 adjust_blueprint가 호출)
function validateProposal(input, currentBp, req) {
  const type = RULES.types[currentBp.typeIndex];
  const opts = Object.assign(defaultOpts(), currentBp.opts);
  const t = req.change_type, target = req.target, v = req.value;
  const no = reason => ({ allowed: false, reason, before: currentBp });
  if (t === "ratio" && /해외|국내|overseas|domestic/.test(target)) {
    let ov = /국내|domestic/.test(target) && !/해외/.test(target) ? 100 - v : v;
    if (ov < 0 || ov > 100) return no("비율은 0~100% 사이로 정할 수 있어요.");
    opts.overseas = ov;
  } else if ((t === "add_asset" || t === "ratio") && /코인|coin/.test(target)) {
    if (type.coin === 0) return no(`${type.name}은 코인이 빠져 있어요. 가격 변동이 주식보다 훨씬 커서, 적극투자형 이상에서만 위험자산의 최대 10%까지 담을 수 있어요. 투자 성향을 바꾸면 담을 수 있어요.`);
    const pct = v == null ? type.coin : v;
    if (pct > type.coin) return no(`코인은 위험자산의 최대 ${type.coin}%까지예요. ${type.coin}%로 맞춰 볼 수 있어요.`);
    if (pct + opts.stockPct > 100 - RULES.indexMin) return no(`지수형을 ${RULES.indexMin}% 이상 유지해야 해서 개별 주식과 코인을 합쳐 ${100 - RULES.indexMin}%까지만 담을 수 있어요.`);
    opts.coinPct = pct;
  } else if ((t === "add_asset" || t === "ratio") && /개별|주식|stock/.test(target)) {
    if (type.risk === 0) return no(`${type.name}은 위험자산이 0%라 개별 주식을 담을 수 없어요.`);
    const pct = v == null ? RULES.stockMax : v;
    if (pct > RULES.stockMax) return no(`개별 주식은 위험자산의 최대 ${RULES.stockMax}%까지예요.`);
    if (pct + opts.coinPct > 100 - RULES.indexMin) return no(`지수형을 ${RULES.indexMin}% 이상 유지해야 해요.`);
    opts.stockPct = pct;
  } else if (t === "remove_asset") {
    if (/코인|coin/.test(target)) opts.coinPct = 0;
    else if (/개별|주식|stock/.test(target)) opts.stockPct = 0;
    else return no("뺄 수 있는 항목은 개별 주식, 코인이에요.");
  } else if (t === "ratio" && /안전|위험|risk|safe/.test(target)) {
    // '안전·위험' / '위험'은 value = 위험자산 %. 대상이 '안전'만일 때만 value = 안전자산 %로 읽는다.
    if (v == null || isNaN(v)) return no("바꿀 비율(%)을 알려 주세요.");
    const safeOnly = /안전|safe/.test(target) && !/위험|risk/.test(target);
    const riskPct = round(safeOnly ? 100 - v : v);
    if (riskPct < 0 || riskPct > 100) return no("비율은 0~100% 사이로 정할 수 있어요.");
    // 상한은 올리는 쪽만 막는다. 낮추는 건 언제나 허용.
    if (riskPct > type.risk) return no(`${type.name}의 위험자산 상한은 ${type.risk}%예요. 더 올리려면 투자 성향을 바꿔 주세요.`);
    opts.riskPct = riskPct;
  } else if (t === "long_term_amount") {
    if (v < 0) return no("금액은 0 이상이어야 해요.");
    if (v > currentBp.room) return no(`장기 투자에 쓸 수 있는 돈은 월 ${currentBp.room}만 원까지예요. 더 넣으면 ${currentBp.goal ? currentBp.goal.name + "이 줄어 기한을 못 지켜요" : "여유자금을 넘어요"}.`);
    opts.longTerm = v;
  } else {
    return no("이 요청은 설계도 조정 도구로 바꿀 수 없어요.");
  }
  const after = computeBlueprint({ ...input, opts });
  if (after.status !== "ok") return no("조정하면 설계도를 계산할 수 없어요.");
  if (after.risky > round(after.L * type.risk / 100) + 0.5 || after.coinPct > type.coin) return no("성향 상한을 넘어요.");
  return { allowed: true, before: currentBp, after, reason: `성향 상한 안이에요 (위험 ${type.risk}%${type.coin ? ", 코인 위험자산의 " + type.coin + "%" : ""})` };
}

if (typeof module !== "undefined") module.exports = { RULES, classifyRisk, diagnose, computeBlueprint, simulateFuture, adjustAfterCheckin, validateProposal, buckets, fvMonthly };
