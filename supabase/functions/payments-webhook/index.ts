import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type StripeEnv, verifyWebhook } from "../_shared/stripe.ts";
import { notifyOrderPaid } from "../_shared/notify.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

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
      case "checkout.session.completed": {
        const session = event.data.object;
        const orderId = session.metadata?.order_id;
        if (orderId) {
          // .select() retorna as linhas afetadas → só notifica se houve transição
          // (evita e-mail duplicado em reenvios do mesmo evento do Stripe).
          const { data: updated } = await supabase
            .from("orders")
            .update({
              status: "paid",
              stripe_payment_intent_id: session.payment_intent ?? null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", orderId)
            .in("status", ["pending", "pending_payment"])
            .select("id, total_cents, payment_method, ship_full_name, ship_city, ship_state");
          console.log("order paid:", orderId);
          if (updated && updated.length > 0) await notifyOrderPaid(supabase, orderId);
        } else {
          console.log("checkout completed (subscription):", session.id);
        }
        break;
      }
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
