// ===== 렌더 =====
function render() {
  let s = ui.screen;
  const pub = ["landing", "login", "signup"];
  if (!me() && !pub.includes(s)) { ui.screen = s = "landing"; }
  const entry = { landing: scrLanding, login: scrLogin, signup: scrSignup, finance1: scrFinance1, finance2: scrFinance2, risk: scrRisk, riskResult: scrRiskResult, goal: scrGoal, preview: scrPreview };
  const app = { home: scrHome, blueprint: scrBlueprint, card: scrCard, future: scrFuture, ai: scrAI, settings: scrSettings, checkin: scrCheckin, checkinResult: scrCheckinResult, versions: scrVersions, pointsLog: scrPointsLog, eventsLog: scrEvents };
  const html = entry[s] ? entry[s]() : shellApp(app[s]());
  document.getElementById("app").innerHTML = html;
  renderModal();
  if (s === "ai") { const m = document.getElementById("msgs"); if (m) m.scrollTop = m.scrollHeight; }
}
function ija(w) { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28) ? "이" : "가"); }

function openScreen(screen, fill = {}, extra = {}) {
  for (const k in F) delete F[k];
  // 랜딩으로 돌아오면 결과를 만든 입력값도 함께 되살린다 (입력칸과 결과가 따로 놀지 않게)
  if (screen === "landing" && ui.diag && ui.diag.in && fill.income == null) fill = Object.assign({}, ui.diag.in, fill);
  Object.assign(F, fill); ui.err = {}; ui.confirm = {}; Object.assign(ui, extra);
  ui.screen = screen; render(); window.scrollTo(0, 0);
  if (!navFromHash) { try { if (location.hash !== "#m-" + screen) location.hash = "m-" + screen; } catch (e) { } }
}
let navFromHash = false;
window.addEventListener("hashchange", () => {
  const s = (location.hash || "").replace(/^#m-/, "");
  if (!s || s === ui.screen || location.hash.indexOf("#m-") !== 0) return;
  closeModal(); navFromHash = true;
  try { if (s === "risk" && ui.screen === "riskResult") { ui.screen = "risk"; ui.quizIdx = 4; render(); } else navTo(s); } finally { navFromHash = false; }
});
function openFinance1(edit) {
  const u = me(), p = u.profile, d = DB.lastDiag;
  let fill = {};
  if (p) fill = { income: p.income, incomeType: p.incomeType, fixed: p.fixed, living: p.living, debt: p.debt };
  else if (d) { const f = Math.round(d.spend * 35 / 60); fill = { income: d.income, incomeType: "employee", fixed: f, living: d.spend - f, debt: 0 }; }
  openScreen("finance1", fill, { edit });
}
function openFinance2() {
  const u = me(), a = u.assets, d = DB.lastDiag;
  const fill = { sel: [] };
  if (a) { for (const [k] of ASSET_KINDS) if (a[k] > 0) { fill.sel.push(k); fill["a_" + k] = a[k]; } }
  else if (d && d.saved) { fill.sel = ["savings"]; fill.a_savings = d.saved; }
  if (!fill.sel.length) fill.sel = ["savings"];
  openScreen("finance2", fill, { edit: ui.edit });
}
function startQuiz(edit) { const u = me(); openScreen("risk", { interests: (u.risk && u.risk.interests) || [] }, { quizIdx: 0, quiz: u.risk ? [...u.risk.answers] : [], edit }); }
function openRiskResult() { const u = me(); if (!u.risk) return startQuiz(false); openScreen("riskResult", { interests: u.risk.interests || [] }, { quiz: [...u.risk.answers], quizIdx: 4, edit: false }); }
// 화면 이동 공통 (단계 버튼·뒤로가기·브라우저 뒤로가기)
function navTo(s) {
  const u = me();
  if (!u) return openScreen(["login", "signup"].includes(s) ? s : "landing");
  if (s === "finance1") return openFinance1(ui.edit);
  if (s === "finance2") return u.profile ? openFinance2() : openFinance1(false);
  if (s === "risk") return startQuiz(ui.edit);
  if (s === "riskResult") return openRiskResult();
  if (s === "goal") return u.risk ? openGoal() : resume();
  if (s === "preview") return draftBp(u) ? openScreen("preview") : resume();
  if (s === "card" && !ui.cardKey) return openScreen("blueprint");
  if (s === "checkinResult") return openScreen("checkinResult", {}, { optSel: null });
  if (["landing", "login", "signup"].includes(s)) return activeBp(u) ? openScreen("home") : resume();
  if (APP_SCREENS.includes(s)) return openScreen(s);
  resume();
}
function openGoal() {
  const g = me().goal;
  const fill = g && !g.none ? { goalType: g.type, goalName: g.name, goalAmount: g.amount, deadline: g.deadline } : { goalType: "wedding", deadline: addMonths(monthKey(), 36) };
  openScreen("goal", fill, { goalAlt: null });
}
function resume() {
  const u = me(); ui.edit = false;
  if (activeBp(u)) return openScreen("home");
  if (!u.profile) return openFinance1(false);
  if (!u.assets) return openFinance2();
  if (!u.risk) return startQuiz(false);
  if (!u.goal) return openGoal();
  return openScreen("preview");
}
async function hashPw(pw) {
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("moa:" + pw)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join(""); }
  catch (e) { let h = 0; for (const c of "moa:" + pw) h = (h * 31 + c.charCodeAt(0)) | 0; return "f" + h; }
}
function newUser(email, nickName, pwHash, consent, provider) {
  return { email, nick: nickName, pw: pwHash, provider, consent, createdAt: now().getTime(), profile: null, assets: null, risk: null, goal: null, blueprints: [], purchases: [], points: [], checkins: [], messages: [], events: [], surveys: {}, cardsRead: [], seen: {}, feedback: [] };
}
function startSession(email) {
  DB.session = { email, last: Date.now() };
  const u = me();
  if (u.consent.analytics && DB.anon.length) { u.events.push(...DB.anon); DB.anon = []; }
  save();
}
function riskPickerHtml() {
  const u = me(), cur = u.risk.typeIndex;
  return `<h3>투자 성향 바꾸기</h3><p class="small muted mt8">원하는 성향을 직접 골라요. 성향에 따라 장기 투자금 중 위험자산 상한이 정해지고, 설계도를 새 버전으로 다시 계산해요.</p>
  <div class="opts" style="gap:8px">${RULES.types.map((t, i) => `<button class="opt-btn ${ui.riskSel === i ? "on" : ""}" style="flex-direction:column;align-items:flex-start;padding:14px 16px" data-act="riskSel" data-v="${i}">
    <span class="between" style="width:100%"><span>${t.name}${i === cur ? ' <span class="pill" style="padding:2px 8px;font-size:11px">지금</span>' : ""}</span><span class="xs" style="font-weight:700">위험 ${t.risk}%${t.coin ? " · 코인 " + t.coin + "%" : ""}</span></span>
    <span class="xs mute" style="font-weight:500;margin-top:4px">${t.desc}</span></button>`).join("")}</div>
  ${ui.riskSel > cur ? `<div class="warnbox" style="font-size:12.5px">위험자산이 늘면 수익 기회도 커지지만, 손실이 날 때 폭도 커져요. 손실을 견딜 수 있는 만큼만 골라 주세요.</div>` : ""}
  <div class="xs mute mt12">급한 돈(비상금·3년 안 목표)은 어떤 성향이든 원금을 지켜요.</div>
  <button class="btn primary full mt16" data-act="setRisk" ${ui.riskSel === cur ? "disabled" : ""}>${RULES.types[ui.riskSel].name}으로 바꾸기</button><button class="btn ghost full mt8" data-act="close">취소</button>`;
}
function recomputeModal(what) {
  if (!activeBp()) { toast("저장했어요."); return openScreen("settings"); }
  modal(`<h3>설계도를 다시 계산할까요?</h3><p class="small muted mt8">${ija(what)} 바뀌었어요. 새 버전으로 계산하고 지금 설계도는 보관해 둬요.</p><button class="btn primary full mt20" data-act="doRecompute">다시 계산하기</button><button class="btn ghost full mt8" data-act="closeTo" data-v="settings">나중에</button>`);
}
function makeDemo() {
  const email = "jimin@demo.moaplan";
  const u = newUser(email, "지민", "demo", { t1: 1, t2: 1, t3: 1, analytics: true, notify: true }, "demo");
  DB.users[email] = u; startSession(email);
  u.profile = { income: 280, incomeType: "employee", fixed: 95, living: 70, debt: 0 };
  u.assets = { savings: 800, domStock: 0, ovsStock: 0, etf: 0, coin: 0, etc: 0 };
  const rr = classifyRisk([15, 10, 15, 15, 5]);
  u.risk = { answers: [15, 10, 15, 15, 5], score: rr.score, typeIndex: rr.typeIndex, interests: ["해외 주식", "ETF"] };
  u.goal = { type: "wedding", name: "결혼 자금", amount: 3000, deadline: addMonths(monthKey(), 36) };
  const bp = makeBp(u, {}, "engine", "draft"); activate(u, bp);
  u.purchases.push({ status: "completed", price: 1000, is_mock: true, at: now().getTime() });
  addPoints(RULES.points.purchase, "설계도 구매");
  log("demo_started"); save();
}

