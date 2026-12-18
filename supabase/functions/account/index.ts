// Hesap işlemleri: kullanıcının kendi hesabını ve tüm verilerini kalıcı olarak silmesi (KVKK m.7 / m.11)
// POST {action:"delete", confirm:"SİL"} + kullanıcı JWT
import { createClient } from "npm:@supabase/supabase-js@2";

const SB = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ORIGINS = ["https://www.trendtakip.app", "https://trendtakip.app", "https://knkview.vercel.app"];
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ORIGINS.includes(o) ? o : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const H = cors(req.headers.get("origin"));
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...H, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: H });
  if (req.method !== "POST") return json({ error: "yöntem desteklenmiyor" }, 405);
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await SB.auth.getUser(token);
    const user = u?.user;
    if (!user) return json({ error: "giriş gerekli" }, 401);
    const body = await req.json().catch(() => ({}));
    if (body.action !== "delete" || body.confirm !== "SİL") return json({ error: "onay gerekli" }, 400);
    // bağlı tablolar auth.users'a ON DELETE CASCADE ile bağlı: alarmlar, akıllı alarmlar, push, telegram, KAP, durum, yapay zekâ kullanımı
    const { error } = await SB.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    console.error("account", String(e));
    return json({ error: "silinemedi" }, 500);
  }
});
