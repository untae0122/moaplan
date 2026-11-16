// ===== 3-8 홈 대시보드 (RQ-11) =====
function dash(u) {
  const bp = activeBp(u), r = bp && bp.result;
  const a = u.assets || {};
  const sumV = k => u.checkins.reduce((s, c) => s + (Number(c.values[k]) || 0), 0);
  const initialRisky = (a.domStock || 0) + (a.ovsStock || 0) + (a.etf || 0) + (a.coin || 0);
  const riskyDep = sumV("overseas") + sumV("domestic") + sumV("stock") + sumV("coin");
  const withVal = [...u.checkins].filter(c => c.valuation !== "" && c.valuation != null).sort((x, y) => x.month < y.month ? -1 : 1).pop();
  const actualRisky = withVal ? Number(withVal.valuation) : initialRisky + riskyDep;
  const actualSafe = sumV("safe") + sumV("bond");
  const total = (a.savings || 0) + (a.etc || 0) + (a.bondA || 0) + (a.pension || 0) + sumV("emergency") + sumV("goal") + actualSafe + actualRisky;
  const last = [...u.checkins].sort((x, y) => x.month < y.month ? -1 : 1).pop();
  const lastDelta = last ? Object.values(last.values).reduce((s, v) => s + (Number(v) || 0), 0) : 0;
  const lt = actualSafe + actualRisky;
  const actualRiskPct = lt ? Math.round(actualRisky / lt * 100) : null;
  const drift = r && actualRiskPct != null ? actualRiskPct - r.riskPct : 0;
  const lastAt = last ? last.at : (bp ? bp.createdAt : null);
  const idleDays = lastAt ? daysSince(lastAt) : 0;
  return { bp, r, total, lastDelta, hasLast: !!last, actualRiskPct, drift, idleDays,
    goalNow: r && r.goal ? r.A + goalDeposited(u) : 0,
    emergNow: (a.savings || 0) + sumV("emergency") };
}
function scrHome() {
  const u = me(), d = dash(u), r = d.r;
  const hello = `<div class="head-row"><div><div class="eyebrow">GOOD TO SEE YOU AGAIN 👋</div><h1 class="hero">안녕하세요, <em>${esc(nick())}</em>님</h1><div class="lead">작은 체크인이 쌓여 설계도대로 가는 힘이 돼요.</div></div></div>`;
  if (!d.bp) return hello + `<div class="grid g-main"><div class="herocard"><div class="tag">전재산</div><div class="big num mt16">${won(d.total)}</div><div class="lbl mt8">입력한 자산 기준</div></div>${noBp()}</div>`;
  const ch = checkinThisMonth(u);
  const alerts = [];
  if (Math.abs(d.drift) >= RULES.driftAlert) alerts.push(`<button class="warnbox between" style="width:100%;text-align:left" data-act="askDrift"><span>${I.alert} 위험자산이 설계보다 ${Math.abs(d.drift)}%p ${d.drift > 0 ? "많아요" : "적어요"}</span><b>맞추기 ›</b></button>`);
  if (d.idleDays > RULES.checkinAlertDays) alerts.push(`<button class="warnbox between" style="width:100%;text-align:left" data-act="go" data-v="checkin"><span>${I.alert} 체크인을 ${d.idleDays}일째 안 했어요</span><b>기록하기 ›</b></button>`);
  const sim = simulateFuture(r, 120);
  return hello + `<div class="grid g-main"><div class="stack">
    <div class="herocard"><div class="between"><span class="tag">${I.wallet.replace("<svg", '<svg width="14" height="14"')} 내 전재산</span><button data-act="tab" data-v="blueprint" style="color:#fff;font-size:20px">↗</button></div>
      <div class="lbl mt16">전재산 = 입력 자산 + 체크인 누적</div><div class="big num">${d.total.toLocaleString()}<small>만 원</small></div>
      <div class="lbl mt8">${d.hasLast ? `지난 체크인 +${d.lastDelta}만 원` : "첫 체크인을 하면 쌓이기 시작해요"}</div></div>
    ${alerts.join("")}
    ${salaryCard(d.bp, true)}
    ${wealthCard(u, d.bp)}
    <div class="card"><div class="between"><h3>장기 투자 비중</h3><span class="xs mute">설계 vs 실제</span></div>
      ${barRow("설계", 100 - r.riskPct, r.riskPct)}
      ${d.actualRiskPct != null ? barRow("실제", 100 - d.actualRiskPct, d.actualRiskPct) : `<div class="xs mute mt12">체크인을 하면 실제 비중이 보여요.</div>`}
      <div class="xs mute mt8">투자 평가금액은 체크인 때 선택해서 넣어요. 10%p 이상 벌어지면 알려 드려요.</div></div>
    <button class="card" style="width:100%;text-align:left;display:block" data-act="tab" data-v="future"><div class="between"><h3>10년 뒤 내 장기 투자</h3><span class="link">보기 ›</span></div><div class="row mt8" style="gap:8px"><b style="font-size:20px" class="num">${approx(sim.at(120, "base"))}</b><span class="xs mute">넣은 돈 ${won(sim.paid[120])}</span></div><div class="chart-wrap mt8">${futureChart(sim, 120, [], 680, 150)}</div></button>
   </div><div class="stack">
    <div class="card"><div class="row"><div class="iconbox">${I.spark}</div><h3>이번 달 나의 할 일</h3></div>
      <div class="todo ${ch ? "done" : ""} mt8"><span class="dot">${ch ? I.check : 1}</span><div><div class="t">${mLabel(monthKey())} 체크인 남기기</div><div class="xs mute">버킷별로 실제 넣은 금액 기록 · +${RULES.points.checkin}P</div></div></div>
      ${r.order.filter(o => !o.done).slice(0, 2).map((o, i) => `<div class="todo"><span class="dot">${i + 2}</span><div><div class="t">${esc(o.text)}</div></div></div>`).join("")}
      <button class="btn ${ch ? "ghost" : "soft"} full mt12" data-act="go" data-v="${ch ? "checkinResult" : "checkin"}">${ch ? `${mLabel(monthKey())} 체크인 결과 보기` : `${mLabel(monthKey())} 체크인 시작 +`}</button></div>
    <div class="navycard"><div class="iconbox w">${I.bot}</div><h3 class="mt12" style="font-size:18px">설계도에 궁금한 게 있나요?</h3><div class="small muted mt8">"안전자산을 더 늘리고 싶어", "해외 비중을 바꾸고 싶어"처럼 물어보면 성향 상한 안에서 바꿔 드려요.</div><button class="link mt16" style="color:#fff" data-act="tab" data-v="ai">질문 시작하기 ${I.arrow}</button></div>
    <div class="card"><div class="between"><h3>포인트</h3><b style="color:var(--blue)">${points()}P</b></div><div class="xs mute mt8">질문 −1 · 조정 적용 −3 · 체크인 +2</div></div>
   </div></div>`;
}
function barRow(label, safe, risky) {
  return `<div class="mt12"><div class="between small"><b>${label}</b><span class="muted">안전 ${safe}% · 위험 ${risky}%</span></div><div class="stackbar mt8"><i class="c-safe" style="width:${safe}%"></i><i class="c-ovs" style="width:${risky}%"></i></div></div>`;
}

