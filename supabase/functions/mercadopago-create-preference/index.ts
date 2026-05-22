import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type MPEnv, mpFetch, corsHeaders } from "../_shared/mercadopago.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) {
      return jsonError("Unauthorized", 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ??
        Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: `Bearer ${authHeader}` } } },
    );

    const { data: userData, error: userError } =
      await supabase.auth.getUser(authHeader);
    if (userError || !userData.user) return jsonError("Unauthorized", 401);
    const user = userData.user;

    const body = await req.json();
    const order_id: string | undefined = body.order_id;
    const environment: MPEnv = body.environment === "live" ? "live" : "sandbox";
    if (!order_id) return jsonError("order_id obrigatório", 400);

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .in("status", ["pending", "pending_payment"])
      .maybeSingle();

    if (orderErr || !order) {
      return jsonError("Pedido não encontrado ou já processado", 404);
    }

    const items = (order.order_items as any[]).map((it) => ({
      id: it.variant_id ?? it.id,
      title: `${it.product_name ?? "Produto"} — ${it.variant_label ?? ""}`.trim(),
      quantity: it.quantity,
      currency_id: "BRL",
      unit_price: Number((it.unit_price_cents / 100).toFixed(2)),
    }));

    const shippingCents: number = order.shipping_cents ?? 0;

    const origin =
      req.headers.get("origin") ?? "https://ordocafes.com.br";
    const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/mercadopago-webhook?env=${environment}`;

    const preferencePayload: Record<string, unknown> = {
      items,
      external_reference: order_id,
      payer: {
        email: user.email,
        name: order.ship_full_name ?? undefined,
        identification: order.ship_cpf
          ? { type: "CPF", number: String(order.ship_cpf).replace(/\D/g, "") }
          : undefined,
      },
      back_urls: {
        success: `${origin}/pedido/sucesso?order_id=${order_id}`,
        pending: `${origin}/pedido/sucesso?order_id=${order_id}&pending=1`,
        failure: `${origin}/comprar/checkout?order_id=${order_id}&failed=1`,
      },
      auto_return: "approved",
      notification_url: webhookUrl,
      statement_descriptor: "ORDOCAFES",
      metadata: {
        order_id,
        user_id: user.id,
        environment,
      },
      shipments:
        shippingCents > 0
          ? {
              cost: Number((shippingCents / 100).toFixed(2)),
              mode: "not_specified",
            }
          : undefined,
      payment_methods: {
        installments: 12,
      },
    };

    const pref = await mpFetch<{
      id: string;
      init_point: string;
      sandbox_init_point: string;
    }>(environment, "/checkout/preferences", {
      method: "POST",
      body: JSON.stringify(preferencePayload),
    });

    await supabase
      .from("orders")
      .update({
        mercadopago_preference_id: pref.id,
        payment_environment: environment,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    const initPoint =
      environment === "live" ? pref.init_point : pref.sandbox_init_point;

    return new Response(
      JSON.stringify({ preference_id: pref.id, init_point: initPoint }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("mercadopago-create-preference error:", e);
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
