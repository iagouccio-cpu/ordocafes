/**
 * reengagement-email
 * Manda e-mail pra clientes sem recompra em 30+ dias.
 * Agendar via pg_cron: todo dia às 10h.
 * Usa coupon ORDO10 como incentivo de retorno.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const REENGAGEMENT_DAYS = 30;
const COUPON = "VOLTEI10"; // 10% de desconto pra quem volta — criar no Stripe

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM") ?? "Ordo Cafés <vendas@ordocafes.com.br>";
  if (!apiKey) { console.warn("[reengagement-email] RESEND_API_KEY ausente"); return false; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) { console.error("[reengagement-email] Resend erro:", res.status, await res.text()); return false; }
  return true;
}

function html(nome: string, coupon: string): string {
  const first = nome.trim().split(/\s+/)[0] || "cliente";
  return `
  <div style="background:#efe7db;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#faf6f0;border:1px solid #e6ddd0;border-radius:14px;overflow:hidden;color:#2a2018;">
      <div style="background:#1c140e;padding:22px 28px;text-align:center;">
        <div style="color:#f3ede3;font-size:18px;font-weight:700;letter-spacing:6px;">ORDO</div>
        <div style="color:#b9885a;font-size:10px;letter-spacing:5px;margin-top:3px;">CAFÉS ESPECIAIS</div>
      </div>
      <div style="padding:32px 28px 16px;text-align:center;">
        <div style="font-size:24px;font-weight:700;">${first}, saudades do seu café ☕</div>
        <p style="font-size:14px;color:#6f6256;margin-top:14px;line-height:1.75;">
          Faz um tempo que a gente não te vê por aqui.<br>
          Preparamos um cupom exclusivo pra você voltar com desconto:
        </p>
        <div style="margin:20px auto;max-width:220px;background:#1c140e;border:2px dashed rgba(201,102,63,0.6);border-radius:10px;padding:14px 20px;text-align:center;">
          <div style="font-size:11px;color:rgba(250,246,240,0.5);letter-spacing:0.14em;text-transform:uppercase;margin-bottom:4px;">Seu cupom</div>
          <div style="font-family:Georgia,serif;font-size:26px;font-weight:900;color:#c9663f;letter-spacing:0.08em;">${coupon}</div>
          <div style="font-size:11px;color:rgba(250,246,240,0.5);margin-top:4px;">10% de desconto</div>
        </div>
        <a href="https://ordocafes.com.br/produtos"
           style="display:inline-block;margin-top:20px;padding:12px 28px;background:#b45309;color:#faf6f0;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;">
          Escolher meu café →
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
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - REENGAGEMENT_DAYS);

    // Clientes cuja última compra foi há exatamente REENGAGEMENT_DAYS dias
    // (janela de 24h para não reenviar todo dia)
    const windowStart = new Date(cutoff);
    windowStart.setUTCHours(0, 0, 0, 0);
    const windowEnd = new Date(cutoff);
    windowEnd.setUTCHours(23, 59, 59, 999);

    // Busca user_ids com última compra na janela
    const { data: orders, error } = await admin
      .from("orders")
      .select("user_id, ship_full_name, created_at")
      .in("status", ["paid", "preparing", "shipped", "delivered"])
      .gte("created_at", windowStart.toISOString())
      .lte("created_at", windowEnd.toISOString());

    if (error) throw error;
    if (!orders?.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

    let sent = 0;
    const processed = new Set<string>();

    for (const order of orders) {
      if (!order.user_id || processed.has(order.user_id)) continue;
      processed.add(order.user_id);

      // Verifica se não comprou de novo depois
      const { count } = await admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", order.user_id)
        .in("status", ["paid", "preparing", "shipped", "delivered"])
        .gt("created_at", windowEnd.toISOString());

      if ((count ?? 0) > 0) continue; // voltou a comprar, não reengajar

      const { data: authUser } = await admin.auth.admin.getUserById(order.user_id);
      const email = authUser?.user?.email;
      if (!email) continue;

      const nome = order.ship_full_name ?? "cliente";
      const first = nome.trim().split(/\s+/)[0] || "cliente";
      const ok = await sendEmail(
        email,
        `${first}, preparamos algo especial pra você voltar ☕`,
        html(nome, COUPON),
      );
      if (ok) sent++;
    }

    return new Response(JSON.stringify({ sent }), { status: 200 });
  } catch (e) {
    console.error("[reengagement-email]", (e as Error).message);
    return new Response("error", { status: 500 });
  }
});
