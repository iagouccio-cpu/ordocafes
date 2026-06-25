import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ME_TOKEN_URL = "https://melhorenvio.com.br/oauth/token";
const REDIRECT_URI =
  "https://meagesjanemmxathxxcr.supabase.co/functions/v1/melhor-envio-oauth-callback";

serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    return htmlResponse(`
      <h2>❌ Autorização negada</h2>
      <p>Erro: <code>${error}</code></p>
      <p>Tente novamente acessando o link de autorização.</p>
    `);
  }

  if (!code) {
    return htmlResponse(`
      <h2>⚠️ Código não encontrado</h2>
      <p>Nenhum <code>code</code> foi recebido na URL. Certifique-se de acessar via o link de autorização do Melhor Envio.</p>
    `);
  }

  try {
    // Troca o code pelo access_token
    const clientId = Deno.env.get("ME_CLIENT_ID");
    const clientSecret = Deno.env.get("ME_CLIENT_SECRET");

    if (!clientId || !clientSecret) {
      throw new Error("ME_CLIENT_ID ou ME_CLIENT_SECRET não configurados");
    }

    const tokenRes = await fetch(ME_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Ordo Cafes (contato@ordocafes.com.br)",
      },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        code,
      }),
    });

    const tokenData = await tokenRes.json();
    console.log("ME token response status:", tokenRes.status);

    if (!tokenRes.ok || !tokenData.access_token) {
      const msg = tokenData?.message ?? tokenData?.error ?? JSON.stringify(tokenData);
      throw new Error(`Melhor Envio token error: ${msg}`);
    }

    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000);

    // Persiste na tabela melhor_envio_tokens
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!,
    );

    const { error: dbErr } = await admin.from("melhor_envio_tokens").upsert({
      id: 1,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: expiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    });

    if (dbErr) throw new Error(`DB upsert error: ${dbErr.message}`);

    const expiresLabel = expiresAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

    return htmlResponse(`
      <h2>✅ Melhor Envio autorizado com sucesso!</h2>
      <p>Token armazenado e válido até <strong>${expiresLabel}</strong>.</p>
      <p>O cálculo de frete já está funcionando automaticamente.</p>
      <p>O token será renovado automaticamente antes de expirar.</p>
    `);
  } catch (e) {
    console.error("melhor-envio-oauth-callback error:", e);
    return htmlResponse(`
      <h2>❌ Erro ao autorizar</h2>
      <p><code>${(e as Error).message}</code></p>
      <p>Verifique os logs da Edge Function e tente novamente.</p>
    `);
  }
});

function htmlResponse(body: string): Response {
  return new Response(
    `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Melhor Envio — Autorização</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 560px; margin: 80px auto; padding: 0 24px; color: #1a1a1a; }
    h2 { font-size: 24px; margin-bottom: 12px; }
    p  { line-height: 1.6; color: #444; }
    code { background: #f3f3f3; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
  </style>
</head>
<body>${body}</body>
</html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
