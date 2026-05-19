import { useNavigate } from "@tanstack/react-router";
import { Check, Minus, Plus, X } from "lucide-react";
import { useCart, brl } from "@/lib/cart";
import { useAuth } from "@/contexts/AuthContext";

export function JustAddedModal() {
  const { items, lastAddedVariantId, dismissLastAdded, updateQuantity, totalCents } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!lastAddedVariantId) return null;
  const item = items.find((it) => it.variantId === lastAddedVariantId);
  if (!item) return null;

  const goToCheckout = () => {
    dismissLastAdded();
    if (user) {
      navigate({ to: "/comprar/checkout" });
    } else {
      navigate({ to: "/login", search: { redirect: "/comprar/checkout" } });
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={dismissLastAdded}
        aria-hidden
      />
      <div className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 sm:top-6">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green-600 text-white">
                <Check className="h-3.5 w-3.5" />
              </span>
              Adicionado ao carrinho
            </div>
            <button
              type="button"
              onClick={dismissLastAdded}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-3 px-5 py-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.color} text-cream`}
            >
              <span className="text-xs font-bold">{item.productName.slice(0, 2)}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">{item.productName}</p>
                <p className="text-xs text-muted-foreground">{item.label}</p>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 rounded-full border border-border">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
                    aria-label="Diminuir"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
                    aria-label="Aumentar"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {brl(item.price_cents * item.quantity)}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-border bg-secondary/40 px-5 py-3 text-xs text-muted-foreground flex items-center justify-between">
            <span>Subtotal do carrinho</span>
            <span className="font-semibold text-foreground">{brl(totalCents)}</span>
          </div>

          <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row">
            <button
              type="button"
              onClick={dismissLastAdded}
              className="flex-1 rounded-full border border-border px-5 py-3 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              Continuar comprando
            </button>
            <button
              type="button"
              onClick={goToCheckout}
              className="flex-1 rounded-full bg-ember px-5 py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.01]"
            >
              Ir para o Checkout
            </button>
          </div>
        </div>
      </div>
    </>
  );
}