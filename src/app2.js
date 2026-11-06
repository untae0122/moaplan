// ===== 설계도 저장·계산 (DCOM-3 → DCOM-4) =====
function checkinThisMonth(u) { return u.checkins.find(c => c.month === monthKey()); }
function goalDeposited(u) { return u.checkins.reduce((s, c) => s + (c.values.goal || 0), 0); }
function inputFor(u, opts) {
  let g = null;
  if (u.goal && !u.goal.none) {
    const m = monthsBetween(monthKey(), u.goal.deadline) - (checkinThisMonth(u) ? 1 : 0);
    g = { name: u.goal.name, amount: u.goal.amount, months: Math.max(1, m), deposited: goalDeposited(u) };
  }
  return { profile: u.profile, assets: u.assets, risk: { typeIndex: u.risk.typeIndex }, goal: g, opts: opts || {} };
}
function makeBp(u, opts, source, status) {
  const input = inputFor(u, opts);
  const result = computeBlueprint(input);
  const bp = { id: "bp" + Date.now() + Math.random().toString(36).slice(2, 5), status, source, createdAt: now().getTime(), month: monthKey(), inputs: JSON.parse(JSON.stringify(input)), rulesVersion: RULES.version, result, checks: {}, ai: null, version: null };
  return bp;
}
function activate(u, bp) {
  u.blueprints.forEach(b => { if (b.status === "active") b.status = "archived"; });
  u.blueprints = u.blueprints.filter(b => b.status !== "draft" || b === bp);
  bp.status = "active";
  bp.version = Math.max(0, ...u.blueprints.map(b => b.version || 0)) + 1;
  if (!u.blueprints.includes(bp)) u.blueprints.push(bp);
}
function recompute(u, source, opts) {
  const cur = activeBp(u);
  const bp = makeBp(u, opts !== undefined ? opts : (cur ? cur.result.opts : {}), source, "draft");
  if (bp.result.status !== "ok") return bp;
  activate(u, bp); save(); return bp;
}

