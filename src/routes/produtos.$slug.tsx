import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ShoppingCart, ImageIcon, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart, brl, CartProduct, CartVariant } from "@/lib/cart";
import { buildVariantLabel, PRODUCT_STYLES } from "@/components/shop/ProductCard";
import { ReviewsSection, ReviewForm } from "@/components/shop/ReviewsSection";

// ── Types ──────────────────────────────────────────────────────────────────
interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  long_description: string | null;
  image_url: string | null;
  origin: string | null;
  altitude: string | null;
  process_method: string | null;
  variety: string | null;
  roast_level: string | null;
  tasting_notes: string | null;
  story: string | null;
}

interface Variant {
  id: string;
  price_cents: number;
  weight_grams: number;
  grind: string | null;
  stock_qty: number;
}

// ── Route ──────────────────────────────────────────────────────────────────
export const Route = createFileRoute("/produtos/$slug")({
  component: ProductDetailPage,
});

// ── Spec item ──────────────────────────────────────────────────────────────
function SpecItem({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div style={{ padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
      <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--fg-3)", marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ fontSize: 14, color: "var(--fg-1)", fontWeight: 500 }}>{value}</p>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────
function ProductDetailPage() {
  const { slug } = useParams({ from: "/produtos/$slug" });
  const { addItem, items } = useCart();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [justAdded, setJustAdded] = useState(false);

  // ── Review eligibility ─────────────────────────────────────────────────
  const [reviewer, setReviewer] = useState<{ userId: string; name: string; initials: string } | null>(null);
  const [canReview, setCanReview] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewsKey, setReviewsKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    supabase
      .from("products")
      .select("id, name, slug, description, long_description, image_url, origin, altitude, process_method, variety, roast_level, tasting_notes, story")
      .eq("slug", slug)
      .eq("active", true)
      .maybeSingle()
      .then(async ({ data: prod }) => {
        if (!active) return;
        if (!prod) { setNotFound(true); setLoading(false); return; }

        const { data: vars } = await supabase
          .from("product_variants")
          .select("id, price_cents, weight_grams, grind, stock_qty")
          .eq("product_id", prod.id)
          .eq("active", true)
          .order("price_cents");

        if (!active) return;
        setProduct(prod as ProductDetail);
        const vs = (vars ?? []) as Variant[];
        setVariants(vs);
        setSelectedVariantId(vs[0]?.id ?? "");
        setLoading(false);
      });

    return () => { active = false; };
  }, [slug]);

  // Verifica se o usuário logado pode avaliar este produto
  useEffect(() => {
    if (!product) return;
    let active = true;

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !active) return;

      // Nome e iniciais a partir dos metadados ou e-mail
      const fullName: string = user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Cliente";
      const words = fullName.trim().split(/\s+/);
      const initials = (words.length >= 2 ? words[0][0] + words[words.length - 1][0] : fullName.slice(0, 2)).toUpperCase();
      if (active) setReviewer({ userId: user.id, name: fullName, initials });

      // Já avaliou?
      const { data: existing } = await supabase
        .from("product_reviews")
        .select("id")
        .eq("product_id", product.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      if (existing) { setAlreadyReviewed(true); return; }

      // Tem pedido pago com este produto?
      // Busca via orders do usuário para evitar FK ambígua em order_items→product_variants
      const { data: userOrders } = await supabase
        .from("orders")
        .select("id")
        .eq("user_id", user.id)
        .in("status", ["paid", "preparing", "shipped", "delivered"]);
      if (!active) return;

      if (userOrders && userOrders.length > 0) {
        const orderIds = userOrders.map((o) => o.id);
        const { data: variantIds } = await supabase
          .from("product_variants")
          .select("id")
          .eq("product_id", product.id);
        const vids = (variantIds ?? []).map((v) => v.id);
        if (vids.length > 0) {
          const { data: matchItems } = await supabase
            .from("order_items")
            .select("id")
            .in("order_id", orderIds)
            .in("variant_id", vids)
            .limit(1);
          if (!active) return;
          if (matchItems && matchItems.length > 0) setCanReview(true);
        }
      }
    })();

    return () => { active = false; };
  }, [product?.id]);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const inCart = items.some((it) => it.variantId === selectedVariantId);

  const weightLabel = (v: Variant) =>
    PRODUCT_STYLES[product?.name ?? ""]?.unitLabel ?? (v.weight_grams ? `${v.weight_grams}g` : "padrão");
  const weights = [...new Set(variants.map(weightLabel))];
  const selectedWeight = selectedVariant ? weightLabel(selectedVariant) : weights[0];
  const byWeight = (w: string) => variants.filter((v) => weightLabel(v) === w);
  const grindsForWeight = byWeight(selectedWeight ?? "").map((v) => v.grind).filter(Boolean) as string[];

  const selectWeight = (w: string) => {
    const group = byWeight(w);
    const sameGrind = group.find((v) => v.grind === selectedVariant?.grind);
    setSelectedVariantId((sameGrind ?? group[0])?.id ?? "");
  };
  const selectGrind = (g: string) => {
    const match = variants.find((v) => weightLabel(v) === selectedWeight && v.grind === g);
    if (match) setSelectedVariantId(match.id);
  };

  const handleAdd = () => {
    if (!product || !selectedVariant) return;
    const style = PRODUCT_STYLES[product.name] ?? { color: "from-ember to-ember-deep" };
    const cartProduct: CartProduct = { id: product.id, name: product.name, color: style.color };
    const cartVariant: CartVariant = {
      id: selectedVariant.id,
      label: `${product.name} — ${buildVariantLabel(selectedVariant, product.name)}`,
      price_cents: selectedVariant.price_cents,
      weight_grams: selectedVariant.weight_grams,
    };
    addItem(cartProduct, cartVariant);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  // ── Loading ────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Not found ─────────────────────────────────────────────────────────
  if (notFound || !product) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-lg font-semibold text-foreground">Produto não encontrado</p>
        <Link to="/produtos" className="text-sm text-ember hover:underline">← Ver todos os produtos</Link>
      </div>
    );
  }

  const style = PRODUCT_STYLES[product.name] ?? { color: "from-ember to-ember-deep", badge: "", notes: "" };
  const hasSpecs = product.origin || product.altitude || product.process_method || product.variety || product.roast_level;
  const displayNotes = product.tasting_notes ?? style.notes;

  return (
    <>
      {/* ── Hero ── */}
      <section style={{ background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)", position: "relative", overflow: "hidden" }}>
        <div aria-hidden style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 900px 600px at 80% 50%, color-mix(in oklab, var(--ordo-ember) 24%, transparent), transparent 65%)",
        }} />
        <div className="ow-container px-5 md:px-8" style={{ position: "relative", paddingTop: 48, paddingBottom: 56 }}>
          <Link
            to="/produtos"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "color-mix(in oklab, var(--ordo-cream) 60%, transparent)", textDecoration: "none", marginBottom: 32 }}
          >
            <ArrowLeft size={14} /> Todos os produtos
          </Link>

          {style.badge && (
            <div style={{ marginBottom: 16 }}>
              <span style={{ background: "var(--ordo-ember)", color: "var(--ordo-cream)", fontSize: 10, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", padding: "5px 14px", borderRadius: 9999 }}>
                {style.badge}
              </span>
            </div>
          )}

          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(56px, 12vw, 88px)", lineHeight: 1, color: "var(--ordo-cream)", margin: 0 }}>
            {product.name}
          </h1>
          {displayNotes && (
            <p style={{ marginTop: 16, fontSize: 18, color: "color-mix(in oklab, var(--ordo-cream) 75%, transparent)", maxWidth: 480 }}>
              {displayNotes}
            </p>
          )}
        </div>
      </section>

      {/* ── Content ── */}
      <section style={{ background: "var(--ordo-paper)", padding: "56px 0 80px" }}>
        <div className="ow-container px-5 md:px-8" style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 56, alignItems: "start" }}>

            {/* ── Esquerda: imagem + comprar ── */}
            <div className="md:sticky" style={{ top: 88 }}>
              <div style={{
                borderRadius: 20, overflow: "hidden",
                background: product.image_url
                  ? "#ffffff"
                  : `linear-gradient(135deg, var(--ordo-ember) 0%, oklch(0.3 0.08 40) 100%)`,
                ...(product.image_url ? {} : { aspectRatio: "4/3", display: "flex", alignItems: "center", justifyContent: "center" }),
              }}>
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    style={{ width: "100%", height: "auto", display: "block", maxHeight: 520, objectFit: "contain" }}
                  />
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, color: "rgba(255,255,255,0.4)" }}>
                    <ImageIcon size={40} strokeWidth={1.2} />
                    <p style={{ fontSize: 13, margin: 0 }}>Foto em breve</p>
                  </div>
                )}
              </div>

              {/* Seletor + comprar */}
              <div style={{ marginTop: 28, background: "white", borderRadius: 16, border: "1px solid var(--border)", padding: 24, boxShadow: "var(--shadow-soft)" }}>
                {weights.length > 1 && (
                  <div style={{ marginBottom: 20 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--fg-3)", marginBottom: 10 }}>Tamanho</p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {weights.map((w) => (
                        <button key={w} type="button" onClick={() => selectWeight(w)} style={{
                          borderRadius: 9999, border: `1px solid ${selectedWeight === w ? "var(--ordo-ember)" : "var(--border)"}`,
                          background: selectedWeight === w ? "color-mix(in oklab, var(--ordo-ember) 10%, white)" : "transparent",
                          color: selectedWeight === w ? "var(--ordo-ember)" : "var(--fg-2)",
                          padding: "6px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer",
                        }}>{w}</button>
                      ))}
                    </div>
                  </div>
                )}

                {grindsForWeight.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--fg-3)", marginBottom: 10 }}>Moagem</p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {grindsForWeight.map((g) => (
                        <button key={g} type="button" onClick={() => selectGrind(g)} style={{
                          borderRadius: 9999, border: `1px solid ${selectedVariant?.grind === g ? "var(--ordo-ember)" : "var(--border)"}`,
                          background: selectedVariant?.grind === g ? "color-mix(in oklab, var(--ordo-ember) 10%, white)" : "transparent",
                          color: selectedVariant?.grind === g ? "var(--ordo-ember)" : "var(--fg-2)",
                          padding: "6px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer",
                        }}>{g === "moido" ? "Moído" : "Grãos"}</button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, paddingTop: 8 }}>
                  <span style={{ fontFamily: "var(--font-display)", fontSize: 32, fontWeight: 700, color: "var(--ordo-ink)" }}>
                    {selectedVariant ? brl(selectedVariant.price_cents) : "—"}
                  </span>
                  <button
                    type="button"
                    onClick={handleAdd}
                    disabled={!selectedVariant}
                    style={{
                      display: "inline-flex", alignItems: "center", gap: 8,
                      borderRadius: 9999, padding: "12px 24px", fontSize: 14, fontWeight: 700,
                      background: justAdded ? "#16a34a" : "var(--ordo-ember)",
                      color: "var(--ordo-cream)", border: "none", cursor: "pointer",
                    }}
                  >
                    {justAdded ? <><Check size={16} /> Adicionado</> : inCart ? <><ShoppingCart size={16} /> Adicionar mais</> : <><ShoppingCart size={16} /> Adicionar ao carrinho</>}
                  </button>
                </div>
              </div>
            </div>

            {/* ── Direita: conteúdo ── */}
            <div>
              {product.description && (
                <p style={{ fontSize: 17, lineHeight: 1.7, color: "var(--fg-2)", marginTop: 0, marginBottom: 32 }}>
                  {product.description}
                </p>
              )}

              {product.long_description && (
                <div style={{ marginBottom: 40 }}>
                  {product.long_description.split("\n\n").map((para, i) => (
                    <p key={i} style={{ fontSize: 15, lineHeight: 1.8, color: "var(--fg-2)", marginBottom: 16 }}>{para}</p>
                  ))}
                </div>
              )}

              {hasSpecs && (
                <div style={{ marginBottom: 40 }}>
                  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--ordo-ember)", marginBottom: 8 }}>
                    Ficha técnica
                  </p>
                  <SpecItem label="Origem" value={product.origin} />
                  <SpecItem label="Altitude" value={product.altitude} />
                  <SpecItem label="Processo" value={product.process_method} />
                  <SpecItem label="Variedade" value={product.variety} />
                  <SpecItem label="Torra" value={product.roast_level} />
                </div>
              )}

              {product.story && (
                <div style={{ background: "color-mix(in oklab, var(--ordo-ember) 6%, white)", borderRadius: 16, padding: 24, border: "1px solid color-mix(in oklab, var(--ordo-ember) 15%, transparent)", marginBottom: 40 }}>
                  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--ordo-ember)", marginBottom: 12 }}>
                    Sobre este lote
                  </p>
                  <p style={{ fontSize: 15, lineHeight: 1.8, color: "var(--fg-1)", margin: 0 }}>{product.story}</p>
                </div>
              )}

              {!product.long_description && !hasSpecs && !product.story && (
                <div style={{ borderRadius: 16, border: "1px dashed var(--border)", padding: 32, textAlign: "center" }}>
                  <p style={{ fontSize: 14, color: "var(--fg-3)", margin: 0 }}>Descrição detalhada em breve.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Avaliações ── */}
      <section style={{ background: "var(--ordo-stone-100)", padding: "64px 0" }}>
        <div className="ow-container px-5 md:px-8" style={{ maxWidth: 800, margin: "0 auto" }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--ordo-ember)" }}>
            Avaliações
          </p>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 6vw, 40px)", color: "var(--ordo-ink)", marginTop: 12, marginBottom: 40 }}>
            O que nossos clientes dizem
          </h2>

          {/* Form: só para quem comprou e ainda não avaliou */}
          {canReview && !alreadyReviewed && !reviewSubmitted && reviewer && (
            <ReviewForm
              productId={product.id}
              userId={reviewer.userId}
              authorName={reviewer.name}
              authorInitials={reviewer.initials}
              onSubmitted={() => { setReviewSubmitted(true); setAlreadyReviewed(true); setReviewsKey(k => k + 1); }}
            />
          )}

          {reviewSubmitted && (
            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 12, padding: "16px 20px", marginBottom: 32, fontSize: 14, color: "#15803d", fontWeight: 500 }}>
              ✓ Avaliação publicada! Obrigado pelo feedback.
            </div>
          )}

          {alreadyReviewed && !reviewSubmitted && (
            <p style={{ fontSize: 13, color: "var(--fg-3)", marginBottom: 24 }}>
              Você já avaliou este café.
            </p>
          )}

          <ReviewsSection key={reviewsKey} productId={product.id} />
        </div>
      </section>
    </>
  );
}
