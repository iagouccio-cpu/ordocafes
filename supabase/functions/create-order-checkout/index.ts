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

    const { order_id, returnUrl, environment } = await req.json();
    if (!order_id || typeof order_id !== "string") {
      return new Response(JSON.stringify({ error: "order_id obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load order + items + variants
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*, order_items(*, product_variants(label, price_cents))")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .eq("status", "pending")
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
          name: item.label_snapshot,
        },
      },
      quantity: item.quantity,
    }));

    // Add shipping as a separate line item if applicable
    if (order.shipping_cost_cents > 0) {
      lineItems.push({
        price_data: {
          currency: "brl",
          unit_amount: order.shipping_cost_cents,
          product_data: {
            name: `Frete — ${order.shipping_service_name ?? "Entrega"}`,
          },
        },
        quantity: 1,
      });
    }

    const origin = req.headers.get("origin") ?? "https://ordocafes.com.br";
    const session = await stripe.checkout.sessions.create({
      line_items: lineItems,
      mode: "payment",
      payment_method_types: ["pix"],
      ui_mode: "embedded",
      return_url:
        returnUrl || `${origin}/minha-conta?pedido={CHECKOUT_SESSION_ID}`,
      customer_email: user.email,
      metadata: {
        order_id,
        user_id: user.id,
      },
    });

    // Save session ID to order
    await supabase
      .from("orders")
      .update({
        stripe_session_id: session.id,
        environment: env,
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