// ===== 3-4 설계도 미리보기 · 결제 (RQ-6) =====
function scrPreview() {
  const u = me(), d = draftBp(u);
  if (!d) return shellEntry(`<div class="card">설계도 초안이 없어요. <button class="link" data-act="go" data-v="goal">목표 설정으로</button></div>`);
  const r = d.result;
  if (r.status === "spend_first") {
    return shellEntry(`${stepsBar(3)}${backBtn("nav", "goal")}<div class="card" style="padding:30px"><div class="eyebrow" style="color:var(--warn)">DIAGNOSIS</div><h2>지출부터 줄이기가 먼저예요</h2>
      <div class="warnbox">${r.S <= 0 ? `지금은 매달 ${won(-r.S)}이 부족해요.` : `고정 지출과 생활비가 소득의 ${r.spendRatio}%예요.`} 생활비 합계가 소득의 80%를 넘으면 설계도를 나눠도 실행하기 어려워요.</div>
      <div class="mt16"><b>이렇게 시작해 보세요</b><ul style="margin:8px 0 0 18px;font-size:14px;color:var(--sub)"><li>50/30/20 규칙: 필요한 지출 50 · 원하는 지출 30 · 저축 20</li><li>구독료·보험료처럼 매달 나가는 고정 지출부터 점검해요</li><li>지출을 줄인 뒤 재무 정보를 고치면 바로 설계도를 만들 수 있어요</li></ul></div>
      <button class="btn primary full mt24" data-act="go" data-v="finance1">재무 정보 고치기</button></div>`);
  }
  const t = RULES.types[r.typeIndex];
  return shellEntry(`${stepsBar(3)}${backBtn("nav", "goal")}<div class="eyebrow">PREVIEW</div><h1 class="hero">월 <em>${won(r.S)}</em>을<br>어떻게 나눌지 설계했어요</h1>
    <div class="grid g3 mt20">
      <div class="card tight"><div class="xs mute">월 여유자금</div><div style="font-size:20px;font-weight:800" class="num">${won(r.S)}</div></div>
      <div class="card tight"><div class="xs mute">비상금 ${won(r.E)}</div><div style="font-size:16px;font-weight:800;margin-top:4px">${r.emergencyMet ? `<span class="pill ok">${I.check} 이미 충족</span>` : `<span class="pill warn">${won(r.E - r.savings)} 부족</span>`}</div></div>
      <div class="card tight"><div class="xs mute">투자 성향</div><div style="font-size:20px;font-weight:800">${t.name}</div></div></div>
    <div class="card mt16 lock"><div class="blur" aria-hidden="true">
      <h3>매달 ██만 원을</h3>
      ${r.goal ? `<div class="kv"><span>${esc(r.goal.name)}</span><b>██만 원</b></div>` : ""}<div class="kv"><span>장기 투자</span><b>██만 원</b></div>
      <div class="stackbar mt12"><i class="c-safe" style="width:55%"></i><i class="c-ovs" style="width:27%"></i><i class="c-dom" style="width:18%"></i></div>
      <div class="kv"><span>안전자산</span><b>██ (██%)</b></div><div class="kv"><span>해외 ██%</span><b>국내 ██%</b></div>
      <div class="shimmer" style="width:90%"></div><div class="shimmer" style="width:70%"></div></div>
      <div class="overlay"><span>${I.lock} 설계도를 받으면 보여요</span></div></div>
    <div class="card mt16"><div class="small muted">설계도에 들어 있는 것</div>
      <div class="xs" style="margin-top:6px;color:var(--sub)">월급 배분표 · 자산 비중 · 실행 순서 · AI 설명 · 계산 근거 · 자산 설계 공부 카드 · AI 질문 ${RULES.points.purchase}포인트</div>
      <div class="between mt12"><span class="small muted">가격</span><span><s class="mute small">1,000원</s> <b style="color:var(--blue);font-size:18px">0원</b> <span class="pill blue" style="padding:3px 9px">테스트 무료</span></span></div>
      <button class="btn primary full mt16" data-act="buy">1,000원 (테스트 무료) 설계도 받기</button>
      <button class="btn ghost full mt8" data-act="buyLater">다음에 할게요</button>
      <div class="xs mute mt12" style="text-align:center">테스트 기간에는 무료예요. 결제 정보는 받지 않아요.</div></div>`);
}
function payModal() {
  return `<div class="eyebrow">테스트 기간 무료</div><h3>AI 자산 설계도</h3>
    <div class="paybox"><div class="between"><span class="muted small">설계도 1회</span><span><s class="mute small">1,000원</s> <span class="price num" style="color:var(--blue)">0원</span></span></div><div class="small muted mt8">+ AI 질문 ${RULES.points.purchase}포인트</div></div>
    <div class="infobox">${I.shield} 테스트 기간에는 무료예요. 카드·계좌 정보는 받지 않고, 받기 버튼을 누른 기록만 남겨요.</div>
    <button class="btn primary full mt16" data-act="payConfirm">무료로 받기</button><button class="btn ghost full mt8" data-act="payCancel">취소</button>`;
}
function cancelModal(next) {
  return `<h3>어떤 점이 망설여지셨나요?</h3><div class="small muted mt8">한 가지만 골라 주세요. 서비스를 고치는 데 써요.</div>
    <div class="opts">${["가격", "필요 없음", "믿기 어려움", "기타"].map(r => `<button class="opt-btn" data-act="cancelReason" data-v="${r}" data-next="${next}">${r}</button>`).join("")}</div>
    <button class="link sub mt16" data-act="cancelReason" data-v="응답 안 함" data-next="${next}">건너뛰기</button>`;
}

