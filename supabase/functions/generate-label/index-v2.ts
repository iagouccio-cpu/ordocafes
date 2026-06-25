import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ME_BASE = "https://melhorenvio.com.br";
const ME_TOKEN_URL = `${ME_BASE}/oauth/token`;
const ADMIN_EMAILS = ["iago.uccio@gmail.com", "iago.uccio+admin@gmail.com"];

async function getAccessToken(admin: ReturnType<typeof createClient>): Promise<string> {
  const { data: row } = await admin
    .from("melhor_envio_tokens")
    .select("access_token, refresh_token, expires_at")
    .eq("id", 1)
    .maybeSingle();

  if (row) {
    const minutesLeft = (new Date(row.expires_at).getTime() - Date.now()) / 60_000;
    if (minutesLeft > 60) return row.access_token;

    try {
      const res = await fetch(ME_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)" },
        body: JSON.stringify({
          grant_type: "refresh_token",
          client_id: Deno.env.get("ME_CLIENT_ID"),
          client_secret: Deno.env.get("ME_CLIENT_SECRET"),
          refresh_token: row.refresh_token,
        }),
      });
      const data = await res.json();
      if (res.ok && data.access_token) {
        const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();
        await admin.from("melhor_envio_tokens").upsert({
          id: 1, access_token: data.access_token,
          refresh_token: data.refresh_token ?? row.refresh_token,
          expires_at: expiresAt, updated_at: new Date().toISOString(),
        });
        return data.access_token;
      }
    } catch { /* usa token atual se ainda valido */ }

    if (minutesLeft > 0) return row.access_token;
  }

  const secret = Deno.env.get("MELHOR_ENVIO_TOKEN");
  if (secret) return secret;
  throw new Error("Melhor Envio nao autorizado.");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SERVICE_ROLE_KEY")!,
  );

  try {
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const authClient = createClient(Deno.env.get("SUPABASE_URL")!, anonKey, {
      global: { headers: { Authorization: `Bearer ${authHeader}` } },
    });
    const { data: { user } } = await authClient.auth.getUser(authHeader);
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const isAdmin = ADMIN_EMAILS.includes(user.email ?? "");
    if (!isAdmin) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
      if (!(roles ?? []).some((r: any) => r.role === "admin")) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
      }
    }

    const { order_id, service_id } = await req.json() as { order_id: string; service_id: number };
    if (!order_id || !service_id) {
      return new Response(JSON.stringify({ error: "order_id e service_id sao obrigatorios" }), { status: 400, headers: corsHeaders });
    }

    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select("*, order_items(id, quantity, product_name, variant_label)")
      .eq("id", order_id)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Pedido nao encontrado" }), { status: 404, headers: corsHeaders });
    }

    const token = await getAccessToken(admin);
    const meHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
    };

    // Busca dados do remetente direto da conta ME
    const meUserRes = await fetch(`${ME_BASE}/api/v2/me/user`, { headers: meHeaders });
    if (!meUserRes.ok) {
      const text = await meUserRes.text();
      console.error("ME /me/user error:", meUserRes.status, text.slice(0, 300));
      return new Response(
        JSON.stringify({ error: "Token Melhor Envio invalido ou expirado. Reautorize o app.", status: meUserRes.status }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const meUser = await meUserRes.json();
    console.log("ME user:", JSON.stringify(meUser).slice(0, 200));
    const fromDocument = meUser.document?.replace(/\D/g, "") ?? "";
    const fromPhone = meUser.phone?.replace(/\D/g, "") ?? meUser.cellphone?.replace(/\D/g, "") ?? "";
    const fromEmail = meUser.email ?? "contato@ordocafes.com.br";

    const fromCep = (Deno.env.get("ME_FROM_CEP") ?? "05421000").replace(/\D/g, "");

    const cartBody = {
      service: service_id,
      from: {
        name: "Ordo Cafes Especiais",
        phone: fromPhone,
        email: fromEmail,
        document: fromDocument,
        postal_code: fromCep,
        address: "Rua Cunha Gago",
        number: "198",
        complement: null,
        quarter: "Pinheiros",
        city: "Sao Paulo",
        state_abbr: "SP",
        country_id: "BR",
      },
      to: {
        name: order.ship_full_name,
        phone: order.ship_phone?.replace(/\D/g, "") ?? "",
        email: user.email ?? "",
        document: order.ship_cpf?.replace(/\D/g, "") ?? null,
        postal_code: order.ship_zip?.replace(/\D/g, "") ?? "",
        address: order.ship_street ?? "",
        number: order.ship_number ?? "s/n",
        complement: order.ship_complement ?? null,
        quarter: order.ship_neighborhood ?? "",
        city: order.ship_city ?? "",
        state_abbr: order.ship_state ?? "",
        country_id: "BR",
      },
      products: (order.order_items ?? []).map((it: any) => ({
        name: it.variant_label || it.product_name,
        quantity: it.quantity,
        unitary_value: 0,
      })),
      volumes: [{
        height: 7,
        width: 12,
        length: 20,
        weight: 0.3,
      }],
      options: {
        insurance_value: order.total_cents / 100,
        receipt: false,
        own_hand: false,
        collect: false,
        reverse: false,
        non_commercial: true,
        invoice: null,
        platform: "Ordo",
        tags: [{ tag: `ordo-${order_id.slice(0, 8)}`, url: null }],
      },
    };

    console.log("ME cart body:", JSON.stringify(cartBody).slice(0, 500));

    const cartRes = await fetch(`${ME_BASE}/api/v2/me/cart`, {
      method: "POST",
      headers: meHeaders,
      body: JSON.stringify(cartBody),
    });
    const cartData = await cartRes.json();
    console.log("ME cart response:", cartRes.status, JSON.stringify(cartData).slice(0, 300));
    if (!cartRes.ok || !cartData.id) {
      return new Response(JSON.stringify({ error: "Erro ao criar envio no Melhor Envio", detail: cartData }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const meOrderId: string = cartData.id;

    const checkoutRes = await fetch(`${ME_BASE}/api/v2/me/shipment/checkout`, {
      method: "POST",
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId] }),
    });
    const checkoutData = await checkoutRes.json();
    console.log("ME checkout response:", checkoutRes.status, JSON.stringify(checkoutData).slice(0, 300));
    if (!checkoutRes.ok) {
      return new Response(JSON.stringify({ error: "Erro no checkout do Melhor Envio (saldo suficiente?)", detail: checkoutData }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const generateRes = await fetch(`${ME_BASE}/api/v2/me/shipment/generate`, {
      method: "POST",
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId] }),
    });
    const generateData = await generateRes.json();
    console.log("ME generate response:", generateRes.status, JSON.stringify(generateData).slice(0, 300));
    if (!generateRes.ok) {
      return new Response(JSON.stringify({ error: "Erro ao gerar etiqueta", detail: generateData }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const printRes = await fetch(`${ME_BASE}/api/v2/me/shipment/print`, {
      method: "POST",
      headers: meHeaders,
      body: JSON.stringify({ orders: [meOrderId] }),
    });
    const printData = await printRes.json();
    console.log("ME print response:", printRes.status, JSON.stringify(printData).slice(0, 300));
    const labelUrl: string | null = printData.url ?? null;

    const trackingCode: string | null =
      generateData[meOrderId]?.tracking ?? cartData.tracking ?? null;

    await admin.from("orders").update({
      melhor_envio_order_id: meOrderId,
      tracking_code: trackingCode,
      status: "shipped",
      updated_at: new Date().toISOString(),
    }).eq("id", order_id);

    return new Response(
      JSON.stringify({ ok: true, melhor_envio_order_id: meOrderId, tracking_code: trackingCode, label_url: labelUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-label error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
