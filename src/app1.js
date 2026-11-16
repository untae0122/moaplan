// ===== 저장소 (프로토타입: 브라우저 저장. 실제 서비스는 Supabase · SSAD 7.1) =====
const LS_KEY = "moaplan-proto-v1";
let DB = { users: {}, session: null, anon: [], dayOffset: 0, lastDiag: null };
let memoryOnly = false;
try { const raw = localStorage.getItem(LS_KEY); if (raw) DB = Object.assign(DB, JSON.parse(raw)); } catch (e) { memoryOnly = true; }
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch (e) { memoryOnly = true; } }

const ui = { screen: "landing", form: {}, err: {}, tab: "plan", modal: null, period: 120, slider: null, chatBusy: false, explaining: {}, quizIdx: 0, quiz: [], confirm: {} };
const F = ui.form;

// ===== 날짜 (테스트 도구로 시간 이동 가능) =====
function now() { return new Date(Date.now() + DB.dayOffset * 86400000); }
function monthKey(d = now()) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function addMonths(key, n) { let [y, m] = key.split("-").map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return y + "-" + String(m).padStart(2, "0"); }
function monthsBetween(a, b) { const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1); }
function monthLabel(key) { const [y, m] = key.split("-").map(Number); return `${y}년 ${m}월`; }
function mLabel(key) { return Number(key.split("-")[1]) + "월"; }
function daysSince(ts) { return Math.floor((now().getTime() - ts) / 86400000); }
function dateStr(ts) { const d = new Date(ts); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; }

// ===== 포맷 =====
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function won(n) { n = Math.round(n); const neg = n < 0; n = Math.abs(n); let s; if (n >= 10000) { const e = Math.floor(n / 10000), r = n % 10000; s = `${e}억${r ? " " + r.toLocaleString() + "만" : ""} 원`; } else s = n.toLocaleString() + "만 원"; return (neg ? "−" : "") + s; }
function approx(n, unit = 100) { return "약 " + won(Math.round(n / unit) * unit); }
function floorWon(n, unit = 100) { return won(Math.floor(n / unit) * unit); }
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

// ===== 아이콘 =====
const I = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 13h2M3 10h18"/></svg>',
  ring: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 7 6 3h12l-2 4"/><circle cx="12" cy="15" r="6"/></svg>',
  house: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 11 12 4l9 7M5 10v10h14V10"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7"/></svg>',
  msg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
};