// ===== 3-5 AI 자산 설계도 (RQ-7) =====
function noBp() {
  const u = me(), d = draftBp(u);
  return `<div class="card" style="padding:32px;text-align:center"><div class="iconbox" style="margin:0 auto">${I.plan}</div><h2 class="mt16">아직 설계도가 없어요</h2><div class="muted mt8">${d ? "미리보기까지 왔어요. 테스트 기간에는 설계도를 무료로 받을 수 있어요." : "재무 정보와 성향을 넣으면 설계도를 만들 수 있어요."}</div>
  <button class="btn primary mt20" data-act="resume">${d ? "설계도 미리보기" : "설계도 만들기"}</button></div>`;
}
function allocLegend(r) {
  const L = r.L || 1;
  const rows = [["c-safe", "예적금 · 안전", r.safeDeposit != null ? r.safeDeposit : r.safe, "savings"], ["c-bond", "채권형 · 안전", r.bond || 0, "bond"], ["c-ovs", "해외 지수형 · 위험", r.overseas, "overseas"], ["c-dom", "국내 지수형 · 위험", r.domestic, "domestic"], ["c-stock", "개별 주식", r.stock, "stock"], ["c-coin", "코인", r.coin, "coin"]].filter(x => x[2] > 0);
  return `<div class="stackbar mt12">${rows.map(x => `<i class="${x[0]}" style="width:${x[2] / L * 100}%"></i>`).join("")}</div>
  <div class="legend">${rows.map(x => `<div class="li"><span class="sw ${x[0]}"></span>${x[1]}<button class="info-ic" data-act="openCard" data-v="${x[3]}" title="공부 카드">i</button><span class="v num">${x[2]}만 원</span><span class="pct num">${pct(x[2], L)}%</span></div>`).join("")}</div>`;
}
function scrBlueprint() {
  const u = me(), bp = activeBp(u);
  if (!bp) return noBp();
  const r = bp.result;
  if (!u.seen) u.seen = {};
  if (!u.seen["bp" + bp.version]) { u.seen["bp" + bp.version] = 1; log("blueprint_viewed", { version: bp.version }); save(); }
  const tabs = `<div class="tabs"><button class="${ui.tab === "plan" ? "on" : ""}" data-act="bpTab" data-v="plan">설계도</button><button class="${ui.tab === "study" ? "on" : ""}" data-act="bpTab" data-v="study">공부 카드</button></div>`;
  const head = `<div class="head-row"><div><div class="eyebrow">MY ASSET BLUEPRINT · v${bp.version}</div><h1 class="hero">내 자산 설계도 <em>v${bp.version}</em></h1><div class="lead">${dateStr(bp.createdAt)} · ${r.typeName} · 기준값 ${bp.rulesVersion}${bp.source !== "engine" ? " · " + ({ adjust: "AI 질문으로 조정", recompute: "정보 수정 후 재계산", checkin: "체크인 조정안 반영", risk: "투자 성향 변경" }[bp.source] || "") : ""}</div></div>
    <button class="btn soft sm" data-act="tab" data-v="ai">${I.chat.replace("<svg", '<svg width="16" height="16"')} AI에게 물어보기</button></div>`;
  if (ui.tab === "study") return head + tabs + studyList(bp);
  ensureExplain(bp);
  return head + tabs + `<div class="grid g-main">
   <div class="stack">
    <div class="herocard"><div class="tag">${I.wallet.replace("<svg", '<svg width="14" height="14"')} 월급 배분</div>
      <div class="lbl mt16">매달 여유자금</div><div class="big num">${r.S}<small>만 원을</small></div>
      <div class="mt16" style="display:grid;gap:8px;font-size:15px">
        ${r.emergMonthly ? `<div class="between"><span>비상금 · 예적금</span><b class="num">${r.emergMonthly}만 원</b></div>` : ""}
        ${r.goal ? `<div class="between"><span>${esc(r.goal.name)} · ${r.goal.riskPct ? `안전 ${r.goal.safe} + 위험 ${r.goal.risky}` : "예적금"}</span><b class="num">${r.goal.monthly}만 원</b></div>` : ""}
        <div class="between"><span>장기 투자</span><b class="num">${r.L}만 원</b></div>
        ${r.free ? `<div class="between"><span>자유롭게 쓸 돈</span><b class="num">${r.free}만 원</b></div>` : ""}</div></div>
    ${salaryCard(bp, false)}
    <div class="card"><div class="between"><h3>장기 투자 ${r.L}만 원</h3><span class="pill">위험자산 ${r.riskPct}% · 상한 ${r.capRisk}%</span></div>
      ${r.L ? allocLegend(r) : `<div class="muted small mt8">이번 설계도에는 장기 투자금이 없어요.</div>`}
      <div class="xs mute mt8">위험자산 안 해외 : 국내 = ${r.opts.overseas} : ${100 - r.opts.overseas} · 지수형 ${RULES.indexMin}% 이상</div></div>
    <div class="card aibox" id="ai-explain">${explainHtml(bp)}</div>
    <div class="card"><details class="basis"><summary>계산 근거 <span class="mute">▾</span></summary><ol>${r.basis.map(b => `<li>${esc(b)}</li>`).join("")}</ol>
      <div class="xs mute mt12">기준: 비상금(토스피드), 50/30/20 규칙(Stash), 투자성향 구간(키움증권·KB Think), 목표 기한별 비중(Vanguard 글라이드패스). 기준값 ${bp.rulesVersion}로 계산했어요.</div></details>
      <div class="disclaimer">${I.shield}<span>투자 권유가 아닌 정보 제공입니다. 투자 결과의 책임은 본인에게 있습니다. 설계도는 자산 종류까지만 안내하며 특정 상품·종목을 추천하지 않아요.</span></div></div>
    ${surveyHtml(bp)}
   </div>
   <div class="stack">
    <div class="card"><h3>이 순서로 해요</h3><div class="mt8">${r.order.map((o, i) => { const done = o.done || bp.checks[i]; return `<div class="todo ${done ? "done" : ""}"><button class="dot" data-act="checkOrder" data-v="${i}" ${o.done ? "disabled" : ""}>${done ? I.check : i + 1}</button><div><div class="t">${esc(o.text)}</div>${o.note ? `<div class="xs mute">${o.note}</div>` : ""}</div></div>`; }).join("")}</div></div>
    <div class="navycard"><div class="iconbox w">${I.book}</div><h3 class="mt12">내 설계도 공부하기</h3><div class="small muted mt8">돈을 왜 이렇게 나누는지(비상금·목표·장기 자산)부터, 설계도에 든 자산이 어떤 건지까지 카드로 봐요.</div><button class="btn white sm mt16" data-act="bpTab" data-v="study">공부 카드 보기 ${I.arrow}</button></div>
    <div class="card"><div class="between"><h3>10년 뒤 장기 투자</h3><button class="link" data-act="tab" data-v="future">자세히 ›</button></div>${(() => { const s = simulateFuture(r, 120); return `<div style="font-size:24px;font-weight:800" class="num mt8">${approx(s.at(120, "base"))}</div><div class="xs mute">범위 ${floorWon(Math.round(s.at(120, "bear") / 100) * 100)} ~ ${floorWon(Math.round(s.at(120, "bull") / 100) * 100)} · 넣은 돈 ${won(s.paid[120])}</div>`; })()}</div>
   </div></div>`;
}
function explainHtml(bp) {
  const a = bp.ai;
  const head = `<div class="between"><h3>AI 설명</h3>${a ? `<span class="pill ${a.source === "claude" ? "blue" : ""} src">${a.source === "claude" ? "Claude가 작성" : "규칙 기반 설명"}</span>` : `<span class="pill src">작성 중…</span>`}</div>`;
  if (!a) return head + `<div class="shimmer" style="width:95%"></div><div class="shimmer" style="width:80%"></div><div class="shimmer" style="width:88%"></div><div class="xs mute mt12">숫자는 규칙 엔진이 이미 계산했어요. 설명을 채우는 중이에요 (최대 15초).</div>`;
  return head + `<p class="mt12" style="font-size:15px;font-weight:500">${esc(a.summary)}</p><p class="mt8 small muted">${esc(a.diagnosis)}</p>
  <div class="mt12">${a.tips.map((t, i) => `<div class="row small" style="align-items:flex-start;margin-top:8px"><span class="pill blue" style="padding:2px 8px">팁 ${i + 1}</span><span>${esc(t)}</span></div>`).join("")}</div>
  ${a.note ? `<div class="xs mute mt12">${esc(a.note)}</div>` : ""}<div class="disclaimer">${I.shield}<span>정보 제공 · 투자 권유 아님</span></div>`;
}
function surveyHtml(bp) {
  const u = me(); u.surveys = u.surveys || {};
  const s = u.surveys["v" + bp.version];
  if (s && (s.done || s.skip)) return "";
  const a = (s && s.a) || {};
  const qs = [["understand", "설계도를 이해하기 쉬웠나요?"], ["trust", "설계도의 숫자를 믿을 수 있나요?"], ["value", "이 설계도에 1,000원을 낼 의향이 있나요?"]];
  return `<div class="card survey" style="border:1.5px solid var(--sky)"><div class="between"><h3>잠깐, 3가지만 알려 주세요</h3><button class="link sub" data-act="surveySkip">닫기</button></div>
   ${qs.map(([k, q]) => `<div class="mt16 small"><b>${q}</b><div class="scale">${[1, 2, 3, 4, 5].map(n => `<button class="${a[k] === n ? "on" : ""}" data-act="surveyAns" data-k="${k}" data-v="${n}">${n}</button>`).join("")}</div><div class="between xs mute mt8"><span>전혀 아니에요</span><span>매우 그래요</span></div></div>`).join("")}
   <button class="btn primary full mt16" data-act="surveySubmit" ${Object.keys(a).length < 3 ? "disabled" : ""}>보내기</button></div>`;
}

