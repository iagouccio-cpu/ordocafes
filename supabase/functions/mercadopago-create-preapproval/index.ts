import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type MPEnv, mpFetch, corsHeaders } from "../_shared/mercadopago.ts";

// Plan reasons + amounts (BRL). Keep here so we don't trust the client.
const PLANS: Record<
  string,
  { reason: string; amount: number; frequency: number; frequency_type: "months" }
> = {
  amber_mensal: {
    reason: "Assinatura Amber — Mensal",
    amount: 189.0,
    frequency: 1,
    frequency_type: "months",
  },
  amber_anual: {
    reason: "Assinatura Amber — Anual",
    amount: 179.0,
    frequency: 12,
    frequency_type: "months",
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) return jsonError("Unauthorized", 401);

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
    const plan_id: string = body.plan_id;
    const environment: MPEnv = body.environment === "live" ? "live" : "sandbox";
    if (!plan_id || !PLANS[plan_id]) {
      return jsonError("Plano inválido", 400);
    }

    const plan = PLANS[plan_id];
    const origin =
      req.headers.get("origin") ?? "https://ordocafes.com.br";

    const startDate = new Date();
    startDate.setMinutes(startDate.getMinutes() + 5); // pequena folga

    const preapprovalPayload = {
      reason: plan.reason,
      external_reference: `${user.id}:${plan_id}`,
      payer_email: user.email,
      back_url: `${origin}/assinatura/sucesso?plan=${plan_id}`,
      auto_recurring: {
        frequency: plan.frequency,
        frequency_type: plan.frequency_type,
        transaction_amount: plan.amount,
        currency_id: "BRL",
        start_date: startDate.toISOString(),
      },
      status: "pending",
    };

    const preapproval = await mpFetch<{
      id: string;
      init_point: string;
    }>(environment, "/preapproval", {
      method: "POST",
      body: JSON.stringify(preapprovalPayload),
    });

    return new Response(
      JSON.stringify({
        preapproval_id: preapproval.id,
        init_point: preapproval.init_point,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("mercadopago-create-preapproval error:", e);
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
