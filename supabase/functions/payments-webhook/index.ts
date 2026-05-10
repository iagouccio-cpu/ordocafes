import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type StripeEnv, verifyWebhook } from "../_shared/stripe.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function upsertSubscription(sub: any, env: StripeEnv) {
  const userId = sub.metadata?.userId;
  if (!userId) {
    console.error("No userId in subscription metadata:", sub.id);
    return;
  }
  const item = sub.items?.data?.[0];
  const priceId = item?.price?.metadata?.lovable_external_id || item?.price?.id;
  const productId = item?.price?.product;
  const periodStart = sub.current_period_start;
  const periodEnd = sub.current_period_end;

  await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_subscription_id: sub.id,
      stripe_customer_id: sub.customer,
      product_id: productId,
      price_id: priceId,
      status: sub.status,
      current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end || false,
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
}

async function handleCheckoutCompleted(session: any) {
  const orderId = session.metadata?.order_id;
  const kind = session.metadata?.order_kind;
  if (!orderId || kind !== "ecommerce") {
    console.log("checkout completed (non-order session):", session.id);
    return;
  }

  if (session.payment_status !== "paid") {
    console.log("checkout completed but not paid yet:", session.id, session.payment_status);
    return;
  }

  // Fetch the order and items
  const { data: order } = await supabase
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) {
    console.error("order not found:", orderId);
    return;
  }
  if (order.status === "paid" || order.status === "preparing" || order.status === "shipped" || order.status === "delivered") {
    console.log("order already processed:", orderId);
    return;
  }

  // Determine payment_method (card | pix)
  let paymentMethod: string | null = null;
  const pmTypes: string[] = session.payment_method_types ?? [];
  if (session.payment_intent && typeof session.payment_intent === "object") {
    paymentMethod = session.payment_intent.payment_method_types?.[0] ?? null;
  }
  if (!paymentMethod && pmTypes.length === 1) paymentMethod = pmTypes[0];

  // Update order
  await supabase
    .from("orders")
    .update({
      status: "paid",
      payment_method: paymentMethod,
      stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);

  // Decrement stock atomically per item
  const { data: items } = await supabase
    .from("order_items")
    .select("variant_id, quantity")
    .eq("order_id", orderId);
  for (const it of items ?? []) {
    if (!it.variant_id) continue;
    const { data: v } = await supabase
      .from("product_variants")
      .select("stock_qty")
      .eq("id", it.variant_id)
      .maybeSingle();
    if (v) {
      const newQty = Math.max(0, (v.stock_qty ?? 0) - it.quantity);
      await supabase.from("product_variants").update({ stock_qty: newQty }).eq("id", it.variant_id);
    }
  }
  console.log("order paid + stock updated:", orderId);
}

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const url = new URL(req.url);
  const env = ((url.searchParams.get("env") as StripeEnv) || "sandbox") as StripeEnv;

  try {
    const event = await verifyWebhook(req, env);
    console.log("event:", event.type, "env:", env);

    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await upsertSubscription(event.data.object, env);
        break;
      case "customer.subscription.deleted":
        await supabase
          .from("subscriptions")
          .update({ status: "canceled", updated_at: new Date().toISOString() })
          .eq("stripe_subscription_id", event.data.object.id)
          .eq("environment", env);
        break;
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object);
        break;
      case "invoice.payment_failed":
        console.log("payment failed:", event.data.object.id);
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("webhook error:", e);
    return new Response("Webhook error", { status: 400 });
  }
});
