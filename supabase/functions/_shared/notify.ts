// E-mails disparados quando uma venda é paga:
//   1) Aviso interno pro dono (SALE_NOTIFY_TO)
//   2) Confirmação pro cliente (e-mail da conta dele)
// Envio via Resend. ⚠️ NUNCA lança erro: falha de e-mail não pode quebrar a
// confirmação do pedido. Secrets: RESEND_API_KEY, SALE_NOTIFY_TO, RESEND_FROM.

const brl = (c?: number | null) =>
  ((c ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const metodoLabel = (m?: string | null) =>
  m === "pix" ? "PIX" : m === "card" ? "Cartão" : (m ?? "—");

async function sendEmail(
  apiKey: string,
  from: string,
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) {
    console.error("[notify] Resend falhou:", res.status, (await res.text()).slice(0, 300), "→", to);
  } else {
    console.log("[notify] e-mail enviado para", to);
  }
}

interface OrderItem {
  product_name?: string | null;
  variant_label?: string | null;
  quantity?: number | null;
  subtotal_cents?: number | null;
}

function ownerHtml(order: any, items: OrderItem[]): string {
  const ref = String(order.id).slice(0, 8);
  const cliente = order.ship_full_name ?? "Cliente";
  const local = [order.ship_city, order.ship_state].filter(Boolean).join("/");
  const linhas = items
    .map((it) => `<li>${it.quantity}× ${it.product_name ?? "Produto"}${it.variant_label ? ` — ${it.variant_label}` : ""}</li>`)
    .join("");
  return `
    <div style="font-family:system-ui,sans-serif;font-size:15px;color:#1a1a1a;line-height:1.6">
      <h2 style="margin:0 0 12px">Nova venda confirmada 🎉</h2>
      <p style="margin:0">
        <strong>Valor:</strong> ${brl(order.total_cents)}<br>
        <strong>Forma:</strong> ${metodoLabel(order.payment_method)}<br>
        <strong>Cliente:</strong> ${cliente}${local ? ` — ${local}` : ""}<br>
        <strong>Pedido:</strong> <code>${ref}</code>
      </p>
      ${linhas ? `<ul style="margin:12px 0 0;padding-left:18px">${linhas}</ul>` : ""}
      <p style="margin:16px 0 0"><a href="https://ordocafes.com.br/admin" style="color:#b45309">Abrir no painel →</a></p>
    </div>`;
}

function customerHtml(order: any, items: OrderItem[]): string {
  const ref = String(order.id).slice(0, 8).toUpperCase();
  const primeiroNome = String(order.ship_full_name ?? "").trim().split(/\s+/)[0] || "tudo bem";
  const retirada = order.shipping_method === "retirada";
  const entregaLinha = retirada
    ? "Retirada — Faria Lima Plaza, Pinheiros/SP"
    : (order.shipping_service ?? "Entrega por transportadora");
  const proximoPasso = retirada
    ? "Avisaremos assim que seu pedido estiver pronto para retirada. Bem rápido — costuma ser no mesmo dia."
    : "Você receberá o código de rastreio assim que despacharmos o seu pedido.";

  const itensRows = items
    .map(
      (it) => `
      <tr>
        <td style="padding:5px 0;font-size:14px;color:#4a4138">${it.quantity}× ${it.product_name ?? "Produto"}${it.variant_label ? ` — ${it.variant_label}` : ""}</td>
        <td style="padding:5px 0;font-size:14px;font-weight:500;text-align:right;color:#2a2018">${brl(it.subtotal_cents)}</td>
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

      <div style="padding:30px 28px 6px;text-align:center;">
        <div style="font-size:22px;font-weight:700;color:#2a2018;">Pedido confirmado ☕</div>
        <div style="font-size:14px;color:#6f6256;margin-top:8px;line-height:1.6;">
          Olá, ${primeiroNome} — recebemos o pagamento e já estamos preparando o seu café.
        </div>
      </div>

      <div style="padding:18px 24px 4px;">
        <div style="background:#ffffff;border:1px solid #ece3d6;border-radius:12px;padding:16px 18px;">
          <div style="font-size:11px;letter-spacing:2px;color:#b9885a;font-weight:700;margin-bottom:8px;">PEDIDO #${ref}</div>
          <table style="width:100%;border-collapse:collapse;">${itensRows}</table>
          <table style="width:100%;border-collapse:collapse;border-top:1px solid #ece3d6;margin-top:8px;">
            <tr>
              <td style="padding:10px 0 0;font-size:15px;font-weight:700;">Total</td>
              <td style="padding:10px 0 0;font-size:15px;font-weight:700;text-align:right;">${brl(order.total_cents)}</td>
            </tr>
          </table>
          <div style="border-top:1px solid #ece3d6;margin-top:12px;padding-top:12px;font-size:13px;color:#6f6256;line-height:1.7;">
            <div><span style="color:#4a4138;">Pagamento:</span> ${metodoLabel(order.payment_method)}</div>
            <div><span style="color:#4a4138;">Entrega:</span> ${entregaLinha}</div>
          </div>
        </div>
      </div>

      <div style="padding:16px 28px 4px;font-size:13px;color:#6f6256;line-height:1.7;">
        <strong style="color:#2a2018;font-weight:500;">O que acontece agora?</strong><br>${proximoPasso}
      </div>

      <div style="padding:18px 28px 26px;text-align:center;border-top:1px solid #ece3d6;margin-top:14px;">
        <div style="font-size:12px;color:#8a7d6f;line-height:1.7;">
          Dúvidas? É só responder este e-mail.<br>
          <a href="https://ordocafes.com.br" style="color:#b9885a;text-decoration:none;">ordocafes.com.br</a>
        </div>
      </div>
    </div>
  </div>`;
}

/** Carrega o pedido + itens e dispara os dois e-mails. `admin` = client service role. */
export async function notifyOrderPaid(admin: any, orderId: string): Promise<void> {
  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) {
      console.warn("[notify] RESEND_API_KEY ausente — pulando e-mails");
      return;
    }
    const from = Deno.env.get("RESEND_FROM") ?? "Ordo Cafés <vendas@ordocafes.com.br>";
    const ownerTo = Deno.env.get("SALE_NOTIFY_TO") ?? "iago.uccio@gmail.com";

    const { data: order } = await admin
      .from("orders")
      .select("id, user_id, total_cents, payment_method, shipping_method, shipping_service, ship_full_name, ship_city, ship_state")
      .eq("id", orderId)
      .maybeSingle();
    if (!order) {
      console.error("[notify] pedido não encontrado:", orderId);
      return;
    }

    const { data: items } = await admin
      .from("order_items")
      .select("product_name, variant_label, quantity, subtotal_cents")
      .eq("order_id", orderId);
    const itemList: OrderItem[] = items ?? [];

    // Aviso pro dono
    await sendEmail(apiKey, from, ownerTo, `🎉 Nova venda paga — ${brl(order.total_cents)} (${metodoLabel(order.payment_method)})`, ownerHtml(order, itemList));

    // Confirmação pro cliente
    let customerEmail: string | null = null;
    if (order.user_id) {
      const { data: u } = await admin.auth.admin.getUserById(order.user_id);
      customerEmail = u?.user?.email ?? null;
    }
    if (customerEmail) {
      await sendEmail(apiKey, from, customerEmail, "Seu pedido está confirmado ☕", customerHtml(order, itemList));
    } else {
      console.warn("[notify] sem e-mail do cliente para o pedido", orderId);
    }
  } catch (e) {
    console.error("[notify] erro ao notificar pedido pago:", (e as Error).message);
  }
}
