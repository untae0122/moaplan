// 공통: 환경변수, 사용자 확인, 간단한 호출 제한
import { createClient } from "@supabase/supabase-js";

export const ENV = {
  bazeKey: process.env.BAZE_API_KEY || "",
  bazeBase: (process.env.BAZE_BASE_URL || "https://api.baze.co/v1/gateway").replace(/\/$/, ""),
  bazeModel: process.env.BAZE_MODEL || "claude-opus-5-5",
  sbUrl: process.env.SUPABASE_URL || "",
  sbAnon: process.env.SUPABASE_ANON_KEY || "",
  sbService: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  kakao: process.env.KAKAO_ENABLED === "true"
};

// 로그인한 사용자면 Supabase로 토큰을 확인해 id를 돌려준다
export async function getUser(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ") || !ENV.sbUrl || !ENV.sbAnon) return null;
  try {
    const sb = createClient(ENV.sbUrl, ENV.sbAnon, { auth: { persistSession: false } });
    const { data } = await sb.auth.getUser(auth.slice(7));
    return data && data.user ? data.user : null;
  } catch (e) { return null; }
}

// 서버리스 인스턴스 안에서의 간단한 제한 (테스트 규모용)
const hits = new Map();
export function limited(key, max, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  return false;
}
export function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
}
export function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return {}; }
}

// OpenAI 호환 게이트웨이 호출
export async function callModel(payload, timeoutMs = 25000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(ENV.bazeBase + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + ENV.bazeKey },
      body: JSON.stringify(Object.assign({ model: ENV.bazeModel }, payload)),
      signal: ctrl.signal
    });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) { }
    return { status: r.status, json, text };
  } finally { clearTimeout(t); }
}
