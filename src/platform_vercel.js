// ===== 외부 배포판 플랫폼 계층 (Vercel + Supabase) =====
// 위의 앱 코드는 그대로 두고, 저장소·로그인·사용 기록·AI 호출만 이 파일에서 바꿔 끼운다.
const CFG = { ready: false, ai: false, kakao: false, model: null };
let sb = null, sbHasSession = false;
const PENDING_KEY = "moaplan-pending-signup";

async function loadConfig() {
  try {
    const r = await fetch("/api/config", { cache: "no-store" });
    if (r.ok) Object.assign(CFG, await r.json());
  } catch (e) { }
  try {
    if (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase) {
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    }
  } catch (e) { sb = null; }
  CFG.ready = true;
}
const cfgPromise = loadConfig();
async function authHeader() {
  if (!sb || !DB.session || DB.session.demo) return {};
  try { const { data } = await sb.auth.getSession(); return data.session ? { Authorization: "Bearer " + data.session.access_token } : {}; } catch (e) { return {}; }
}

// ----- AI: 서버(/api/chat)를 거쳐 OpenAI 호환 게이트웨이 호출. 앱의 sample(...) 호출 모양 그대로 -----
function makeServerSample() {
  return async (input, opts = {}) => {
    const messages = typeof input === "string" ? [{ role: "user", content: input }] : input.map(m => ({ role: m.role, content: m.content }));
    const toolDefs = opts.tools || [];
    const tools = toolDefs.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema || { type: "object", properties: {} } } }));
    for (let round = 0; round < 4; round++) {
      const res = await fetch("/api/chat", {
        method: "POST", signal: opts.signal,
        headers: Object.assign({ "Content-Type": "application/json" }, await authHeader()),
        body: JSON.stringify({ messages, tools: tools.length ? tools : undefined })
      });
      if (!res.ok) { const e = new Error("ai_" + res.status); e.code = res.status === 429 ? "rate_limited" : "error"; throw e; }
      const j = await res.json();
      const msg = j && j.choices && j.choices[0] && j.choices[0].message;
      if (!msg) throw new Error("empty");
      if (msg.tool_calls && msg.tool_calls.length) {
        messages.push({ role: "assistant", content: msg.content || "", tool_calls: msg.tool_calls });
        for (const tc of msg.tool_calls) {
          const tool = toolDefs.find(t => t.name === (tc.function && tc.function.name));
          let out;
          try { out = tool ? await tool.execute(JSON.parse((tc.function && tc.function.arguments) || "{}")) : { error: "unknown_tool" }; }
          catch (e) { out = { error: String(e && e.message || e) }; }
          messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(out) });
        }
        continue;
      }
      const content = Array.isArray(msg.content) ? msg.content.map(c => c.text || "").join("") : (msg.content || "");
      return { text: content, truncated: false };
    }
    throw new Error("too_many_tool_rounds");
  };
}
function getSample() {
  if (!samplePromise) samplePromise = cfgPromise.then(() => CFG.ai ? makeServerSample() : null);
  return samplePromise;
}

// ----- 저장소: 브라우저 캐시 + Supabase user_state -----
let pushTimer = null;
function localSave() { try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch (e) { memoryOnly = true; } }
function remoteOn() { return !!(sb && DB.session && DB.session.uid && !DB.session.demo); }
function save() {
  localSave();
  if (!remoteOn()) return;
  clearTimeout(pushTimer); pushTimer = setTimeout(pushState, 700);
}
async function pushState() {
  const u = me(); if (!u || !remoteOn()) return;
  const data = Object.assign({}, u, { pw: null, events: (u.events || []).slice(-300) });
  const { error } = await sb.from("user_state").upsert({ user_id: DB.session.uid, email: u.email, nick: u.nick, data, updated_at: new Date().toISOString() });
  if (error) { console.warn("save failed", error); toast("저장에 실패했어요. 인터넷 연결을 확인해 주세요."); }
}
window.addEventListener("beforeunload", () => { if (pushTimer) { clearTimeout(pushTimer); pushState(); } });

// ----- 사용 기록: 브라우저 + Supabase events -----
let evQueue = [], evTimer = null;
function log(name, props = {}) {
  const ev = { t: now().getTime(), name, props, anon: anonId };
  const u = me();
  if (u) { if (!(u.consent && u.consent.analytics)) return; u.events.push(ev); }
  else { DB.anon.push(ev); if (DB.anon.length > 200) DB.anon.shift(); }
  localSave();
  if (sb && !(DB.session && DB.session.demo)) {
    evQueue.push({ user_id: (DB.session && DB.session.uid) || null, anon_id: anonId, name, props, client_time: new Date(ev.t).toISOString() });
    clearTimeout(evTimer); evTimer = setTimeout(flushEvents, 1200);
  }
}
async function flushEvents() {
  if (!sb || !evQueue.length) return;
  const batch = evQueue.splice(0, evQueue.length);
  const { error } = await sb.from("events").insert(batch);
  if (error) console.warn("events failed", error);
}