// ===== 규칙 기반 설명 (ONRQ-3 대체 문장) =====
function ruleExplain(r) {
  const summary = r.goal
    ? `${r.goal.name}은 ${r.goal.months}개월 안에 쓸 돈이라 ${r.goal.riskPct ? `위험자산을 ${r.goal.riskPct}%만 두고` : "원금을 지키고"}, 남는 ${r.L}만 원만 성향에 맞게 나눴어요.`
    : `기한이 정해진 목표가 없어서 여유자금 중 ${r.L}만 원을 오래 두고 불리는 장기 투자로 설계했어요.`;
  const diagnosis = (r.emergencyMet ? `비상금 ${r.E}만 원은 지금 예적금으로 이미 채워져 있어요. ` : `비상금이 ${r.E - r.savings}만 원 부족해서 매달 ${r.emergMonthly}만 원씩 먼저 채워요. `)
    + `${r.typeName}이라 장기 투자금의 ${r.riskPct}%만 가격이 오르내리는 지수형에 두고, 나머지는 예적금과 채권형에 나눠 둬요.`;
  return { summary, diagnosis, tips: ["월급날 자동이체로 비상금 → 목표 → 투자 순서로 나눠 두면 고민할 일이 줄어요.", "장기 투자는 매달 같은 날 같은 금액으로 나눠 사요. 오르내림에 흔들리지 않는 게 핵심이에요.", "한 달에 한 번 체크인해서 설계와 실제가 벌어지지 않았는지 확인해요."], source: "rule" };
}

