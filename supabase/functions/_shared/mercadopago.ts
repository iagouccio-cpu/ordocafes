// Shared Mercado Pago helper for Supabase Edge Functions.
// Resolves access token by environment and exposes thin HTTP wrappers.

export type MPEnv = "sandbox" | "live";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export function getAccessToken(env: MPEnv): string {
  const token =
    env === "live"
      ? Deno.env.get("MERCADOPAGO_ACCESS_TOKEN_LIVE")
      : Deno.env.get("MERCADOPAGO_ACCESS_TOKEN_SANDBOX");
  if (!token) {
    throw new Error(`MERCADOPAGO_ACCESS_TOKEN_${env.toUpperCase()} not set`);
  }
  return token;
}

const MP_BASE = "https://api.mercadopago.com";

export async function mpFetch<T = any>(
  env: MPEnv,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = getAccessToken(env);
  const res = await fetch(`${MP_BASE}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // not json
  }
  if (!res.ok) {
    const msg = json?.message || json?.error || text || `MP ${res.status}`;
    throw new Error(`Mercado Pago error (${res.status}): ${msg}`);
  }
  return json as T;
}
