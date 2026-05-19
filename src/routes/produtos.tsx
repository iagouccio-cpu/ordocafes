import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Truck, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProductCard, ProductCardVariant, ProductCardProduct } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/produtos")({
  head: () => ({
    meta: [
      { title: "Comprar cafés Ordo — Amber, Bloom e Drip" },
      {
        name: "description",
        content:
          "Compre os cafés especiais Ordo: Amber, Bloom e Drip. Entrega para todo o Brasil ou retirada no Faria Lima Plaza.",
      },
      { property: "og:title", content: "Comprar cafés Ordo — Amber, Bloom e Drip" },
      {
        property: "og:description",
        content:
          "Compre os cafés especiais Ordo: Amber, Bloom e Drip. Entrega para todo o Brasil ou retirada no Faria Lima Plaza.",
      },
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
      supabase.from("products").select("id, name, description, image_url").eq("active", true).order("name"),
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
      <section className="bg-ink py-20 text-cream">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
            Loja
          </p>
          <h1 className="mt-4 font-display text-5xl font-black md:text-6xl">
            Café especial
            <span className="block text-ember">direto da Ordo.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-cream/80">
            Escolha seu café, selecione a variação e finalize a compra com segurança via PIX.
          </p>
          <div className="mt-10 flex flex-wrap gap-6 text-sm text-cream/70">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-ember" /> Frete calculado no checkout
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-4 w-4 text-ember" /> Retirada grátis no Faria Lima Plaza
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