// ===== 콘텐츠: 투자 공부 카드 (DCOM-8, 팀 작성 · 출처 필수) =====
const SRC = {
  toss: ["토스피드 — 비상금 규모", "https://toss.im/tossfeed/article/before-quit-your-job"],
  bokjiro: ["복지로 — 예금보호한도 1억 원", "https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/promotion/1308414_1118.html"],
  frism: ["프리즘 — 한국·미국 증시 장기 수익률", "https://www.frism.io/byeondongseong-keun-hangugjeungsi-eoddeohge-tujahaeyahalgga/"],
  investing: ["인베스팅닷컴 — S&P500 장기 보유", "https://kr.investing.com/analysis/article-200430751"],
  samsung: ["삼성자산운용 — ETF 기초", "https://www.samsungfund.com/etf/insight/guide/view01.do"],
  benzinga: ["Benzinga — 적립식 투자", "https://www.benzinga.com/money/what-is-dollar-cost-averaging"],
  dailian: ["데일리안 — 금감원 ETF 투자 유의사항", "https://www.dailian.co.kr/news/view/1546451/"],
  vanguard: ["Vanguard — 목표시점 펀드 글라이드패스", "https://workplace.vanguard.com/investment/strategies/tdf-glide-path.html"]
};
const CARDS = {
  savings: { title: "예금·적금", tag: "안전자산", short: "원금을 지키는 돈의 집",
    trend: "정해진 이자가 붙고 가격이 오르내리지 않아요. 은행마다 1인당 1억 원까지 예금자보호를 받아요.",
    risk: "물가가 이자보다 빨리 오르면 돈의 실제 가치가 줄 수 있어요. 중간에 깨면 약속한 이자를 다 못 받아요.",
    src: ["bokjiro", "toss"] },
  bond: { title: "채권형 펀드·ETF", tag: "안전자산", short: "예금보다 조금 더, 변동은 작게",
    trend: "나라나 회사에 돈을 빌려주고 이자를 받는 자산이에요. 주식보다 가격 변동이 작아 안전자산 쪽에 담아요.",
    risk: "금리가 오르면 가격이 잠깐 내려갈 수 있어요. 예금처럼 원금이 보호되지는 않아요.",
    src: ["vanguard"] },
  overseas: { title: "해외 지수형 펀드·ETF", tag: "위험자산", short: "해외 시장 전체에 나눠 담기",
    trend: "미국 대표 500개 기업 지수(S&P500)는 1981년 이후 원화 기준 연 8.6% 정도 올랐어요. 하나만 사도 여러 기업에 나눠 담는 효과가 있어요.",
    risk: "환율이 움직이면 원화 금액이 함께 오르내려요. 지수도 손실이 나는 해가 있어요.",
    src: ["frism", "investing", "samsung"] },
  domestic: { title: "국내 지수형 펀드·ETF", tag: "위험자산", short: "우리나라 시장 전체에 나눠 담기",
    trend: "코스피·코스닥 같은 국내 지수를 따라가요. 환율 영향이 없고 원화로 바로 사고팔 수 있어요.",
    risk: "국내 증시는 해외보다 오르내림이 크고 장기 수익률도 들쭉날쭉했어요. 한 나라에만 담으면 그 나라 경기에 크게 흔들려요.",
    src: ["frism", "samsung"] },
  stock: { title: "개별 주식", tag: "위험자산", short: "한 회사에 직접 투자",
    trend: "회사가 크게 성장하면 지수보다 수익이 클 수 있어요. 그래서 설계도에서는 위험자산의 20%까지만 담아요.",
    risk: "회사 하나의 사정으로 크게 떨어질 수 있어요. 여러 회사에 나눠 담은 지수형보다 위험이 훨씬 커요.",
    src: ["investing"] },
  coin: { title: "코인", tag: "위험자산", short: "변동이 가장 큰 자산",
    trend: "가격이 짧은 기간에 크게 오르기도 해요. 그래서 적극투자형 이상만, 위험자산의 10%까지 담아요.",
    risk: "하루에도 수십 % 움직일 수 있고, 예금자보호나 투자자 보호 장치가 약해요. 잃어도 괜찮은 금액만 담아요.",
    src: ["dailian"] },
  dca: { title: "꾸준히 나눠 사기 (적립식)", tag: "공통", short: "타이밍 대신 꾸준함",
    trend: "매달 같은 날 같은 금액으로 사면, 비쌀 때는 적게 싸게 살 때는 많이 사게 돼 평균 단가가 고르게 맞춰져요.",
    risk: "적립식도 손실을 막아 주지는 않아요. 떨어질 때 멈추지 않고 이어가는 것이 핵심이에요.",
    src: ["benzinga"] },
  diversify: { title: "나눠 담기 (분산)", tag: "공통", short: "한쪽이 흔들려도 버티게",
    trend: "안전자산과 위험자산, 해외와 국내로 나누면 한쪽이 떨어질 때 다른 쪽이 버텨 줘요. 설계도가 비중을 나누는 이유예요.",
    risk: "분산해도 시장 전체가 떨어지는 해에는 함께 손실이 나요. 비중이 틀어지면 다시 맞춰야 해요.",
    src: ["vanguard", "samsung"] },
  cost: { title: "비용과 유혹 조심", tag: "공통", short: "수수료·잦은 매매·유행",
    trend: "수수료와 잦은 사고팔기는 장기 수익을 조금씩 갉아먹어요. 레버리지·인버스처럼 구조가 복잡한 상품은 장기 보유에 맞지 않아요.",
    risk: "SNS의 '지금 사야 한다'는 말에 설계도 밖으로 나가는 순간 계획이 무너져요.",
    src: ["dailian"] }
};
// ----- 자산 설계 기초 카드 (돈을 나누는 원리) -----
const DESIGN_KEYS = ["roles", "emergency", "budget", "goaltime", "riskprofile", "order", "rebalance"];
Object.assign(SRC, {
  stash: ["Stash — 50/30/20 규칙", "https://www.stash.com/learn/the-50-30-20-budget-rule-explained/"],
  kiwoom: ["키움증권 — 투자성향 점수와 상품 위험등급", "https://www.kiwoom.com/wm/common/commFundRankInfoPop"],
  kb: ["KB Think — 투자성향별 가능 위험등급", "https://kbthink.com/investment/101/investment-profile.html"]
});
Object.assign(CARDS, {
  roles: { title: "돈의 역할 나누기", tag: "자산 설계", short: "지킬 돈 · 쓸 돈 · 불릴 돈",
    trend: "같은 100만 원도 언제 쓸 돈이냐에 따라 둘 곳이 달라요. 설계도는 먼저 비상금(지킬 돈), 목표 자금(쓸 돈), 장기 자산(불릴 돈)으로 나누고, 불릴 돈 안에서만 투자 비중을 정해요. 자산 설계는 투자보다 넓은 개념이에요.",
    risk: "역할을 나누지 않고 한 통장에 두면, 급할 때 손실 난 투자금을 깨거나 반대로 오래 둘 돈을 예금에만 묶어 두게 돼요.",
    src: ["vanguard", "toss"] },
  emergency: { title: "비상금", tag: "자산 설계", short: "생활비 3~6개월치를 먼저",
    trend: "갑자기 일이 끊기거나 큰 지출이 생겨도 버틸 수 있는 돈이에요. 직장인은 생활비 3개월, 소득이 불규칙한 프리랜서·자영업은 6개월을 기준으로 해요. 언제든 꺼낼 수 있는 예적금에 둬요.",
    risk: "비상금 없이 투자부터 하면, 급하게 돈이 필요할 때 하필 가격이 떨어진 투자금을 팔아야 할 수 있어요.",
    src: ["toss"] },
  budget: { title: "50/30/20 규칙", tag: "자산 설계", short: "필요 · 원하는 것 · 저축",
    trend: "세후 소득의 50%는 꼭 필요한 지출, 30%는 원하는 지출, 20%는 저축·투자에 쓰는 간단한 기준이에요. 딱 맞출 필요는 없고, 내 지출이 어디쯤인지 보는 잣대로 써요.",
    risk: "생활비가 소득의 80%를 넘으면 돈을 나눠도 실행하기 어려워요. 그래서 모아플랜은 이럴 때 설계도보다 지출 점검을 먼저 안내해요.",
    src: ["stash"] },
  goaltime: { title: "목표 기한과 자산", tag: "자산 설계", short: "언제 쓸 돈인지가 먼저",
    trend: "곧 쓸 돈일수록 가격이 오르내리는 자산에 두면 안 돼요. 모아플랜은 3년 이하 목표는 위험자산 0%, 3~7년은 성향 비중의 절반, 7년이 넘으면 성향대로 둬요. 기한이 다가올수록 안전하게 옮기는 목표시점 펀드와 같은 원리예요.",
    risk: "결혼·전세 자금을 위험자산에 넣었다가 쓰기 직전에 떨어지면 목표 자체가 흔들려요.",
    src: ["vanguard"] },
  riskprofile: { title: "투자 성향", tag: "자산 설계", short: "손실을 얼마나 견딜 수 있나",
    trend: "성향은 수익을 얼마나 원하는지보다 손실을 얼마나 견딜 수 있는지로 정해요. 성향에 따라 장기 자산 중 위험자산 상한이 0~80%로 정해지고, 급한 돈에는 성향이 적용되지 않아요.",
    risk: "남들 수익만 보고 내 성향보다 공격적으로 담으면, 떨어질 때 못 견디고 가장 나쁜 시점에 팔게 되기 쉬워요.",
    src: ["kiwoom", "kb"] },
  order: { title: "순서대로 먼저 떼기", tag: "자산 설계", short: "월급날 나누고 남은 돈으로 생활",
    trend: "쓰고 남은 돈을 모으는 게 아니라, 월급이 들어오면 비상금 → 목표 → 장기 자산 순서로 먼저 떼어 두고 남은 돈으로 생활해요. 자동이체를 걸어 두면 매달 따로 결심할 필요가 없어요.",
    risk: "쓰고 남은 돈을 모으려 하면 달마다 금액이 들쭉날쭉해져서 계획대로 가기 어려워요.",
    src: ["stash"] },
  rebalance: { title: "점검과 다시 맞추기", tag: "자산 설계", short: "한 달에 한 번 확인",
    trend: "가격이 오르내리면 실제 비중이 설계와 달라져요. 한 달에 한 번 체크인으로 확인하고, 10%p 넘게 벌어지면 새로 넣는 돈을 부족한 쪽에 먼저 넣어 다시 맞춰요.",
    risk: "많이 오른 자산을 그대로 두면, 처음 정한 것보다 훨씬 위험한 상태가 되어 있는 줄 모르고 지내게 돼요.",
    src: ["vanguard"] }
});
function designRole(key, bp) {
  if (!bp) return null;
  const u = me(), p = u && u.profile;
  const save = (bp.emergMonthly || 0) + (bp.goal ? bp.goal.safe : 0) + (bp.safe || 0), inv = (bp.goal ? bp.goal.risky : 0) + (bp.risky || 0);
  switch (key) {
    case "roles": return `월 ${bp.S}만 원 = ${bp.emergMonthly ? `비상금 ${bp.emergMonthly} · ` : ""}${bp.goal ? `${bp.goal.name} ${bp.goal.monthly} · ` : ""}장기 자산 ${bp.L}. 이 중 저축·안전자산 ${save} (${pct(save, bp.S)}%), 투자 ${inv} (${pct(inv, bp.S)}%)예요.`;
    case "emergency": return `${bp.k}개월 생활비 ${bp.E}만 원 · ${bp.emergencyMet ? "예적금으로 이미 채워져 있어요" : `매달 ${bp.emergMonthly}만 원씩 채우는 중이에요`}`;
    case "budget": if (!p) return null; { const sp = p.fixed + p.living; return `지출 ${sp}만 원 = 소득의 ${pct(sp, p.income)}% · 저축·투자로 나눌 돈 ${bp.S}만 원 = 소득의 ${pct(bp.S, p.income)}%`; }
    case "goaltime": return bp.goal ? `${bp.goal.name}은 ${bp.goal.months}개월 뒤에 쓸 돈이라 위험자산 ${bp.goal.riskPct}%로 뒀어요.` : "기한이 정해진 목표가 없어서 여유자금을 장기 자산으로 설계했어요.";
    case "riskprofile": return `${bp.typeName} · 장기 자산 중 위험자산 상한 ${bp.capRisk}% (지금 ${bp.riskPct}%)`;
    case "order": return bp.order.map((o, i) => `${i + 1}. ${o.text}`).join("  ");
    case "rebalance": return `설계 비중 안전 ${100 - bp.riskPct}% · 위험 ${bp.riskPct}%. 홈에서 실제 비중과 비교해요.`;
  }
  return null;
}
function cardRole(key, bp) {
  if (DESIGN_KEYS.includes(key)) return designRole(key, bp) || "설계도를 만들면 내 숫자로 보여요.";
  if (!bp) return "설계도를 만들면 내 설계도에서의 역할이 보여요.";
  const L = bp.L || 0;
  const dep = bp.safeDeposit != null ? bp.safeDeposit : bp.safe;
  const m = { savings: bp.goal ? `${bp.goal.name} 월 ${bp.goal.monthly}만 원${bp.goal.riskPct ? "의 대부분" : ""}과 안전자산 중 예적금 ${dep}만 원을 담아요.` : `안전자산 중 예적금 ${dep}만 원을 담아요.`,
    bond: bp.bond ? `안전자산의 ${RULES.bondRatio}%, 월 ${bp.bond}만 원` : "지금 설계도에는 없어요.",
    overseas: `위험자산의 ${pct(bp.overseas, bp.risky)}%, 월 ${bp.overseas}만 원`,
    domestic: `위험자산의 ${pct(bp.domestic, bp.risky)}%, 월 ${bp.domestic}만 원`,
    stock: bp.stock ? `위험자산의 ${bp.stockPct}%, 월 ${bp.stock}만 원` : "지금 설계도에는 없어요. 관심 있으면 AI 질문에서 위험자산의 20%까지 넣을 수 있어요.",
    coin: bp.coin ? `위험자산의 ${bp.coinPct}%, 월 ${bp.coin}만 원` : (RULES.types[bp.typeIndex].coin ? "지금은 없어요. 위험자산의 10%까지 넣을 수 있어요." : `${bp.typeName}은 코인이 빠져 있어요.`),
    dca: L ? `장기 투자 ${L}만 원을 매달 같은 날 나눠 사요.` : "장기 투자를 시작하면 적용돼요.",
    diversify: `장기 투자 ${L}만 원 = 안전 ${bp.safe} (예적금 ${dep} · 채권형 ${bp.bond || 0}) · 위험 ${bp.risky}${bp.risky ? ` (해외 지수형 ${bp.overseas} · 국내 지수형 ${bp.domestic})` : ""}`,
    cost: "설계도는 자산 종류까지만 정해요. 상품은 수수료가 낮은 것을 직접 골라요." };
  return m[key];
}
function bpCardKeys(bp) {
  const k = ["savings"];
  if (bp && bp.bond) k.push("bond");
  if (bp && bp.overseas) k.push("overseas");
  if (bp && bp.domestic) k.push("domestic");
  if (bp && bp.stock) k.push("stock");
  if (bp && bp.coin) k.push("coin");
  return k;
}

