import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart, formatBRL, variantLabel } from "@/contexts/CartContext";

export const Route = createFileRoute("/comprar")({
  head: () => ({
    meta: [
      { title: "Comprar — Ordo Cafés Especiais" },
      { name: "description", content: "Cafés especiais Ordo: Amber, Bloom e Drip. Compre direto, com pagamento por cartão ou PIX." },
      { property: "og:title", content: "Comprar cafés Ordo" },
      { property: "og:description", content: "Amber, Bloom e Drip — café especial direto da torrefação." },
    ],
  }),
  component: ComprarPage,
});

interface Variant {
  id: string;
  weight_grams: number;
  grind: string | null;
  price_cents: number;
  stock_qty: number;
  active: boolean;
}
interface Product {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  variants: Variant[];
}

function ComprarPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: prods } = await supabase
        .from("products")
        .select("id, slug, name, description, image_url, sort_order, product_variants(id, weight_grams, grind, price_cents, stock_qty, active)")
        .eq("active", true)
        .order("sort_order");
      if (!active) return;
      const mapped = (prods ?? []).map((p: any) => ({
        ...p,
        variants: (p.product_variants ?? [])
          .filter((v: Variant) => v.active)
          .sort((a: Variant, b: Variant) => a.weight_grams - b.weight_grams),
      }));
      setProducts(mapped);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:py-20">
      <header className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">Loja Ordo</p>
        <h1 className="mt-3 font-display text-4xl font-black text-foreground md:text-5xl">Cafés especiais Ordo</h1>
        <p className="mt-3 text-sm text-muted-foreground md:text-base">
          Selecione peso e moagem. Pagamento por cartão ou PIX. Retire em Pinheiros (SP) ou receba em casa.
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const weights = Array.from(new Set(product.variants.map((v) => v.weight_grams))).sort((a, b) => a - b);
  const grinds = Array.from(new Set(product.variants.map((v) => v.grind).filter(Boolean))) as string[];
  const hasGrind = grinds.length > 0;

  const [weight, setWeight] = useState(weights[0]);
  const [grind, setGrind] = useState<string | null>(hasGrind ? grinds[0] : null);

  const selected = product.variants.find(
    (v) => v.weight_grams === weight && (hasGrind ? v.grind === grind : v.grind == null),
  );

  const outOfStock = !selected || selected.stock_qty <= 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="relative aspect-square bg-gradient-to-br from-ember/20 to-ember-deep/30">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-6xl font-black text-ember-deep/50">
            {product.name}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h2 className="font-display text-2xl font-bold text-foreground">{product.name}</h2>
        {product.description && (
          <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{product.description}</p>
        )}

        {weights.length > 1 && (
          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Peso</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {weights.map((w) => (
                <button
                  key={w}
                  onClick={() => setWeight(w)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    w === weight
                      ? "border-ember bg-ember text-ember-foreground"
                      : "border-border text-foreground hover:border-ember/50"
                  }`}
                >
                  {w >= 1000 ? `${w / 1000}kg` : `${w}g`}
                </button>
              ))}
            </div>
          </div>
        )}

        {hasGrind && (
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Moagem</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {grinds.map((g) => (
                <button
                  key={g}
                  onClick={() => setGrind(g)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    g === grind
                      ? "border-ember bg-ember text-ember-foreground"
                      : "border-border text-foreground hover:border-ember/50"
                  }`}
                >
                  {g === "moido" ? "Moído" : "Grãos"}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Preço</p>
            <p className="font-display text-3xl font-black text-foreground">
              {selected ? formatBRL(selected.price_cents) : "—"}
            </p>
          </div>
          <button
            disabled={outOfStock || !selected}
            onClick={() =>
              selected &&
              addItem({
                variantId: selected.id,
                productSlug: product.slug,
                productName: product.name,
                variantLabel: variantLabel(selected.weight_grams, selected.grind),
                unitPriceCents: selected.price_cents,
                quantity: 1,
                imageUrl: product.image_url,
              })
            }
            className="inline-flex items-center gap-2 rounded-full bg-ember px-5 py-3 text-sm font-semibold text-ember-foreground hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingBag className="h-4 w-4" />
            {outOfStock ? "Esgotado" : "Adicionar"}
          </button>
        </div>
      </div>
    </article>
  );
}
