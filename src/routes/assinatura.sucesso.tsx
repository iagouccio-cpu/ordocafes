import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";

type SuccessSearch = { session_id?: string; plan?: string };

export const Route = createFileRoute("/assinatura/sucesso")({
  validateSearch: (search: Record<string, unknown>): SuccessSearch => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
    plan: typeof search.plan === "string" ? search.plan : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Assinatura confirmada — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SuccessPage,
});

function SuccessPage() {
  const { session_id } = useSearch({ from: "/assinatura/sucesso" });

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <CheckCircle2 className="h-16 w-16 text-ember" strokeWidth={1.5} />
      <h1 className="mt-6 font-display text-4xl font-black text-foreground md:text-5xl">
        Bem-vindo à Ordo!
      </h1>
      <p className="mt-4 max-w-lg text-base text-muted-foreground">
        Sua assinatura do Amber foi confirmada. Você receberá um email com a
        confirmação e o primeiro pacote sairá em breve.
      </p>

      <div className="mt-10 rounded-xl border border-border bg-card p-6 text-left">
        <p className="font-display text-lg font-bold text-foreground">Próximos passos</p>
        <ol className="mt-4 space-y-2 text-sm text-muted-foreground">
          <li>1. Complete seu CPF, telefone e endereço de entrega na sua conta.</li>
          <li>2. Acompanhe e gerencie sua assinatura quando quiser.</li>
        </ol>

        <Link
          to="/minha-conta"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.02]"
        >
          Completar meus dados
        </Link>
      </div>

      {session_id && (
        <p className="mt-6 text-[10px] uppercase tracking-widest text-muted-foreground/60">
          Sessão: {session_id.slice(0, 24)}…
        </p>
      )}
    </div>
  );
}