// ===== 사용자 =====
function me() { return DB.session ? DB.users[DB.session.email] : null; }
function points(u = me()) { return u ? u.points.reduce((s, p) => s + p.delta, 0) : 0; }
function addPoints(delta, reason) { me().points.push({ delta, reason, at: now().getTime() }); }
function activeBp(u = me()) { return u ? (u.blueprints.find(b => b.status === "active") || null) : null; }
function draftBp(u = me()) { return u ? (u.blueprints.filter(b => b.status === "draft").slice(-1)[0] || null) : null; }
function nick(u = me()) { return u ? (u.nick || "회원") : ""; }

// ===== 이벤트 기록 (RQ-13 · DCOM-10) =====
const anonId = (() => { try { let a = localStorage.getItem("moa-anon"); if (!a) { a = "a" + Math.random().toString(36).slice(2, 9); localStorage.setItem("moa-anon", a); } return a; } catch (e) { return "a-mem"; } })();
function log(name, props = {}) {
  const ev = { t: now().getTime(), name, props, anon: anonId };
  const u = me();
  if (u) { if (u.consent && u.consent.analytics) { u.events.push(ev); save(); } }
  else { DB.anon.push(ev); if (DB.anon.length > 200) DB.anon.shift(); save(); }
}

// ===== 입력 =====
function collect() {
  document.querySelectorAll("[data-f]").forEach(el => {
    const k = el.dataset.f;
    if (el.type === "checkbox") F[k] = el.checked;
    else if (el.type === "number" || el.dataset.num) F[k] = el.value === "" ? "" : Number(el.value);
    else F[k] = el.value;
  });
  if (F.dlYear && F.dlMonth) F.deadline = F.dlYear + "-" + String(F.dlMonth).padStart(2, "0");
}
const errHtml = k => ui.err[k] ? `<div class="err">${I.alert}${esc(ui.err[k])}</div>` : "";
function numField(k, label, o = {}) {
  return `<label class="field"><span class="lab">${label}${o.badge || ""}</span>
  <div class="inp"><input data-f="${k}" id="f-${k}" type="number" inputmode="numeric" min="0" value="${F[k] ?? ""}" placeholder="${o.ph || "0"}" ${o.live ? 'data-live="1"' : ""}><em>${o.unit || "만 원"}</em></div>
  ${o.help ? `<details class="help"><summary>${o.helpT || "예시·설명 보기"}</summary><p>${o.help}</p></details>` : ""}${errHtml(k)}</label>`;
}
function textField(k, label, o = {}) {
  return `<label class="field"><span class="lab">${label}</span><div class="inp text"><input data-f="${k}" id="f-${k}" type="${o.type || "text"}" value="${esc(F[k] ?? "")}" placeholder="${o.ph || ""}" autocomplete="${o.ac || "off"}"></div>${errHtml(k)}</label>`;
}
function requirePos(keys, allowZero = true) {
  let ok = true;
  for (const k of keys) {
    const v = F[k];
    if (v === "" || v == null || isNaN(v)) { ui.err[k] = "값을 입력해 주세요. 모르면 대략적인 값도 괜찮아요."; ok = false; }
    else if (v < 0 || (!allowZero && v === 0)) { ui.err[k] = v < 0 ? "0 이상으로 입력해 주세요." : "0보다 큰 값을 입력해 주세요."; ok = false; }
    else if (v > 1000000) { ui.err[k] = "만 원 단위로 입력해 주세요. (예: 280만 원 → 280)"; ok = false; }
  }
  return ok;
}