// ===== 월급 100 배분 그래프 · 전재산 구성 그래프 =====
const SEG_C = { fixed: "#9AA6B8", living: "#C3CBD8", debt: "#7D889B", free: "#1F5FCC", emergency: "#5E9C98", goal: "#E0A458", safe: "#8FB4F0", bond: "#BFD3F6", overseas: "#1F5FCC", domestic: "#15233B", stock: "#6E86B3", coin: "#C9A13B", rest: "#E3E7EE", other: "#C9CFDA" };
function segBar(parts, total, h = 34) {
  return `<div class="segbar" style="height:${h}px">${parts.filter(p => p.v > 0).map(p => { const w = p.v / total * 100; return `<i style="flex:${p.v};background:${p.c};color:${p.dark ? "#fff" : "#15233B"}" title="${esc(p.l)} ${p.v}만 원 (${Math.round(w)}%)">${w >= 15 ? `<span>${esc(p.s || p.l)} ${Math.round(w)}%</span>` : ""}</i>`; }).join("")}</div>`;
}
function segLegend(parts, base, baseLabel) {
  return `<div class="seglegend">${parts.filter(p => p.v > 0).map(p => `<div class="li"><span class="sw" style="background:${p.c}"></span><span>${esc(p.l)}</span><b class="num">${p.v}만 원</b><span class="mute num">${baseLabel} ${pct(p.v, base)}%</span></div>`).join("")}</div>`;
}
function chipLegend(parts, base) {
  return `<div class="chiplegend">${parts.filter(p => p.v > 0).map(p => `<span><i style="background:${p.c}"></i>${esc(p.s || p.l)} <b>${p.v}</b><em>${pct(p.v, base)}%</em></span>`).join("")}</div>`;
}
function salaryParts(bp) {
  const r = bp.result, p = (bp.inputs && bp.inputs.profile) || me().profile;
  const top = [{ l: "고정 지출", s: "고정", v: p.fixed, c: SEG_C.fixed, dark: true }, { l: "생활비", v: p.living, c: SEG_C.living }, { l: "대출 상환", s: "대출", v: p.debt || 0, c: SEG_C.debt, dark: true }, { l: "여유자금", s: "여유", v: r.S, c: SEG_C.free, dark: true }];
  const rw = rowsOf(r);
  const free = [
    { l: "비상금 (예적금)", s: "비상금", v: rw.emergency, c: SEG_C.emergency, dark: true },
    { l: r.goal ? r.goal.name + (r.goal.riskPct ? "" : " (예적금)") : "목표", s: r.goal ? r.goal.name : "목표", v: rw.goal, c: SEG_C.goal },
    { l: "장기 · 예적금", s: "예적금", v: rw.safe, c: SEG_C.safe },
    { l: "장기 · 채권형", s: "채권", v: rw.bond, c: SEG_C.bond },
    { l: "장기 · 해외 지수형", s: "해외", v: rw.overseas, c: SEG_C.overseas, dark: true },
    { l: "장기 · 국내 지수형", s: "국내", v: rw.domestic, c: SEG_C.domestic, dark: true },
    { l: "장기 · 개별 주식", s: "주식", v: rw.stock, c: SEG_C.stock, dark: true },
    { l: "장기 · 코인", s: "코인", v: rw.coin, c: SEG_C.coin },
    { l: "자유롭게 쓸 돈", s: "자유", v: rw.free, c: SEG_C.rest }];
  return { p, top, free };
}
function salaryCard(bp, compact) {
  const r = bp.result, { p, top, free } = salaryParts(bp);
  const freePct = pct(r.S, p.income);
  const saveV = rowsOf(r).emergency + (r.goal ? r.goal.safe : 0) + r.safe, invV = (r.goal ? r.goal.risky : 0) + r.risky;
  return `<div class="card"><div class="between"><h3>월급의 흐름</h3><span class="xs mute">세후 ${p.income}만 원 = 100</span></div>
    <div class="small muted mt8">월급의 <b style="color:var(--blue)">${freePct}%</b>가 여유자금이에요. 그중 저축·안전자산 ${pct(saveV, r.S)}%, 투자 ${pct(invV, r.S)}%로 나눠요.</div>
    ${compact ? chipLegend(top, p.income).replace('class="chiplegend"', 'class="chiplegend" style="margin:14px 0 8px"') : ""}<div class="${compact ? "" : "mt16"}">${segBar(top, p.income)}</div>
    <div class="funnel" style="margin-left:${Math.min(100 - freePct, 85)}%"></div>
    <div class="xs" style="font-weight:700;color:var(--blue);margin:2px 0 6px">여유자금 ${r.S}만 원은 설계도대로 이렇게 ↓</div>
    ${segBar(free, r.S)}
    ${compact ? chipLegend(free, r.S) + `<button class="link mt12" data-act="tab" data-v="blueprint">설계도에서 자세히 ›</button>`
      : `<div class="grid g2 mt16" style="gap:20px"><div><div class="sec-t" style="margin-top:0">월급 ${p.income}만 원</div>${segLegend(top, p.income, "월급의")}</div><div><div class="sec-t" style="margin-top:0">여유자금 ${r.S}만 원</div>${segLegend(free, r.S, "여유의")}</div></div>`}</div>`;
}
function wealthParts(u, bp) {
  const r = bp.result, a = u.assets || {};
  const sumV = k => u.checkins.reduce((s, c) => s + (Number(c.values[k]) || 0), 0);
  const savings = a.savings || 0;
  const emerg = Math.min(savings, r.E) + sumV("emergency");
  let excess = Math.max(0, savings - r.E), goalNow = 0;
  if (r.goal) { const g0 = Math.min(excess, r.goal.amount); goalNow = g0 + sumV("goal"); excess -= g0; }
  const withVal = [...u.checkins].filter(c => c.valuation !== "" && c.valuation != null).sort((x, y) => x.month < y.month ? -1 : 1).pop();
  const ltRisky = withVal ? Number(withVal.valuation) : (a.domStock || 0) + (a.ovsStock || 0) + (a.etf || 0) + (a.coin || 0) + sumV("overseas") + sumV("domestic") + sumV("stock") + sumV("coin");
  const ltSafe = excess + (a.bondA || 0) + sumV("safe") + sumV("bond");
  const other = (a.pension || 0) + (a.etc || 0);
  return { emerg, goalNow, ltSafe, ltRisky, other, total: emerg + goalNow + ltSafe + ltRisky + other };
}
function wealthCard(u, bp) {
  const r = bp.result, w = wealthParts(u, bp);
  const parts = [{ l: "비상금", v: w.emerg, c: SEG_C.emergency, dark: true }, { l: r.goal ? r.goal.name : "목표", s: r.goal ? r.goal.name : "목표", v: w.goalNow, c: SEG_C.goal }, { l: "장기 · 안전", s: "장기 안전", v: w.ltSafe, c: SEG_C.safe }, { l: "장기 · 위험", s: "장기 위험", v: w.ltRisky, c: SEG_C.overseas, dark: true }, { l: "기타 (연금 등)", s: "기타", v: w.other, c: SEG_C.other }];
  const ltNow = w.ltSafe + w.ltRisky, ltTarget = r.L * 12;
  const rowP = (icon, name, now, target, sub, cls) => { const f = target ? Math.min(100, pct(now, target)) : 0; return `<div class="fillrow"><div class="between"><span class="row" style="gap:8px"><i class="dotc" style="background:${cls}"></i><b>${name}</b></span><span class="num small"><b>${now.toLocaleString()}</b><span class="mute"> / ${target ? target.toLocaleString() + "만 원" : "-"}</span></span></div><div class="progress mt8"><i style="width:${f}%;background:${cls}"></i></div><div class="between xs mute mt8"><span>${sub}</span><span>${target ? (now >= target ? "다 채웠어요 ✓" : `${f}% · ${(target - now).toLocaleString()}만 원 남음`) : ""}</span></div></div>`; };
  return `<div class="card"><div class="between"><h3>전재산 구성</h3><span class="xs mute">지금 ${w.total.toLocaleString()}만 원 = 100</span></div>
    <div class="small muted mt8">설계도가 정한 자리에 돈이 얼마나 채워졌는지 봐요.</div>
    <div class="mt16">${w.total ? segBar(parts, w.total, 28) + chipLegend(parts, w.total) : `<div class="xs mute">아직 자산이 없어요.</div>`}</div>
    <div class="mt16">
      ${rowP("", "비상금", Math.min(w.emerg, r.E), r.E, `생활비 ${r.k}개월치 · 지킬 돈`, SEG_C.emergency)}
      ${r.goal ? rowP("", esc(r.goal.name), w.goalNow, r.goal.amount, `${monthLabel(u.goal.deadline)}까지 · 쓸 돈`, SEG_C.goal) : ""}
      ${r.L ? rowP("", "장기 자산", ltNow, ltTarget, `1년 차 목표(월 ${r.L} × 12) · 불릴 돈 · 지금 안전 ${pct(w.ltSafe, ltNow || 1)} : 위험 ${pct(w.ltRisky, ltNow || 1)} (설계 ${100 - r.riskPct} : ${r.riskPct})`, SEG_C.overseas) : ""}
      ${w.other ? `<div class="between small mt12"><span class="muted">기타 자산 (연금·청약·기타)</span><b class="num">${w.other.toLocaleString()}만 원</b></div>` : ""}
    </div></div>`;
}

