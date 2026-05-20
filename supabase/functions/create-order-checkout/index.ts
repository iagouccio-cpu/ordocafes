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
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*, order_items(*, product_variants(price_cents))")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .in("status", ["pending", "pending_payment"])
      .maybeSingle();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Pedido não encontrado ou já processado" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const env = ((environment as string) || "sandbox") as StripeEnv;
    const stripe = createStripeClient(env);

    // Build line items from order_items
    const lineItems = (order.order_items as any[]).map((item: any) => ({
      price_data: {
        currency: "brl",
        unit_amount: item.unit_price_cents,
        product_data: {
          name: `${item.product_name ?? "Produto"} — ${item.variant_label ?? ""}`.trim(),
        },
      },
      quantity: item.quantity,
    }));

    // Add shipping as a separate line item if applicable
    const shippingCents = order.shipping_cents ?? order.shipping_cost_cents ?? 0;
    if (shippingCents > 0) {
      lineItems.push({
        price_data: {
          currency: "brl",
          unit_amount: shippingCents,
          product_data: {
            name: `Frete — ${order.shipping_service ?? "Entrega"}`,
          },
        },
        quantity: 1,
      });
    }

    const origin = req.headers.get("origin") ?? "https://ordocafes.com.br";
    const methodTypes = payment_method === "pix" ? ["pix"] : ["card"];
    const session = await stripe.checkout.sessions.create({
      line_items: lineItems,
      mode: "payment",
      payment_method_types: methodTypes,
      ui_mode: "embedded",
      return_url:
        returnUrl || `${origin}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      customer_email: user.email,
      metadata: {
        order_id,
        user_id: user.id,
      },
      ...(payment_method !== "pix" && {
        payment_method_options: {
          card: {
            installments: { enabled: true },
            request_three_d_secure: "automatic",
          },
        },
      }),
    });

    // Save session ID to order
    await supabase
      .from("orders")
      .update({
        stripe_session_id: session.id,
        payment_method: payment_method === "pix" ? "pix" : "card",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    return new Response(JSON.stringify({ clientSecret: session.client_secret }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("create-order-checkout error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
