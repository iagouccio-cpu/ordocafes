import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

export const Route = createFileRoute("/pedido/sucesso")({
  validateSearch: (s: Record<string, unknown>) => ({ session_id: typeof s.session_id === "string" ? s.session_id : undefined }),
  head: () => ({ meta: [{ title: "Pedido confirmado — Ordo" }, { name: "robots", content: "noindex" }] }),
  component: SuccessPage,
});

function SuccessPage() {
  const { session_id } = useSearch({ from: "/pedido/sucesso" });
  const { clear } = useCart();
  useEffect(() => { clear(); }, []);

  return (
    <div className="mx-auto max-w-2xl px-5 py-20 text-center">
      <CheckCircle2 className="mx-auto h-16 w-16 text-ember" />
      <h1 className="mt-6 font-display text-4xl font-black">Pedido confirmado!</h1>
      <p className="mt-3 text-muted-foreground">Recebemos seu pedido. Em alguns instantes ele aparecerá em "Meus pedidos".</p>
      {session_id && <p className="mt-2 text-xs text-muted-foreground">Sessão: {session_id.slice(0, 24)}…</p>}
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/meus-pedidos" className="rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground">Ver meus pedidos</Link>
        <Link to="/comprar" className="rounded-full border border-border px-6 py-3 text-sm font-semibold">Continuar comprando</Link>
      </div>
    </div>
  );
}
