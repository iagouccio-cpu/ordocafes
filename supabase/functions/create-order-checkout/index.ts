import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: `Bearer ${authHeader}` } } },
    );

    const { data: userData, error: userError } = await supabase.auth.getUser(authHeader);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    const { order_id, returnUrl, environment, payment_method } = await req.json();
    if (!order_id || typeof order_id !== "string") {
      return new Response(JSON.stringify({ error: "order_id obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load order + items + variants
    console.log("Looking for order", { order_id, user_id: user.id });

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .in("status", ["pending", "pending_payment"])
      .maybeSingle();
    console.log("Order lookup:", { found: !!order, orderErr: orderErr?.message });

    if (orderErr || !order) {
      return new Response(
        JSON.stringify({ error: `Pedido não encontrado ou já processado${orderErr ? `: ${orderErr.message}` : ""}` }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const env = ((environment as string) || "sandbox") as StripeEnv;
    const stripe = createStripeClient(env);

    // ── Busca preços reais do banco — nunca confiar nos valores do cliente ──
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!,
    );
    const orderItemsArr = (order.order_items as any[]) ?? [];
    console.log("order_items count:", orderItemsArr.length);

    const variantIds = orderItemsArr.map((i: any) => i.variant_id).filter(Boolean);
    const { data: variants } = await adminClient
      .from("product_variants")
      .select("id, price_cents")
      .in("id", variantIds);
    const priceMap: Record<string, number> = Object.fromEntries(
      (variants ?? []).map((v: any) => [v.id, v.price_cents]),
    );

    let lineItems: any[];

    if (orderItemsArr.length > 0) {
      lineItems = orderItemsArr
        .filter((item: any) => item.quantity > 0)
        .map((item: any) => {
          const realPrice = priceMap[item.variant_id] ?? item.unit_price_cents;
          return {
            price_data: {
              currency: "brl",
              unit_amount: Math.round(realPrice),
              product_data: {
                name: `${item.product_name ?? "Produto"} — ${item.variant_label ?? ""}`.trim(),
              },
            },
            quantity: item.quantity,
          };
        });
    } else {
      // Fallback: single line item (sem variant_id)
      lineItems = [{
        price_data: {
          currency: "brl",
          unit_amount: Math.round(order.subtotal_cents ?? order.total_cents),
          product_data: { name: "Ordo Cafés — Pedido" },
        },
        quantity: 1,
      }];
    }

    if (lineItems.length === 0 || lineItems.every((l: any) => l.price_data.unit_amount <= 0)) {
      return new Response(JSON.stringify({ error: "Pedido sem itens válidos" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Desconto: aplicado como cupom Stripe (amount_off) logo antes de criar a sessão.
    // ⚠️ NUNCA como line item negativo — o Stripe rejeita unit_amount < 0
    // com "Invalid non-negative integer", quebrando o checkout no cartão.
    const discountCents: number = Math.round(order.discount_cents ?? 0);

    // Add shipping as a separate line item if applicable
    const shippingCents = order.shipping_cents ?? order.shipping_cost_cents ?? 0;
    if (shippingCents > 0) {
      lineItems.push({
        price_data: {
          currency: "brl",
          unit_amount: Math.round(shippingCents),
          product_data: {
            name: `Frete — ${order.shipping_service ?? "Entrega"}`,
          },
        },
        quantity: 1,
      });
    }

    const origin = req.headers.get("origin") ?? "https://ordocafes.com.br";
    const effectiveReturnUrl = returnUrl || `${origin}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}`;

    console.log("Creating Stripe session", {
      env,
      payment_method,
      lineItemsCount: lineItems.length,
      returnUrl: effectiveReturnUrl,
    });

    // For PIX: explicit payment_method_types; for card: let Stripe manage automatically
    const sessionParams: Parameters<typeof stripe.checkout.sessions.create>[0] = {
      line_items: lineItems,
      mode: "payment",
      ui_mode: "embedded",
      return_url: effectiveReturnUrl,
      customer_email: user.email,
      metadata: { order_id, user_id: user.id },
    };

    (sessionParams as any).payment_method_types = payment_method === "pix" ? ["pix"] : ["card"];

    // Desconto via cupom Stripe (substitui o antigo line item negativo).
    if (discountCents > 0) {
      const itemsTotal = lineItems.reduce(
        (sum: number, li: any) => sum + li.price_data.unit_amount * li.quantity,
        0,
      );
      const amountOff = Math.min(discountCents, itemsTotal);
      if (amountOff > 0) {
        const coupon = await stripe.coupons.create({
          amount_off: amountOff,
          currency: "brl",
          duration: "once",
          name: "Desconto",
        });
        (sessionParams as any).discounts = [{ coupon: coupon.id }];
      }
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    console.log("Stripe session created", { sessionId: session.id, status: session.status });

    // Save session ID to order
    await supabase
      .from("orders")
      .update({
        stripe_session_id: session.id,
        payment_method: payment_method === "pix" ? "pix" : "card",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    return new Response(
      JSON.stringify({ clientSecret: session.client_secret, sessionId: session.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("create-order-checkout error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
