import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Coffee, Sparkles, Truck, MapPin, Check, Loader2 } from "lucide-react";
import amberBagImg from "@/assets/amber-bag-ds.png";
import photoAmberScene from "@/assets/photo-amber-bag-scene.png";
import photoBloomScene from "@/assets/photo-bloom-bag-scene.png";
import blogCoverImg from "@/assets/blog-cover.jpg";
import blogPreparoImg from "@/assets/blog-preparo.jpg";
import { supabase } from "@/integrations/supabase/client";
import { useCart, brl } from "@/lib/cart";
import {
  ProductCard,
  ProductCardProduct,
  ProductCardVariant,
  buildVariantLabel,
  PRODUCT_STYLES,
} from "@/components/shop/ProductCard";
import { ReviewCard, Review, Stars } from "@/components/shop/ReviewsSection";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ordo Cafés Especiais — torra brasileira de precisão" },
      { name: "description", content: "Compre Amber e Bloom em Cafés, assine seu café especial ou explore o blog Ordo. Cafés brasileiros de altitude, torrados artesanalmente." },
      { property: "og:title", content: "Ordo Cafés Especiais" },
      { property: "og:description", content: "Cafés, assinatura e conteúdo sobre cafés especiais." },
      { property: "og:url", content: "https://ordocafes.com.br/" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/" }],
  }),
  component: HomePage,
});

function HomePage() {
  const { addItem } = useCart();
  const [products, setProducts] = useState<ProductCardProduct[]>([]);
  const [variants, setVariants] = useState<Record<string, ProductCardVariant[]>>({});
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("products").select("id, name, slug, description, image_url").eq("active", true).order("name"),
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

  const amberProduct = products.find((p) => p.name === "Amber");
  const amberVariants = amberProduct ? (variants[amberProduct.id] ?? []) : [];
  const amberVariant =
    amberVariants.find((v) => v.weight_grams === 250 && v.grind === "graos") ?? amberVariants[0];

  const [amberReviewStats, setAmberReviewStats] = useState<{ avg: string; count: number } | null>(null);
  useEffect(() => {
    if (!amberProduct) return;
    supabase
      .from("product_reviews")
      .select("rating")
      .eq("product_id", amberProduct.id)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const avg = (data.reduce((s: number, r: { rating: number }) => s + r.rating, 0) / data.length).toFixed(1);
        setAmberReviewStats({ avg, count: data.length });
      });
  }, [amberProduct?.id]);

  const handleBuyAmber = () => {
    if (!amberProduct || !amberVariant) return;
    addItem(
      { id: amberProduct.id, name: amberProduct.name, color: PRODUCT_STYLES.Amber.color },
      { id: amberVariant.id, label: buildVariantLabel(amberVariant, amberProduct.name), price_cents: amberVariant.price_cents, weight_grams: amberVariant.weight_grams },
    );
  };

  return (
    <>
      <HeroSection onBuyAmber={handleBuyAmber} amberPrice={amberVariant?.price_cents} reviewStats={amberReviewStats} />
      <PromoBannerCarousel />
      <div style={{ background: "var(--ordo-ink)", marginTop: -1 }}>
        <TrustStrip onDark />
      </div>
      <LineupSection products={products} variants={variants} loading={loadingProducts} />
      <SubscriptionCrossSell />
      <BrandStorySection />
      <TestimonialsSection />
      <BlogTeaserSection />
    </>
  );
}

