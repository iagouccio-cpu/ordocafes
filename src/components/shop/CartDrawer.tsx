import { ShoppingBag, X, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useCart, brl } from "@/lib/cart";
import { useAuth } from "@/contexts/AuthContext";

export function CartButton() {
  const { itemCount } = useCart();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
        aria-label="Carrinho"
      >
        <ShoppingBag className="h-4 w-4" />
        {itemCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-ember text-[10px] font-bold text-ember-foreground">
            {itemCount}
          </span>
        )}
        <span className="hidden sm:inline">Carrinho</span>
      </button>
      {open && <CartDrawer onClose={() => setOpen(false)} />}
    </>
  );
}

function CartDrawer({ onClose }: { onClose: () => void }) {
  const { items, removeItem, updateQuantity, totalCents } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleCheckout = () => {
    (window as any).fbq?.("track", "InitiateCheckout", {
      content_ids: items.map((i) => i.variantId),
      num_items: items.reduce((s, i) => s + i.quantity, 0),
      value: totalCents / 100,
      currency: "BRL",
    });
    onClose();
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
        onClick={onClose}
        aria-hidden
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-bold text-foreground">Carrinho</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"
            aria-label="Fechar carrinho"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center px-8">
            <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Seu carrinho está vazio.</p>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto divide-y divide-border">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-3 px-5 py-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.color} text-cream`}
                  >
                    <span className="text-xs font-bold">{item.productName.slice(0, 2)}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                        aria-label="Remover item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
                </li>
              ))}
            </ul>

            <div className="border-t border-border px-5 py-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Subtotal</span>
                <span className="font-display text-xl font-bold text-foreground">{brl(totalCents)}</span>
              </div>
              <p className="mb-4 text-xs text-muted-foreground">
                Frete calculado no checkout. Retirada grátis no Faria Lima Plaza.
              </p>
              <button
                type="button"
                onClick={handleCheckout}
                className="w-full rounded-full bg-ember py-3.5 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.01]"
              >
                Finalizar compra
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
