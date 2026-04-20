import { createFileRoute, useSearch, Link } from "@tanstack/react-router";
import { useAuth } from "@/contexts/AuthContext";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";

type CheckoutSearch = { plan?: "amber_mensal" | "amber_anual" };

export const Route = createFileRoute("/_authenticated/assinatura/checkout")({
  validateSearch: (search: Record<string, unknown>): CheckoutSearch => ({
    plan: search.plan === "amber_anual" ? "amber_anual" : "amber_mensal",
  }),
  head: () => ({
    meta: [
      { title: "Finalizar assinatura — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

const PLAN_LABELS: Record<string, string> = {
  amber_mensal: "Mensal · R$189/mês",
  amber_anual: "Anual · R$179/mês",
};

function CheckoutPage() {
  const search = useSearch({ from: "/_authenticated/assinatura/checkout" });
  const { user } = useAuth();
  const plan = search.plan || "amber_mensal";

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <div className="mb-8">
        <Link to="/assinatura" className="text-sm text-muted-foreground hover:text-ember">
          ← Voltar
        </Link>
        <h1 className="mt-4 font-display text-3xl font-black text-foreground md:text-4xl">
          Finalizar assinatura
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Plano selecionado: <strong className="text-foreground">{PLAN_LABELS[plan]}</strong>
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-3 shadow-soft md:p-6">
        {user && (
          <StripeEmbeddedCheckout
            priceId={plan}
            customerEmail={user.email}
            userId={user.id}
            returnUrl={`${window.location.origin}/assinatura/sucesso?session_id={CHECKOUT_SESSION_ID}`}
          />
        )}
      </div>
    </div>
  );
}