// ===== AI 연동 (DCOM-5): Claude + 답변 검사 + 실패 시 규칙 기반 =====
let samplePromise = null;
function getSample() {
  if (!samplePromise) samplePromise = new Promise(res => {
    let n = 0;
    const t = () => {
      if (window.claude && typeof window.claude.use === "function") Promise.resolve(window.claude.use("sample")).then(res, () => res(null));
      else if (n++ < 20) setTimeout(t, 150); else res(null);
    };
    t();
  });
  return samplePromise;
}
const FORBIDDEN = [/수익을?\s*보장/, /보장된\s*수익/, /확실한\s*수익/, /확실히\s*(오|올)/, /무조건/, /지금\s*사세요/, /매수하세요/, /매도하세요/, /삼성전자|SK하이닉스|LG에너지|현대차|테슬라|애플|엔비디아|마이크로소프트|아마존|비트코인|이더리움|리플|도지|솔라나/i, /KODEX|TIGER|ARIRANG|KBSTAR|\bACE\b|\bSPY\b|\bQQQ\b|\bVOO\b|\bIVV\b|\bSCHD\b|\bVTI\b/];
function allowedNums(r, extra) {
  const s = new Set([0, 1, 2, 3, 5, 6, 8, 10, 20, 30, 40, 50, 60, 70, 80, 100]);
  const add = o => { if (!o) return; for (const v of Object.values(o)) { if (typeof v === "number") s.add(Math.round(v)); else if (v && typeof v === "object") add(v); } };
  add(r); add(extra);
  if (r.E && r.savings) s.add(r.E - r.savings);
  if (r.goal) { s.add(r.goal.amount - r.goal.existing); }
  return s;
}
function checkAnswer(text, r, extra) {
  if (!text || typeof text !== "string") return false;
  if (FORBIDDEN.some(re => re.test(text))) return false;
  const ok = allowedNums(r, extra);
  const re = /(\d[\d,]*)\s*만\s*원/g; let m;
  while ((m = re.exec(text))) { const n = Number(m[1].replace(/,/g, "")); if (!ok.has(n)) return false; }
  return true;
}
function bpSummaryForAI(r) {
  return { 월여유자금: r.S, 비상금목표: r.E, 비상금충족: r.emergencyMet, 비상금월적립: r.emergMonthly, 목표: r.goal ? { 이름: r.goal.name, 금액: r.goal.amount, 남은개월: r.goal.months, 월저축: r.goal.monthly, 위험자산비율: r.goal.riskPct } : null,
    장기투자: r.L, 안전자산: r.safe, 예적금: r.safeDeposit, 채권형: r.bond, 위험자산: r.risky, 위험자산비율: r.riskPct, 성향상한: r.capRisk, 해외지수: r.overseas, 국내지수: r.domestic, 개별주식: r.stock, 코인: r.coin, 해외국내비율: `${r.opts.overseas}:${100 - r.opts.overseas}`, 성향: r.typeName, 자유롭게쓸돈: r.free };
}
const CARD_FACTS = "자산 설계: 돈의 역할을 비상금(지킬 돈)·목표 자금(쓸 돈)·장기 자산(불릴 돈)으로 먼저 나누고 불릴 돈 안에서만 투자 비중을 정함. 비상금은 생활비 3개월(직장인)~6개월(프리랜서)(토스피드). 50/30/20 규칙(Stash). 3년 이하 목표는 위험자산 0%. 월급날 순서대로 먼저 떼기, 한 달에 한 번 점검. 채권형: 나라·회사에 돈을 빌려주고 이자를 받음, 주식보다 변동 작음, 금리 오르면 가격 잠깐 하락. 해외 지수: S&P500은 1981년 이후 원화 기준 연 8.6% 정도(출처 프리즘, 과거 기록일 뿐 보장 아님), 환율 변동 위험. 국내 지수: 환율 영향 없음, 변동이 크고 장기 수익률 들쭉날쭉. 예적금: 1인당 은행별 1억 원까지 예금자보호(복지로). 코인: 변동 매우 큼, 적극투자형 이상만 위험자산의 10%까지. 개별 주식: 위험자산의 20%까지. 적립식: 매달 같은 금액, 평균 단가가 고르게. 분산: 한쪽 손실을 다른 쪽이 버팀.";
function withTimeout(p, ms, ctrl) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => { try { ctrl && ctrl.abort(); } catch (e) { } rej(new Error("timeout")); }, ms))]); }

