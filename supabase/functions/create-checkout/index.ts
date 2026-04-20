import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // REQUIRE authenticated user — no anonymous checkouts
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

    const { priceId, returnUrl, environment } = await req.json();
    if (!priceId || typeof priceId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(priceId)) {
      return new Response(JSON.stringify({ error: "Invalid priceId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const env = ((environment as string) || "sandbox") as StripeEnv;
    const stripe = createStripeClient(env);

    // Require complete shipping profile before allowing checkout
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, cpf, phone, zip_code, street, number, neighborhood, city, state")
      .eq("user_id", user.id)
      .maybeSingle();

    const required = ["full_name", "cpf", "phone", "zip_code", "street", "number", "neighborhood", "city", "state"];
    const missing = required.filter((f) => {
      const v = profile?.[f as keyof typeof profile];
      return typeof v !== "string" || v.trim().length === 0;
    });
    if (missing.length > 0) {
      return new Response(
        JSON.stringify({ error: "Complete seus dados de entrega antes de pagar.", missing }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const prices = await stripe.prices.list({ lookup_keys: [priceId] });
    if (!prices.data.length) {
      return new Response(JSON.stringify({ error: "Price not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const stripePrice = prices.data[0];
    const isRecurring = stripePrice.type === "recurring";

    // Prevent duplicate active subscription on the same product
    if (isRecurring) {
      const { data: existing } = await supabase
        .from("subscriptions")
        .select("id, status, current_period_end")
        .eq("user_id", user.id)
        .eq("environment", env)
        .in("status", ["active", "trialing"])
        .maybeSingle();
      if (existing) {
        return new Response(
          JSON.stringify({
            error: "Você já tem uma assinatura ativa. Gerencie pelo painel.",
          }),
          {
            status: 409,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    const shippingMeta = {
      shipping_full_name: profile!.full_name!,
      shipping_cpf: profile!.cpf!,
      shipping_phone: profile!.phone!,
      shipping_zip: profile!.zip_code!,
      shipping_street: profile!.street!,
      shipping_number: profile!.number!,
      shipping_neighborhood: profile!.neighborhood!,
      shipping_city: profile!.city!,
      shipping_state: profile!.state!,
    };

    const session = await stripe.checkout.sessions.create({
      line_items: [{ price: stripePrice.id, quantity: 1 }],
      mode: isRecurring ? "subscription" : "payment",
      ui_mode: "embedded",
      return_url:
        returnUrl ||
        `${req.headers.get("origin")}/assinatura/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      customer_email: user.email,
      metadata: { userId: user.id, ...shippingMeta },
      ...(isRecurring && {
        subscription_data: { metadata: { userId: user.id, ...shippingMeta } },
      }),
    });

    return new Response(JSON.stringify({ clientSecret: session.client_secret }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("create-checkout error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