// ===== 3-9 월간 체크인 (RQ-10) =====
function planForMonth(u, bp) {
  const plan = {}; buckets(bp.result).forEach(b => plan[b.key] = b.plan);
  const nm = u.nextMonth && u.nextMonth.month === monthKey() ? u.nextMonth : null;
  if (nm) {
    if (nm.goal) plan.goal = nm.goal;
    let cut = nm.longTermCut || 0;
    for (const k of ["safe", "bond", "overseas", "domestic", "stock", "coin"]) { if (!cut) break; const c = Math.min(plan[k] || 0, cut); if (plan[k] != null) { plan[k] -= c; cut -= c; } }
    if (nm.extra) { const k = plan.goal != null ? "goal" : "safe"; plan[k] = (plan[k] || 0) + nm.extra; }
  }
  return { plan, nm };
}
function scrCheckin() {
  const u = me(), bp = activeBp(u);
  if (!bp) return noBp();
  const { plan, nm } = planForMonth(u, bp);
  const ex = checkinThisMonth(u);
  const bs = buckets(bp.result);
  if (F._init !== monthKey()) { F._init = monthKey(); bs.forEach(b => F["c_" + b.key] = ex ? ex.values[b.key] : plan[b.key]); F.valuation = ex ? ex.valuation : ""; F.big = ex ? ex.big : ""; F.note = ex ? ex.note : ""; }
  return `<button class="link sub" data-act="tab" data-v="home" style="margin-bottom:14px">${I.back} 홈</button>
  <div class="grid g-main"><div class="card" style="padding:30px"><div class="eyebrow">MONTHLY CHECK-IN</div><h2>${mLabel(monthKey())}, 얼마 넣으셨나요?</h2>
    <div class="infobox">설계 금액이 미리 채워져 있어요. 다른 칸만 고쳐 주세요.${nm ? " (지난달 조정안이 반영됐어요)" : ""}</div>
    ${bs.map(b => numField("c_" + b.key, `${b.label} <span class="xs mute" style="font-weight:500">설계 ${plan[b.key]}</span>`)).join("")}
    ${numField("valuation", "투자 평가금액 (선택)", { ph: "비워 두면 넣은 금액으로 계산", help: "지금 가진 주식·펀드·ETF 등 투자자산을 모두 판다고 하면 얼마인지 대략 넣어요. 설계 대비 실제 비중을 계산하는 데만 써요." })}
    <div class="field"><span class="lab">큰 지출이 있었나요? <span class="xs mute">(선택)</span></span><div class="chips">${["경조사", "의료", "여행·휴가", "기타", "없었어요"].map(x => `<button class="chip sm ${F.big === x ? "on" : ""}" data-act="setF" data-k="big" data-v="${x}">${x}</button>`).join("")}</div></div>
    ${textField("note", "메모 (선택)", { ph: "예: 친구 결혼식" })}
    ${ui.confirm.checkin ? `<div class="warnbox">${esc(ui.confirm.checkin)} 맞으면 기록하기를 한 번 더 눌러 주세요.</div>` : ""}
    <button class="btn primary full mt24" data-act="checkinSave">${ex ? "다시 기록하기" : "기록하기"}</button></div>
  <div class="stack"><div class="card"><h3>왜 체크인하나요?</h3><p class="small muted mt8">설계도와 실제가 얼마나 다른지 보고, 부족하면 다음 달 조정안을 계산해 드려요. 체크인하면 ${RULES.points.checkin}포인트를 받아요.</p></div>
  <div class="card"><h3>지난 기록</h3>${u.checkins.length ? [...u.checkins].reverse().slice(0, 6).map(c => `<div class="kv"><span>${monthLabel(c.month)}</span><b class="num">${Object.values(c.values).reduce((s, v) => s + (Number(v) || 0), 0)}만 원</b></div>`).join("") : `<div class="xs mute mt8">아직 기록이 없어요.</div>`}</div></div></div>`;
}
function scrCheckinResult() {
  const u = me(), bp = activeBp(u), ch = checkinThisMonth(u);
  if (!bp || !ch) return scrCheckin();
  const r = bp.result;
  const st = { monthsLeft: u.goal && !u.goal.none ? monthsBetween(ch.month, u.goal.deadline) - 1 : 0, existing: r.A, depositedAfter: goalDeposited(u) };
  const plan = ch.plan || planForMonth(u, bp).plan;
  const pseudo = Object.assign({}, r); // 체크인 당시 계획 기준 비교
  const res = adjustAfterCheckin(Object.assign(pseudo, { emergMonthly: plan.emergency ?? r.emergMonthly, goal: r.goal ? Object.assign({}, r.goal, { monthly: plan.goal ?? r.goal.monthly }) : null, safeDeposit: plan.safe ?? (r.safeDeposit != null ? r.safeDeposit : r.safe), bond: plan.bond ?? (r.bond || 0), overseas: plan.overseas ?? r.overseas, domestic: plan.domestic ?? r.domestic, stock: plan.stock ?? r.stock, coin: plan.coin ?? r.coin }), ch.values, st);
  const lines = res.diffs.map(d => d.diff === 0 ? null : `${ija(d.label)} ${Math.abs(d.diff)}만 원 ${d.diff < 0 ? "적어요" : "많아요"}`).filter(Boolean);
  const okList = res.diffs.filter(d => d.diff === 0).map(d => d.label);
  return `<button class="link sub" data-act="tab" data-v="home" style="margin-bottom:14px">${I.back} 홈</button>
  <div class="herocard"><div class="tag">${I.check} ${mLabel(ch.month)} 기록 완료 · +${RULES.points.checkin}P</div>
    <div class="big mt16" style="font-size:28px">${lines.length ? esc(lines[0]) : "설계도대로 넣었어요 👏"}</div>
    <div class="lbl mt8">${okList.length ? okList.join(", ") + " 계획대로" : ""}${lines.length > 1 ? " · " + lines.slice(1).join(" · ") : ""}</div></div>
  <div class="grid g-main mt16"><div class="card"><h3 style="margin-bottom:6px">설계 대비</h3>${res.diffs.map(d => `<div class="kv"><span>${d.label}</span><b class="num" style="color:${d.diff < 0 ? "var(--warn)" : d.diff > 0 ? "var(--blue)" : "inherit"}">${d.actual} / ${d.plan}${d.diff ? ` (${d.diff > 0 ? "+" : ""}${d.diff})` : ""}</b></div>`).join("")}
    ${ch.big && ch.big !== "없었어요" ? `<div class="xs mute mt12">큰 지출: ${esc(ch.big)}${ch.note ? " · " + esc(ch.note) : ""}</div>` : ""}</div>
  <div class="card">${res.options.length ? `<h3>이렇게 맞춰 볼까요?</h3><div class="small muted mt8">조정안은 규칙 엔진이 계산했어요.</div>
    <div class="opts">${res.options.map((o, i) => `<button class="opt-btn ${ui.optSel === i ? "on" : ""}" style="flex-direction:column;align-items:flex-start" data-act="optSel" data-v="${i}"><span>${esc(o.title)}</span><span class="xs mute" style="font-weight:500">${esc(o.desc)}</span></button>`).join("")}</div>
    ${u.appliedOpt === ch.month ? `<div class="okbox">조정안을 반영했어요.</div>` : `<button class="btn primary full mt16" data-act="applyOpt" ${ui.optSel == null ? "disabled" : ""}>선택한 안으로 바꾸기</button>`}` : `<h3>조정할 게 없어요</h3><div class="small muted mt8">다음 달에도 같은 금액으로 이어가면 돼요.</div>`}
    <button class="btn ghost full mt8" data-act="askCheckin">AI에게 물어보기</button></div></div>`;
}