// ===== 화면 이동 =====
const APP_SCREENS = ["home", "blueprint", "card", "future", "ai", "settings", "checkin", "checkinResult", "versions", "pointsLog", "eventsLog"];
const TAB_OF = { home: "home", checkin: "home", checkinResult: "home", blueprint: "blueprint", card: "blueprint", ai: "ai", future: "future", settings: "settings", versions: "settings", pointsLog: "settings", eventsLog: "settings" };
const TITLES = { home: "홈", blueprint: "설계도", card: "공부 카드", future: "미래 자산", ai: "AI 질문", settings: "설정", checkin: "월간 체크인", checkinResult: "체크인 결과", versions: "설계도 버전 기록", pointsLog: "포인트 내역", eventsLog: "사용 기록 (테스트용)" };
function go(screen, opts = {}) {
  ui.err = {}; ui.confirm = {};
  if (opts.keepForm !== true && screen !== ui.screen) for (const k in F) delete F[k];
  Object.assign(ui, opts.ui || {});
  ui.screen = screen;
  render();
  window.scrollTo(0, 0);
}
let toastT;
function toast(msg) { clearTimeout(toastT); let el = document.getElementById("toast"); if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); } el.className = "toast"; el.textContent = msg; toastT = setTimeout(() => el.remove(), 2600); }
function modal(html) { ui.modal = html; renderModal(); }
function closeModal() { ui.modal = null; renderModal(); }
function renderModal() {
  let el = document.getElementById("modal-root");
  if (!ui.modal) { if (el) el.innerHTML = ""; return; }
  el.innerHTML = `<div class="modal-bg" data-act="modalBg"><div class="modal">${ui.modal}</div></div>`;
}

// ===== 레이아웃 =====
function logoHtml() { return `<div class="logo"><span class="mark"><i></i></span>모아플랜<small>MOA PLAN</small></div>`; }
function feedbackBtn() { return `<button class="pill" data-act="feedback">${I.msg} 의견 보내기</button>`; }
function shellEntry(body, wide) {
  return `<div class="shell entry"><header class="topbar"><button data-act="goLanding">${logoHtml().replace('class="logo"', 'class="logo" style="padding:0"')}</button><span class="sp"></span>${me() ? `<span class="pill blue">${esc(nick())}님</span>` : ""}${feedbackBtn()}</header><div class="entry-body ${wide ? "wide" : ""}">${body}</div></div>`;
}
function shellApp(body) {
  const tab = TAB_OF[ui.screen];
  const navs = [["home", "홈", I.home], ["blueprint", "설계도", I.plan], ["ai", "AI 질문", I.chat], ["future", "미래 자산", I.chart], ["settings", "설정", I.set]];
  const u = me();
  return `<div class="shell app">
  <aside class="side">${logoHtml()}<div class="cap">MY FINANCIAL PLAN</div>
    ${navs.map(([k, l, ic]) => `<button class="nav ${tab === k ? "on" : ""}" data-act="tab" data-v="${k}">${ic}${l}</button>`).join("")}
    <div class="grow"></div>
    <div class="tipbox"><b>✨ 모아의 작은 팁</b>월급날 자동이체로 비상금 → 목표 → 투자 순서로 나눠 두면 고민할 일이 줄어요.</div>
    <div class="userbox"><div class="avatar">${esc(nick().slice(0, 1))}</div><div style="min-width:0"><div class="n">${esc(nick())}님의 공간</div><div class="e">${esc(u.email)}</div></div><button class="link sub" style="margin-left:auto" data-act="logout" title="로그아웃">↪</button></div>
  </aside>
  <div class="main">
    <header class="topbar"><span class="mlogo"><span class="mark"><i></i></span>모아플랜</span><span class="crumb">모아플랜 / <b>${TITLES[ui.screen]}</b></span><span class="sp"></span>
      <span class="pill mobile-hide">${I.cal.replace("<svg", '<svg width="14" height="14"')} ${monthLabel(monthKey())}</span>
      ${activeBp() ? `<button class="pill blue" data-act="tab" data-v="ai">${points()}P</button>` : ""}${feedbackBtn()}</header>
    <div class="content">${body}</div>
    <div class="foot">© 2026 모아플랜 · 이거진짜중요한데 팀 · 프로토타입(고객 테스트용). 투자 권유가 아닌 정보 제공입니다. 투자 결과의 책임은 본인에게 있습니다. 모든 계산은 세금·수수료를 반영하지 않은 추정치예요.</div>
  </div>
  <nav class="tabbar">${navs.map(([k, l, ic]) => `<button class="${tab === k ? "on" : ""}" data-act="tab" data-v="${k}">${ic}${l}</button>`).join("")}</nav>
  ${ui.screen !== "ai" && activeBp() ? `<button class="fab" data-act="tab" data-v="ai" title="AI에게 물어보기">${I.chat}</button>` : ""}
  </div>`;
}