/* ─── Hero ─── */
function HeroSection({
  onBuyAmber,
  amberPrice,
  reviewStats,
}: {
  onBuyAmber?: () => void;
  amberPrice?: number;
  reviewStats?: { avg: string; count: number } | null;
}) {
  return (
    <section style={{ background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)", overflow: "hidden" }}>
      <div className="ow-container" style={{ position: "relative" }}>
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] items-end gap-8 md:gap-12 px-5 md:px-8 pt-10 pb-6 md:pt-16 md:pb-8">
          {/* Copy */}
          <div>
            <p className="eyebrow-em">Carro-chefe · Linha Ordo</p>
            <h1
              className="h-display-x"
              style={{ marginTop: 16, fontSize: "clamp(44px, 11vw, 80px)", lineHeight: 0.96, color: "var(--ordo-cream)" }}
            >
              Conheça o
              <span style={{ display: "block", color: "var(--ordo-ember)" }}>Amber.</span>
            </h1>
            <p style={{ marginTop: 20, maxWidth: 480, fontSize: 16, lineHeight: 1.55, color: "color-mix(in oklab, var(--ordo-cream) 80%, transparent)" }}>
              Notas de caramelo, chocolate e castanha. Torrado em pequenos lotes e enviado fresco.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <button type="button" onClick={onBuyAmber} className="btn btn-ember" style={{ padding: "15px 24px" }}>
                Comprar Amber
                {amberPrice != null && (
                  <span style={{ opacity: 0.75, marginLeft: 6 }}>· {brl(amberPrice)}</span>
                )}
              </button>
              <Link to="/produtos" className="btn btn-outline on-ink">
                Ver todos os cafés <ArrowRight size={14} />
              </Link>
            </div>
            {/* Slot de altura fixa: reserva o espaço da avaliação para evitar layout shift
                quando os dados chegam do Supabase (renderizado só no cliente). */}
            <div style={{ marginTop: 20, minHeight: 20, display: "flex", alignItems: "center" }}>
              {reviewStats && reviewStats.count > 0 && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 14, fontSize: 13, color: "color-mix(in oklab, var(--ordo-cream) 70%, transparent)" }}>
                  <span>
                    <span style={{ color: "var(--ordo-ember)", letterSpacing: 1 }}>
                      {"★".repeat(Math.round(Number(reviewStats.avg)))}
                    </span>{" "}
                    {reviewStats.avg.replace(".", ",")}
                  </span>
                  <span style={{ width: 4, height: 4, borderRadius: 9999, background: "currentColor", opacity: 0.4, display: "inline-block" }} />
                  <span>{reviewStats.count} {reviewStats.count === 1 ? "avaliação" : "avaliações"}</span>
                </div>
              )}
            </div>
          </div>

          {/* Bag image — hidden on mobile */}
          <div className="hidden md:flex justify-center items-end" style={{ position: "relative", minHeight: 380 }}>
            <img
              src={amberBagImg}
              alt="Pacote Ordo Amber 250g"
              width={896}
              height={1194}
              fetchPriority="high"
              style={{ position: "relative", width: "100%", height: "auto", aspectRatio: "896 / 1194", maxHeight: 500, objectFit: "contain", filter: "drop-shadow(0 30px 60px rgba(0,0,0,0.55)) drop-shadow(-20px 0 28px rgba(201,106,63,0.25))" }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Promo Banner Carousel ─── */
const PROMO_BANNERS = [
  {
    id: "ordo10",
    eyebrow: "Primeira compra",
    headline: "10% de desconto",
    body: "Use o cupom ORDO10 no checkout e economize na sua estreia.",
    coupon: "ORDO10",
    cta: "Comprar agora",
    ctaHref: "/produtos",
    // Laranja queimado da marca
    bg: "linear-gradient(120deg, var(--ordo-ember) 0%, var(--ordo-ember-deep) 100%)",
    isCoupon: true,
  },
  {
    id: "leve4",
    eyebrow: "Promoção Amber",
    headline: "Compre 3, leve 4.",
    body: "Adicione 4 pacotes do Amber e use o cupom COMPRE3LEVE4 no checkout — você paga só 3.",
    coupon: "COMPRE3LEVE4",
    cta: "Aproveitar",
    ctaHref: "/produtos/amber",
    // Verde profundo — destaca-se do laranja do outro banner
    bg: "linear-gradient(120deg, oklch(0.42 0.07 165) 0%, oklch(0.26 0.05 165) 100%)",
    isCoupon: false,
  },
];

function PromoBannerCarousel() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused]   = useState(false);
  const [copied, setCopied]   = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setCurrent(c => (c + 1) % PROMO_BANNERS.length), 5000);
    return () => clearInterval(t);
  }, [paused]);

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{ position: "relative", background: "var(--ordo-ink-matte)" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Slide atual */}
      {(() => {
        const b = PROMO_BANNERS[current];
        return (
          <div
            key={b.id}
            style={{
              background: b.bg,
              color: "var(--ordo-cream)",
              padding: "28px 0 44px",
              animation: "ordo-fade-in 0.4s ease",
            }}
          >
            <div className="ow-container px-5 md:px-8" style={{ maxWidth: 1100, margin: "0 auto" }}>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                {/* Texto */}
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", opacity: 0.6, marginBottom: 4 }}>
                    {b.eyebrow}
                  </p>
                  <h3 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 4vw, 34px)", fontWeight: 900, lineHeight: 1.05, margin: 0 }}>
                    {b.headline}
                  </h3>
                  <p style={{ marginTop: 6, fontSize: 14, lineHeight: 1.5, opacity: 0.75, maxWidth: 400 }}>
                    {b.body}
                  </p>
                </div>

                {/* Ações */}
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                  {b.coupon && (
                    <button
                      onClick={() => handleCopy(b.coupon!)}
                      title="Clique para copiar"
                      style={{
                        background: "rgba(255,255,255,0.1)",
                        border: "1.5px dashed rgba(255,255,255,0.45)",
                        borderRadius: 10,
                        padding: "10px 18px",
                        cursor: "pointer",
                        color: "inherit",
                        textAlign: "center",
                        minWidth: 110,
                        transition: "background 0.2s",
                      }}
                    >
                      <span style={{ display: "block", fontSize: 10, opacity: 0.6, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 2 }}>
                        {copied ? "✓ Copiado" : "Cupom"}
                      </span>
                      <span style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 900, letterSpacing: "0.06em" }}>
                        {b.coupon}
                      </span>
                    </button>
                  )}
                  <Link
                    to={b.ctaHref as any}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: b.isCoupon ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.25)",
                      color: "var(--ordo-cream)",
                      border: "1.5px solid rgba(255,255,255,0.3)",
                      borderRadius: 9999,
                      padding: "12px 22px",
                      fontSize: 14,
                      fontWeight: 700,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {b.cta} <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dots de navegação */}
      <div style={{
        position: "absolute",
        bottom: 10,
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        gap: 6,
        zIndex: 10,
      }}>
        {PROMO_BANNERS.map((_, i) => (
          <button
            key={i}
            onClick={() => { setCurrent(i); setPaused(true); setTimeout(() => setPaused(false), 8000); }}
            style={{
              width: i === current ? 22 : 6,
              height: 6,
              borderRadius: 3,
              background: "rgba(255,255,255,0.9)",
              opacity: i === current ? 1 : 0.4,
              border: "none",
              padding: 0,
              cursor: "pointer",
              transition: "all 0.3s ease",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Trust strip ─── */
function TrustStrip({ onDark = false }: { onDark?: boolean }) {
  const items = [
    { Icon: Coffee, text: "Torrado essa semana" },
    { Icon: Sparkles, text: "Acima de 900m · grãos selecionados" },
    { Icon: Truck, text: "Frete pra todo o Brasil" },
    { Icon: MapPin, text: "Retirada grátis em Pinheiros" },
  ];

  if (onDark) {
    return (
      <div style={{ background: "var(--ordo-ink-matte)", color: "color-mix(in oklab, var(--ordo-cream) 65%, transparent)" }}>
        <div className="ow-container grid grid-cols-2 md:grid-cols-4" style={{ padding: 0 }}>
          {items.map((item, i) => (
            <div
              key={i}
              className={[
                "flex items-center gap-2 px-3 py-3.5 text-[11px]",
                // Mobile (2 col): borda direita na coluna esquerda, borda inferior na linha de cima
                i % 2 === 0 ? "border-r" : "",
                i < 2 ? "border-b" : "",
                // Desktop (4 col): borda direita em todas menos a última, sem borda inferior
                "md:border-b-0",
                i < items.length - 1 ? "md:border-r" : "md:border-r-0",
              ].filter(Boolean).join(" ")}
              style={{ minWidth: 0, borderColor: "color-mix(in oklab, var(--ordo-cream) 12%, transparent)" }}
            >
              <item.Icon size={14} strokeWidth={1.7} style={{ color: "var(--ordo-ember)", flexShrink: 0 }} />
              <span className="leading-tight">{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Modo claro
  const sep = "1px solid var(--border)";
  return (
    <div style={{ background: "var(--ordo-cream)", borderTop: sep, borderBottom: sep }}>
      <div className="ow-container grid grid-cols-2 md:grid-cols-4" style={{ padding: 0 }}>
        {items.map((item, i) => (
          <div
            key={i}
            style={{
              display: "flex", gap: 10, alignItems: "center",
              padding: "18px 16px", fontSize: 13,
              borderRight: (i % 2 === 0) ? sep : "none",
              borderBottom: i < 2 ? sep : "none",
            }}
            className="md:[border-bottom:none!important] md:[&:nth-child(odd)]:border-r md:[&:not(:last-child)]:border-r"
          >
            <item.Icon size={18} strokeWidth={1.7} style={{ color: "var(--ordo-ember)", flexShrink: 0 }} />
            <span>{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Product lineup ─── */
function LineupSection({ products, variants, loading }: {
  products: ProductCardProduct[];
  variants: Record<string, ProductCardVariant[]>;
  loading: boolean;
}) {
  return (
    <section style={{ background: "var(--ordo-cream)", padding: "64px 0" }}>
      <div className="ow-container px-5 md:px-8">
        <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-3 mb-8">
          <div>
            <p className="eyebrow-em">A linha Ordo</p>
            <h2 className="h-display-x" style={{ marginTop: 10, fontSize: "clamp(36px, 8vw, 48px)", color: "var(--ordo-ink)" }}>
              Compre agora.
            </h2>
          </div>
          <p style={{ maxWidth: 380, color: "var(--fg-2)", fontSize: 14, lineHeight: 1.55, margin: 0 }}>
            Dois rótulos, duas personalidades. Cada lote é torrado e enviado em até 7 dias.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin" size={32} style={{ color: "var(--ordo-ember)" }} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} variants={variants[p.id] ?? []} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ─── Subscription cross-sell band ─── */
function SubscriptionCrossSell() {
  return (
    <section style={{ background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)" }} className="py-12 md:py-12">
      <div className="ow-container px-5 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_auto] items-center gap-8">
          {/* Headline */}
          <div>
            <p className="eyebrow-em">Toda semana</p>
            <h3 className="h-display-x" style={{ marginTop: 8, fontSize: "clamp(26px, 6vw, 32px)", color: "var(--ordo-cream)" }}>
              Bebe Amber toda semana?
              <span style={{ display: "block", color: "var(--ordo-ember)", fontSize: "clamp(22px, 5vw, 28px)" }}>
                Assine e economize 5%.
              </span>
            </h3>
          </div>

          {/* Benefits */}
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, fontSize: 13, color: "color-mix(in oklab, var(--ordo-cream) 80%, transparent)" }}>
            {["1 pacote semanal · frete incluso", "Pause ou cancele quando quiser", "Acesso antecipado a edições limitadas"].map((t) => (
              <li key={t} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Check size={14} strokeWidth={2.4} style={{ color: "var(--ordo-ember)", flexShrink: 0 }} />
                {t}
              </li>
            ))}
          </ul>

          {/* Price + CTA */}
          <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-start gap-4">
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <span style={{ fontSize: 12, opacity: 0.7 }}>desde</span>
              <span style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 8vw, 44px)", lineHeight: 1 }}>R$ 179</span>
              <span style={{ fontSize: 12, opacity: 0.7 }}>/mês</span>
            </div>
            <Link to="/assinatura" className="btn btn-ember whitespace-nowrap">
              Assinar o Amber <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Testimonials ─── */
function TestimonialsSection() {
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    supabase
      .from("product_reviews")
      .select("id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at")
      .eq("is_featured", true)
      .order("created_at")
      .limit(3)
      .then(({ data }) => setReviews((data ?? []) as Review[]));
  }, []);

  if (reviews.length === 0) return null;

  const avg = (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1);

  return (
    <section style={{ position: "relative", background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)", padding: "72px 0" }}>
      <div aria-hidden style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: "radial-gradient(ellipse 800px 500px at 50% 100%, color-mix(in oklab, var(--ordo-ember) 12%, transparent), transparent 70%)",
      }} />
      <div className="ow-container px-5 md:px-8" style={{ position: "relative" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <Stars rating={5} size={20} />
          <p style={{ fontFamily: "var(--font-display)", fontSize: "clamp(32px, 7vw, 48px)", color: "var(--ordo-cream)", marginTop: 12, marginBottom: 8 }}>
            {avg} de 5 estrelas
          </p>
          <p style={{ fontSize: 14, color: "color-mix(in oklab, var(--ordo-cream) 60%, transparent)" }}>
            O que nossos clientes estão dizendo
          </p>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3" style={{ gap: 20 }}>
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} dark />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Brand story ─── */
function BrandStorySection() {
  return (
    <section style={{ background: "var(--ordo-cream)" }} className="py-16 md:py-24">
      <div className="ow-container px-5 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center">
          {/* Diptych — shown below copy on mobile */}
          <div className="order-2 md:order-1" style={{ borderRadius: 20, overflow: "hidden", boxShadow: "var(--shadow-soft)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2, background: "var(--ordo-ink-matte)" }}>
            <img src={photoAmberScene} alt="Pacote Ordo Amber" style={{ width: "100%", height: "100%", aspectRatio: "3 / 4", objectFit: "cover", display: "block" }} />
            <img src={photoBloomScene} alt="Pacote Ordo Bloom" style={{ width: "100%", height: "100%", aspectRatio: "3 / 4", objectFit: "cover", display: "block" }} />
          </div>

          {/* Copy */}
          <div className="order-1 md:order-2">
            <p className="eyebrow-em">Como a Ordo nasceu</p>
            <h2 className="h-display-x" style={{ marginTop: 16, fontSize: "clamp(32px, 8vw, 48px)", lineHeight: 1.05 }}>
              Dois rótulos.<br />Duas personalidades.
            </h2>
            <p style={{ marginTop: 20, fontSize: 15, lineHeight: 1.65, color: "var(--fg-2)" }}>
              Da delicadeza frutada do <strong style={{ color: "var(--ordo-ink)" }}>Bloom</strong> ao equilíbrio do <strong style={{ color: "var(--ordo-ink)" }}>Amber</strong>: cada café é cultivado acima de 900m em fazendas selecionadas no Brasil e torrado artesanalmente em pequenos lotes.
            </p>
            <dl className="grid grid-cols-2 gap-3 mt-8">
              {[["Amber", "Caramelo, chocolate e castanha"], ["Bloom", "Frutas vermelhas e cítrico"]].map(([name, desc]) => (
                <div key={name} style={{ borderRadius: 12, border: "1px solid var(--border)", background: "white", padding: 14 }}>
                  <dt style={{ fontFamily: "var(--font-display)", fontSize: 18, color: "var(--ordo-ink)" }}>{name}</dt>
                  <dd style={{ marginTop: 4, fontSize: 11, lineHeight: 1.45, color: "var(--fg-2)" }}>{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Blog teaser ─── */
interface BlogPost {
  slug: string;
  title: string;
  category: string;
  cover_image_url: string | null;
  published_at: string;
}

function BlogTeaserSection() {
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    supabase
      .from("blog_posts")
      .select("slug, title, category, cover_image_url, published_at")
      .not("published_at", "is", null)
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(2)
      .then(({ data }) => setPosts((data ?? []) as BlogPost[]));
  }, []);

  if (posts.length === 0) return null;

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });

  return (
    <section style={{ background: "var(--ordo-stone-100)" }} className="py-16 md:py-[72px]">
      <div className="ow-container px-5 md:px-8">
        <div className="flex items-baseline justify-between mb-7">
          <div>
            <p className="eyebrow-em">Blog Ordo</p>
            <h2 className="h-display-x" style={{ marginTop: 10, fontSize: "clamp(26px, 6vw, 36px)", color: "var(--ordo-ink)" }}>
              Aprenda enquanto bebe.
            </h2>
          </div>
          <Link to="/blog" style={{ fontSize: 13, fontWeight: 600, color: "var(--ordo-ink)", display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", marginLeft: 16 }}>
            Ver todos <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {posts.map((p) => (
            <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} style={{ textDecoration: "none" }}>
              <article className="card-sh grid grid-cols-[2fr_3fr] md:grid-cols-[1fr_1.2fr]" style={{ transition: "box-shadow 220ms" }}>
                <div style={{ overflow: "hidden", background: "var(--ordo-ink-matte)" }}>
                  {p.cover_image_url && (
                    <img src={p.cover_image_url} alt={p.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  )}
                </div>
                <div style={{ padding: "20px 20px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <p className="eyebrow-em" style={{ fontSize: 10 }}>{p.category} · {fmtDate(p.published_at)}</p>
                  <h4 className="h-display-x" style={{ marginTop: 8, fontSize: "clamp(16px, 4vw, 22px)", color: "var(--ordo-ink)", lineHeight: 1.2 }}>{p.title}</h4>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