// ===== 액션 =====
const ACT = {
  goLanding() { if (me() && activeBp()) openScreen("home"); else openScreen(me() ? ui.screen : "landing", me() ? F : {}); },
  go(el) { const v = el.dataset.v; if (v === "finance1") return openFinance1(ui.edit); if (v === "goal") return openGoal(); if (v === "checkin") return openScreen("checkin"); if (v === "checkinResult") return openScreen("checkinResult", {}, { optSel: null }); openScreen(v); },
  tab(el) { const v = el.dataset.v; if (v === "blueprint") ui.tab = "plan"; openScreen(v); },
  setF(el) { collect(); F[el.dataset.k] = el.dataset.v; ui.goalAlt = null; render(); },
  feedback() { modal(`<h3>의견 보내기</h3><p class="small muted mt8">불편한 점이나 바라는 점을 자유롭게 적어 주세요. 팀이 24시간 안에 확인해요.</p><textarea id="fb" rows="5" style="width:100%;margin-top:14px;border:1.5px solid var(--line);border-radius:14px;padding:12px;outline:0" placeholder="예: 설계도 숫자가 왜 이렇게 나왔는지 더 알고 싶어요"></textarea><button class="btn primary full mt12" data-act="feedbackSend">보내기</button><button class="btn ghost full mt8" data-act="close">닫기</button>`); },
  feedbackSend() { const t = (document.getElementById("fb").value || "").trim(); if (!t) return toast("내용을 적어 주세요."); const u = me(); if (u) u.feedback.push({ t: now().getTime(), content: t, screen: ui.screen }); else (DB.anonFeedback = DB.anonFeedback || []).push({ t: Date.now(), content: t }); log("feedback_sent"); save(); closeModal(); toast("의견을 보냈어요. 고마워요!"); },
  close() { closeModal(); },
  closeTo(el) { closeModal(); openScreen(el.dataset.v); },
  modalBg() { if (ui.modalKind === "pay") { ui.modalKind = null; return ACT.payCancel(); } closeModal(); },

  // 랜딩
  fillDiag() { Object.assign(F, { income: 280, spend: 165, saved: 800 }); render(); ACT.diagnose(); },
  diagnose() {
    collect(); ui.err = {};
    if (!requirePos(["income"], false) | !requirePos(["spend", "saved"])) { ui.diag = null; return render(); }
    ui.diag = diagnose(F.income, F.spend, F.saved);
    ui.diag.in = { income: F.income, spend: F.spend, saved: F.saved };
    DB.lastDiag = { income: F.income, spend: F.spend, saved: F.saved }; save();
    log("free_diag_used", { S: ui.diag.S, spendFirst: ui.diag.spendFirst }); render();
  },
  startSignup() { openScreen("signup", {}, { kakao: false }); },
  demo() { makeDemo(); ui.tab = "plan"; openScreen("blueprint"); toast("데모 계정(지민)으로 설계도를 열었어요."); },

  // 인증
  allTerms(el) { collect(); TERMS.forEach(t => F[t[0]] = el.checked); render(); },
  kakao() { openScreen("signup", {}, { kakao: true }); },
  async signup() {
    collect(); ui.err = {};
    const k = ui.kakao;
    if (!F.nick || !String(F.nick).trim()) ui.err.nick = "닉네임을 입력해 주세요.";
    if (!k) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email || "")) ui.err.email = "이메일 형식을 확인해 주세요.";
      else if (DB.users[F.email.toLowerCase()]) ui.err.email = "이미 가입한 이메일이에요. 로그인해 주세요.";
      if (!F.pw || F.pw.length < 8) ui.err.pw = "비밀번호는 8자 이상이에요.";
    }
    if (!F.t1 || !F.t2 || !F.t3) ui.err.terms = "필수 약관 3개에 동의해야 가입할 수 있어요.";
    if (Object.keys(ui.err).length) return render();
    const email = k ? `kakao_${Math.random().toString(36).slice(2, 8)}@kakao.test` : F.email.toLowerCase();
    DB.users[email] = newUser(email, String(F.nick).trim(), k ? null : await hashPw(F.pw), { t1: 1, t2: 1, t3: 1, analytics: !!F.t4, notify: !!F.t5 }, k ? "kakao" : "email");
    startSession(email); log("signup", { provider: k ? "kakao" : "email" });
    openFinance1(false);
  },
  async login() {
    collect(); ui.err = {};
    const email = (F.email || "").toLowerCase();
    DB.locks = DB.locks || {};
    const lk = DB.locks[email] || { fails: 0, until: 0 };
    if (lk.until > Date.now()) { ui.lockUntil = lk.until; return render(); }
    const u = DB.users[email];
    if (!u || !u.pw || u.pw !== await hashPw(F.pw || "")) {
      lk.fails++; if (lk.fails >= 5) { lk.until = Date.now() + 10 * 60000; lk.fails = 0; ui.lockUntil = lk.until; }
      DB.locks[email] = lk; save();
      ui.err.login = "이메일 또는 비밀번호가 맞지 않습니다."; return render();
    }
    DB.locks[email] = { fails: 0, until: 0 };
    startSession(email); log("return_visit"); resume();
  },
  resetPw() { toast("테스트 기간에는 팀 메신저로 재설정을 도와드려요."); },
  logout() { DB.session = null; save(); closeModal(); for (const k in F) delete F[k]; ui.diag = null; openScreen("landing"); toast("로그아웃했어요."); },

  // 재무 정보
  guessSpend() { collect(); if (!(F.income > 0)) { ui.err = { income: "세후 월 소득을 먼저 넣어 주세요." }; return render(); } F.fixed = Math.round(F.income * 0.35); F.living = Math.round(F.income * 0.25); F.debt = F.debt === "" || F.debt == null ? 0 : F.debt; render(); },
  fillFin1() { Object.assign(F, { income: 280, incomeType: "employee", fixed: 95, living: 70, debt: 0 }); ui.err = {}; render(); },
  fin1Next() {
    collect(); ui.err = {};
    if (F.debt === "" || F.debt == null) F.debt = 0;
    const ok = requirePos(["income"], false) & requirePos(["fixed", "living", "debt"]);
    if (!ok) return render();
    if (F.fixed + F.living + F.debt > F.income && !ui.confirm.fin1) { ui.confirm.fin1 = `지출과 대출 상환(${F.fixed + F.living + F.debt}만 원)이 소득(${F.income}만 원)보다 커요. 다시 확인해 주세요.`; return render(); }
    me().profile = { income: F.income, incomeType: F.incomeType || "employee", fixed: F.fixed, living: F.living, debt: F.debt }; save();
    openFinance2();
  },
  toggleAsset(el) { collect(); const k = el.dataset.v; F.sel = F.sel || []; F.sel = F.sel.includes(k) ? F.sel.filter(x => x !== k) : [...F.sel, k]; render(); },
  fin2Next() {
    collect(); ui.err = {};
    const keys = (F.sel || []).map(k => "a_" + k);
    if (!requirePos(keys)) return render();
    me().assets = assetsFromForm(); log("profile_done", { total: Object.values(me().assets).reduce((s, v) => s + v, 0) }); save();
    if (ui.edit) return recomputeModal("재무 정보");
    if (me().risk) return openRiskResult();
    startQuiz(false);
  },

  // 성향
  quizAns(el) { ui.quiz[ui.quizIdx] = Number(el.dataset.v); if (ui.quizIdx < 4) { ui.quizIdx++; render(); } else { ui.screen = "riskResult"; render(); window.scrollTo(0, 0); try { location.hash = "m-riskResult"; } catch (e) { } } },
  nav(el) { navTo(el.dataset.v); },
  quizEdit() { ui.quizIdx = 4; ui.screen = "risk"; render(); window.scrollTo(0, 0); },
  quizBack() { if (ui.quizIdx > 0) ui.quizIdx--; render(); },
  toggleInterest(el) { const v = el.dataset.v; F.interests = F.interests || []; F.interests = F.interests.includes(v) ? F.interests.filter(x => x !== v) : [...F.interests, v]; render(); },
  riskDone() {
    const r = classifyRisk(ui.quiz), u = me(), prev = u.risk && u.risk.typeIndex;
    u.risk = { answers: [...ui.quiz], score: r.score, typeIndex: r.typeIndex, interests: F.interests || [] };
    log("risk_done", { type: r.type.name, score: r.score }); save();
    if (ui.edit) { if (prev === r.typeIndex) { toast(`다시 진단해도 ${r.type.name}이에요.`); return openScreen("settings"); } return recomputeModal("투자 성향"); }
    openGoal();
  },
  retest() { ACT.pickRisk({ dataset: {} }); },
  pickRisk(el) {
    const u = me(); if (!u.risk) return startQuiz(false);
    ui.riskCtx = el.dataset.v != null && el.dataset.v !== "" ? Number(el.dataset.v) : null;
    ui.riskSel = u.risk.typeIndex;
    modal(riskPickerHtml());
  },
  riskSel(el) { ui.riskSel = Number(el.dataset.v); modal(riskPickerHtml()); },
  setRisk() {
    const u = me(), idx = ui.riskSel, from = u.risk.typeIndex, t = RULES.types[idx];
    if (idx === from) { closeModal(); return toast(`지금과 같은 ${t.name}이에요.`); }
    u.risk = Object.assign({}, u.risk, { typeIndex: idx, chosen: true, chosenAt: now().getTime() });
    log("risk_changed", { from: RULES.types[from].name, to: t.name, ctx: ui.riskCtx != null ? "ai" : "settings" });
    const nb = activeBp(u) ? recompute(u, "risk") : null;
    save(); closeModal();
    const mi = ui.riskCtx; ui.riskCtx = null;
    if (nb && nb.result.status !== "ok") { toast("성향은 바꿨지만 설계도를 다시 계산할 수 없어요. 재무 정보를 확인해 주세요."); return render(); }
    const head = `투자 성향을 ${t.name}(위험자산 상한 ${t.risk}%${t.coin ? ", 코인 위험자산의 " + t.coin + "%까지" : ", 코인 제외"})으로 바꿨어요.` + (nb ? ` 설계도를 v${nb.version}로 새로 계산했어요 (안전 ${nb.result.safe} · 위험 ${nb.result.risky}).` : "");
    if (mi != null && u.messages && u.messages[mi] && u.messages[mi].proposal) {
      const req = u.messages[mi].proposal.req, bp = activeBp(u);
      const v = validateProposal(inputFor(u, bp.result.opts), bp.result, req);
      u.messages.push({ role: "ai", src: "rule", text: head + " " + (v.allowed ? "아까 요청하신 변경도 다시 계산했어요. 아래 변경안을 보고 '적용하기'를 누르면 바뀌어요." : v.reason), proposal: mkProposal(req, v, bp.result), at: now().getTime() });
      save(); return openScreen("ai");
    }
    toast(head); render();
  },

  editFinance() { openFinance1(true); },
  editGoal() { ui.edit = true; openGoal(); },

  // 목표
  dlQuick(el) { collect(); F.deadline = addMonths(monthKey(), Number(el.dataset.v) * 12); delete F.dlYear; delete F.dlMonth; ui.goalAlt = null; render(); },
  goalAlt(el) { const a = ui.goalAlt; if (el.dataset.v === "extend") F.deadline = addMonths(monthKey(), a.extendMonths); else F.goalAmount = a.reduceAmount; delete F.dlYear; delete F.dlMonth; ui.goalAlt = null; render(); toast("값을 바꿨어요. 설계도 보기를 눌러 주세요."); },
  goalNext() {
    collect(); ui.err = {};
    const gt = F.goalType || "wedding";
    if (!requirePos(["goalAmount"], false)) return render();
    if (!F.deadline || monthsBetween(monthKey(), F.deadline) <= 0) { ui.err.deadline = "기한은 다음 달 이후로 정해 주세요."; return render(); }
    if (gt === "custom" && !(F.goalName || "").trim()) { ui.err.goalName = "목표 이름을 적어 주세요."; return render(); }
    const name = gt === "wedding" ? "결혼 자금" : gt === "house" ? "전세·내 집" : String(F.goalName).trim();
    const u = me(), old = u.goal;
    u.goal = { type: gt, name, amount: F.goalAmount, deadline: F.deadline };
    finishGoal(u, old);
  },
  goalNone() { const u = me(), old = u.goal; u.goal = { none: true }; finishGoal(u, old); },

  // 미리보기·결제
  buy() { const u = me(); u.purchases.push({ status: "clicked", price: RULES.price, is_mock: true, at: now().getTime() }); log("purchase_clicked"); save(); ui.modalKind = "pay"; modal(payModal()); },
  payConfirm() {
    const u = me(), d = draftBp(u);
    const p = u.purchases[u.purchases.length - 1]; p.status = "completed"; p.at = now().getTime();
    addPoints(RULES.points.purchase, "설계도 구매"); activate(u, d); save();
    log("purchase_completed", { mock: true }); ui.modalKind = null; closeModal(); ui.tab = "plan"; openScreen("blueprint");
    toast(`설계도가 열렸어요. AI 질문 ${RULES.points.purchase}포인트를 드렸어요.`);
  },
  payCancel() { ui.modalKind = null; modal(cancelModal("preview")); },
  buyLater() { modal(cancelModal("home")); },
  cancelReason(el) {
    const u = me(); const p = [...u.purchases].reverse().find(x => x.status === "clicked");
    if (p) { p.status = "cancelled"; p.cancel_reason = el.dataset.v; } else u.purchases.push({ status: "cancelled", cancel_reason: el.dataset.v, at: now().getTime(), price: RULES.price, is_mock: true });
    log("purchase_cancelled", { reason: el.dataset.v }); save(); closeModal();
    if (el.dataset.next === "home") openScreen("home"); else { render(); toast("입력한 정보는 그대로 남아 있어요. 언제든 다시 받을 수 있어요."); }
  },
  resume() { resume(); },

  // 설계도
  bpTab(el) { ui.tab = el.dataset.v; render(); },
  checkOrder(el) { const bp = activeBp(); bp.checks[el.dataset.v] = !bp.checks[el.dataset.v]; save(); render(); },
  openCard(el) { const k = el.dataset.v; const u = me(); u.cardsRead = u.cardsRead || []; if (!u.cardsRead.includes(k)) u.cardsRead.push(k); log("card_viewed", { card: k }); save(); openScreen("card", {}, { cardKey: k }); },
  cardBack() { ui.tab = "study"; openScreen("blueprint"); },
  askAbout(el) { const c = CARDS[el.dataset.v]; openScreen("ai", { ask: `${c.title}에 대해 더 알려 주세요. 내 설계도에서 왜 이 비중인가요?` }); },
  surveyAns(el) { const u = me(), bp = activeBp(); const s = u.surveys["v" + bp.version] = u.surveys["v" + bp.version] || { a: {} }; s.a[el.dataset.k] = Number(el.dataset.v); save(); render(); },
  surveySubmit() { const u = me(), bp = activeBp(); const s = u.surveys["v" + bp.version]; s.done = true; log("survey_submitted", s.a); save(); render(); toast("고마워요! 서비스를 고치는 데 쓸게요."); },
  surveySkip() { const u = me(), bp = activeBp(); u.surveys["v" + bp.version] = Object.assign(u.surveys["v" + bp.version] || { a: {} }, { skip: true }); save(); render(); },

  // 미래 자산
  period(el) { ui.period = Number(el.dataset.v); render(); },
  applySlider() {
    const u = me(), bp = activeBp(u), r = bp.result;
    const v = validateProposal(inputFor(u, r.opts), r, { change_type: "long_term_amount", target: "장기", value: ui.slider });
    u.messages = u.messages || [];
    u.messages.push({ role: "user", text: `장기 투자를 월 ${ui.slider}만 원으로 바꾸고 싶어요 (미래 자산 화면)`, at: now().getTime() });
    u.messages.push({ role: "ai", src: "rule", text: v.allowed ? `장기 투자 월 ${ui.slider}만 원으로 다시 계산했어요. ${v.reason}. 아래 변경안을 보고 '적용하기'를 누르면 설계도가 바뀌어요.` : v.reason, proposal: mkProposal({ change_type: "long_term_amount", target: "장기", value: ui.slider }, v, r), at: now().getTime() });
    save(); openScreen("ai");
  },

  // 홈·체크인
  askDrift() { const d = dash(me()); openScreen("ai", { ask: `위험자산 비중이 설계보다 ${Math.abs(d.drift)}%p ${d.drift > 0 ? "많아요" : "적어요"}. 어떻게 맞출까요?` }); },
  checkinSave() {
    collect(); ui.err = {};
    const u = me(), bp = activeBp(u), bs = buckets(bp.result);
    const keys = bs.map(b => "c_" + b.key);
    if (!requirePos(keys)) return render();
    if (F.valuation !== "" && F.valuation != null && (isNaN(F.valuation) || F.valuation < 0)) { ui.err.valuation = "0 이상으로 입력하거나 비워 두세요."; return render(); }
    const total = keys.reduce((s, k) => s + F[k], 0);
    if (total > bp.result.S * 3 && !ui.confirm.checkin) { ui.confirm.checkin = `이번 달 합계 ${total}만 원이 여유자금(${bp.result.S}만 원)의 3배를 넘어요. 다시 확인해 주세요.`; return render(); }
    const values = {}; bs.forEach(b => values[b.key] = F["c_" + b.key]);
    const month = monthKey();
    const ex = u.checkins.find(c => c.month === month);
    const rec = { month, values, plan: planForMonth(u, bp).plan, valuation: F.valuation === "" ? "" : Number(F.valuation), big: F.big || "", note: F.note || "", at: now().getTime(), bp: bp.version };
    if (ex) Object.assign(ex, rec); else { u.checkins.push(rec); addPoints(RULES.points.checkin, "체크인"); }
    log("checkin_done", { month, total }); save();
    openScreen("checkinResult", {}, { optSel: null });
  },
  optSel(el) { ui.optSel = Number(el.dataset.v); render(); },
  applyOpt() {
    const u = me(), bp = activeBp(u), ch = checkinThisMonth(u), r = bp.result;
    const st = { monthsLeft: u.goal && !u.goal.none ? monthsBetween(ch.month, u.goal.deadline) - 1 : 0, existing: r.A, depositedAfter: goalDeposited(u) };
    const plan = ch.plan || {};
    const pseudo = Object.assign({}, r, { goal: r.goal ? Object.assign({}, r.goal, { monthly: plan.goal ?? r.goal.monthly }) : null, safeDeposit: plan.safe ?? (r.safeDeposit != null ? r.safeDeposit : r.safe), bond: plan.bond ?? (r.bond || 0), overseas: plan.overseas ?? r.overseas, domestic: plan.domestic ?? r.domestic, stock: plan.stock ?? r.stock, coin: plan.coin ?? r.coin, emergMonthly: plan.emergency ?? r.emergMonthly });
    const o = adjustAfterCheckin(pseudo, ch.values, st).options[ui.optSel];
    if (!o) return;
    if (o.apply.goalMonthly) { const nb = recompute(u, "checkin", Object.assign({}, r.opts, { goalMonthly: o.apply.goalMonthly })); toast(nb.result.status === "ok" ? `설계도 v${nb.version}: ${r.goal.name} 월 ${nb.result.goal.monthly}만 원` : "조정안을 반영할 수 없어요."); }
    else if (o.apply.nextMonth) { u.nextMonth = Object.assign({ month: addMonths(ch.month, 1) }, o.apply.nextMonth); toast(`${mLabel(addMonths(ch.month, 1))} 체크인에 반영할게요.`); }
    else toast("이번 달은 그대로 둘게요.");
    u.appliedOpt = ch.month; log("checkin_adjusted", { option: o.id }); save(); render();
  },
  askCheckin() { const ch = checkinThisMonth(me()); openScreen("ai", { ask: ch && ch.big && ch.big !== "없었어요" ? `이번 달 ${ch.big}로 계획보다 적게 넣었어요. 어떻게 하면 좋을까요?` : "이번 달 체크인 결과를 보고 다음 달에 뭘 하면 좋을까요?" }); },

  // AI
  suggest(el) { askAI(el.dataset.v); },
  applyProp(el) {
    const u = me(), m = u.messages[Number(el.dataset.v)], p = m.proposal, bp = activeBp(u);
    if (points() < RULES.points.apply) { u.messages.push({ role: "notice", text: `조정 적용에는 ${RULES.points.apply}포인트가 필요해요. 체크인을 하면 ${RULES.points.checkin}포인트를 받아요.` }); log("points_empty"); save(); return render(); }
    const v = validateProposal(inputFor(u, bp.result.opts), bp.result, p.req); // 적용 시 재검증
    if (!v.allowed) { toast(v.reason); return; }
    const nb = recompute(u, "adjust", v.after.opts);
    addPoints(-RULES.points.apply, "조정 적용"); p.applied = true; p.version = nb.version;
    log("proposal_applied", { req: p.req, version: nb.version }); save(); render(); toast(`설계도 v${nb.version}을 저장했어요.`);
  },
  dismissProp(el) { const m = me().messages[Number(el.dataset.v)]; m.proposal.dismissed = true; save(); render(); },
  flag(el) { const m = me().messages[Number(el.dataset.v)]; m.flagged = true; log("ai_flagged", { text: m.text.slice(0, 60) }); save(); render(); toast("신고했어요. 팀이 확인할게요."); },
  charge() { log("points_empty_charge_clicked"); toast("충전은 준비 중이에요. 테스트 기간에는 체크인으로 포인트를 받아요."); },

  // 설정
  toggleConsent() { const u = me(); u.consent.analytics = !u.consent.analytics; save(); render(); toast(u.consent.analytics ? "사용 기록 수집에 동의했어요." : "이제 사용 기록을 남기지 않아요."); },
  doRecompute() {
    closeModal(); const u = me();
    const nb = recompute(u, "recompute");
    if (nb.result.status === "ok") { ui.tab = "plan"; openScreen("blueprint"); toast(`설계도 v${nb.version}을 만들었어요. 이전 버전은 보관했어요.`); }
    else if (nb.result.status === "spend_first") { openScreen("settings"); toast("생활비가 소득의 80%를 넘어 지출 진단이 먼저예요. 설계도는 그대로 둘게요."); }
    else { openScreen("settings"); toast("목표를 기한 안에 채우기 어려워요. 목표를 바꿔 주세요."); }
  },
  deleteAsk() { modal(`<h3>정말 삭제할까요?</h3><p class="small muted mt8">계정, 재무 정보, 설계도, 체크인, 질문 기록이 모두 지워지고 되돌릴 수 없어요. 사용 기록은 이름 없이 익명으로만 남아요.</p><button class="btn full mt20" style="background:var(--warn);color:#fff" data-act="deleteDo">모두 삭제</button><button class="btn ghost full mt8" data-act="close">취소</button>`); },
  deleteDo() {
    const u = me(); DB.anon.push(...u.events.map(e => Object.assign({}, e, { props: {} })));
    delete DB.users[u.email]; DB.session = null; save(); closeModal(); openScreen("landing"); toast("모든 데이터를 삭제했어요.");
  },
  timeTravel(el) { const v = Number(el.dataset.v); DB.dayOffset = v ? DB.dayOffset + v : 0; save(); render(); toast(`앱 안의 오늘: ${dateStr(now().getTime())}`); },
  async copyCsv() { try { await navigator.clipboard.writeText(eventsCsv(me())); toast("CSV를 복사했어요."); } catch (e) { toast("복사가 막혀 있어요. 표를 직접 선택해 복사해 주세요."); } }
};
function finishGoal(u, old) {
  const d = makeBp(u, activeBp(u) ? activeBp(u).result.opts : {}, activeBp(u) ? "recompute" : "engine", "draft");
  if (d.result.status === "goal_infeasible") { u.goal = old; ui.goalAlt = d.result.alternatives; ui.goalS = d.result.S; save(); return render(); }
  log("goal_set", { none: !!u.goal.none });
  if (ui.edit && activeBp(u)) {
    if (d.result.status !== "ok") { toast("지출 진단이 먼저 필요해요."); return openScreen("settings"); }
    activate(u, d); save(); ui.tab = "plan"; ui.edit = false; openScreen("blueprint"); return toast(`목표를 바꿔 설계도 v${d.version}을 만들었어요.`);
  }
  u.blueprints = u.blueprints.filter(b => b.status !== "draft"); u.blueprints.push(d); save();
  log("preview_viewed"); openScreen("preview");
}

