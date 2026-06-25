/**
 * welcome-email
 * Dispara e-mail de boas-vindas 1 dia após a primeira compra confirmada.
 * Agendar via pg_cron: SELECT cron.schedule('welcome-email','0 10 * * *','SELECT net.http_post(...)');
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM") ?? "Ordo Cafés <vendas@ordocafes.com.br>";
  if (!apiKey) { console.warn("[welcome-email] RESEND_API_KEY ausente"); return false; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) { console.error("[welcome-email] Resend erro:", res.status, await res.text()); return false; }
  return true;
}

function html(nome: string): string {
  const first = nome.trim().split(/\s+/)[0] || "cliente";
  return `
  <div style="background:#efe7db;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#faf6f0;border:1px solid #e6ddd0;border-radius:14px;overflow:hidden;color:#2a2018;">
      <div style="background:#1c140e;padding:22px 28px;text-align:center;">
        <div style="color:#f3ede3;font-size:18px;font-weight:700;letter-spacing:6px;">ORDO</div>
        <div style="color:#b9885a;font-size:10px;letter-spacing:5px;margin-top:3px;">CAFÉS ESPECIAIS</div>
      </div>
      <div style="padding:32px 28px 24px;text-align:center;">
        <div style="font-size:24px;font-weight:700;">Obrigado, ${first}! ☕</div>
        <p style="font-size:14px;color:#6f6256;margin-top:14px;line-height:1.75;">
          Seu pedido está sendo preparado com cuidado.<br>
          Torramos em pequenos lotes e enviamos em até 7 dias úteis — o café vai chegar fresquinho.
        </p>
        <p style="font-size:14px;color:#6f6256;line-height:1.75;">
          Enquanto isso, aproveita pra conhecer nosso blog com dicas de preparo e origem dos grãos.
        </p>
        <a href="https://ordocafes.com.br/blog"
           style="display:inline-block;margin-top:20px;padding:12px 28px;background:#b45309;color:#faf6f0;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;">
          Ler o blog Ordo →
        </a>
      </div>
      <div style="padding:16px 28px 24px;text-align:center;border-top:1px solid #ece3d6;">
        <p style="font-size:12px;color:#8a7d6f;margin:0;">
          Dúvidas? Responda este e-mail. ·
          <a href="https://ordocafes.com.br" style="color:#b9885a;text-decoration:none;">ordocafes.com.br</a>
        </p>
      </div>
    </div>
  </div>`;
}

serve(async (_req) => {
  try {
    // Pedidos pagos criados ontem (janela de 24h)
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCDate(dayStart.getUTCDate() - 1);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const { data: orders, error } = await admin
      .from("orders")
      .select("id, user_id, ship_full_name")
      .in("status", ["paid", "preparing", "shipped", "delivered"])
      .gte("created_at", dayStart.toISOString())
      .lte("created_at", dayEnd.toISOString());

    if (error) throw error;
    if (!orders?.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

    let sent = 0;
    for (const order of orders) {
      if (!order.user_id) continue;

      // Verifica se é a primeira compra (evita e-mail de boas-vindas pra recompras)
      const { count } = await admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", order.user_id)
        .in("status", ["paid", "preparing", "shipped", "delivered"])
        .lt("created_at", dayEnd.toISOString());

      if ((count ?? 0) > 1) continue; // não é a primeira compra

      const { data: authUser } = await admin.auth.admin.getUserById(order.user_id);
      const email = authUser?.user?.email;
      if (!email) continue;

      const ok = await sendEmail(
        email,
        `Seu café Ordo está a caminho, ${(order.ship_full_name ?? "").trim().split(/\s+/)[0] || "cliente"}! ☕`,
        html(order.ship_full_name ?? "cliente"),
      );
      if (ok) sent++;
    }

    return new Response(JSON.stringify({ sent }), { status: 200 });
  } catch (e) {
    console.error("[welcome-email]", (e as Error).message);
    return new Response("error", { status: 500 });
  }
});
