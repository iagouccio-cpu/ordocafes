import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/blog_/$slug")({
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("slug", params.slug)
      .lte("published_at", new Date().toISOString())
      .not("published_at", "is", null)
      .single();

    if (error || !data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    return {
      meta: [
        { title: `${loaderData.title} — Blog Ordo` },
        { name: "description", content: loaderData.excerpt },
        { property: "og:title", content: loaderData.title },
        { property: "og:description", content: loaderData.excerpt },
        ...(loaderData.cover_image_url
          ? [{ property: "og:image", content: loaderData.cover_image_url }]
          : []),
        { property: "og:type", content: "article" },
        {
          property: "og:url",
          content: `https://ordocafes.com.br/blog/${loaderData.slug}`,
        },
      ],
      links: [
        {
          rel: "canonical",
          href: `https://ordocafes.com.br/blog/${loaderData.slug}`,
        },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: loaderData.title,
            ...(loaderData.cover_image_url
              ? { image: [loaderData.cover_image_url] }
              : {}),
            datePublished: loaderData.published_at,
            author: {
              "@type": "Organization",
              name: loaderData.author,
            },
            publisher: {
              "@type": "Organization",
              name: "Ordo Cafés Especiais",
              logo: {
                "@type": "ImageObject",
                url: "https://ordocafes.com.br/favicon.png",
              },
            },
          }),
        },
      ],
    };
  },
  component: DynamicBlogPost,
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-5 py-24 text-center">
      <h1 className="text-2xl font-bold">Artigo não encontrado</h1>
      <Link to="/blog" className="mt-6 inline-flex items-center gap-2 text-ember hover:underline">
        <ArrowLeft className="h-4 w-4" /> Voltar ao blog
      </Link>
    </div>
  ),
});

function DynamicBlogPost() {
  const post = Route.useLoaderData();

  const formattedDate = post.published_at
    ? new Date(post.published_at).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";

  return (
    <article className="bg-background pb-24">
      {/* Cover */}
      {post.cover_image_url ? (
        <div className="relative h-[40vh] min-h-[260px] w-full overflow-hidden">
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-5 pb-10 md:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
              {post.category} · {formattedDate}
            </p>
            <h1 className="mt-4 font-display text-4xl font-black leading-tight text-cream md:text-5xl">
              {post.title}
            </h1>
          </div>
        </div>
      ) : (
        <div className="bg-ink py-20">
          <div className="mx-auto max-w-3xl px-5 md:px-8">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
              {post.category} · {formattedDate}
            </p>
            <h1 className="mt-4 font-display text-4xl font-black leading-tight text-cream md:text-5xl">
              {post.title}
            </h1>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="mx-auto max-w-3xl px-5 pt-12 md:px-8">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-ember"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao blog
        </Link>

        <div
          className="prose prose-lg mt-10 max-w-none text-foreground prose-headings:font-display prose-headings:text-foreground prose-a:text-ember prose-strong:text-foreground"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />

        <p className="mt-8 text-xs text-muted-foreground">
          {post.read_time} de leitura · {post.author}
        </p>

        <div className="mt-16 border-t border-border pt-10 text-center">
          <p className="text-muted-foreground">Gostou do artigo?</p>
          <Link
            to="/assinatura"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-ember px-8 py-3 text-sm font-semibold text-ember-foreground shadow-ember transition-transform hover:scale-105"
          >
            Conheça a assinatura Ordo
          </Link>
        </div>
      </div>
    </article>
  );
}
