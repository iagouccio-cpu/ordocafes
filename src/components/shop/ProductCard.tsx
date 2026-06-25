import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useCart, brl, CartProduct, CartVariant } from "@/lib/cart";

export interface ProductCardVariant {
  id: string;
  price_cents: number;
  weight_grams: number | null;
  grind: string | null;
}

export interface ProductCardProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
}

export const PRODUCT_STYLES: Record<string, { color: string; badge: string; notes: string; unitLabel?: string }> = {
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
    notes: "Amber em sachês — 10 unidades",
    // Drip é vendido em pacote de sachês, não por peso
    unitLabel: "10 sachês",
  },
};

export function buildVariantLabel(
  v: { weight_grams: number | null; grind: string | null },
  productName?: string,
): string {
  // Produtos com unidade própria (ex.: Drip em sachês) ignoram o peso
  const custom = productName ? PRODUCT_STYLES[productName]?.unitLabel : undefined;
  const w = custom ?? (v.weight_grams ? `${v.weight_grams}g` : "");
  const g = v.grind === "moido" ? "Moído" : v.grind === "graos" ? "Grãos" : "";
  if (w && g) return `${w} — ${g}`;
  if (w) return w;
  if (g) return g;
  return "Padrão";
}

export function ProductCard({
  product,
  variants,
}: {
  product: ProductCardProduct;
  variants: ProductCardVariant[];
}) {
  const style = PRODUCT_STYLES[product.name] ?? {
    color: "from-ember to-ember-deep",
    badge: "",
    notes: "",
  };
  const { addItem, items } = useCart();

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
      label: `${product.name} — ${buildVariantLabel(selectedVariant, product.name)}`,
      price_cents: selectedVariant.price_cents,
      weight_grams: selectedVariant.weight_grams,
    };
    addItem(cartProduct, cartVariant);
    (window as any).fbq?.("track", "AddToCart", {
      content_ids: [selectedVariant.id],
      content_name: product.name,
      content_type: "product",
      value: selectedVariant.price_cents / 100,
      currency: "BRL",
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const weightLabel = (v: ProductCardVariant): string =>
    PRODUCT_STYLES[product.name]?.unitLabel ?? (v.weight_grams ? `${v.weight_grams}g` : "padrão");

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

  const hasImage = !!product.image_url;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
      <Link to="/produtos/$slug" params={{ slug: product.slug }} className="block">
        {hasImage ? (
          /* ── Campeão: recorte de estúdio sobre tint âmbar ── */
          <div
            className="relative aspect-[4/3] overflow-hidden bg-white"
          >
            <img
              src={product.image_url!}
              alt={product.name}
              className="w-full h-full object-contain p-4"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
            {style.badge && (
              <span className="absolute right-4 top-4 rounded-full bg-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cream">
                {style.badge}
              </span>
            )}
          </div>
        ) : (
          /* ── Fallback: degradê com nome em destaque ── */
          <div className={`relative aspect-[4/3] bg-gradient-to-br ${style.color} p-6`}>
            {style.badge && (
              <span className="absolute left-4 top-4 rounded-full bg-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cream">
                {style.badge}
              </span>
            )}
            <div className="absolute inset-x-6 bottom-6">
              <h2 className="font-display text-3xl font-black leading-none text-cream drop-shadow-lg">
                {product.name}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-cream/85">{style.notes}</p>
            </div>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-6 gap-3">
        {/* Nome no corpo quando há imagem (design system: Nome em Beckan, ink) */}
        {hasImage && (
          <Link to="/produtos/$slug" params={{ slug: product.slug }} className="block">
            <h2 className="font-display text-2xl font-black leading-none text-foreground">
              {product.name}
            </h2>
            {style.notes && (
              <p className="mt-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {style.notes}
              </p>
            )}
          </Link>
        )}

        {product.description && (
          <p className="text-sm leading-relaxed text-muted-foreground line-clamp-3">
            {product.description}
          </p>
        )}

        {!hasImage && (
          <Link
            to="/produtos/$slug"
            params={{ slug: product.slug }}
            className="text-xs font-semibold text-ember hover:underline self-start"
          >
            Ver detalhes →
          </Link>
        )}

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

        {/* Hairline + preço / CTA */}
        <div className="mt-auto border-t border-border pt-4 flex items-center justify-between gap-4">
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
