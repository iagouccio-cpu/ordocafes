import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notifyOrderPaid } from "../_shared/notify.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PAID_STATUSES = new Set(["RECEIVED", "CONFIRMED"]);

function asaasBase() {
  const env = Deno.env.get("ASAAS_ENV") ?? "sandbox";
  return env === "production"
    ? "https://api.asaas.com/v3"
    : "https://sandbox.asaas.com/api/v3";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: `Bearer ${authHeader}` } } },
    );

    const { data: userData } = await supabase.auth.getUser(authHeader);
    if (!userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { order_id } = await req.json();

    // Busca pedido do usuário
    const { data: order } = await supabase
      .from("orders")
      .select("id, status, asaas_payment_id")
      .eq("id", order_id)
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (!order) {
      return new Response(JSON.stringify({ error: "Pedido não encontrado" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Se já está pago no banco, retorna imediatamente
    if (order.status === "paid") {
      return new Response(JSON.stringify({ paid: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Consulta o Asaas diretamente
    if (!order.asaas_payment_id) {
      return new Response(JSON.stringify({ paid: false, message: "Pagamento ainda não gerado" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("ASAAS_API_KEY");
    const res = await fetch(`${asaasBase()}/payments/${order.asaas_payment_id}`, {
      headers: { "access_token": apiKey!, "Content-Type": "application/json" },
    });
    const payment = await res.json();
    console.log("Asaas payment status:", payment.status, "for", order.asaas_payment_id);

    if (PAID_STATUSES.has(payment.status)) {
      // Atualiza pedido para pago (service role via supabase admin)
      const admin = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SERVICE_ROLE_KEY")!,
      );
      const { data: updated } = await admin.from("orders").update({
        status: "paid",
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", order_id)
        .in("status", ["pending", "pending_payment"])
        .select("id, total_cents, payment_method, ship_full_name, ship_city, ship_state");

      if (updated && updated.length > 0) await notifyOrderPaid(admin, order_id);

      return new Response(JSON.stringify({ paid: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ paid: false, asaasStatus: payment.status }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("check-asaas-payment error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
