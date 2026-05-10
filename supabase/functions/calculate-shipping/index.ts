import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ORIGIN_ZIP = "01310-100"; // Faria Lima Plaza, Pinheiros SP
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

    const token = Deno.env.get("MELHOR_ENVIO_TOKEN");
    if (!token) {
      return new Response(JSON.stringify({ error: "Melhor Envio não configurado" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const isSandbox = Deno.env.get("MELHOR_ENVIO_SANDBOX") === "true";
    const baseUrl = isSandbox ? MELHOR_ENVIO_BASE_SANDBOX : MELHOR_ENVIO_BASE_PROD;

    // Aggregate weight and compute dimensions
    const totalWeightKg = items.reduce(
      (sum, it) => sum + (it.weight_grams / 1000) * it.quantity,
      0,
    );
    const totalWeight = Math.max(totalWeightKg, 0.1);

    // Build package list — one package per item
    const packages = items.flatMap((it) =>
      Array.from({ length: it.quantity }, () => ({
        height: 5,
        width: 12,
        length: 17,
        weight: Math.max(it.weight_grams / 1000, 0.1),
      }))
    );

    const body = {
      from: { postal_code: ORIGIN_ZIP.replace(/\D/g, "") },
      to: { postal_code: destZip },
      package: {
        height: 10,
        width: 20,
        length: 25,
        weight: totalWeight,
      },
      packages,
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
        "User-Agent": "Ordo Cafés Especiais (contato@ordocafes.com.br)",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();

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
