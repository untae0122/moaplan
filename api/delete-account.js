// 내 데이터 모두 삭제 (ONRQ-7): 계정·설계도·체크인 삭제, 사용 기록은 익명으로만 남김
import { createClient } from "@supabase/supabase-js";
import { ENV, getUser } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: "login_required" });
  if (!ENV.sbService) return res.status(503).json({ error: "service_key_missing" });
  const admin = createClient(ENV.sbUrl, ENV.sbService, { auth: { persistSession: false } });
  try {
    await admin.from("events").update({ user_id: null, props: {} }).eq("user_id", user.id);
    await admin.from("feedback").update({ user_id: null }).eq("user_id", user.id);
    await admin.from("user_state").delete().eq("user_id", user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
