import { Link } from "@tanstack/react-router";
import { X, Trash2, Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart, formatBRL } from "@/contexts/CartContext";

export function CartDrawer() {
  const { items, isOpen, close, removeItem, setQuantity, totalCents } = useCart();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60]">
      <div
        className="absolute inset-0 bg-ink/50"
        onClick={close}
        aria-label="Fechar carrinho"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream text-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
          <h2 className="font-display text-xl font-bold">Seu carrinho</h2>
          <button onClick={close} aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <ShoppingBag className="h-10 w-10 text-ink/30" />
            <p className="text-sm text-ink/60">Seu carrinho está vazio.</p>
            <Link
              to="/comprar"
              onClick={close}
              className="mt-2 rounded-full bg-ember px-5 py-2 text-sm font-semibold text-ember-foreground"
            >
              Ver produtos
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {items.map((it) => (
                <div key={it.variantId} className="flex gap-3 rounded-xl border border-ink/10 bg-white p-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-ink/5 text-xs font-bold uppercase text-ink/50">
                    {it.imageUrl ? (
                      <img src={it.imageUrl} alt={it.productName} className="h-full w-full rounded-lg object-cover" />
                    ) : (
                      it.productName.slice(0, 2)
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{it.productName}</p>
                        <p className="text-xs text-ink/60">{it.variantLabel}</p>
                      </div>
                      <button onClick={() => removeItem(it.variantId)} aria-label="Remover">
                        <Trash2 className="h-4 w-4 text-ink/50 hover:text-destructive" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setQuantity(it.variantId, it.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/15"
                          aria-label="Diminuir"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">{it.quantity}</span>
                        <button
                          onClick={() => setQuantity(it.variantId, it.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/15"
                          aria-label="Aumentar"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold">{formatBRL(it.unitPriceCents * it.quantity)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-ink/10 px-6 py-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm text-ink/60">Subtotal</span>
                <span className="font-display text-xl font-bold">{formatBRL(totalCents)}</span>
              </div>
              <p className="mb-4 text-xs text-ink/50">Frete e taxas calculados no checkout.</p>
              <Link
                to="/checkout"
                onClick={close}
                className="flex w-full items-center justify-center rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
              >
                Finalizar compra
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
