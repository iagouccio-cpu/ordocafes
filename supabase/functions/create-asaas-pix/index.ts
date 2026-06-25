import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function asaasBase(): string {
  const env = Deno.env.get("ASAAS_ENV") ?? "sandbox";
  return env === "production"
    ? "https://api.asaas.com/v3"          // prod: sem /api
    : "https://sandbox.asaas.com/api/v3"; // sandbox: com /api
}

async function asaasFetch(path: string, options: RequestInit = {}) {
  const apiKey = Deno.env.get("ASAAS_API_KEY");
  if (!apiKey) throw new Error("ASAAS_API_KEY não configurada");

  const res = await fetch(`${asaasBase()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "access_token": apiKey,
      ...(options.headers ?? {}),
    },
  });

  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const msg = body?.errors?.[0]?.description ?? body?.message ?? `HTTP ${res.status}`;
    throw new Error(`Asaas ${path}: ${msg}`);
  }
  return body;
}

/** Encontra ou cria cliente no Asaas pelo externalReference (user_id) */
async function findOrCreateCustomer(userId: string, name: string, email: string, cpfCnpj: string): Promise<string> {
  // Busca cliente existente
  const search = await asaasFetch(`/customers?externalReference=${encodeURIComponent(userId)}&limit=1`);
  if (search.data?.length > 0) {
    const existing = search.data[0];
    // Se ainda não tem CPF e agora temos, atualiza
    if (!existing.cpfCnpj && cpfCnpj) {
      await asaasFetch(`/customers/${existing.id}`, {
        method: "PUT",
        body: JSON.stringify({ cpfCnpj }),
      });
    }
    return existing.id;
  }

  // Cria novo cliente com CPF
  const payload: Record<string, string> = {
    name: name || email,
    email,
    externalReference: userId,
  };
  if (cpfCnpj) payload.cpfCnpj = cpfCnpj;

  const customer = await asaasFetch("/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return customer.id;
}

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

    const { order_id, cpf } = await req.json();
    if (!order_id) {
      return new Response(JSON.stringify({ error: "order_id obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Busca pedido
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .in("status", ["pending", "pending_payment"])
      .maybeSingle();

    if (orderErr || !order) {
      return new Response(
        JSON.stringify({ error: `Pedido não encontrado${orderErr ? `: ${orderErr.message}` : ""}` }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── Recalcula total server-side com preços reais do banco ────────────
    // Nunca confiar no total_cents armazenado pelo cliente
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!,
    );
    // ⚠️ order_items tem DUAS FKs para product_variants (variant_id novo +
    // product_variant_id legado), então o embed precisa nomear a FK explicitamente,
    // senão o PostgREST retorna PGRST201 (ambíguo) e o subtotal vira 0.
    const { data: orderItems, error: itemsErr } = await adminClient
      .from("order_items")
      .select("quantity, variant_id, product_variants!order_items_variant_id_fkey(price_cents)")
      .eq("order_id", order_id);
    if (itemsErr) {
      console.error("create-asaas-pix order_items query error:", itemsErr.message);
      return new Response(
        JSON.stringify({ error: `Erro ao ler itens do pedido: ${itemsErr.message}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const realSubtotal = (orderItems ?? []).reduce((sum: number, item: any) => {
      const price = item.product_variants?.price_cents ?? 0;
      return sum + price * item.quantity;
    }, 0);
    const shippingCents: number = order.shipping_cents ?? 0;
    const discountCents: number = order.discount_cents ?? 0;
    const realTotal = realSubtotal + shippingCents - discountCents;

    if (realTotal <= 0) {
      return new Response(JSON.stringify({ error: "Valor do pedido inválido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const totalReais = realTotal / 100;

    // Se já existe um pagamento Asaas para este pedido, reutiliza
    if (order.asaas_payment_id) {
      console.log("Reusing existing Asaas payment:", order.asaas_payment_id);
      const qr = await asaasFetch(`/payments/${order.asaas_payment_id}/pixQrCode`);
      return new Response(
        JSON.stringify({
          paymentId: order.asaas_payment_id,
          qrCodeImage: qr.encodedImage,
          qrCodePayload: qr.payload,
          expirationDate: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          value: totalReais,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Encontra ou cria cliente Asaas
    const userName = user.user_metadata?.full_name ?? user.user_metadata?.name ?? "";
    const cpfClean = (cpf as string | undefined)?.replace(/\D/g, "") ?? "";
    const customerId = await findOrCreateCustomer(user.id, userName, user.email!, cpfClean);
    console.log("Asaas customer:", customerId);

    // Data de vencimento = hoje + 1 dia
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 1);
    const dueDateStr = dueDate.toISOString().split("T")[0]; // YYYY-MM-DD

    // Cria nova cobrança PIX
    const payment = await asaasFetch("/payments", {
      method: "POST",
      body: JSON.stringify({
        customer: customerId,
        billingType: "PIX",
        value: totalReais,
        dueDate: dueDateStr,
        description: `Ordo Cafés — Pedido ${order_id.slice(0, 8)}`,
        externalReference: order_id,
      }),
    });
    console.log("Asaas payment created:", payment.id, "status:", payment.status);

    // Busca QR code PIX
    const qr = await asaasFetch(`/payments/${payment.id}/pixQrCode`);
    console.log("PIX QR code fetched, payload length:", qr.payload?.length);

    // Salva asaas_payment_id e asaas_customer_id no pedido
    await supabase
      .from("orders")
      .update({
        asaas_payment_id: payment.id,
        asaas_customer_id: customerId,
        payment_method: "pix",
        status: "pending_payment",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    return new Response(
      JSON.stringify({
        paymentId: payment.id,
        qrCodeImage: qr.encodedImage,   // base64 PNG
        qrCodePayload: qr.payload,       // string "Copia e Cola"
        expirationDate: qr.expirationDate,
        value: totalReais,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("create-asaas-pix error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
