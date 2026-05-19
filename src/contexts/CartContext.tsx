import { useState, useEffect, ReactNode } from "react";
import { CartContext, CartItem, CartProduct, CartVariant, cartTotalCents } from "@/lib/cart";

const STORAGE_KEY = "ordo-cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [lastAddedVariantId, setLastAddedVariantId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore quota errors */
    }
  }, [items]);

  const addItem = (product: CartProduct, variant: CartVariant) => {
    setItems((prev) => {
      const existing = prev.find((it) => it.variantId === variant.id);
      if (existing) {
        return prev.map((it) =>
          it.variantId === variant.id ? { ...it, quantity: it.quantity + 1 } : it,
        );
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          label: variant.label,
          price_cents: variant.price_cents,
          weight_grams: variant.weight_grams,
          quantity: 1,
          color: product.color,
        },
      ];
    });
    setLastAddedVariantId(variant.id);
  };

  const removeItem = (variantId: string) => {
    setItems((prev) => prev.filter((it) => it.variantId !== variantId));
  };

  const updateQuantity = (variantId: string, qty: number) => {
    if (qty <= 0) {
      removeItem(variantId);
      return;
    }
    setItems((prev) =>
      prev.map((it) => (it.variantId === variantId ? { ...it, quantity: qty } : it)),
    );
  };

  const clearCart = () => setItems([]);
  const dismissLastAdded = () => setLastAddedVariantId(null);

  const totalCents = cartTotalCents(items);
  const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <CartContext.Provider
      value={{ items, addItem, removeItem, updateQuantity, clearCart, totalCents, itemCount, lastAddedVariantId, dismissLastAdded }}
    >
      {children}
    </CartContext.Provider>
  );
}
