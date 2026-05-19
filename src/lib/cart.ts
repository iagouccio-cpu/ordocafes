import { createContext, useContext } from "react";

export interface CartVariant {
  id: string;
  label: string;
  price_cents: number;
  weight_grams: number | null;
}

export interface CartProduct {
  id: string;
  name: string;
  color: string;
}

export interface CartItem {
  variantId: string;
  productId: string;
  productName: string;
  label: string;
  price_cents: number;
  weight_grams: number | null;
  quantity: number;
  color: string;
}

export interface CartState {
  items: CartItem[];
  addItem: (product: CartProduct, variant: CartVariant) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, qty: number) => void;
  clearCart: () => void;
  totalCents: number;
  itemCount: number;
  lastAddedVariantId: string | null;
  dismissLastAdded: () => void;
}

export const CartContext = createContext<CartState>({
  items: [],
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  totalCents: 0,
  itemCount: 0,
  lastAddedVariantId: null,
  dismissLastAdded: () => {},
});

export const useCart = () => useContext(CartContext);

export function cartTotalCents(items: CartItem[]): number {
  return items.reduce((sum, it) => sum + it.price_cents * it.quantity, 0);
}

export function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