// ----- 로그인 · 가입 -----
async function afterAuth(user, pending) {
  const email = (user.email || `kakao_${user.id.slice(0, 8)}@kakao`).toLowerCase();
  let u = null;
  try { const { data } = await sb.from("user_state").select("data").eq("user_id", user.id).maybeSingle(); u = data && data.data; } catch (e) { }
  const meta = user.user_metadata || {};
  if (!u || !u.email) {
    const p = pending || {};
    u = newUser(email, p.nick || meta.nick || meta.name || meta.nickname || "회원", null,
      p.consent || { t1: 1, t2: 1, t3: 1, analytics: true, notify: false }, (user.app_metadata && user.app_metadata.provider) || "email");
  }
  u.email = email;
  ["blueprints", "purchases", "points", "checkins", "messages", "events", "feedback", "cardsRead"].forEach(k => { if (!Array.isArray(u[k])) u[k] = []; });
  u.surveys = u.surveys || {}; u.seen = u.seen || {};
  DB.users = {}; DB.users[email] = u;
  DB.session = { email, last: Date.now(), uid: user.id };
  if (u.consent && u.consent.analytics && DB.anon.length) { u.events.push(...DB.anon); DB.anon = []; }
  localSave(); await pushState();
  return u;
}
function needSb() {
  if (sb) return true;
  ui.err.email = ui.err.login = "서버(Supabase)가 아직 연결되지 않았어요. 관리자에게 알려 주세요. 지금은 데모로 둘러볼 수 있어요.";
  render(); return false;
}
ACT.signup = async function () {
  collect(); ui.err = {};
  const k = ui.kakao;
  if (!F.nick || !String(F.nick).trim()) ui.err.nick = "닉네임을 입력해 주세요.";
  if (!k) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email || "")) ui.err.email = "이메일 형식을 확인해 주세요.";
    if (!F.pw || F.pw.length < 8) ui.err.pw = "비밀번호는 8자 이상이에요.";
  }
  if (!F.t1 || !F.t2 || !F.t3) ui.err.terms = "필수 약관 3개에 동의해야 가입할 수 있어요.";
  if (Object.keys(ui.err).length) return render();
  if (!needSb()) return;
  const consent = { t1: 1, t2: 1, t3: 1, analytics: !!F.t4, notify: !!F.t5 };
  const nickName = String(F.nick).trim();
  if (k) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ nick: nickName, consent })); } catch (e) { }
    const { error } = await sb.auth.signInWithOAuth({ provider: "kakao", options: { redirectTo: location.origin + location.pathname } });
    if (error) { ui.err.terms = "카카오 로그인을 시작하지 못했어요: " + error.message; render(); }
    return;
  }
  const email = F.email.toLowerCase();
  toast("가입하는 중…");
  const { data, error } = await sb.auth.signUp({ email, password: F.pw, options: { data: { nick: nickName } } });
  if (error) { ui.err.email = /registered|exists/i.test(error.message) ? "이미 가입한 이메일이에요. 로그인해 주세요." : "가입하지 못했어요: " + error.message; return render(); }
  if (!data.session) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ nick: nickName, consent })); } catch (e) { }
    openScreen("login", { email }); toast("메일함에서 인증 링크를 누른 뒤 로그인해 주세요.");
    return;
  }
  await afterAuth(data.user, { nick: nickName, consent });
  log("signup", { provider: "email" });
  openFinance1(false);
};
ACT.login = async function () {
  collect(); ui.err = {};
  const email = (F.email || "").toLowerCase();
  DB.locks = DB.locks || {};
  const lk = DB.locks[email] || { fails: 0, until: 0 };
  if (lk.until > Date.now()) { ui.lockUntil = lk.until; return render(); }
  if (!needSb()) return;
  const { data, error } = await sb.auth.signInWithPassword({ email, password: F.pw || "" });
  if (error) {
    lk.fails++; if (lk.fails >= 5) { lk.until = Date.now() + 10 * 60000; lk.fails = 0; ui.lockUntil = lk.until; }
    DB.locks[email] = lk; localSave();
    ui.err.login = /confirm/i.test(error.message) ? "이메일 인증을 아직 안 했어요. 메일함을 확인해 주세요." : "이메일 또는 비밀번호가 맞지 않습니다.";
    return render();
  }
  DB.locks[email] = { fails: 0, until: 0 };
  let pending = null; try { pending = JSON.parse(localStorage.getItem(PENDING_KEY) || "null"); localStorage.removeItem(PENDING_KEY); } catch (e) { }
  await afterAuth(data.user, pending);
  log("return_visit"); resume();
};
ACT.kakao = function () {
  if (!CFG.kakao) return toast("카카오 로그인은 준비 중이에요. 이메일로 가입해 주세요.");
  openScreen("signup", {}, { kakao: true });
};
ACT.resetPw = async function () {
  collect();
  if (!sb || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email || "")) return toast("이메일을 먼저 입력해 주세요.");
  const { error } = await sb.auth.resetPasswordForEmail(F.email.toLowerCase(), { redirectTo: location.origin });
  toast(error ? "메일을 보내지 못했어요: " + error.message : "비밀번호 재설정 메일을 보냈어요.");
};
async function signOutAll() {
  clearTimeout(pushTimer); if (remoteOn()) await pushState(); await flushEvents();
  if (sb) { try { await sb.auth.signOut(); } catch (e) { } }
  DB.users = {}; DB.session = null; localSave();
}
ACT.logout = async function () {
  await signOutAll(); closeModal(); for (const k in F) delete F[k]; ui.diag = null;
  openScreen("landing"); toast("로그아웃했어요.");
};
ACT.demo = function () {
  makeDemo(); DB.session.demo = true; localSave();
  ui.tab = "plan"; openScreen("blueprint"); toast("데모 계정(지민)으로 설계도를 열었어요. 데모는 이 브라우저에만 저장돼요.");
};
ACT.deleteDo = async function () {
  closeModal();
  if (DB.session && DB.session.demo) { const u = me(); delete DB.users[u.email]; DB.session = null; localSave(); openScreen("landing"); return toast("데모 데이터를 삭제했어요."); }
  try {
    const r = await fetch("/api/delete-account", { method: "POST", headers: await authHeader() });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    DB.anon = []; await signOutAll(); openScreen("landing"); toast("모든 데이터를 삭제했어요.");
  } catch (e) { toast("삭제하지 못했어요: " + (e.message || e)); }
};
const _feedbackSend = ACT.feedbackSend;
ACT.feedbackSend = function () {
  const el = document.getElementById("fb"); const t = el ? el.value.trim() : "";
  if (t && sb && !(DB.session && DB.session.demo)) sb.from("feedback").insert({ user_id: (DB.session && DB.session.uid) || null, anon_id: anonId, content: t.slice(0, 2000), screen: ui.screen }).then(({ error }) => { if (error) console.warn(error); });
  _feedbackSend();
};

