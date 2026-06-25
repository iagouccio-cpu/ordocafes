import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { useCart } from "@/lib/cart";

export const Route = createFileRoute("/pedido/sucesso")({
  head: () => ({
    meta: [
      { title: "Pedido confirmado — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
    order_id: typeof search.order_id === "string" ? search.order_id : undefined,
    pending: search.pending === "1" || search.pending === 1,
  }),
  component: PedidoSucessoPage,
});

function PedidoSucessoPage() {
  const { session_id, order_id, pending } = Route.useSearch();
  const { clearCart } = useCart();
  const ref = order_id ?? session_id;

  useEffect(() => {
    (window as any).fbq?.("track", "Purchase", {
      value: 0,
      currency: "BRL",
    });
    clearCart();
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-5 py-16 md:py-24 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ember/10">
        <CheckCircle2 className="h-9 w-9 text-ember" />
      </div>
      <h1 className="mt-6 font-display text-3xl font-black text-foreground md:text-4xl">
        {pending ? "Pagamento em processamento" : "Pagamento confirmado!"}
      </h1>
      <p className="mt-4 text-base text-muted-foreground">
        {pending
          ? "Recebemos seu pedido. Assim que o pagamento for confirmado, avisamos por e-mail."
          : "Recebemos seu pedido e já estamos preparando tudo com carinho. Você vai receber atualizações por e-mail e WhatsApp."}
      </p>
      {ref && (
        <p className="mt-3 font-mono text-xs text-muted-foreground/70">
          Referência: {ref.slice(0, 16)}…
        </p>
      )}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link
          to="/minha-conta"
          className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
        >
          Ver meus pedidos
        </Link>
        <Link
          to="/produtos"
          className="inline-flex items-center gap-2 rounded-full border border-ember px-7 py-3.5 text-sm font-semibold text-ember hover:bg-ember hover:text-ember-foreground transition-colors"
        >
          Continuar comprando
        </Link>
      </div>
    </div>
  );
}
