import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notifyOrderPaid } from "../_shared/notify.ts";

// Eventos Asaas que indicam pagamento confirmado
const PAID_EVENTS = new Set([
  "PAYMENT_RECEIVED",
  "PAYMENT_CONFIRMED",
]);

serve(async (req) => {
  // Asaas envia POST com JSON
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    // Valida token de autenticação do Asaas — sempre obrigatório
    const expectedToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
    if (!expectedToken) {
      console.error("ASAAS_WEBHOOK_TOKEN não configurado — rejeitando requisição");
      return new Response("Service misconfigured", { status: 503 });
    }
    const receivedToken = req.headers.get("asaas-access-token");
    if (receivedToken !== expectedToken) {
      console.warn("Webhook token inválido:", receivedToken);
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json();
    console.log("Asaas webhook received:", JSON.stringify(body).slice(0, 400));

    const event = body?.event as string;
    const payment = body?.payment;

    if (!event || !payment) {
      return new Response("OK", { status: 200 }); // ignora pings sem dados
    }

    if (!PAID_EVENTS.has(event)) {
      console.log("Ignoring event:", event);
      return new Response("OK", { status: 200 });
    }

    const asaasPaymentId = payment.id as string;
    const externalReference = payment.externalReference as string | undefined;

    if (!asaasPaymentId) {
      return new Response("OK", { status: 200 });
    }

    // Usa service role para atualizar sem RLS
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!,
    );

    // Tenta encontrar pelo externalReference (order_id) primeiro, depois pelo asaas_payment_id
    let orderQuery = supabase
      .from("orders")
      .select("id, status")
      .eq("asaas_payment_id", asaasPaymentId)
      .maybeSingle();

    let { data: order, error } = await orderQuery;

    // Fallback: busca por externalReference se não achou pelo ID do Asaas
    if (!order && externalReference) {
      const fallback = await supabase
        .from("orders")
        .select("id, status")
        .eq("id", externalReference)
        .maybeSingle();
      order = fallback.data;
      error = fallback.error;
    }

    if (error) {
      console.error("DB error:", error.message);
      return new Response("Error", { status: 500 });
    }

    if (!order) {
      console.warn("Order not found for asaas_payment_id:", asaasPaymentId);
      return new Response("OK", { status: 200 }); // não falha para evitar retry infinito
    }

    if (order.status === "paid") {
      console.log("Order already paid:", order.id);
      return new Response("OK", { status: 200 });
    }

    // Atualiza pedido para pago
    const { data: updated, error: updateErr } = await supabase
      .from("orders")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .select("id, total_cents, payment_method, ship_full_name, ship_city, ship_state");

    if (updateErr) {
      console.error("Failed to update order:", updateErr.message);
      return new Response("Error", { status: 500 });
    }

    console.log("Order marked as paid:", order.id);
    if (updated && updated.length > 0) await notifyOrderPaid(supabase, order.id);
    return new Response("OK", { status: 200 });
  } catch (e) {
    console.error("asaas-webhook error:", e);
    return new Response("Error", { status: 500 });
  }
});