// 30분 미사용으로 앱이 세션을 지웠으면 Supabase 세션도 끊는다
setInterval(() => { if (!DB.session && sbHasSession && sb) { sbHasSession = false; sb.auth.signOut(); } }, 15000);

// ----- 시작 -----
(async function initVercel() {
  await cfgPromise;
  log("visit");
  let restored = false;
  if (sb) {
    sb.auth.onAuthStateChange((ev, session) => { sbHasSession = !!session; });
    try {
      const { data } = await sb.auth.getSession();
      if (data.session) {
        const idle = DB.session && DB.session.last && Date.now() - DB.session.last > 30 * 60000;
        if (idle) { await sb.auth.signOut(); DB.session = null; }
        else {
          let pending = null; try { pending = JSON.parse(localStorage.getItem(PENDING_KEY) || "null"); localStorage.removeItem(PENDING_KEY); } catch (e) { }
          await afterAuth(data.session.user, pending); restored = true;
          if (pending) log("signup", { provider: (data.session.user.app_metadata || {}).provider || "email" });
        }
      }
    } catch (e) { }
  }
  if (!restored && DB.session && !DB.session.demo) DB.session = null;
  if (DB.session && DB.session.demo && Date.now() - DB.session.last > 30 * 60000) DB.session = null;
  if (location.hash && /access_token|error=/.test(location.hash)) { try { history.replaceState(null, "", location.pathname); } catch (e) { } }
  if (me()) { log("return_visit"); resume(); } else openScreen("landing");
  getSample().then(s => { ui.aiMode = s ? "claude" : "rule"; const el = document.getElementById("ai-mode"); if (el) el.textContent = s ? `AI 연결됨 (${CFG.model}) · 조정은 규칙 엔진 도구로` : "규칙 기반 코치 (AI 미연결)"; });
})();
