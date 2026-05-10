import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/contexts/CartContext";

export const Route = createFileRoute("/_authenticated/meus-pedidos")({
  head: () => ({ meta: [{ title: "Meus pedidos — Ordo" }, { name: "robots", content: "noindex" }] }),
  component: MyOrdersPage,
});

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Aguardando pagamento",
  paid: "Pago",
  preparing: "Em preparo",
  shipped: "Enviado",
  delivered: "Entregue",
  canceled: "Cancelado",
  refunded: "Reembolsado",
};

interface Order {
  id: string;
  status: string;
  total_cents: number;
  shipping_method: string;
  tracking_code: string | null;
  created_at: string;
  order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
}

function MyOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("orders")
      .select("id, status, total_cents, shipping_method, tracking_code, created_at, order_items(product_name, variant_label, quantity)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setOrders((data as any) ?? []);
        setLoading(false);
      });
  }, [user]);

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="font-display text-3xl font-black md:text-4xl">Meus pedidos</h1>
      {orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-muted-foreground">Você ainda não fez nenhum pedido.</p>
          <Link to="/comprar" className="mt-4 inline-block rounded-full bg-ember px-6 py-2.5 text-sm font-semibold text-ember-foreground">Ver produtos</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Pedido #{o.id.slice(0, 8)} · {new Date(o.created_at).toLocaleDateString("pt-BR")}</p>
                  <p className="mt-1 font-semibold">{STATUS_LABEL[o.status] ?? o.status}</p>
                </div>
                <p className="font-display text-xl font-bold">{formatBRL(o.total_cents)}</p>
              </div>
              <ul className="mt-3 text-sm text-muted-foreground space-y-1">
                {o.order_items.map((it, idx) => (
                  <li key={idx}>{it.quantity}× {it.product_name} <span className="text-xs">({it.variant_label})</span></li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                {o.shipping_method === "pickup" ? "Retirada em Pinheiros/SP" : "Envio"}
                {o.tracking_code && ` · Rastreio: ${o.tracking_code}`}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
