import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ShoppingCart, Check, Truck, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart, brl, CartProduct, CartVariant } from "@/lib/cart";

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

interface Variant {
  id: string;
  price_cents: number;
  weight_grams: number | null;
  grind: string | null;
}

function buildLabel(v: { weight_grams: number | null; grind: string | null }): string {
  const w = v.weight_grams ? `${v.weight_grams}g` : "";
  const g = v.grind === "moido" ? "Moído" : v.grind === "graos" ? "Grãos" : "";
  if (w && g) return `${w} — ${g}`;
  if (w) return w;
  if (g) return g;
  return "Padrão";
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
}

const PRODUCT_STYLES: Record<string, { color: string; badge: string; notes: string }> = {
  Amber: {
    color: "from-ember to-ember-deep",
    badge: "Mais vendido",
    notes: "Caramelo, chocolate e castanha",
  },
  Bloom: {
    color: "from-[oklch(0.7_0.16_45)] to-[oklch(0.6_0.17_42)]",
    badge: "Edição limitada",
    notes: "Frutas vermelhas e cítrico",
  },
  Drip: {
    color: "from-ember-deep to-ink",
    badge: "Novo",
    notes: "Amber em sachês — 6 unidades",
  },
};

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

function ProductCard({ product, variants }: { product: Product; variants: Variant[] }) {
  const style = PRODUCT_STYLES[product.name] ?? {
    color: "from-ember to-ember-deep",
    badge: "",
    notes: "",
  };
  const { addItem, items } = useCart();

  // For each weight group, show a selector
  // Group by weight first, then grind within weight
  const hasSizes = variants.some((v) => v.grind !== null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id ?? "");
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const inCart = items.some((it) => it.variantId === selectedVariantId);

  const handleAdd = () => {
    if (!selectedVariant) return;
    const cartProduct: CartProduct = {
      id: product.id,
      name: product.name,
      color: style.color,
    };
    const cartVariant: CartVariant = {
      id: selectedVariant.id,
      label: `${product.name} — ${buildLabel(selectedVariant)}`,
      price_cents: selectedVariant.price_cents,
      weight_grams: selectedVariant.weight_grams,
    };
    addItem(cartProduct, cartVariant);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const weightLabel = (v: Variant): string => v.weight_grams ? `${v.weight_grams}g` : "padrão";

  const weights = [...new Set(variants.map(weightLabel))];

  const byWeight = (w: string) => variants.filter((v) => weightLabel(v) === w);

  const selectedWeight = selectedVariant ? weightLabel(selectedVariant) : weights[0];

  const selectWeight = (w: string) => {
    const group = byWeight(w);
    const sameGrind = group.find((v) => v.grind === selectedVariant?.grind);
    setSelectedVariantId((sameGrind ?? group[0])?.id ?? "");
  };

  const selectGrind = (grind: string) => {
    const match = variants.find(
      (v) => weightLabel(v) === selectedWeight && v.grind === grind,
    );
    if (match) setSelectedVariantId(match.id);
  };

  const grindsForWeight = byWeight(selectedWeight)
    .map((v) => v.grind)
    .filter(Boolean) as string[];

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className={`relative aspect-[4/3] bg-gradient-to-br ${style.color} p-6`}>
        {style.badge && (
          <span className="absolute left-4 top-4 rounded-full bg-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cream">
            {style.badge}
          </span>
        )}
        <div className="absolute inset-x-6 bottom-6">
          <h2 className="font-display text-6xl font-black leading-none text-cream drop-shadow-lg">
            {product.name}
          </h2>
          <p className="mt-1.5 text-sm font-medium text-cream/85">{style.notes}</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-6 gap-4">
        {product.description && (
          <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
            {product.description}
          </p>
        )}

        {/* Size selector */}
        {weights.length > 1 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Tamanho
            </p>
            <div className="flex flex-wrap gap-2">
              {weights.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => selectWeight(w)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedWeight === w
                      ? "border-ember bg-ember/10 text-ember"
                      : "border-border text-muted-foreground hover:border-ember/50"
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Grind selector */}
        {hasSizes && grindsForWeight.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Moagem
            </p>
            <div className="flex flex-wrap gap-2">
              {grindsForWeight.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => selectGrind(g)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedVariant?.grind === g
                      ? "border-ember bg-ember/10 text-ember"
                      : "border-border text-muted-foreground hover:border-ember/50"
                  }`}
                >
                  {g === "moido" ? "Moído" : "Grãos"}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Price + Add */}
        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span className="font-display text-2xl font-bold text-foreground">
            {selectedVariant ? brl(selectedVariant.price_cents) : "—"}
          </span>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!selectedVariant}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
              justAdded
                ? "bg-green-600 text-white"
                : "bg-ember text-ember-foreground hover:scale-[1.02]"
            } disabled:opacity-50`}
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" /> Adicionado
              </>
            ) : inCart ? (
              <>
                <ShoppingCart className="h-4 w-4" /> Adicionar mais
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" /> Adicionar
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
