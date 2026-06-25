import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Truck, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProductCard, ProductCardVariant, ProductCardProduct } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/produtos/")({
  head: () => ({
    meta: [
      { title: "Comprar cafés Ordo — Amber, Bloom e Drip" },
      { name: "description", content: "Compre os cafés especiais Ordo: Amber, Bloom e Drip. Entrega para todo o Brasil ou retirada no Faria Lima Plaza." },
      { property: "og:title", content: "Comprar cafés Ordo — Amber, Bloom e Drip" },
      { property: "og:description", content: "Compre os cafés especiais Ordo: Amber, Bloom e Drip. Entrega para todo o Brasil ou retirada no Faria Lima Plaza." },
      { property: "og:url", content: "https://ordocafes.com.br/produtos" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/produtos" }],
  }),
  component: MarketplacePage,
});

type Variant = ProductCardVariant;
type Product = ProductCardProduct;

function MarketplacePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Record<string, Variant[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("products").select("id, name, slug, description, image_url").eq("active", true).order("sort_order"),
      supabase.from("product_variants").select("id, product_id, price_cents, weight_grams, grind").eq("active", true).order("price_cents"),
    ]).then(([prodRes, varRes]) => {
      if (!active) return;
      const prods = (prodRes.data ?? []) as (Product & { id: string })[];
      const vars = varRes.data ?? [];
      const grouped: Record<string, Variant[]> = {};
      for (const v of vars as any[]) {
        if (!grouped[v.product_id]) grouped[v.product_id] = [];
        grouped[v.product_id].push(v);
      }
      setProducts(prods);
      setVariants(grouped);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <section style={{ background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)", position: "relative", overflow: "hidden" }}>
        <div aria-hidden style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background:
            "radial-gradient(ellipse 900px 700px at 78% 50%, color-mix(in oklab, var(--ordo-ember) 28%, transparent), transparent 65%), " +
            "radial-gradient(ellipse 1200px 600px at 20% 0%, color-mix(in oklab, var(--ordo-ember) 9%, transparent), transparent 60%)",
        }} />
        <div aria-hidden style={{
          position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.6,
          background: "linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--ordo-ink) 30%, transparent) 100%)",
        }} />
        <div className="ow-container px-5 md:px-8" style={{ position: "relative", paddingTop: 60, paddingBottom: 72 }}>
          <p className="eyebrow-em">Loja</p>
          <h1 className="h-display-x" style={{ marginTop: 16, fontSize: "clamp(52px, 11vw, 72px)", lineHeight: 1.02, color: "var(--ordo-cream)" }}>
            Café especial
            <span style={{ display: "block", color: "var(--ordo-ember)" }}>direto da Ordo.</span>
          </h1>
          <p style={{ marginTop: 24, maxWidth: 580, fontSize: 16, lineHeight: 1.6, color: "color-mix(in oklab, var(--ordo-cream) 80%, transparent)" }}>
            Escolha seu café, selecione a variação e finalize a compra com segurança via PIX.
          </p>
          <div style={{ marginTop: 36, display: "flex", flexWrap: "wrap", gap: 24, fontSize: 13, color: "color-mix(in oklab, var(--ordo-cream) 70%, transparent)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Truck size={16} style={{ color: "var(--ordo-ember)" }} /> Frete calculado no checkout
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <MapPin size={16} style={{ color: "var(--ordo-ember)" }} /> Retirada grátis no Faria Lima Plaza
            </span>
          </div>
        </div>
      </section>

      <section className="bg-background py-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          {loading ? (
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