// ===== 3-10 AI 질문 · 설계도 조정 (RQ-12) =====
const SUGGEST = ["왜 이렇게 나눴어요?", "안전자산을 더 늘리고 싶어", "채권형이 뭐예요?", "해외 비중을 늘리고 싶어", "적립식이 뭐예요?", "어떤 상품을 사야 해요?"];
function rowsOf(r) { return { emergency: r.emergMonthly || 0, goal: r.goal ? r.goal.monthly : 0, safe: r.safeDeposit != null ? r.safeDeposit : (r.safe || 0), bond: r.bond || 0, overseas: r.overseas || 0, domestic: r.domestic || 0, stock: r.stock || 0, coin: r.coin || 0, free: r.free || 0 }; }
const ROW_L = { emergency: "비상금", goal: "목표 자금", safe: "예적금", bond: "채권형", overseas: "해외 지수형", domestic: "국내 지수형", stock: "개별 주식", coin: "코인", free: "자유" };
function proposalHtml(p, mi) {
  if (!p.allowed) return `<div class="proposal no"><div class="small"><b style="color:var(--warn)">${I.alert} 성향 상한을 넘어 바꿀 수 없어요</b></div><div class="xs muted mt8">${esc(p.reason)}</div><button class="btn ghost sm mt12" data-act="pickRisk" data-v="${mi}">투자 성향 바꾸기</button></div>`;
  const keys = Object.keys(ROW_L).filter(k => p.before[k] || p.after[k]);
  return `<div class="proposal"><div class="small"><b>설계도 변경안</b></div><table class="cmp"><tr><th>월 (만 원)</th><th>지금</th><th>변경</th></tr>${keys.map(k => `<tr><td>${ROW_L[k]}</td><td>${p.before[k]}</td><td class="${p.before[k] !== p.after[k] ? "ch" : ""}">${p.after[k]}</td></tr>`).join("")}</table>
  <div class="okbox" style="margin-top:10px;padding:10px 12px;font-size:12.5px">${I.check} ${esc(p.reason)}</div>
  ${p.applied ? `<div class="xs mute mt8">설계도 v${p.version}에 적용했어요.</div>` : p.dismissed ? `<div class="xs mute mt8">그대로 두기로 했어요.</div>` : `<div class="row mt12"><button class="btn primary sm" data-act="applyProp" data-v="${mi}">적용하기 · ${RULES.points.apply}P</button><button class="btn ghost sm" data-act="dismissProp" data-v="${mi}">그대로 둘게요</button></div>`}</div>`;
}
function scrAI() {
  const u = me(), bp = activeBp(u);
  if (!bp) return noBp();
  u.messages = u.messages || [];
  const msgs = u.messages.map((m, i) => m.role === "user" ? `<div class="msg me"><div class="bub">${esc(m.text)}</div></div>`
    : m.role === "notice" ? `<div class="warnbox" style="align-self:center;max-width:90%">${esc(m.text)} <button class="btn sm soft" data-act="charge" style="margin-left:6px">충전하기</button></div>`
    : `<div class="msg ai"><span class="bot">${I.bot}</span><div><div class="bub">${esc(m.text)}${m.proposal ? proposalHtml(m.proposal, i) : ""}</div><div class="meta"><span>${m.src === "claude" ? "Claude" : "규칙 기반 코치"} · 정보 제공 · 투자 권유 아님</span>${m.flagged ? "<span>신고됨</span>" : `<button data-act="flag" data-v="${i}">신고</button>`}</div></div></div>`).join("");
  return `<div class="head-row"><div><div class="eyebrow">A LITTLE HELP, WHENEVER YOU NEED</div><h1 class="hero">설계도에 대해, <em>물어보세요.</em></h1><div class="lead">질문 1P · 조정 적용 3P. 숫자 계산과 상한 확인은 항상 규칙 엔진이 해요.</div></div><span class="pill blue" style="font-size:14px">${points()}P 남음</span></div>
  <div class="card chat"><div class="chat-head"><span class="bot">${I.bot}</span><div><b>모아 설계 코치</b><div class="xs mute" id="ai-mode">${ui.aiMode === "claude" ? "Claude 연결됨 · 조정은 규칙 엔진 도구로" : ui.aiMode === "rule" ? "규칙 기반 코치 (Claude 미연결)" : "연결 확인 중…"}</div></div></div>
    <div class="msgs" id="msgs">${u.messages.length ? "" : `<div class="msg ai"><span class="bot">${I.bot}</span><div class="bub">안녕하세요, ${esc(nick())}님! 설계도 v${bp.version}을 보고 있어요. 자산 종류나 비중을 바꾸고 싶으면 말해 주세요. 성향 상한 안에서 변경안을 계산해 드릴게요.</div></div>`}${msgs}${ui.chatBusy ? `<div class="msg ai"><span class="bot">${I.bot}</span><div class="bub typing"><span></span><span></span><span></span></div></div>` : ""}</div>
    <div class="composer"><div class="chips">${SUGGEST.map(s => `<button class="chip sm" data-act="suggest" data-v="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <form data-form="ask"><input id="ask" data-f="ask" placeholder="무엇이든 편하게 물어보세요." value="${esc(F.ask || "")}" autocomplete="off"><button class="sendbtn" ${ui.chatBusy ? "disabled" : ""}>${I.send}</button></form>
      <div class="xs mute mt8">${I.shield} 특정 상품·종목은 추천하지 않아요. 답변마다 신고할 수 있어요.</div></div></div>`;
}
const PRODUCT_RE = /(삼성|하이닉스|테슬라|애플|엔비디아|비트코인|이더리움|리플|도지|종목|어떤\s*(ETF|주식|코인|펀드|상품)|뭐\s*사|뭘\s*사|사도\s*돼|팔아야|매수|매도|언제\s*(사|팔))/i;
function localAnswer(u, bp, q) {
  const r = bp.result, t = RULES.types[r.typeIndex], input = inputFor(u, r.opts);
  const doProp = req => { const v = validateProposal(input, r, req); return { v, p: mkProposal(req, v, r) }; };
  const ro = w => { const c = w.charCodeAt(w.length - 1), j = (c - 0xac00) % 28; return w + (c >= 0xac00 && c <= 0xd7a3 && j && j !== 8 ? "으로" : "로"); };
  const propText = (v, what) => v.allowed ? `${ro(what)} 다시 계산했어요. ${v.reason}. 아래 변경안을 보고 '적용하기'를 누르면 설계도가 바뀌어요.` : v.reason;
  if (PRODUCT_RE.test(q)) return { text: `특정 상품이나 종목, 코인 이름은 추천하지 않아요. 모아플랜은 자산 종류와 비중까지만 안내해요. 지금 설계도에서는 해외 지수형 ${r.overseas}만 원, 국내 지수형 ${r.domestic}만 원처럼 종류별 금액을 정해 두었으니, 상품은 수수료가 낮은 것을 직접 골라 매달 같은 날 나눠 사면 돼요.` };
  if (/코인/.test(q)) {
    if (/(빼|제외|없애|그만)/.test(q)) { const { v, p } = doProp({ change_type: "remove_asset", target: "코인" }); return { text: propText(v, "코인을 뺀 설계도"), proposal: p }; }
    const { v, p } = doProp({ change_type: "add_asset", target: "코인" });
    return { text: v.allowed ? `코인은 가격 변동이 주식보다 훨씬 커서 위험자산의 최대 ${t.coin}%까지만 담아요. ${propText(v, `위험자산의 ${t.coin}%를 코인으로 넣은 설계도`)}` : `${v.reason} 대신 해외 지수형 비중을 늘리는 건 지금 성향에서도 가능해요.`, proposal: p };
  }
  if (/(개별\s*주식|주식도|직접\s*주식|개별주)/.test(q)) {
    if (/(빼|제외|없애)/.test(q)) { const { v, p } = doProp({ change_type: "remove_asset", target: "개별주식" }); return { text: propText(v, "개별 주식을 뺀 설계도"), proposal: p }; }
    const { v, p } = doProp({ change_type: "add_asset", target: "개별주식", value: 20 });
    return { text: v.allowed ? `개별 주식은 회사 하나의 사정으로 크게 흔들릴 수 있어서, 위험자산의 20%까지만 담고 나머지는 지수형으로 유지해요. ${propText(v, "위험자산의 20%를 개별 주식으로 넣은 설계도")}` : v.reason, proposal: p };
  }
  if (/해외/.test(q) && /(늘|많|높|올)/.test(q)) { const { v, p } = doProp({ change_type: "ratio", target: "해외·국내", value: 80 }); return { text: `위험자산 ${r.risky}만 원은 그대로 두고, 해외 : 국내를 80 : 20으로 바꿔 봤어요. 해외 비중이 커지면 환율 영향도 커져요. ${v.allowed ? v.reason + ". 아래 변경안을 보고 적용할지 정해 주세요." : v.reason}`, proposal: p }; }
  if (/국내/.test(q) && /(늘|많|높|올)/.test(q)) { const { v, p } = doProp({ change_type: "ratio", target: "해외·국내", value: 40 }); return { text: `위험자산 ${r.risky}만 원은 그대로, 해외 : 국내를 40 : 60으로 바꿔 봤어요. ${v.allowed ? v.reason + "." : v.reason}`, proposal: p }; }
  if (/(위험|공격|투자).*(늘|높|올)|더\s*공격/.test(q)) { const { v, p } = doProp({ change_type: "ratio", target: "안전·위험", value: Math.min(100, r.riskPct + 20) }); return { text: v.allowed ? propText(v, "위험자산 비중을 올린 설계도") : `${v.reason}`, proposal: p }; }
  if (/(안전).*(늘|높)|(위험).*(줄|낮)|덜\s*위험/.test(q)) { const { v, p } = doProp({ change_type: "ratio", target: "안전·위험", value: Math.max(0, r.riskPct - 10) }); return { text: propText(v, `위험자산을 ${r.riskPct}%에서 ${Math.max(0, r.riskPct - 10)}%로 낮춘 설계도`), proposal: p }; }
  const mm = q.match(/(\d+)\s*만/);
  if (/장기/.test(q) && mm) { const { v, p } = doProp({ change_type: "long_term_amount", target: "장기", value: Number(mm[1]) }); return { text: propText(v, `장기 투자 월 ${mm[1]}만 원`), proposal: p }; }
  if (/(맞추|이탈|틀어|비중이.*(많|적))/.test(q)) return { text: `실제 비중이 설계에서 벌어지면 새로 넣는 돈으로 맞추는 게 가장 간단해요. 위험자산이 많아졌다면 다음 달 장기 투자 ${r.L}만 원을 안전자산 쪽에 먼저 넣고, 적어졌다면 위험자산 쪽에 먼저 넣어요. 설계 비중은 안전 ${100 - r.riskPct}% · 위험 ${r.riskPct}%예요.` };
  const topics = [[/역할|자산\s*설계|저축.*투자|투자.*저축/, "roles"], [/50.?30|예산|지출/, "budget"], [/기한|언제\s*쓸/, "goaltime"], [/성향/, "riskprofile"], [/순서|자동이체|먼저\s*떼/, "order"], [/점검|리밸런/, "rebalance"], [/ETF|지수/i, "overseas", "ETF는 주식처럼 거래소에서 사고파는 지수 펀드예요. 하나만 사도 여러 기업에 나눠 담는 효과가 있어요."], [/적립|나눠\s*사/, "dca"], [/분산|나눠\s*담/, "diversify"], [/예금|적금|안전자산/, "savings"], [/채권/, "bond"], [/환율/, "overseas"], [/수수료|레버리지|인버스/, "cost"]];
  for (const [re, k, pre] of topics) if (re.test(q)) { const c = CARDS[k]; return { text: `${pre ? pre + " " : ""}${c.trend} ${c.tag === "자산 설계" ? "흔한 실수는 이거예요. " : "다만 "}${c.risk} 내 설계도에서는 ${cardRole(k, r)}` }; }
  if (/(왜|이유|설명|어떻게 나눴)/.test(q)) { const e = bp.ai || ruleExplain(r); return { text: `${e.summary} ${e.diagnosis}` }; }
  if (/(비상금)/.test(q)) return { text: `비상금은 갑자기 일이 끊기거나 큰 지출이 생겨도 투자금을 깨지 않게 해 주는 돈이에요. ${r.k}개월 생활비인 ${r.E}만 원을 기준으로 하고, ${r.emergencyMet ? "지금 예적금으로 이미 채워져 있어요." : `매달 ${r.emergMonthly}만 원씩 채우고 있어요.`}` };
  return { text: `설계도와 자산 종류에 대한 질문에 답할 수 있어요. 예를 들어 "해외 비중을 늘리고 싶어", "장기 투자를 50만 원으로 바꾸고 싶어", "적립식이 뭐예요?"처럼 물어봐 주세요. 지금 설계도는 월 ${r.S}만 원 중 장기 투자 ${r.L}만 원(예적금 ${rowsOf(r).safe} · 채권형 ${rowsOf(r).bond} · 지수형 ${r.overseas + r.domestic})이에요.` };
}
function mkProposal(req, v, r) { return { req, allowed: v.allowed, reason: v.reason, before: rowsOf(r), after: v.allowed ? rowsOf(v.after) : null, afterOpts: v.allowed ? v.after.opts : null }; }

async function askAI(q) {
  const u = me(), bp = activeBp(u);
  q = (q || "").trim(); if (!q || ui.chatBusy) return;
  u.messages = u.messages || [];
  if (points() < RULES.points.ask) { u.messages.push({ role: "user", text: q }, { role: "notice", text: `포인트가 부족해요. 체크인을 하면 ${RULES.points.checkin}포인트를 받아요. 설계도와 공부 카드는 포인트 없이 볼 수 있어요.` }); save(); render(); return; }
  u.messages.push({ role: "user", text: q, at: now().getTime() });
  addPoints(-RULES.points.ask, "질문"); log("ai_asked", { len: q.length });
  ui.chatBusy = true; F.ask = ""; save(); render();
  let reply = null;
  const sample = await withTimeout(getSample(), 3000).catch(() => null);
  if (sample) {
    const r = bp.result, input = inputFor(u, r.opts);
    let prop = null;
    const ctrl = new AbortController();
    try {
      const hist = u.messages.slice(-7, -1).filter(m => m.role !== "notice").map(m => (m.role === "user" ? "사용자: " : "코치: ") + m.text).join("\n");
      const t = RULES.types[r.typeIndex];
      const prompt = `너는 '모아플랜'의 자산 설계 코치야. 투자 지식이 없는 20~30대에게 해요체로 3~5문장, 마크다운 없이 쉽게 답해.
규칙:
1. 아래 [설계도]와 도구 결과의 숫자만 사용해. 금액·비중을 직접 계산하거나 바꾸지 마.
2. 사용자가 비중·자산 종류·장기 투자 금액을 바꾸고 싶어 하면 반드시 adjust_blueprint 도구를 한 번 호출하고, 결과(allowed, reason)를 설명해. 허용되면 "아래 변경안에서 적용하기를 누르면 바뀌어요"라고 안내하고, 거절되면 이유와 허용 범위의 대안을 말하고, 상한을 높이고 싶으면 변경안 아래 「투자 성향 바꾸기」 버튼으로 성향을 직접 고를 수 있다고 안내해. 성향 검사를 다시 하라고 하지 마.
3. 자산 종류 수준까지만 말해. 금융상품·ETF 이름·종목·코인 이름, 매수·매도 시점, 수익 보장처럼 들리는 표현은 쓰지 마. 요청받으면 정중히 거절하고 자산 종류로 안내해.
4. 과거 수치는 [공부 카드]에 있는 것만 출처와 함께 말해.
5. 재무와 관계없는 질문에는 답하지 말고 설계도 관련 질문을 권해.
[사용자] 성향 ${t.name}(위험자산 상한 ${t.risk}%, 코인 ${t.coin ? "위험자산의 " + t.coin + "%까지" : "제외"}), 관심 자산 ${(u.risk.interests || []).join(", ") || "없음"}
[설계도] ${JSON.stringify(bpSummaryForAI(r))}
[공부 카드] ${CARD_FACTS}
[이전 대화]
${hist || "(없음)"}
[질문] ${q}`;
      const res = await withTimeout(sample(prompt, { signal: ctrl.signal, cache: false, tools: [{
        name: "adjust_blueprint",
        description: "설계도 조정안을 규칙 엔진으로 계산하고 성향 상한을 검사한다. change_type: ratio(비율 변경) | add_asset(자산 추가) | remove_asset(자산 빼기) | long_term_amount(장기 투자 월 금액). target: '해외·국내'(value=해외 비율 %), '안전·위험'(value=바꾼 뒤 장기 투자 중 위험자산 비율 %. 안전자산을 늘리려면 지금보다 작은 값, 예: 40→30), '개별주식'(value=위험자산 중 %, 최대 20), '코인'(value=위험자산 중 %, 최대 10), '장기'(value=만 원).",
        inputSchema: { type: "object", properties: { change_type: { type: "string", enum: ["ratio", "add_asset", "remove_asset", "long_term_amount"] }, target: { type: "string" }, value: { type: "number" } }, required: ["change_type", "target"] },
        execute: async (inp) => { const v = validateProposal(input, r, inp); prop = mkProposal(inp, v, r); return { allowed: v.allowed, reason: v.reason, before: prop.before, after: prop.after }; }
      }] }), 15000, ctrl);
      const text = (res.text || "").trim();
      if (checkAnswer(text, r, prop && prop.after)) reply = { role: "ai", text, src: "claude", proposal: prop };
      else { const l = localAnswer(u, bp, q); reply = { role: "ai", text: l.text + "\n\n(AI 답변이 검사를 통과하지 못해 기본 답변으로 대신했어요.)", src: "rule", proposal: l.proposal }; }
      ui.aiMode = "claude";
    } catch (e) {
      addPoints(RULES.points.ask, "복구");
      const l = localAnswer(u, bp, q);
      reply = { role: "ai", text: l.text + `\n\n(AI 응답이 ${e && e.code === "rate_limited" ? "잠시 제한돼" : "늦어"} 기본 답변으로 대신했어요. 포인트는 돌려드렸어요.)`, src: "rule", proposal: l.proposal };
    }
  } else {
    ui.aiMode = "rule";
    await new Promise(res => setTimeout(res, 500));
    const l = localAnswer(u, bp, q);
    reply = { role: "ai", text: l.text, src: "rule", proposal: l.proposal };
  }
  reply.at = now().getTime();
  u.messages.push(reply);
  ui.chatBusy = false; save();
  if (ui.screen === "ai") render();
}

// ===== 3-11 설정 =====
function scrSettings() {
  const u = me(), bp = activeBp(u);
  return `<div class="head-row"><div><div class="eyebrow">SETTINGS</div><h1 class="hero">설정</h1></div></div>
  <div class="grid g2"><div class="stack">
    <div class="card"><div class="row"><div class="avatar" style="width:48px;height:48px;font-size:18px">${esc(nick().slice(0, 1))}</div><div><b>${esc(nick())}</b><div class="small muted">${esc(u.email)}</div></div></div>
      <div class="kv mt12"><span>투자 성향</span><b>${u.risk ? RULES.types[u.risk.typeIndex].name + (u.risk.chosen ? " · 직접 선택" : " · " + u.risk.score + "점") : "-"}</b></div>
      <div class="kv"><span>목표</span><b>${u.goal ? (u.goal.none ? "장기 자산만" : `${esc(u.goal.name)} ${u.goal.amount.toLocaleString()}만 원 · ${monthLabel(u.goal.deadline)}`) : "-"}</b></div>
      <div class="kv"><span>설계도</span><b>${bp ? "v" + bp.version : "없음"}</b></div></div>
    <div class="card" style="padding:8px 20px">
      <button class="listbtn" data-act="editFinance">재무 정보 수정<span class="sp"></span>${I.chev}</button>
      <button class="listbtn" data-act="pickRisk">투자 성향 바꾸기<span class="sp"></span><span class="xs mute">${u.risk ? RULES.types[u.risk.typeIndex].name : ""}</span>${I.chev}</button>
      <button class="listbtn" data-act="editGoal">목표 바꾸기<span class="sp"></span>${I.chev}</button>
      <button class="listbtn" data-act="go" data-v="versions">설계도 버전 기록<span class="sp"></span><span class="xs mute">${u.blueprints.filter(b => b.version).length}개</span>${I.chev}</button>
      <button class="listbtn" data-act="go" data-v="pointsLog">포인트 내역<span class="sp"></span><span class="xs mute">${points()}P</span>${I.chev}</button>
      <div class="listbtn">사용 기록 수집 동의 <span class="xs mute">(선택)</span><span class="sp"></span><button class="toggle ${u.consent.analytics ? "on" : ""}" data-act="toggleConsent" aria-label="사용 기록 수집 동의"></button></div>
      <button class="listbtn" data-act="feedback">의견 보내기<span class="sp"></span>${I.chev}</button>
      <button class="listbtn" data-act="logout">로그아웃<span class="sp"></span>${I.chev}</button>
      <button class="listbtn" style="color:var(--warn)" data-act="deleteAsk">내 데이터 모두 삭제<span class="sp"></span>${I.chev}</button></div>
  </div><div class="stack">
    <div class="card" style="border:1.5px dashed var(--sky)"><div class="eyebrow">PROTOTYPE TOOLS</div><h3>테스트 도구</h3><div class="small muted mt8">시연과 고객 테스트용이에요. 실제 서비스에는 없어요.</div>
      <div class="kv mt12"><span>앱 안의 오늘</span><b>${dateStr(now().getTime())}</b></div>
      <div class="row wrap mt12"><button class="btn soft sm" data-act="timeTravel" data-v="31">한 달 지나가기</button><button class="btn ghost sm" data-act="timeTravel" data-v="0">오늘로 돌아가기</button></div>
      <div class="kv mt12"><span>AI 연결</span><b>${ui.aiMode === "claude" ? "Claude" : ui.aiMode === "rule" ? "규칙 기반 (미연결)" : "확인 중"}</b></div>
      <div class="kv"><span>데이터 저장</span><b>${memoryOnly ? "이 탭에서만 (저장소 막힘)" : "이 브라우저"}</b></div>
      <button class="btn ghost sm mt12" data-act="go" data-v="eventsLog">사용 기록·설문 보기 (RQ-13)</button></div>
    <div class="card"><h3>개인정보</h3><p class="small muted mt8">이메일, 재무 프로필, 자산 종류별 합계, 성향, 목표만 저장해요. 주민번호·계좌번호·카드번호·보유 종목명은 받지 않아요. 테스트가 끝나면 30일 안에 삭제하고, 이벤트는 익명으로만 남겨요.</p></div>
  </div></div>`;
}
function scrVersions() {
  const u = me();
  const list = u.blueprints.filter(b => b.version).sort((a, b) => b.version - a.version);
  return `<button class="link sub" data-act="tab" data-v="settings" style="margin-bottom:14px">${I.back} 설정</button><h1 class="hero">설계도 버전 기록</h1><div class="lead">재계산해도 이전 버전은 보관해요. 각 버전은 계산에 쓴 입력값과 기준값 버전을 함께 저장해요.</div>
  <div class="card mt20">${list.map(b => { const r = b.result; return `<div class="kv" style="align-items:center"><span><b>v${b.version}</b> <span class="pill ${b.status === "active" ? "blue" : ""}" style="margin-left:6px">${b.status === "active" ? "사용 중" : "보관"}</span><div class="xs mute mt8">${dateStr(b.createdAt)} · ${{ engine: "첫 설계도", adjust: "AI 조정", recompute: "정보 수정", checkin: "체크인 조정", risk: "성향 변경" }[b.source] || b.source} · 기준값 ${b.rulesVersion}</div></span><span class="small num" style="text-align:right">${r.goal ? `목표 ${r.goal.monthly} · ` : ""}장기 ${r.L}<br><span class="xs mute">예적금 ${rowsOf(r).safe} · 채권형 ${rowsOf(r).bond} · 해외 지수형 ${r.overseas} · 국내 지수형 ${r.domestic}${r.stock ? " · 주식 " + r.stock : ""}${r.coin ? " · 코인 " + r.coin : ""}</span></span></div>`; }).join("") || `<div class="muted small">아직 없어요.</div>`}</div>`;
}
function scrPointsLog() {
  const u = me();
  return `<button class="link sub" data-act="tab" data-v="settings" style="margin-bottom:14px">${I.back} 설정</button><h1 class="hero">포인트 내역 <em>${points()}P</em></h1><div class="lead">구매 +20 · 체크인 +2 · 질문 −1 · 조정 적용 −3 · AI 실패 시 자동 복구</div>
  <div class="card mt20">${[...u.points].reverse().map(p => `<div class="kv"><span>${esc(p.reason)}<div class="xs mute">${dateStr(p.at)}</div></span><b style="color:${p.delta > 0 ? "var(--blue)" : "var(--warn)"}">${p.delta > 0 ? "+" : ""}${p.delta}P</b></div>`).join("") || `<div class="muted small">아직 없어요.</div>`}
  <button class="btn soft sm mt16" data-act="charge">충전하기</button></div>`;
}
function eventsCsv(u) { return "time,name,props\n" + u.events.map(e => `${new Date(e.t).toISOString()},${e.name},"${JSON.stringify(e.props).replace(/"/g, '""')}"`).join("\n"); }
function scrEvents() {
  const u = me(); u.surveys = u.surveys || {};
  const sv = Object.entries(u.surveys).filter(([, s]) => s.done);
  return `<button class="link sub" data-act="tab" data-v="settings" style="margin-bottom:14px">${I.back} 설정</button><h1 class="hero">사용 기록 <em>${u.events.length}건</em></h1><div class="lead">${u.consent.analytics ? "동의한 사용 기록만 쌓여요. 고객 검증 퍼널: 방문 → 진단 → 가입 → 미리보기 → 결제 클릭 → 재방문" : "사용 기록 수집에 동의하지 않아 기록하지 않아요."}</div>
  <div class="row mt16"><button class="btn soft sm" data-act="copyCsv">CSV 복사</button></div>
  ${sv.length ? `<div class="card mt16"><h3>설문 응답</h3>${sv.map(([v, s]) => `<div class="kv"><span>${v}</span><b>이해도 ${s.a.understand} · 신뢰도 ${s.a.trust} · 가치 ${s.a.value}</b></div>`).join("")}</div>` : ""}
  <div class="card mt16" style="overflow:auto"><table class="log"><tr><th>시각</th><th>이벤트</th><th>내용</th></tr>${[...u.events].reverse().slice(0, 200).map(e => `<tr><td>${new Date(e.t).toLocaleString("ko-KR")}</td><td><b>${e.name}</b></td><td class="mute">${esc(JSON.stringify(e.props))}</td></tr>`).join("")}</table></div>`;
}
