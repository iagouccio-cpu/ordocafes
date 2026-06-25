import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import coverImg from "@/assets/blog-cover.jpg";
import pourImg from "@/assets/blog-pourover.jpg";
import farmImg from "@/assets/blog-farm.jpg";
import preparoImg from "@/assets/blog-preparo.jpg";
import conservacaoImg from "@/assets/blog-conservacao.jpg";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/blog")({
  loader: async () => {
    const { data } = await supabase
      .from("blog_posts")
      .select("slug, title, excerpt, category, cover_image_url, read_time, published_at, featured")
      .lte("published_at", new Date().toISOString())
      .not("published_at", "is", null)
      .order("published_at", { ascending: false });
    return { dbPosts: data ?? [] };
  },
  head: () => ({
    meta: [
      { title: "Blog Ordo — histórias e métodos do café especial" },
      {
        name: "description",
        content:
          "Conteúdo sobre métodos de preparo, origens, torra e curadoria de cafés especiais brasileiros.",
      },
      { property: "og:title", content: "Blog Ordo Cafés Especiais" },
      {
        property: "og:description",
        content: "Histórias, métodos e curadoria por trás de cada xícara Ordo.",
      },
      { property: "og:url", content: "https://ordocafes.com.br/blog" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/blog" }],
  }),
  component: BlogPage,
});

const featured = {
  title: "Por que altitude muda tudo na xícara",
  excerpt:
    "Cafés cultivados acima de 1000m amadurecem mais lentamente, concentrando açúcares e desenvolvendo complexidade aromática. Entenda o que isso significa para o seu Amber.",
  category: "Origem",
  date: "12 Abr 2026",
  read: "6 min de leitura",
  cover: coverImg,
};

const posts = [
  {
    title: "Como preparar um bom café em casa",
    excerpt:
      "Água, moagem, proporção e tempo: os quatro pilares para extrair o melhor de um café especial — sem complicação.",
    category: "Método",
    date: "26 Abr 2026",
    read: "6 min",
    cover: preparoImg,
    to: "/blog/preparo" as const,
  },
  {
    title: "Como conservar seu café depois de comprado",
    excerpt:
      "Pote hermético, longe de luz, calor e umidade. Entenda por que o grão é sempre melhor que o pó e quanto tempo seu café se mantém fresco.",
    category: "Cuidados",
    date: "19 Abr 2026",
    read: "5 min",
    cover: conservacaoImg,
    to: "/blog/conservacao" as const,
  },
  {
    title: "Pour over em casa: o método da Ordo",
    excerpt:
      "Passo a passo do nosso barista para extrair o Bloom no V60 — temperatura, ratio e tempo de fluxo.",
    category: "Método",
    date: "05 Abr 2026",
    read: "4 min",
    cover: pourImg,
  },
  {
    title: "Da Serra do Caparaó até a sua xícara",
    excerpt:
      "Conheça os produtores parceiros que cultivam o Amber acima de 1000m e o que faz dessa região especial.",
    category: "Produtores",
    date: "28 Mar 2026",
    read: "5 min",
    cover: farmImg,
  },
];

function BlogPage() {
  const { dbPosts } = Route.useLoaderData();

  // Merge DB posts with static hardcoded posts (DB posts appear first as they're newer)
  const dynamicCards = dbPosts.map((p) => ({
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    date: p.published_at
      ? new Date(p.published_at).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "",
    read: p.read_time,
    cover: p.cover_image_url ?? undefined,
    to: `/blog/${p.slug}` as `/blog/${string}`,
  }));

  const allPosts = [...dynamicCards, ...posts];

  return (
    <>
      {/* HERO */}
      <section className="on-ink" style={{ background: "var(--ordo-ink)", padding: "80px 0", color: "var(--ordo-cream)" }}>
        <div className="ow-container">
          <p className="eyebrow-em">Blog Ordo</p>
          <h1 className="h-display-x" style={{ marginTop: 16, fontSize: 72, lineHeight: 1.05, color: "var(--ordo-cream)" }}>
            Histórias por trás
            <span style={{ display: "block", color: "var(--ordo-ember)" }}>de cada xícara.</span>
          </h1>
          <p style={{ marginTop: 24, maxWidth: 580, fontSize: 16, lineHeight: 1.6, color: "color-mix(in oklab, var(--ordo-cream) 80%, transparent)" }}>
            Métodos de preparo, origens, torra e o universo do café especial
            brasileiro — escrito por quem vive isso todos os dias.
          </p>
        </div>
      </section>

      {/* FEATURED */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <article className="grid gap-10 overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-2">
            <div className="relative aspect-[4/3] md:aspect-auto">
              <img
                src={featured.cover}
                alt={featured.title}
                width={1600}
                height={1000}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-5 top-5 rounded-full bg-ember px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-ember-foreground">
                Destaque
              </span>
            </div>
            <div className="flex flex-col justify-center p-8 md:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
                {featured.category} · {featured.date}
              </p>
              <h2 className="h-display-x" style={{ marginTop: 16, fontSize: 36, color: "var(--ordo-ink)" }}>
                {featured.title}
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground">
                {featured.excerpt}
              </p>
              <p className="mt-6 text-xs text-muted-foreground">{featured.read}</p>
              <span className="mt-8 inline-flex w-fit items-center gap-2 text-sm font-semibold text-foreground">
                Em breve · leitura completa <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </article>

          {/* GRID */}
          <div className="mt-16">
            <h3 className="h-display-x" style={{ fontSize: 28, color: "var(--ordo-ink)" }}>
              Últimas publicações
            </h3>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {allPosts.map((p) => (
                <PostCard key={p.title} post={p} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-secondary py-20">
        <div className="mx-auto max-w-4xl px-5 text-center md:px-8">
          <h2 className="h-display-x" style={{ fontSize: 40, color: "var(--ordo-ink)" }}>
            Gostou do que leu?
          </h2>
          <p className="mt-5 text-muted-foreground">
            Experimente o Amber semanalmente em casa.
          </p>
          <Link
            to="/assinatura"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-ember px-8 py-3.5 text-sm font-semibold text-ember-foreground shadow-ember transition-transform hover:scale-105"
          >
            Conhecer a assinatura
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function PostCard({ post: p }: { post: (typeof posts)[number] }) {
  const inner = (
    <>
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={p.cover}
                      alt={p.title}
                      width={1200}
                      height={800}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-ember">
                      {p.category} · {p.date}
                    </p>
                    <h4 className="h-display-x" style={{ marginTop: 12, fontSize: 20, lineHeight: 1.25, color: "var(--ordo-ink)" }}>
                      {p.title}
                    </h4>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {p.excerpt}
                    </p>
                    <p className="mt-5 text-xs text-muted-foreground">{p.read} de leitura</p>
                  </div>
    </>
  );
  const className =
    "group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:shadow-soft";
  if ("to" in p && p.to) {
    return (
      <Link to={p.to} className={className}>
        {inner}
      </Link>
    );
  }
  return <article className={className}>{inner}</article>;
}