// ===== 이벤트 바인딩 =====
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  if (el.dataset.act === "modalBg" && e.target !== el) return;
  if (el.tagName === "BUTTON" || el.dataset.act) { if (el.type !== "checkbox") e.preventDefault(); }
  const fn = ACT[el.dataset.act]; if (fn) fn(el);
});
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.dataset.form === "ask") { const v = document.getElementById("ask").value; askAI(v); }
});
document.addEventListener("input", e => {
  const el = e.target;
  // 값을 고치면 그 칸의 오류 문구를 바로 지운다
  const fk = el.dataset.f;
  if (fk && ui.err[fk] && String(el.value).trim() !== "") {
    delete ui.err[fk];
    const box = el.closest(".field"), er = box && box.querySelector(":scope > .err");
    if (er) er.remove();
  }
  // 랜딩: 입력이 바뀌면 이전 결과는 숨기고 다시 계산하도록 안내
  if (ui.screen === "landing" && ["income", "spend", "saved"].includes(fk) && ui.diag) {
    ui.diag = null;
    const res = document.getElementById("diag-res");
    if (res) res.innerHTML = `<div class="xs mute mt16">값이 바뀌었어요. 계산하기를 눌러 다시 확인해 주세요.</div>`;
  }
  if (el.dataset.live === "slider") {
    ui.slider = Number(el.value);
    const bp = activeBp();
    document.getElementById("sl-val").textContent = ui.slider + "만 원";
    document.getElementById("future-main").innerHTML = futureMain(me(), bp);
    document.getElementById("sl-warn").innerHTML = sliderWarn(bp.result);
    document.getElementById("sl-apply").disabled = ui.slider === bp.result.L;
  } else if (el.dataset.live) {
    collect();
    if (ui.screen === "finance2") document.getElementById("asset-sum").innerHTML = assetSumHtml();
  }
});
document.addEventListener("change", e => { if (e.target.dataset.dl) { collect(); ui.goalAlt = null; render(); } });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.id !== "ask") { const btn = { login: "login", signup: "signup", landing: "diagnose" }[ui.screen]; if (btn) { e.preventDefault(); ACT[btn](); } } });

// 세션 (ONRQ-9): 30분 미사용 시 로그아웃, 입력값은 저장돼 있음
let lastSaveTouch = 0;
["click", "keydown", "touchstart"].forEach(t => document.addEventListener(t, () => { if (DB.session) { DB.session.last = Date.now(); if (Date.now() - lastSaveTouch > 20000) { lastSaveTouch = Date.now(); save(); } } }, { passive: true }));
setInterval(() => { if (DB.session && Date.now() - DB.session.last > 30 * 60000) { DB.session = null; save(); openScreen("landing"); toast("30분 동안 사용하지 않아 로그아웃했어요. 입력하던 내용은 저장돼 있어요."); } }, 30000);

// 시작
(function init() {
  log("visit");
  if (DB.session && DB.session.last && Date.now() - DB.session.last > 30 * 60000) { DB.session = null; save(); }
  if (me()) { log("return_visit"); resume(); } else render();
  getSample().then(s => { ui.aiMode = s ? "claude" : "rule"; const el = document.getElementById("ai-mode"); if (el) el.textContent = s ? "Claude 연결됨 · 조정은 규칙 엔진 도구로" : "규칙 기반 코치 (Claude 미연결)"; });
})();