// ===== 2-1 랜딩 · 무료 진단 (RQ-1) =====
function scrLanding() {
  const d = ui.diag;
  let result = "";
  if (d) {
    if (d.spendFirst) {
      result = `<div class="warnbox"><b>지출부터 줄이기가 먼저예요.</b><br>${d.S <= 0 ? "지금은 매달 남는 돈이 없어요." : `지출이 소득의 ${pct(F.spend, F.income)}%예요. 생활비 합계가 소득의 80%를 넘으면 모으기가 어려워요.`} 50/30/20 규칙(필요 50 · 원하는 것 30 · 저축 20)으로 지출을 먼저 점검해 보세요.</div>`;
    } else {
      result = `<div class="mt20" style="border-top:1px solid var(--line);padding-top:20px">
      <div class="small muted">매달 여유자금</div><div class="result-num num">${won(d.S)}</div>
      <div class="small muted mt12">예금에만 넣으면 10년 뒤</div><div class="result-num num" style="color:var(--navy)">약 ${floorWon(d.tenYear)}</div>
      <div class="chart-wrap mt12">${miniGrowth(d)}</div>
      <div class="xs mute">예금 가정 금리 연 3%, 월 복리 · 세금 미반영</div>
      <div class="infobox"><b style="color:var(--navy)">비상금·목표·투자로 나누면 어떻게 달라질까요?</b><br>내 성향과 목표에 맞춘 월급 배분과 자산 비중을 설계도 한 장으로 받아 보세요.</div>
      <button class="btn primary full mt16" data-act="startSignup">내 자산 설계도 만들기 ${I.arrow}</button></div>`;
    }
  }
  return shellEntry(`<div class="landing">
    <div class="landhero"><div class="eyebrow" style="color:var(--sky)">AI ASSET BLUEPRINT</div>
      <h1>내 돈을 어떻게 나눌지,<br>설계도 한 장으로.</h1>
      <p>소득·지출·자산·투자 성향을 넣으면 월급 배분과 자산 비중을 담은 설계도를 만들어 드려요. 설계도는 1,000원(테스트 기간 무료), 관리는 무료예요.</p>
      <div class="feat"><div><b>AI 자산 설계도</b>월급 배분 · 비중 · 실행 순서</div><div><b>자산 설계 공부</b>돈을 나누는 원리와 자산 종류</div><div><b>관리와 미래 자산</b>체크인 · 10년 그래프</div><div><b>AI 질문·조정</b>물어보며 비중을 내게 맞게</div></div>
      <div class="row mt24" style="position:relative;z-index:1;gap:14px;flex-wrap:wrap"><button class="btn white sm" data-act="go" data-v="login">이미 회원이에요</button><button class="link" style="color:var(--sky)" data-act="demo">데모: 지민의 설계도 바로 보기 ${I.arrow}</button></div>
    </div>
    <div class="card" style="border-radius:28px;padding:32px">
      <div class="eyebrow">FREE CHECK · 가입 없이 30초</div>
      <h2>내 돈, <em>10년 뒤</em>엔 얼마가 될까?</h2>
      ${numField("income", "세후 월 소득", { ph: "280" })}
      ${numField("spend", "한 달 지출", { ph: "165", help: "월세·관리비·통신비·보험 같은 고정 지출과 식비·교통·여가 같은 생활비를 모두 더해요." })}
      ${numField("saved", "모아 둔 돈", { ph: "800", help: "예적금·통장 잔고·투자금을 대략 합친 금액이면 충분해요." })}
      <div class="row mt20"><button class="btn primary" style="flex:1" data-act="diagnose">계산하기</button><button class="btn ghost" data-act="fillDiag">예시 값</button></div>
      <div id="diag-res">${result}</div>
    </div></div>`, true);
}
function miniGrowth(d) {
  const w = 440, h = 110, pts = [];
  for (let m = 0; m <= 120; m += 6) pts.push(fvMonthly(F.saved || 0, d.S, 3, m));
  const max = pts[pts.length - 1] || 1;
  const xy = pts.map((v, i) => [i / (pts.length - 1) * w, h - 8 - v / max * (h - 20)]);
  const line = xy.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" aria-label="10년 동안 쌓이는 금액 그래프"><defs><linearGradient id="gg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1F5FCC" stop-opacity=".18"/><stop offset="1" stop-color="#1F5FCC" stop-opacity="0"/></linearGradient></defs><path d="${line} L${w} ${h} L0 ${h}Z" fill="url(#gg)"/><path d="${line}" fill="none" stroke="#1F5FCC" stroke-width="2.5"/><circle cx="${xy[xy.length - 1][0] - 4}" cy="${xy[xy.length - 1][1]}" r="5" fill="#1F5FCC"/></svg>`;
}

