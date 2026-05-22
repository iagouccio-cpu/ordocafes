import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type MPEnv, mpFetch } from "../_shared/mercadopago.ts";

// Service-role client — bypasses RLS to update orders/subscriptions.
const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const STATUS_MAP: Record<string, string> = {
  approved: "paid",
  authorized: "paid",
  pending: "pending_payment",
  in_process: "pending_payment",
  in_mediation: "pending_payment",
  rejected: "failed",
  cancelled: "cancelled",
  refunded: "refunded",
  charged_back: "refunded",
};

serve(async (req) => {
  // MP retries on non-2xx. Always return 200 unless we cannot read the body.
  try {
    const url = new URL(req.url);
    const env: MPEnv =
      (url.searchParams.get("env") as MPEnv) === "live" ? "live" : "sandbox";

    let payload: any = null;
    try {
      payload = await req.json();
    } catch {
      // MP sometimes pings with empty body — acknowledge.
      return new Response("ok");
    }

    const type: string | undefined =
      payload?.type ?? payload?.topic ?? url.searchParams.get("type") ?? undefined;
    const resourceId: string | undefined =
      payload?.data?.id ?? payload?.resource ?? url.searchParams.get("id");

    console.log("mp-webhook", { env, type, resourceId });

    if (!type || !resourceId) {
      return new Response("ok");
    }

    if (type === "payment" || type === "payment.created" || type === "payment.updated") {
      await handlePayment(env, String(resourceId));
    } else if (
      type === "preapproval" ||
      type === "subscription_preapproval"
    ) {
      await handlePreapproval(env, String(resourceId));
    } else if (
      type === "subscription_authorized_payment" ||
      type === "authorized_payment"
    ) {
      // Recurring renewal payment — fetch and log; future: trigger shipping charge
      console.log("renewal payment:", resourceId);
    }

    return new Response("ok");
  } catch (e) {
    console.error("webhook fatal:", e);
    // Return 200 to avoid retry storms on our own bugs; we log to investigate.
    return new Response("ok");
  }
});

async function handlePayment(env: MPEnv, paymentId: string) {
  const payment = await mpFetch<any>(env, `/v1/payments/${paymentId}`);
  const orderId: string | undefined =
    payment?.external_reference || payment?.metadata?.order_id;
  if (!orderId) {
    console.log("payment without order_id:", paymentId);
    return;
  }
  const newStatus = STATUS_MAP[payment.status] ?? "pending_payment";

  await supabaseAdmin
    .from("orders")
    .update({
      status: newStatus,
      mercadopago_payment_id: String(paymentId),
      payment_environment: env,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);

  console.log("order updated:", orderId, "→", newStatus);
}

async function handlePreapproval(env: MPEnv, preapprovalId: string) {
  const pre = await mpFetch<any>(env, `/preapproval/${preapprovalId}`);
  const ref: string = pre?.external_reference ?? "";
  const [userId, planId] = ref.split(":");
  if (!userId) {
    console.log("preapproval without external_reference:", preapprovalId);
    return;
  }

  // MP statuses: pending, authorized, paused, cancelled
  const statusMap: Record<string, string> = {
    authorized: "active",
    pending: "incomplete",
    paused: "paused",
    cancelled: "canceled",
  };
  const status = statusMap[pre.status] ?? pre.status ?? "incomplete";

  const periodEnd: string | null = pre.next_payment_date ?? null;

  // Upsert by mercadopago_preapproval_id
  const { data: existing } = await supabaseAdmin
    .from("subscriptions")
    .select("id")
    .eq("mercadopago_preapproval_id", preapprovalId)
    .maybeSingle();

  if (existing?.id) {
    await supabaseAdmin
      .from("subscriptions")
      .update({
        status,
        current_period_end: periodEnd,
        environment: env,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await supabaseAdmin.from("subscriptions").insert({
      user_id: userId,
      mercadopago_preapproval_id: preapprovalId,
      mercadopago_payer_id: pre.payer_id ? String(pre.payer_id) : null,
      stripe_subscription_id: `mp_${preapprovalId}`, // legacy NOT NULL
      stripe_customer_id: `mp_${pre.payer_id ?? "unknown"}`, // legacy NOT NULL
      product_id: planId ?? "amber",
      price_id: planId ?? "amber_mensal",
      status,
      current_period_end: periodEnd,
      environment: env,
    });
  }

  console.log("subscription upserted:", preapprovalId, "→", status);
}
