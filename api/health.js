// 배포 후 연결 점검: https://<내 도메인>/api/health
import { ENV, limited, clientIp, callModel } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (limited("health:" + clientIp(req), 10, 3600 * 1000)) return res.status(429).json({ error: "rate_limited" });
  const out = {
    env: {
      BAZE_API_KEY: !!ENV.bazeKey, BAZE_BASE_URL: ENV.bazeBase, BAZE_MODEL: ENV.bazeModel,
      SUPABASE_URL: !!ENV.sbUrl, SUPABASE_ANON_KEY: !!ENV.sbAnon, SUPABASE_SERVICE_ROLE_KEY: !!ENV.sbService, KAKAO_ENABLED: ENV.kakao
    },
    ai: null, tools: null
  };
  if (ENV.bazeKey) {
    const t0 = Date.now();
    try {
      const r = await callModel({ messages: [{ role: "user", content: "연결 확인이에요. '확인'이라고만 답해 주세요." }], max_tokens: 20 }, 20000);
      const txt = r.json && r.json.choices && r.json.choices[0] && r.json.choices[0].message && r.json.choices[0].message.content;
      out.ai = { ok: r.status === 200 && !!txt, status: r.status, ms: Date.now() - t0, reply: txt || (r.text || "").slice(0, 200) };
    } catch (e) { out.ai = { ok: false, error: String(e.message || e) }; }
    if (out.ai.ok) {
      try {
        const r = await callModel({
          messages: [{ role: "user", content: "해외 비중을 80으로 바꿔 줘" }], max_tokens: 200,
          tools: [{ type: "function", function: { name: "adjust_blueprint", description: "설계도 비율 변경", parameters: { type: "object", properties: { change_type: { type: "string" }, target: { type: "string" }, value: { type: "number" } }, required: ["change_type", "target"] } } }],
          tool_choice: "auto"
        }, 20000);
        const m = r.json && r.json.choices && r.json.choices[0] && r.json.choices[0].message;
        out.tools = { ok: r.status === 200, called: !!(m && m.tool_calls && m.tool_calls.length), status: r.status };
      } catch (e) { out.tools = { ok: false, error: String(e.message || e) }; }
    }
  }
  res.status(200).json(out);
}