// ===== 2-2 로그인 · 회원가입 (RQ-2) =====
function scrLogin() {
  const lockMsg = ui.lockUntil && ui.lockUntil > Date.now() ? `<div class="warnbox">로그인을 5회 실패해서 ${Math.ceil((ui.lockUntil - Date.now()) / 60000)}분 동안 제한돼요.</div>` : "";
  return shellEntry(`<div class="card" style="padding:32px"><div class="eyebrow">WELCOME BACK</div><h2>로그인</h2>
    ${textField("email", "이메일", { type: "email", ph: "name@example.com", ac: "username" })}
    ${textField("pw", "비밀번호", { type: "password", ph: "8자 이상", ac: "current-password" })}
    ${ui.err.login ? `<div class="err">${I.alert}${esc(ui.err.login)} <button class="link" data-act="resetPw" style="margin-left:6px">비밀번호 재설정</button></div>` : ""}${lockMsg}
    <button class="btn primary full mt20" data-act="login">로그인</button>
    <div class="row mt16" style="gap:10px"><span style="flex:1;height:1px;background:var(--line)"></span><span class="xs mute">간편 로그인</span><span style="flex:1;height:1px;background:var(--line)"></span></div>
    <button class="btn full mt12" style="background:#FEE500;color:#191600" data-act="kakao">카카오로 시작하기</button>
    <div class="row mt20" style="justify-content:center"><span class="small muted">처음이에요 ·</span><button class="link" data-act="go" data-v="signup">회원가입</button></div></div>`);
}
const TERMS = [["t1", "이용약관", true], ["t2", "개인·재무정보 수집·이용", true], ["t3", "투자 권유가 아닌 정보 제공 안내", true], ["t4", "사용 기록 수집 (서비스 개선·고객 검증)", false], ["t5", "체크인 알림 받기", false]];
function scrSignup() {
  const k = ui.kakao;
  return shellEntry(`<div class="card" style="padding:32px"><div class="eyebrow">GET STARTED</div><h2>${k ? "카카오로 시작하기" : "시작하기"}</h2>
    ${k ? `<div class="infobox">카카오 계정 인증을 마쳤어요 (테스트). 약관에 동의하면 시작할 수 있어요.</div>` : ""}
    ${textField("nick", "닉네임", { ph: "지민" })}
    ${k ? "" : textField("email", "이메일", { type: "email", ph: "name@example.com", ac: "username" }) + textField("pw", "비밀번호 (8자 이상)", { type: "password", ac: "new-password" })}
    <div class="mt20"><label class="check all"><input type="checkbox" data-act="allTerms" ${TERMS.every(t => F[t[0]]) ? "checked" : ""}>전체 동의</label>
    ${TERMS.map(([id, l, req]) => `<label class="check"><input type="checkbox" data-f="${id}" ${F[id] ? "checked" : ""}>${l} <span class="opt">(${req ? "필수" : "선택"})</span></label>`).join("")}
    ${errHtml("terms")}
    <details class="help"><summary>정보 제공 안내 읽기</summary><p>모아플랜은 자산 종류와 비중까지만 안내하고 특정 금융상품·종목을 추천하지 않아요. 설계도와 AI 답변은 투자 권유가 아닌 정보 제공이며, 투자 결과의 책임은 본인에게 있어요. 주민번호·계좌번호·보유 종목명은 받지 않아요.</p></details></div>
    <button class="btn primary full mt20" data-act="signup">가입하기</button>
    <div class="xs mute mt12">테스트 기간에는 이메일 인증을 생략해요. ${DB.lastDiag ? "무료 진단에서 넣은 값은 다음 화면에 미리 채워져요." : ""}</div>
    <div class="row mt16" style="justify-content:center"><span class="small muted">이미 회원이에요 ·</span><button class="link" data-act="go" data-v="login">로그인</button></div></div>`);
}

// ===== 온보딩 진행 표시 =====
function stepsBar(i) {
  const s = ["재무 정보", "투자 성향", "목표", "설계도"], dest = ["finance1", "riskResult", "goal", "preview"];
  const u = me(), reach = [true, !!(u && u.assets), !!(u && u.risk), !!(u && u.goal && draftBp(u))];
  return `<div class="steps">${s.map((t, k) => k !== i && reach[k] ? `<button class="${k < i ? "done" : ""}" data-act="nav" data-v="${dest[k]}" title="${t}(으)로 이동">${k + 1}. ${t}</button>` : `<span class="${k < i ? "done" : k === i ? "on" : ""}">${k + 1}. ${t}</span>`).join("")}</div>`;
}
function backBtn(act, v) { return `<button class="link sub" data-act="${act}" ${v ? `data-v="${v}"` : ""} style="margin-bottom:14px">${I.back} 이전</button>`; }

