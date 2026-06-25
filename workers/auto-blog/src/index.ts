/**
 * Ordo Auto-Blog Worker
 *
 * Roda seg/qua/sex às 9h (BRT = 12h UTC) via Cloudflare Cron Trigger.
 * Pipeline:
 *   1. Consulta o Supabase e descobre quais tópicos já foram publicados
 *   2. Escolhe o próximo tópico da fila (topics.ts)
 *   3. Chama a API da Anthropic para gerar o artigo SEO em HTML
 *   4. Insere no Supabase como post publicado
 */

import { TOPICS, type Topic } from "./topics";

export interface Env {
  ANTHROPIC_API_KEY: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  UNSPLASH_ACCESS_KEY: string;
  TRIGGER_SECRET?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function supabaseFetch(
  env: Env,
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetch(`${env.SUPABASE_URL}/rest/v1${path}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers ?? {}),
    },
  });
}

async function getPublishedSlugs(env: Env): Promise<Set<string>> {
  const res = await supabaseFetch(env, "/blog_posts?select=slug");
  if (!res.ok) {
    console.error("Erro ao buscar slugs publicados:", await res.text());
    return new Set();
  }
  const rows: { slug: string }[] = await res.json();
  return new Set(rows.map((r) => r.slug));
}

async function fetchCoverImage(keyword: string, accessKey: string): Promise<string | null> {
  try {
    const query = encodeURIComponent(`coffee ${keyword}`);
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${query}&per_page=1&orientation=landscape`,
      { headers: { Authorization: `Client-ID ${accessKey}` } }
    );
    if (!res.ok) return null;
    const data: { results: { urls: { regular: string } }[] } = await res.json();
    return data.results?.[0]?.urls?.regular ?? null;
  } catch {
    return null;
  }
}

function pickNextTopic(published: Set<string>): Topic | null {
  // Rotate through topics in order, skipping already-published ones
  for (const topic of TOPICS) {
    if (!published.has(topic.slug)) return topic;
  }
  return null; // All topics exhausted — could restart rotation or log
}

async function generateArticle(
  env: Env,
  topic: Topic
): Promise<{ content: string; excerpt: string }> {
  const systemPrompt = `Você é o redator do blog da Ordo Cafés Especiais, uma marca brasileira premium de café especial.
Seu objetivo é escrever artigos de blog que rankeiem no Google para as palavras-chave alvo.

REGRAS DE SEO:
- Inclua a palavra-chave alvo no primeiro parágrafo (<p>), naturalmente
- Use a palavra-chave (ou variações) em pelo menos um <h2>
- Escreva 700–900 palavras
- Use H2 (<h2>) baseados em perguntas que as pessoas pesquisam (ajuda a aparecer em "People Also Ask")
- Inclua uma lista (<ul> ou <ol>) quando pertinente — listas aparecem em featured snippets
- Linguagem acessível, sem jargão excessivo. Tom: apaixonado, caloroso, direto
- Conclua com uma chamada sutil para experimentar o café Amber da Ordo

FORMATAÇÃO:
- Retorne SOMENTE o HTML do corpo do artigo
- Sem <!DOCTYPE>, <html>, <head>, <body> ou <article>
- Tags permitidas: <p>, <h2>, <h3>, <ul>, <ol>, <li>, <strong>, <em>, <blockquote>
- Sem classes CSS — o Tailwind Prose cuida do estilo`;

  const userPrompt = `Escreva um artigo completo e otimizado para SEO:

Palavra-chave alvo: "${topic.keyword}"
Título do artigo: "${topic.title}"
Categoria: ${topic.category}
Contexto/instruções adicionais: ${topic.context}

Lembre-se: inclua a palavra-chave "${topic.keyword}" no primeiro parágrafo de forma natural.`;

  const keyPrefix = env.ANTHROPIC_API_KEY ? env.ANTHROPIC_API_KEY.slice(0, 15) : "UNDEFINED";
  console.log(`Anthropic key prefix: ${keyPrefix}`);
  console.log(`Calling Anthropic model: claude-haiku-4-5-20251001`);

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`Anthropic status: ${res.status}`);
    console.error(`Anthropic body: ${body}`);
    throw new Error(`Anthropic error ${res.status}`);
  }

  const data: { content: { text: string }[] } = await res.json();
  const content = data.content?.[0]?.text ?? "";

  // Extract excerpt from first <p>
  const match = content.match(/<p>([\s\S]*?)<\/p>/);
  const raw = match ? match[1].replace(/<[^>]+>/g, "") : topic.title;
  const excerpt = raw.length > 220 ? raw.slice(0, 217) + "…" : raw;

  return { content, excerpt };
}

async function publishPost(
  env: Env,
  topic: Topic,
  content: string,
  excerpt: string,
  coverImage: string | null
): Promise<void> {
  const res = await supabaseFetch(env, "/blog_posts", {
    method: "POST",
    body: JSON.stringify({
      slug: topic.slug,
      title: topic.title,
      excerpt,
      content,
      category: topic.category,
      cover_image_url: coverImage,
      read_time: estimateReadTime(content),
      author: "Ordo Cafés Especiais",
      featured: false,
      published_at: new Date().toISOString(),
    }),
  });

  if (!res.ok) {
    throw new Error(`Supabase insert error ${res.status}: ${await res.text()}`);
  }

  const [row]: { id: string; slug: string }[] = await res.json();
  console.log(`✅ Publicado: /blog/${row.slug} (id: ${row.id})`);
}

function estimateReadTime(html: string): string {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(2, Math.round(words / 200));
  return `${minutes} min`;
}

// ── Main handler ──────────────────────────────────────────────────────────────

export default {
  // Triggered by Cloudflare Cron (wrangler.jsonc)
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(run(env));
  },

  // Also expose as HTTP for manual testing: GET /trigger
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/trigger" && request.method === "GET") {
      const key = url.searchParams.get("key");
      if (!key || key !== (env.TRIGGER_SECRET ?? "ordo-blog-2026")) {
        return new Response("Unauthorized", { status: 401 });
      }
      await run(env);
      return new Response("OK — artigo gerado e publicado.", { status: 200 });
    }
    return new Response("Ordo Auto-Blog Worker", { status: 200 });
  },
} satisfies ExportedHandler<Env>;

async function run(env: Env): Promise<void> {
  console.log("🚀 Auto-blog iniciando…");

  const published = await getPublishedSlugs(env);
  console.log(`📚 Slugs já publicados: ${published.size}`);

  const topic = pickNextTopic(published);
  if (!topic) {
    console.log("🎉 Todos os tópicos do banco já foram publicados! Adicione mais tópicos em topics.ts.");
    return;
  }

  console.log(`📝 Próximo tópico: "${topic.title}"`);

  const { content, excerpt } = await generateArticle(env, topic);
  console.log(`✍️ Conteúdo gerado (${content.length} chars)`);

  const coverImage = await fetchCoverImage(topic.keyword, env.UNSPLASH_ACCESS_KEY);
  console.log(`🖼️ Imagem: ${coverImage ?? "nenhuma"}`);

  await publishPost(env, topic, content, excerpt, coverImage);
}
