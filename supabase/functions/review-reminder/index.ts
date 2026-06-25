import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const brl = (c: number) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function reminderHtml(nome: string, produtos: { name: string; slug: string; price: number }[]): string {
  const primeiroNome = nome.trim().split(/\s+/)[0] || "cliente";
  const rows = produtos
    .map(
      (p) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #ece3d6;">
          <a href="https://ordocafes.com.br/produtos/${p.slug}"
             style="font-size:14px;font-weight:600;color:#2a2018;text-decoration:none;">
            ${p.name}
          </a>
          <div style="font-size:12px;color:#6f6256;margin-top:2px;">${brl(p.price)}</div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #ece3d6;text-align:right;vertical-align:middle;">
          <a href="https://ordocafes.com.br/produtos/${p.slug}#avaliacoes"
             style="display:inline-block;padding:8px 16px;background:#b45309;color:#faf6f0;border-radius:999px;font-size:12px;font-weight:700;text-decoration:none;letter-spacing:0.03em;">
            Avaliar ★
          </a>
        </td>
      </tr>`,
    )
    .join("");

  return `
  <div style="background:#efe7db;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#faf6f0;border:1px solid #e6ddd0;border-radius:14px;overflow:hidden;color:#2a2018;">
      <div style="background:#1c140e;padding:22px 28px;text-align:center;">
        <div style="color:#f3ede3;font-size:18px;font-weight:700;letter-spacing:6px;">ORDO</div>
        <div style="color:#b9885a;font-size:10px;letter-spacing:5px;margin-top:3px;">CAFÉS ESPECIAIS</div>
      </div>

      <div style="padding:28px 28px 8px;text-align:center;">
        <div style="font-size:22px;font-weight:700;color:#2a2018;">Como foi o café? ☕</div>
        <div style="font-size:14px;color:#6f6256;margin-top:10px;line-height:1.7;">
          Olá, ${primeiroNome}! Já faz alguns dias desde que seu pedido chegou.<br>
          Sua opinião ajuda outras pessoas a escolherem o café certo — leva menos de 1 minuto.
        </div>
      </div>

      <div style="padding:8px 24px 24px;">
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
      </div>

      <div style="padding:18px 28px 26px;text-align:center;border-top:1px solid #ece3d6;">
        <div style="font-size:12px;color:#8a7d6f;line-height:1.7;">
          Dúvidas? Responda este e-mail.<br>
          <a href="https://ordocafes.com.br" style="color:#b9885a;text-decoration:none;">ordocafes.com.br</a>
        </div>
      </div>
    </div>
  </div>`;
}

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM") ?? "Ordo Cafés <vendas@ordocafes.com.br>";
  if (!apiKey) { console.warn("[review-reminder] RESEND_API_KEY ausente"); return; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) console.error("[review-reminder] Resend falhou:", res.status, await res.text());
  else console.log("[review-reminder] e-mail enviado para", to);
}

serve(async (_req) => {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    dayStart.setUTCDate(dayStart.getUTCDate() - 5);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCHours(23, 59, 59, 999);

    // Pedidos pagos criados há 5 dias
    const { data: orders, error } = await admin
      .from("orders")
      .select("id, user_id, ship_full_name")
      .in("status", ["paid", "preparing", "shipped", "delivered"])
      .gte("created_at", dayStart.toISOString())
      .lte("created_at", dayEnd.toISOString());

    if (error) throw error;
    if (!orders || orders.length === 0) {
      console.log("[review-reminder] nenhum pedido encontrado para", dayStart.toISOString());
      return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
    }

    let sent = 0;
    for (const order of orders) {
      if (!order.user_id) continue;

      // Pega e-mail do cliente
      const { data: authUser } = await admin.auth.admin.getUserById(order.user_id);
      const email = authUser?.user?.email;
      if (!email) continue;

      // Busca itens do pedido com produto
      const { data: items } = await admin
        .from("order_items")
        .select("variant_id, product_name")
        .eq("order_id", order.id);
      if (!items || items.length === 0) continue;

      // Pega variant → product (slug e preço) sem FK ambígua
      const variantIds = [...new Set(items.map((i: any) => i.variant_id).filter(Boolean))];
      const { data: variants } = await admin
        .from("product_variants")
        .select("id, price_cents, product_id")
        .in("id", variantIds);

      const productIds = [...new Set((variants ?? []).map((v: any) => v.product_id))];
      const { data: products } = await admin
        .from("products")
        .select("id, name, slug")
        .in("id", productIds);

      if (!products || products.length === 0) continue;

      // Filtra produtos que o cliente ainda não avaliou
      const { data: existingReviews } = await admin
        .from("product_reviews")
        .select("product_id")
        .eq("user_id", order.user_id)
        .in("product_id", productIds);

      const reviewedIds = new Set((existingReviews ?? []).map((r: any) => r.product_id));

      const toReview = products
        .filter((p: any) => !reviewedIds.has(p.id))
        .map((p: any) => {
          const variantId = (variants ?? []).find((v: any) => v.product_id === p.id);
          return { name: p.name, slug: p.slug, price: variantId?.price_cents ?? 0 };
        });

      if (toReview.length === 0) continue;

      const nome = order.ship_full_name ?? "cliente";
      await sendEmail(
        email,
        `${nome.trim().split(/\s+/)[0]}, o que achou do seu café Ordo? ☕`,
        reminderHtml(nome, toReview),
      );
      sent++;
    }

    return new Response(JSON.stringify({ sent }), { status: 200 });
  } catch (e) {
    console.error("[review-reminder] erro:", (e as Error).message);
    return new Response("error", { status: 500 });
  }
});