// ===== 3-1 재무 정보 입력 (RQ-3) =====
function scrFinance1() {
  const edit = ui.edit;
  return shellEntry(`${edit ? backBtn("tab", "settings") : stepsBar(0)}<div class="card" style="padding:30px">
    <div class="between"><div class="eyebrow">STEP 1 / 2</div><span class="xs mute">약 3분</span></div>
    <h2>내 재무 상황 <em>1/2</em></h2><div class="progress mt12"><i style="width:50%"></i></div>
    ${numField("income", "세후 월 소득", { ph: "280", help: "세금·4대보험을 뗀 뒤 통장에 들어오는 금액이에요. 매달 다르면 최근 3개월 평균으로 넣어요." })}
    <div class="field"><span class="lab">소득 형태</span><div class="seg">${[["employee", "직장인"], ["freelancer", "프리랜서·자영업"]].map(([v, l]) => `<button class="${(F.incomeType || "employee") === v ? "on" : ""}" data-act="setF" data-k="incomeType" data-v="${v}">${l}</button>`).join("")}</div>
      <div class="help">소득 형태에 따라 비상금 기준이 정해져요: 직장인 3개월, 프리랜서·자영업 6개월 생활비.</div></div>
    ${numField("fixed", "고정 지출", { ph: "95", help: "매달 같은 돈: 월세·관리비, 통신비, 보험료, 구독료 등" })}
    ${numField("living", "변동 생활비", { ph: "70", help: "달마다 다른 돈: 식비, 교통비, 여가, 쇼핑 등" })}
    ${numField("debt", "월 대출 상환액", { ph: "0", help: "학자금·신용대출 등 매달 갚는 금액. 없으면 0" })}
    <div class="row mt12 wrap"><button class="chip sm" data-act="guessSpend">모르면: 고정 = 소득의 35%, 생활비 = 25%</button><button class="chip sm" data-act="fillFin1">예시 값 (지민)</button></div>
    ${ui.confirm.fin1 ? `<div class="warnbox">${esc(ui.confirm.fin1)} 맞으면 다음을 한 번 더 눌러 주세요.</div>` : ""}
    <button class="btn primary full mt24" data-act="fin1Next">다음</button></div>`);
}
const ASSET_KINDS = [["savings", "예적금"], ["bondA", "채권"], ["etf", "펀드·ETF"], ["pension", "연금·청약"], ["domStock", "국내 주식"], ["ovsStock", "해외 주식"], ["coin", "코인"], ["etc", "기타"]];
function scrFinance2() {
  const sel = F.sel || [];
  return shellEntry(`${ui.edit ? "" : stepsBar(0)}${backBtn("go", "finance1")}<div class="card" style="padding:30px">
    <div class="eyebrow">STEP 2 / 2</div><h2>지금 가진 자산은?</h2><div class="progress mt12"><i style="width:100%"></i></div>
    <div class="field"><span class="lab">가진 것만 골라요</span><div class="chips">${ASSET_KINDS.map(([k, l]) => `<button class="chip ${sel.includes(k) ? "on" : ""}" data-act="toggleAsset" data-v="${k}">${l}</button>`).join("")}</div>
    <div class="help">종류별 합계 금액만 받아요. 종목명·계좌번호는 받지 않아요.</div></div>
    ${sel.map(k => numField("a_" + k, ASSET_KINDS.find(a => a[0] === k)[1], { live: 1, ph: k === "savings" ? "800" : "0" })).join("")}
    ${errHtml("assets")}
    <div class="card tight mt24" style="background:#F8FAFE;box-shadow:none" id="asset-sum">${assetSumHtml()}</div>
    <button class="btn primary full mt24" data-act="fin2Next">${ui.edit ? "저장하기" : "완료"}</button></div>`);
}
function assetsFromForm() { const a = {}; for (const [k] of ASSET_KINDS) a[k] = (F.sel || []).includes(k) ? (Number(F["a_" + k]) || 0) : 0; return a; }
function assetSumHtml() {
  const a = assetsFromForm(); const tot = Object.values(a).reduce((s, v) => s + v, 0);
  const colors = { savings: "#8FB4F0", bondA: "#BFD3F6", etf: "#4C7BF0", pension: "#6FA3A0", domStock: "#15233B", ovsStock: "#1F5FCC", coin: "#C9A13B", etc: "#B8C2D3" };
  let acc = 0; const C = 2 * Math.PI * 42;
  const segs = tot ? ASSET_KINDS.filter(([k]) => a[k] > 0).map(([k]) => { const len = a[k] / tot * C; const s = `<circle r="42" cx="56" cy="56" fill="none" stroke="${colors[k]}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 56 56)"/>`; acc += len; return s; }).join("") : `<circle r="42" cx="56" cy="56" fill="none" stroke="#E6ECF6" stroke-width="16"/>`;
  return `<div class="row" style="gap:20px"><svg width="112" height="112" viewBox="0 0 112 112">${segs}</svg><div><div class="small muted">전재산</div><div style="font-size:26px;font-weight:800" class="num">${won(tot)}</div>
  <div class="xs muted mt8">${tot ? ASSET_KINDS.filter(([k]) => a[k] > 0).map(([k, l]) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px"><i style="width:8px;height:8px;border-radius:2px;background:${colors[k]};display:inline-block"></i>${l} ${pct(a[k], tot)}%</span>`).join("") : "자산을 고르고 금액을 넣어 주세요"}</div></div></div>`;
}

// ===== 3-2 투자 성향 진단 (RQ-4 · SSRD A.5) =====
const QUIZ = [
  ["이 돈을 얼마나 안 쓰고 둘 수 있나요?", ["1년 미만", "1~3년", "3~5년", "5년 이상"]],
  ["투자해 본 적이 있나요?", ["예적금만", "펀드·ETF 조금", "주식 직접 1년 이상", "주식·코인 3년 이상"]],
  ["100만 원이 1년 뒤 80만 원이 되면?", ["바로 팔아요", "조금 더 지켜봐요", "기다리면 회복된다고 봐요", "더 사요"]],
  ["월 소득이 얼마나 꼬박꼬박 들어오나요?", ["불규칙해요", "조금 변동이 있어요", "대체로 일정해요", "매우 안정적이에요"]],
  ["투자에서 바라는 것은?", ["원금 지키기", "예금보다 조금 더", "시장 평균 수익", "시장보다 큰 수익"]]
];
function scrRisk() {
  const i = ui.quizIdx, q = QUIZ[i];
  return shellEntry(`${ui.edit ? backBtn("tab", "settings") : stepsBar(1)}<div class="card" style="padding:30px">
    <div class="between"><div class="eyebrow">투자 성향 ${i + 1}/5</div><span class="xs mute">약 1분</span></div>
    <div class="progress"><i style="width:${(i + 1) * 20}%"></i></div>
    <h2 class="mt20">${q[0]}</h2>
    <div class="opts">${q[1].map((o, k) => `<button class="opt-btn ${ui.quiz[i] === (k + 1) * 5 ? "on" : ""}" data-act="quizAns" data-v="${(k + 1) * 5}">${o}<span class="mute">›</span></button>`).join("")}</div>
    ${i > 0 ? `<button class="link sub mt20" data-act="quizBack">${I.back} 이전 문항</button>` : ui.edit ? "" : `<button class="link sub mt20" data-act="nav" data-v="finance2">${I.back} 이전: 자산 구성</button>`}</div>`);
}
function scrRiskResult() {
  const r = classifyRisk(ui.quiz), t = r.type, inter = F.interests || [];
  return shellEntry(`${ui.edit ? "" : stepsBar(1)}<button class="link sub" data-act="quizEdit" style="margin-bottom:14px">${I.back} 답 고치기</button><div class="herocard"><div class="tag">투자 성향 결과</div>
    <div class="lbl mt16">당신은</div><div class="big">${t.name}</div><div class="lbl mt8">${r.score}점 / 100점</div>
    <div class="mt12" style="font-size:15px">${t.desc}</div></div>
    <div class="card mt16"><div class="row"><div class="iconbox">${I.shield}</div><div><b>장기 투자금 중 위험자산 최대 ${t.risk}%</b><div class="small muted">나머지는 예적금·채권형 같은 안전자산에 둬요. 급한 돈(비상금·3년 안 목표)은 성향과 상관없이 원금을 지켜요.</div></div></div>
    <details class="help mt12"><summary>점수 구간 보기</summary><p>20점 이하 안정형 · 21~40 안정추구형 · 41~60 위험중립형 · 61~80 적극투자형 · 81 이상 공격투자형 (금융사 투자성향 진단 구간). 손실 문항에서 '바로 판다'를 고르고 40점 이하이면 안정형이에요.</p></details></div>
    <div class="card mt16"><h3>관심 있는 투자는?</h3><div class="small muted">공부 카드와 AI 설명에 쓰여요 (여러 개 선택, 안 골라도 돼요)</div>
    <div class="chips mt12">${["예적금", "채권", "펀드·ETF", "연금", "해외 주식", "국내 주식", "부동산·리츠", "코인"].map(x => `<button class="chip ${inter.includes(x) ? "on" : ""}" data-act="toggleInterest" data-v="${x}">${x}</button>`).join("")}</div></div>
    <button class="btn primary full mt20" data-act="riskDone">${ui.edit ? "저장하기" : "다음"}</button>`);
}

// ===== 3-3 목표 설정 (RQ-5) =====
function deadlinePicker() {
  const cur = monthKey(), cy = Number(cur.slice(0, 4));
  const [y, m] = (F.deadline || addMonths(cur, 36)).split("-").map(Number);
  const years = []; for (let i = cy; i <= Math.max(cy + 40, y); i++) years.push(i);
  return `<div class="row" style="gap:8px">
    <div class="inp text" style="flex:1.3"><select data-f="dlYear" data-dl="1" aria-label="목표 연도">${years.map(v => `<option value="${v}" ${v === y ? "selected" : ""}>${v}</option>`).join("")}</select><em>년</em></div>
    <div class="inp text" style="flex:1"><select data-f="dlMonth" data-dl="1" aria-label="목표 월">${Array.from({ length: 12 }, (_, i) => i + 1).map(v => `<option value="${v}" ${v === m ? "selected" : ""}>${v}</option>`).join("")}</select><em>월</em></div></div>
  <div class="row wrap mt8" style="gap:6px">${[1, 2, 3, 5, 7, 10].map(n => `<button class="chip sm" data-act="dlQuick" data-v="${n}">${n}년 뒤</button>`).join("")}</div>`;
}
function scrGoal() {
  const gt = F.goalType || "wedding";
  const months = F.deadline ? monthsBetween(monthKey(), F.deadline) : 36;
  let hint = "";
  if (gt !== "none" && F.deadline) {
    if (months <= 0) hint = `<div class="err">${I.alert}기한은 다음 달 이후로 정해 주세요.</div>`;
    else hint = `<div class="infobox row" style="align-items:flex-start">${I.bulb.replace("<svg", '<svg width="18" height="18" style="flex:none;color:var(--blue)"')}<span>${months <= 36 ? `${months}개월 뒤 목표라 이 돈은 원금을 지키는 곳에 둬요.` : months <= 84 ? `${months}개월 뒤 목표라 성향 비중의 절반만 위험자산에 둬요.` : `${months}개월 뒤 목표라 성향 비중대로 나눠요.`}</span></div>`;
  }
  const alt = ui.goalAlt;
  return shellEntry(`${ui.edit ? backBtn("tab", "settings") : stepsBar(2) + backBtn("nav", "riskResult")}<div class="card" style="padding:30px"><div class="eyebrow">선택 사항</div><h2>기한이 정해진 목표가 있나요?</h2>
    <div class="small muted mt8">목표는 1개까지 정할 수 있어요.</div>
    <div class="goalcards mt20">${[["wedding", "결혼 자금", I.ring], ["house", "전세·내 집", I.house], ["custom", "직접 입력", I.bulb]].map(([v, l, ic]) => `<button class="goalcard ${gt === v ? "on" : ""}" data-act="setF" data-k="goalType" data-v="${v}"><span class="iconbox">${ic}</span>${l}</button>`).join("")}</div>
    ${gt === "custom" ? textField("goalName", "목표 이름", { ph: "예: 자동차, 유학" }) : ""}
    ${numField("goalAmount", "목표 금액", { ph: "금액 입력" })}
    <div class="field"><span class="lab">언제까지</span>${deadlinePicker()}${errHtml("deadline")}</div>
    <div id="goal-hint">${hint}</div>
    ${alt ? `<div class="warnbox"><b>이 기한에는 어려워요.</b> 목표를 맞추려면 매달 ${alt.need}만 원이 필요한데, 여유자금은 ${ui.goalS}만 원이에요. 둘 중 하나를 골라 주세요.
      <div class="grid g2 mt12"><button class="btn white sm" style="height:auto;padding:12px" data-act="goalAlt" data-v="extend">기한 늘리기<br><span class="xs muted">${monthLabel(addMonths(monthKey(), alt.extendMonths))} (${alt.extendMonths}개월)</span></button>
      <button class="btn white sm" style="height:auto;padding:12px" data-act="goalAlt" data-v="reduce">금액 줄이기<br><span class="xs muted">${won(alt.reduceAmount)}</span></button></div></div>` : ""}
    <button class="btn primary full mt24" data-act="goalNext">설계도 보기</button>
    <button class="btn ghost full mt12" data-act="goalNone">목표 없이 장기 자산만</button>
    <div class="xs mute mt12">목표가 없으면 여유자금을 모두 장기 투자로 설계해요.</div></div>`);
}
