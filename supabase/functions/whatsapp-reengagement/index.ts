/**
 * whatsapp-reengagement
 * Manda mensagem íntima no WhatsApp ~30 dias após a compra pra clientes inativos.
 * Requer: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM
 * Agendar via pg_cron: todo dia às 10h.
 *
 * Setup Twilio:
 *  1. Criar conta em twilio.com
 *  2. Ativar WhatsApp Sandbox (Messaging > Try it out > Send a WhatsApp message)
 *  3. Para produção: registrar número no WhatsApp Business API e criar template aprovado
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const REENGAGEMENT_DAYS = 30;

function formatPhone(raw: string): string {
  // Garante formato internacional +55...
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55")) return `+${digits}`;
  return `+55${digits}`;
}

function message(nome: string): string {
  const first = nome.trim().split(/\s+/)[0] || "pessoal";
  return (
    `Oi, ${first}! 😊 Aqui é da Ordo Cafés.\n\n` +
    `Faz um tempinho desde o seu último pedido e a gente estava pensando em você.\n\n` +
    `Como foi o café? Se tiver qualquer dúvida, sugestão ou quiser pedir de novo, é só falar aqui. ☕\n\n` +
    `https://ordocafes.com.br/produtos`
  );
}

async function sendWhatsApp(to: string, body: string): Promise<boolean> {
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM"); // ex: whatsapp:+14155238886

  if (!sid || !token || !from) {
    console.warn("[whatsapp-reengagement] Credenciais Twilio ausentes");
    return false;
  }

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        From: from,
        To: `whatsapp:${to}`,
        Body: body,
      }),
    },
  );

  if (!res.ok) {
    console.error("[whatsapp-reengagement] Twilio erro:", res.status, await res.text());
    return false;
  }
  return true;
}

serve(async (_req) => {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - REENGAGEMENT_DAYS);
    const windowStart = new Date(cutoff);
    windowStart.setUTCHours(0, 0, 0, 0);
    const windowEnd = new Date(cutoff);
    windowEnd.setUTCHours(23, 59, 59, 999);

    const { data: orders, error } = await admin
      .from("orders")
      .select("user_id, ship_full_name")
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

      // Não reengaja quem voltou a comprar
      const { count: recentOrders } = await admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", order.user_id)
        .in("status", ["paid", "preparing", "shipped", "delivered"])
        .gt("created_at", windowEnd.toISOString());

      if ((recentOrders ?? 0) > 0) continue;

      // Evita reenvio: checa log dos últimos 60 dias
      const logCutoff = new Date();
      logCutoff.setDate(logCutoff.getDate() - 60);
      const { count: alreadySent } = await admin
        .from("whatsapp_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", order.user_id)
        .eq("message_type", "reengagement_30d")
        .gte("sent_at", logCutoff.toISOString());

      if ((alreadySent ?? 0) > 0) continue;

      // Busca telefone no perfil
      const { data: profile } = await admin
        .from("profiles")
        .select("phone")
        .eq("user_id", order.user_id)
        .single();

      if (!profile?.phone) continue;

      const phone = formatPhone(profile.phone);
      const body = message(order.ship_full_name ?? "");
      const ok = await sendWhatsApp(phone, body);

      await admin.from("whatsapp_logs").insert({
        user_id: order.user_id,
        phone,
        message_type: "reengagement_30d",
        status: ok ? "sent" : "error",
        error: ok ? null : "Twilio falhou",
      });

      if (ok) sent++;
    }

    return new Response(JSON.stringify({ sent }), { status: 200 });
  } catch (e) {
    console.error("[whatsapp-reengagement]", (e as Error).message);
    return new Response("error", { status: 500 });
  }
});
