import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ORIGIN_ZIP = "05421-000"; // Pinheiros, SP
const MELHOR_ENVIO_BASE_SANDBOX = "https://sandbox.melhorenvio.com.br";
const MELHOR_ENVIO_BASE_PROD = "https://melhorenvio.com.br";

interface ItemInput {
  weight_grams: number;
  quantity: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { zip_code, items } = (await req.json()) as {
      zip_code: string;
      items: ItemInput[];
    };

    const destZip = zip_code.replace(/\D/g, "");
    if (destZip.length !== 8) {
      return new Response(JSON.stringify({ error: "CEP inválido" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Accept both sandbox-specific and generic secret names
    const sandboxToken = Deno.env.get("Melhor_envio_sandbox") ?? Deno.env.get("MELHOR_ENVIO_SANDBOX_TOKEN");
    const prodToken = Deno.env.get("MELHOR_ENVIO_TOKEN");
    // Default to sandbox unless explicitly set to production
    const useProd = Deno.env.get("MELHOR_ENVIO_ENV") === "production";
    const token = useProd ? prodToken : (sandboxToken ?? prodToken);
    if (!token) {
      return new Response(JSON.stringify({ error: "Melhor Envio não configurado" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const baseUrl = useProd ? MELHOR_ENVIO_BASE_PROD : MELHOR_ENVIO_BASE_SANDBOX;
    console.log("ME debug:", { baseUrl, tokenLen: token.length, tokenPrefix: token.slice(0, 8) });

    // Probe /me to validate token + connectivity
    const probe = await fetch(`${baseUrl}/api/v2/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
      },
    });
    const probeText = await probe.text();
    console.log("ME /me probe:", probe.status, probeText.slice(0, 300));

    // Aggregate weight and compute dimensions
    const totalWeightKg = items.reduce(
      (sum, it) => sum + (it.weight_grams / 1000) * it.quantity,
      0,
    );
    const totalWeight = Math.max(totalWeightKg, 0.1);

    const body = {
      from: { postal_code: ORIGIN_ZIP.replace(/\D/g, "") },
      to: { postal_code: destZip },
      package: {
        height: 7,
        width: 12,
        length: 20,
        weight: totalWeight,
      },
      options: {
        receipt: false,
        own_hand: false,
      },
    };

    const res = await fetch(`${baseUrl}/api/v2/me/shipment/calculate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
      },
      body: JSON.stringify(body),
    });

    const rawText = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch {
      console.error("Melhor Envio non-JSON response:", res.status, rawText.slice(0, 500));
      return new Response(
        JSON.stringify({
          error: "Resposta inválida do Melhor Envio",
          status: res.status,
          preview: rawText.slice(0, 300),
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!res.ok) {
      console.error("Melhor Envio error:", data);
      return new Response(JSON.stringify({ error: "Erro ao calcular frete", detail: data }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Filter out services with errors and map to a clean format
    const options = (Array.isArray(data) ? data : [])
      .filter((s: any) => !s.error && s.price)
      .map((s: any) => ({
        id: String(s.id),
        service_name: s.name,
        company_name: s.company?.name ?? "",
        price_cents: Math.round(parseFloat(s.price) * 100),
        delivery_days: s.delivery_range?.max ?? s.delivery_time ?? null,
      }))
      .sort((a: any, b: any) => a.price_cents - b.price_cents);

    return new Response(JSON.stringify({ options }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("calculate-shipping error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