async function ensureExplain(bp) {
  if (bp.ai || ui.explaining[bp.id]) return;
  ui.explaining[bp.id] = true;
  const r = bp.result;
  let out = null;
  try {
    const sample = await withTimeout(getSample(), 11000);
    if (sample) {
      const ctrl = new AbortController();
      const prompt = `너는 모아플랜의 자산 설계 코치야. 투자 지식이 없는 20~30대에게 해요체로 쉽게 설명해.
아래 설계도 숫자만 사용하고 새로 계산하지 마. 상품·종목·코인 이름, 매수·매도 시점, 수익 보장 표현은 쓰지 마.
반드시 JSON 하나만 출력해: {"summary":"설계도 핵심 한두 문장","diagnosis":"지금 상황 진단 한두 문장","tips":["실천 팁","실천 팁","실천 팁"]}
[설계도] ${JSON.stringify(bpSummaryForAI(r))}`;
      const res = await withTimeout(sample(prompt, { signal: ctrl.signal, modelTier: "default" }), 15000, ctrl);
      const m = (res.text || "").match(/\{[\s\S]*\}/);
      const j = m ? JSON.parse(m[0]) : null;
      if (j && typeof j.summary === "string" && typeof j.diagnosis === "string" && Array.isArray(j.tips) && j.tips.length >= 3) {
        const all = [j.summary, j.diagnosis, ...j.tips.slice(0, 3)].join(" ");
        if (checkAnswer(all, r)) out = { summary: j.summary, diagnosis: j.diagnosis, tips: j.tips.slice(0, 3).map(String), source: "claude" };
        else out = Object.assign(ruleExplain(r), { note: "AI 설명이 검사(금지 표현·계산하지 않은 숫자)를 통과하지 못해 기본 설명으로 대신했어요." });
      }
    }
  } catch (e) { out = Object.assign(ruleExplain(r), { note: "AI 응답이 늦어 기본 설명으로 대신했어요." }); }
  bp.ai = out || ruleExplain(r);
  ui.explaining[bp.id] = false; save();
  const el = document.getElementById("ai-explain");
  if (el && ui.screen === "blueprint") el.innerHTML = explainHtml(bp);
}

// ===== 3-6 투자 공부 카드 (RQ-8) =====
function studyList(bp) {
  const mine = bpCardKeys(bp.result), common = ["dca", "diversify", "cost"], other = Object.keys(CARDS).filter(k => !mine.includes(k) && !common.includes(k) && !DESIGN_KEYS.includes(k));
  const cls = t => t === "자산 설계" ? "" : t === "공통" ? "g" : t === "안전자산" ? "o" : "o";
  const ic = t => t === "자산 설계" ? I.plan : I.book;
  const row = k => `<button class="scard" data-act="openCard" data-v="${k}"><div class="iconbox ${cls(CARDS[k].tag)}">${ic(CARDS[k].tag)}</div><div><div class="t">${CARDS[k].title}</div><div class="d">${CARDS[k].short}</div></div>${(me().cardsRead || []).includes(k) ? `<span class="badge pill ok">읽음</span>` : `<span class="badge">${I.chev}</span>`}</button>`;
  const read = DESIGN_KEYS.filter(k => (me().cardsRead || []).includes(k)).length;
  return `<div class="grid g2"><div><div class="between"><div class="sec-t">① 자산 설계 기초 · 돈을 나누는 원리</div><span class="xs mute">${read}/${DESIGN_KEYS.length} 읽음</span></div><div class="grid" style="gap:8px">${DESIGN_KEYS.map(row).join("")}</div></div>
    <div><div class="sec-t">② 내 설계도에 든 자산</div><div class="grid" style="gap:8px">${mine.map(row).join("")}</div>
    <div class="sec-t">③ 투자할 때 알면 좋은 것</div><div class="grid" style="gap:8px">${common.map(row).join("")}</div>
    <div class="sec-t">④ 다른 자산 종류</div><div class="grid" style="gap:8px">${other.map(row).join("")}</div>
    <div class="infobox mt16">카드 본문은 팀이 출처와 함께 작성했어요. 과거 수치는 기간과 출처를 붙였고, 미래 수익을 보장하지 않아요.</div></div></div>`;
}
function scrCard() {
  const k = ui.cardKey, c = CARDS[k], bp = activeBp();
  return `<button class="link sub" data-act="cardBack" style="margin-bottom:14px">${I.back} 공부 카드 목록</button>
  ${(() => { ui._lbl = c.tag === "자산 설계" ? ["핵심", "흔한 실수"] : ["대체로 이런 경향", "주요 위험"]; return ""; })()}<div class="eyebrow">STUDY CARD · ${c.tag}</div><h1 class="hero">${c.title}</h1><div class="lead">${c.short}</div>
  <div class="grid g3 mt24">
    <div class="card"><div class="iconbox g">${I.chart}</div><h3 class="mt12">${ui._lbl[0]}</h3><p class="small mt8">${c.trend}</p></div>
    <div class="card"><div class="iconbox o">${I.alert.replace('width="16" height="16"', "")}</div><h3 class="mt12">${ui._lbl[1]}</h3><p class="small mt8">${c.risk}</p></div>
    <div class="card" style="border:1.5px solid var(--sky)"><div class="iconbox">${I.plan}</div><h3 class="mt12">내 설계도에서</h3><p class="small mt8" style="font-weight:600">${esc(cardRole(k, bp && bp.result))}</p></div></div>
  <div class="card mt16"><div class="small"><b>출처</b>${c.tag === "자산 설계" ? " · 모아플랜 규칙 엔진의 기준과 같아요" : " · 과거 기록일 뿐 미래 수익을 보장하지 않아요"}</div><div class="mt8">${c.src.map(s => `<div class="small"><a href="${SRC[s][1]}" target="_blank" rel="noopener">${SRC[s][0]}</a></div>`).join("")}</div></div>
  <button class="btn primary mt20" data-act="askAbout" data-v="${k}">${I.chat.replace("<svg", '<svg width="16" height="16"')} AI에게 더 물어보기</button>`;
}

