import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, corsHeaders } from "../_shared/stripe.ts";

interface CartItemInput {
  variantId: string;
  quantity: number;
}

interface ShippingInput {
  method: "pickup" | "melhor_envio";
  full_name: string;
  phone: string;
  cpf?: string;
  zip_code?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: `Bearer ${authHeader}` } } },
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser(authHeader);
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);
    const user = userData.user;

    const body = await req.json();
    const items: CartItemInput[] = Array.isArray(body.items) ? body.items : [];
    const shipping: ShippingInput = body.shipping;
    const environment = (body.environment === "live" ? "live" : "sandbox") as StripeEnv;
    const returnUrl: string = body.returnUrl;

    if (items.length === 0) return json({ error: "Carrinho vazio" }, 400);
    if (!shipping || !shipping.method || !["pickup", "melhor_envio"].includes(shipping.method)) {
      return json({ error: "Método de entrega inválido" }, 400);
    }
    if (!shipping.full_name?.trim() || !shipping.phone?.trim()) {
      return json({ error: "Nome e telefone obrigatórios" }, 400);
    }
    if (shipping.method === "melhor_envio") {
      const required = ["zip_code", "street", "number", "neighborhood", "city", "state"] as const;
      for (const f of required) {
        if (!shipping[f]?.toString().trim()) {
          return json({ error: `Campo de endereço obrigatório: ${f}` }, 400);
        }
      }
    }

    // Use service-role to read products/variants ignoring RLS for active filter on disabled-public products if any
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const variantIds = items.map((i) => i.variantId);
    const { data: variants, error: vErr } = await admin
      .from("product_variants")
      .select("id, product_id, weight_grams, grind, price_cents, stock_qty, active, products(name, slug)")
      .in("id", variantIds);
    if (vErr || !variants) return json({ error: "Erro ao buscar produtos" }, 500);

    let subtotalCents = 0;
    const orderItems: Array<{
      variant_id: string;
      product_name: string;
      variant_label: string;
      unit_price_cents: number;
      quantity: number;
      subtotal_cents: number;
    }> = [];
    const lineItems: Array<{
      price_data: {
        currency: string;
        product_data: { name: string; description?: string };
        unit_amount: number;
      };
      quantity: number;
    }> = [];

    for (const item of items) {
      const v = variants.find((x: any) => x.id === item.variantId);
      if (!v || !v.active) return json({ error: "Produto indisponível" }, 400);
      if (item.quantity <= 0 || item.quantity > 50) return json({ error: "Quantidade inválida" }, 400);
      if (v.stock_qty < item.quantity) {
        return json({ error: `Estoque insuficiente para ${(v as any).products?.name}` }, 409);
      }
      const wLabel = v.weight_grams >= 1000 ? `${v.weight_grams / 1000}kg` : `${v.weight_grams}g`;
      const grindLabel = v.grind ? ` · ${v.grind === "moido" ? "moído" : "grãos"}` : "";
      const variantLbl = `${wLabel}${grindLabel}`;
      const productName = (v as any).products?.name ?? "Produto";
      const lineSubtotal = v.price_cents * item.quantity;
      subtotalCents += lineSubtotal;

      orderItems.push({
        variant_id: v.id,
        product_name: productName,
        variant_label: variantLbl,
        unit_price_cents: v.price_cents,
        quantity: item.quantity,
        subtotal_cents: lineSubtotal,
      });

      lineItems.push({
        price_data: {
          currency: "brl",
          product_data: { name: `${productName} — ${variantLbl}` },
          unit_amount: v.price_cents,
        },
        quantity: item.quantity,
      });
    }

    const shippingCents = shipping.method === "pickup" ? 0 : 0; // melhor_envio price comes from frontend later
    const totalCents = subtotalCents + shippingCents;

    if (shippingCents > 0) {
      lineItems.push({
        price_data: {
          currency: "brl",
          product_data: { name: "Frete" },
          unit_amount: shippingCents,
        },
        quantity: 1,
      });
    }

    // Create order in pending_payment first
    const { data: order, error: oErr } = await admin
      .from("orders")
      .insert({
        user_id: user.id,
        status: "pending_payment",
        subtotal_cents: subtotalCents,
        shipping_cents: shippingCents,
        total_cents: totalCents,
        shipping_method: shipping.method,
        ship_full_name: shipping.full_name,
        ship_phone: shipping.phone,
        ship_cpf: shipping.cpf ?? null,
        ship_zip: shipping.zip_code ?? null,
        ship_street: shipping.street ?? null,
        ship_number: shipping.number ?? null,
        ship_complement: shipping.complement ?? null,
        ship_neighborhood: shipping.neighborhood ?? null,
        ship_city: shipping.city ?? null,
        ship_state: shipping.state ?? null,
      })
      .select("id")
      .single();
    if (oErr || !order) {
      console.error("order insert error:", oErr);
      return json({ error: "Erro ao criar pedido" }, 500);
    }

    const itemsToInsert = orderItems.map((it) => ({ ...it, order_id: order.id }));
    const { error: iErr } = await admin.from("order_items").insert(itemsToInsert);
    if (iErr) {
      console.error("order_items error:", iErr);
      return json({ error: "Erro ao salvar itens" }, 500);
    }

    const stripe = createStripeClient(environment);
    const session = await stripe.checkout.sessions.create({
      line_items: lineItems,
      mode: "payment",
      ui_mode: "embedded",
      payment_method_types: ["card", "pix"],
      return_url: returnUrl || `${req.headers.get("origin")}/pedido/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      customer_email: user.email,
      metadata: {
        order_id: order.id,
        user_id: user.id,
        order_kind: "ecommerce",
      },
    });

    await admin
      .from("orders")
      .update({ stripe_session_id: session.id })
      .eq("id", order.id);

    return json({ clientSecret: session.client_secret, orderId: order.id });
  } catch (e) {
    console.error("create-order-checkout error:", e);
    return json({ error: (e as Error).message }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
