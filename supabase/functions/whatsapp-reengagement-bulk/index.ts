/**
 * whatsapp-reengagement-bulk
 * Disparo único: manda WhatsApp pra TODOS os clientes inativos há 30+ dias.
 * Busca na tabela customers (CRM) onde ficam os telefones.
 * Rodar uma vez só pelo painel do Supabase (botão Test).
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const MIN_INACTIVE_DAYS = 30;

function formatPhone(raw: string): string {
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
  const from = Deno.env.get("TWILIO_WHATSAPP_FROM");

  if (!sid || !token || !from) {
    console.warn("[bulk] Credenciais Twilio ausentes");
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
    console.error("[bulk] Twilio erro:", res.status, await res.text());
    return false;
  }
  return true;
}

serve(async (_req) => {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - MIN_INACTIVE_DAYS);

    // Busca clientes do CRM com telefone e última venda há 30+ dias
    const { data: customers, error } = await admin
      .from("customers")
      .select(`
        id,
        name,
        phone,
        sales (
          id,
          sale_date
        )
      `)
      .not("phone", "is", null)
      .neq("phone", "");

    if (error) throw error;
    if (!customers?.length) {
      return new Response(JSON.stringify({ sent: 0, skipped: 0, reason: "sem clientes com telefone" }), { status: 200 });
    }

    let sent = 0;
    let skipped = 0;

    for (const customer of customers) {
      const sales = (customer.sales ?? []) as { sale_date: string }[];

      // Pula quem nunca comprou
      if (sales.length === 0) { skipped++; continue; }

      // Pega a data da última venda
      const lastSale = sales
        .map((s) => new Date(s.sale_date))
        .sort((a, b) => b.getTime() - a.getTime())[0];

      // Pula quem comprou nos últimos 30 dias
      if (lastSale > cutoff) { skipped++; continue; }

      // Pula quem já recebeu mensagem nos últimos 60 dias
      const logCutoff = new Date();
      logCutoff.setDate(logCutoff.getDate() - 60);
      const { count: alreadySent } = await admin
        .from("whatsapp_logs")
        .select("id", { count: "exact", head: true })
        .eq("phone", formatPhone(customer.phone))
        .gte("sent_at", logCutoff.toISOString());

      if ((alreadySent ?? 0) > 0) { skipped++; continue; }

      const phone = formatPhone(customer.phone);
      const body = message(customer.name ?? "");
      const ok = await sendWhatsApp(phone, body);

      await admin.from("whatsapp_logs").insert({
        phone,
        message_type: "reengagement_bulk",
        status: ok ? "sent" : "error",
        error: ok ? null : "Twilio falhou",
      });

      if (ok) sent++;
      else skipped++;

      // Pausa pra não sobrecarregar a API do Twilio
      await new Promise((r) => setTimeout(r, 300));
    }

    return new Response(JSON.stringify({ sent, skipped }), { status: 200 });
  } catch (e) {
    console.error("[bulk]", (e as Error).message);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500 });
  }
});
