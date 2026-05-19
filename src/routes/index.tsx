import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ShoppingBag, Repeat, BookOpen, Loader2 } from "lucide-react";
import heroImg from "@/assets/hero-coffee.jpg";
import trioImg from "@/assets/ordo-trio.jpg";
import { supabase } from "@/integrations/supabase/client";
import {
  ProductCard,
  ProductCardProduct,
  ProductCardVariant,
} from "@/components/shop/ProductCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ordo Cafés Especiais — torra brasileira de precisão" },
      {
        name: "description",
        content:
          "Compre Amber e Bloom em Cafés, assine seu café especial ou explore o blog Ordo. Cafés brasileiros de altitude, torrados artesanalmente.",
      },
      { property: "og:title", content: "Ordo Cafés Especiais" },
      {
        property: "og:description",
        content: "Cafés, assinatura e conteúdo sobre cafés especiais.",
      },
      { property: "og:url", content: "https://ordocafes.com.br/" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/" }],
  }),
  component: HomePage,
});

const directions = [
  {
    to: "/produtos" as const,
    icon: ShoppingBag,
    eyebrow: "01",
    title: "Cafés",
    description: "Compre Amber e Bloom direto da Ordo, com frete grátis em São Paulo.",
    cta: "Ver cafés",
  },
  {
    to: "/assinatura" as const,
    icon: Repeat,
    eyebrow: "02",
    title: "Assinatura Amber",
    description: "Receba o Amber toda semana. Plano mensal ou anual com desconto.",
    cta: "Quero assinar",
  },
  {
    to: "/blog" as const,
    icon: BookOpen,
    eyebrow: "03",
    title: "Blog",
    description: "Histórias, métodos e curadoria por trás do café especial.",
    cta: "Ler agora",
  },
];

function HomePage() {
  const [products, setProducts] = useState<ProductCardProduct[]>([]);
  const [variants, setVariants] = useState<Record<string, ProductCardVariant[]>>({});
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("products").select("id, name, description, image_url").eq("active", true).order("name"),
      supabase.from("product_variants").select("id, product_id, price_cents, weight_grams, grind").eq("active", true).order("price_cents"),
    ]).then(([prodRes, varRes]) => {
      if (!active) return;
      const prods = (prodRes.data ?? []) as ProductCardProduct[];
      const vars = (varRes.data ?? []) as (ProductCardVariant & { product_id: string })[];
      const grouped: Record<string, ProductCardVariant[]> = {};
      for (const v of vars) {
        if (!grouped[v.product_id]) grouped[v.product_id] = [];
        grouped[v.product_id].push(v);
      }
      setProducts(prods);
      setVariants(grouped);
      setLoadingProducts(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-ink text-cream">
        <div className="absolute inset-0">
          <img
            src={heroImg}
            alt="Grãos de café especial Ordo caindo sobre fundo escuro com brilho âmbar"
            width={1920}
            height={1280}
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
        </div>

        <div className="relative mx-auto grid min-h-[88vh] max-w-7xl items-center px-5 py-24 md:px-8">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-cream/20 px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-cream/70">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" />
              Cafés Especiais Brasileiros
            </p>
            <h1 className="font-display text-5xl font-black leading-[1.05] text-cream md:text-7xl">
              O café que você ama,
              <span className="block text-ember">do seu jeito.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-cream/80 md:text-lg">
              Escolha como receber a Ordo: compre por unidade em Cafés,
              assine seu favorito ou mergulhe nas histórias do nosso blog.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                to="/assinatura"
                className="group inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground shadow-ember transition-transform hover:scale-105"
              >
                Assinar o Amber
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/produtos"
                className="inline-flex items-center gap-2 rounded-full border border-cream/30 px-7 py-3.5 text-sm font-semibold text-cream transition-colors hover:bg-cream/10"
              >
                Comprar avulso
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3 CAMINHOS */}
      <section className="bg-background py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-16 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
              Como você quer começar?
            </p>
            <h2 className="mt-4 font-display text-4xl font-black text-foreground md:text-5xl">
              Três caminhos. Um só café especial.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {directions.map((d) => (
              <Link
                key={d.to}
                to={d.to}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-soft transition-all hover:-translate-y-1 hover:border-ember hover:shadow-ember"
              >
                <p className="font-display text-sm font-bold text-ember">{d.eyebrow}</p>
                <d.icon className="mt-6 h-8 w-8 text-foreground" strokeWidth={1.5} />
                <h3 className="mt-6 font-display text-2xl font-bold text-foreground">
                  {d.title}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {d.description}
                </p>
                <span className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-foreground group-hover:text-ember">
                  {d.cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* DESTAQUE TRIO */}
      <section className="bg-secondary py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 md:grid-cols-2 md:px-8">
          <div className="relative overflow-hidden rounded-2xl shadow-soft">
            <img
              src={trioImg}
              alt="Embalagens dos cafés especiais Ordo: Amber e Bloom sobre mesa de madeira"
              width={1920}
              height={1280}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
              A linha Ordo
            </p>
            <h2 className="mt-4 font-display text-4xl font-black text-foreground md:text-5xl">
              Dois rótulos. <br />
              Duas personalidades.
            </h2>
            <p className="mt-6 text-base leading-relaxed text-muted-foreground">
              Da delicadeza frutada do <strong className="text-foreground">Bloom</strong>{" "}
              ao equilíbrio do <strong className="text-foreground">Amber</strong>:
              cada café é cultivado acima de 900m em fazendas selecionadas no Brasil.
            </p>

            <dl className="mt-10 grid grid-cols-2 gap-5">
              {[
                { name: "Amber", note: "Caramelo, chocolate e castanha" },
                { name: "Bloom", note: "Frutado e cítrico" },
              ].map((c) => (
                <div key={c.name} className="rounded-xl border border-border bg-card p-4">
                  <dt className="font-display text-lg font-bold text-foreground">{c.name}</dt>
                  <dd className="mt-1 text-xs leading-snug text-muted-foreground">{c.note}</dd>
                </div>
              ))}
            </dl>

            <Link
              to="/produtos"
              className="mt-10 inline-flex items-center gap-2 rounded-full bg-foreground px-7 py-3.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              Ver em Cafés
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* PRODUTOS — compra direta */}
      <section className="bg-background py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-12 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
              Compre agora
            </p>
            <h2 className="mt-4 font-display text-4xl font-black text-foreground md:text-5xl">
              Escolha seu café e adicione ao carrinho.
            </h2>
          </div>

          {loadingProducts ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  variants={variants[product.id] ?? []}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
