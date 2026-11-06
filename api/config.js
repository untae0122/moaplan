// 브라우저에 공개해도 되는 설정만 돌려준다 (Supabase anon 키는 공개용 키)
import { ENV } from "./_lib.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    supabaseUrl: ENV.sbUrl || null,
    supabaseAnonKey: ENV.sbAnon || null,
    ai: !!ENV.bazeKey,
    model: ENV.bazeKey ? ENV.bazeModel : null,
    kakao: ENV.kakao
  });
}
