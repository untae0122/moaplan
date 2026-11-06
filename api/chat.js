// AI 프록시: 키는 서버 환경변수에만 있고 브라우저로 나가지 않는다.
// 숫자 계산·상한 검사는 브라우저의 규칙 엔진이 도구(adjust_blueprint)로 처리한다.
import { ENV, getUser, limited, clientIp, readBody, callModel } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!ENV.bazeKey) return res.status(503).json({ error: "ai_not_configured" });

  const user = await getUser(req);
  const who = user ? "u:" + user.id : "ip:" + clientIp(req);
  // 로그인 사용자 시간당 60회, 비로그인(데모) 시간당 20회
  if (limited(who, user ? 60 : 20, 3600 * 1000)) return res.status(429).json({ error: "rate_limited" });

  const body = readBody(req);
  const messages = Array.isArray(body.messages) ? body.messages.slice(-30) : [];
  if (!messages.length) return res.status(400).json({ error: "no_messages" });
  if (JSON.stringify(messages).length > 60000) return res.status(413).json({ error: "too_large" });

  const payload = { messages, max_tokens: 900, temperature: 0.3 };
  if (Array.isArray(body.tools) && body.tools.length) {
    payload.tools = body.tools.slice(0, 4);
    payload.tool_choice = "auto";
  }
  try {
    const r = await callModel(payload);
    if (r.status >= 400) return res.status(r.status === 429 ? 429 : 502).json({ error: "upstream_" + r.status, detail: (r.json && (r.json.error && (r.json.error.message || r.json.error))) || r.text.slice(0, 300) });
    return res.status(200).json(r.json);
  } catch (e) {
    return res.status(504).json({ error: "upstream_timeout", detail: String(e && e.message || e) });
  }
}
