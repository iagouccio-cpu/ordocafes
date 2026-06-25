import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MELHOR_ENVIO_BASE = "https://melhorenvio.com.br";
const ME_TOKEN_URL = `${MELHOR_ENVIO_BASE}/oauth/token`;

interface ItemInput {
  weight_grams: number;
  quantity: number;
}

/** Lê token da tabela e renova se necessário. Fallback: MELHOR_ENVIO_TOKEN secret. */
async function getAccessToken(): Promise<string> {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SERVICE_ROLE_KEY")!,
  );

  const { data: row } = await admin
    .from("melhor_envio_tokens")
    .select("access_token, refresh_token, expires_at")
    .eq("id", 1)
    .maybeSingle();

  if (row) {
    const expiresAt = new Date(row.expires_at);
    const minutesLeft = (expiresAt.getTime() - Date.now()) / 60_000;
    console.log("ME token minutes left:", Math.round(minutesLeft));

    if (minutesLeft > 60) {
      return row.access_token; // token still fresh
    }

    // Renova token
    const refreshed = await refreshToken(row.refresh_token, admin);
    if (refreshed) return refreshed;
    // Se falhou refresh mas ainda não expirou, usa o atual
    if (minutesLeft > 0) return row.access_token;
  }

  // Fallback: secret manual
  const secret = Deno.env.get("MELHOR_ENVIO_TOKEN");
  if (secret) return secret;

  throw new Error(
    "Melhor Envio não autorizado. Acesse o link OAuth para autorizar o app.",
  );
}

async function refreshToken(
  existingRefresh: string,
  admin: ReturnType<typeof createClient>,
): Promise<string | null> {
  try {
    const res = await fetch(ME_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
      },
      body: JSON.stringify({
        grant_type: "refresh_token",
        client_id: Deno.env.get("ME_CLIENT_ID"),
        client_secret: Deno.env.get("ME_CLIENT_SECRET"),
        refresh_token: existingRefresh,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
      console.error("ME refresh failed:", data);
      return null;
    }

    const expiresAt = new Date(Date.now() + data.expires_in * 1000);
    await admin.from("melhor_envio_tokens").upsert({
      id: 1,
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? existingRefresh,
      expires_at: expiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    });

    console.log("ME token refreshed, expires at:", expiresAt.toISOString());
    return data.access_token;
  } catch (e) {
    console.error("ME refresh error:", e);
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Exige usuário autenticado — impede abuso da API do Melhor Envio
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
      { global: { headers: { Authorization: `Bearer ${authHeader}` } } },
    );
    const { data: { user }, error: authErr } = await authClient.auth.getUser(authHeader);
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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

    const token = await getAccessToken();
    const fromCep = (Deno.env.get("ME_FROM_CEP") ?? "05421000").replace(/\D/g, "");

    const meHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
    } as Record<string, string>;

    // Agrega peso e computa dimensões do pacote
    const totalWeightKg = items.reduce(
      (sum, it) => sum + (it.weight_grams / 1000) * it.quantity,
      0,
    );
    const totalWeight = Math.max(totalWeightKg, 0.1);

    const body = {
      from: { postal_code: fromCep },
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

    console.log("ME calculate-shipping:", { fromCep, destZip, totalWeight });

    const res = await fetch(`${MELHOR_ENVIO_BASE}/api/v2/me/shipment/calculate`, {
      method: "POST",
      headers: meHeaders,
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

    // Filtra serviços com erro e mapeia para formato limpo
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