// ===== 3-7 미래 자산 시뮬레이션 (RQ-9) =====
function longTermActualByMonth(u, bp0month) {
  const pts = []; let cum = 0;
  [...u.checkins].sort((a, b) => a.month < b.month ? -1 : 1).forEach(c => { const v = c.values; cum += (v.safe || 0) + (v.bond || 0) + (v.overseas || 0) + (v.domestic || 0) + (v.stock || 0) + (v.coin || 0); pts.push({ m: monthsBetween(bp0month, c.month) + 1, v: c.valuation != null && c.valuation !== "" ? cumSafe(u, c.month) + Number(c.valuation) : cum }); });
  return pts;
}
function cumSafe(u, upto) { return u.checkins.filter(c => c.month <= upto).reduce((s, c) => s + (c.values.safe || 0) + (c.values.bond || 0), 0); }
function futureChart(sim, months, dots, w = 680, h = 260) {
  const pad = { l: 8, r: 8, t: 14, b: 26 };
  const max = Math.max(sim.series.bull[months], sim.paid[months], 1) * 1.05;
  const X = m => pad.l + m / months * (w - pad.l - pad.r), Y = v => h - pad.b - v / max * (h - pad.t - pad.b);
  const step = Math.max(1, Math.floor(months / 60));
  const idx = []; for (let m = 0; m <= months; m += step) idx.push(m); if (idx[idx.length - 1] !== months) idx.push(months);
  const path = arr => idx.map((m, i) => (i ? "L" : "M") + X(m).toFixed(1) + " " + Y(arr[m]).toFixed(1)).join(" ");
  const band = idx.map((m, i) => (i ? "L" : "M") + X(m).toFixed(1) + " " + Y(sim.series.bull[m]).toFixed(1)).join(" ") + " " + [...idx].reverse().map(m => "L" + X(m).toFixed(1) + " " + Y(sim.series.bear[m]).toFixed(1)).join(" ") + "Z";
  const grid = [0.25, 0.5, 0.75, 1].map(f => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(max * f / 1.05)}" y2="${Y(max * f / 1.05)}" stroke="#EEF1F6" stroke-dasharray="3 4"/>`).join("");
  const ticks = [0, Math.round(months / 2), months].map(m => `<text x="${X(m)}" y="${h - 6}" font-size="11" fill="#98A3B8" text-anchor="${m === 0 ? "start" : m === months ? "end" : "middle"}">${m === 0 ? "지금" : m % 12 === 0 ? m / 12 + "년" : m + "개월"}</text>`).join("");
  const dd = dots.filter(d => d.m <= months).map(d => `<circle cx="${X(d.m)}" cy="${Y(d.v)}" r="4.5" fill="#B9471F" stroke="#fff" stroke-width="1.5"/>`).join("");
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${months / 12}년 예상 자산 그래프">${grid}<path d="${band}" fill="#1F5FCC" opacity=".12"/><path d="${path(sim.paid)}" fill="none" stroke="#98A3B8" stroke-width="1.6" stroke-dasharray="5 5"/><path d="${path(sim.series.base)}" fill="none" stroke="#1F5FCC" stroke-width="2.8"/><circle cx="${X(months)}" cy="${Y(sim.series.base[months])}" r="5" fill="#1F5FCC"/>${dd}${ticks}</svg>`;
}
function scrFuture() {
  const u = me(), bp = activeBp(u);
  if (!bp) return noBp();
  const r = bp.result;
  if (!u.seen.future) { u.seen.future = 1; log("future_viewed"); save(); }
  if (ui.slider == null || ui.sliderBp !== bp.id) { ui.slider = r.L; ui.sliderBp = bp.id; }
  return `<div class="head-row"><div><div class="eyebrow">FUTURE ASSETS</div><h1 class="hero">설계도대로 하면 <em>${ui.period / 12}년 뒤</em></h1><div class="lead">장기 투자 버킷(안전·위험)을 월 복리로 계산했어요. 비관·기본·낙관 3개 시나리오.</div></div>
  <div class="periods">${[36, 60, 120].map(p => `<button class="chip sm ${ui.period === p ? "on" : ""}" data-act="period" data-v="${p}">${p / 12}년</button>`).join("")}</div></div>
  <div class="grid g-main"><div class="card" id="future-main">${futureMain(u, bp)}</div>
  <div class="stack"><div class="card"><h3>장기 투자 월 금액 바꿔 보기</h3>
    <div class="between mt12"><span class="small muted">장기 투자 월</span><b style="font-size:22px" class="num" id="sl-val">${ui.slider}만 원</b></div>
    <input type="range" id="sl" min="0" max="${Math.max(r.room + 40, 100)}" step="1" value="${ui.slider}" data-live="slider">
    <div id="sl-warn">${sliderWarn(r)}</div>
    <div class="xs mute mt8">비율은 그대로(안전 ${100 - r.riskPct} : 위험 ${r.riskPct}). 1초 안에 그래프가 바뀌어요.</div>
    <button class="btn soft full mt16" data-act="applySlider" ${ui.slider === r.L ? "disabled" : ""} id="sl-apply">이 금액으로 설계도 바꾸기</button>
    <div class="xs mute mt8">적용은 AI 질문의 조정 흐름을 거쳐 성향 상한을 확인해요 (3P).</div></div>
   <div class="card"><h3>가정</h3><div class="kv"><span>안전자산</span><b>연 3%</b></div><div class="kv"><span>위험자산 비관 · 기본 · 낙관</span><b>0 · 5 · 8%</b></div><div class="kv"><span>계산</span><b>월 복리, 세금·수수료 미반영</b></div></div></div></div>`;
}
function sliderWarn(r) {
  const v = ui.slider;
  if (v > r.room) return `<div class="warnbox">여유자금보다 ${v - r.room}만 원 많아요. ${r.goal ? r.goal.name + "이 줄어요." : "생활비가 줄어요."}</div>`;
  return "";
}
function futureMain(u, bp) {
  const r = bp.result, months = ui.period;
  const sim = simulateFuture(r, months, ui.slider);
  const first = u.blueprints.filter(b => b.version).sort((a, b) => a.version - b.version)[0];
  const dots = longTermActualByMonth(u, first ? first.month : bp.month);
  return `<div class="small muted">장기 투자 월 ${ui.slider}만 원 · ${months / 12}년 뒤 (기본)</div>
  <div style="font-size:34px;font-weight:800;letter-spacing:-.02em" class="num">${approx(sim.at(months, "base"))}</div>
  <div class="small muted">범위 ${won(Math.round(sim.at(months, "bear") / 100) * 100)} ~ ${won(Math.round(sim.at(months, "bull") / 100) * 100)} · 넣은 돈 ${won(sim.paid[months])} · <b style="color:var(--blue)">넣은 돈보다 +${won(sim.at(months, "base") - sim.paid[months])}</b></div>
  <div class="chart-wrap mt16">${futureChart(sim, months, dots)}</div>
  <div class="row wrap xs muted mt8" style="gap:14px"><span><i style="display:inline-block;width:14px;height:8px;background:rgba(31,95,204,.15);border-radius:2px"></i> 비관~낙관 범위</span><span><i style="display:inline-block;width:14px;height:3px;background:#1F5FCC"></i> 기본</span><span><i style="display:inline-block;width:14px;border-top:2px dashed #98A3B8"></i> 넣은 돈</span><span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#B9471F"></i> 실제 기록 (체크인)</span></div>
  <div class="grid g3 mt16">${[12, 36, 60, 120].filter(m => m <= months).slice(-3).map(m => `<div class="card tight" style="box-shadow:none;background:#F8FAFE"><div class="xs mute">${m / 12}년 뒤</div><b class="num">${approx(sim.at(m, "base"))}</b></div>`).join("")}</div>
  <div class="disclaimer">${I.alert}<span>수익률은 과거 기록을 바탕으로 한 가정이며 보장되지 않아요.</span></div>`;
}
