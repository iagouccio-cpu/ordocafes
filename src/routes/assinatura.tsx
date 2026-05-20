import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Coffee, Calendar, Truck, Sparkles } from "lucide-react";
import amberImg from "@/assets/amber-bag.png";
import { useAuth } from "@/contexts/AuthContext";

export const Route = createFileRoute("/assinatura")({
  head: () => ({
    meta: [
      { title: "Assinatura Amber — um café especial por semana | Ordo" },
      { name: "description", content: "Assine o Amber: um café especial por semana, em casa. Mensal R$189 ou anual R$179/mês." },
      { property: "og:title", content: "Assinatura Amber — Ordo Cafés" },
      { property: "og:description", content: "Receba o Amber toda semana. Mensal R$189 ou anual R$179/mês." },
      { property: "og:url", content: "https://ordocafes.com.br/assinatura" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/assinatura" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "O que vem na assinatura Amber?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Um pacote do café Amber por semana (4 pacotes por mês), com frete grátis recorrente.",
              },
            },
            {
              "@type": "Question",
              name: "Posso pausar ou cancelar?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Sim. Você pode pausar ou cancelar a assinatura a qualquer momento, sem multa.",
              },
            },
            {
              "@type": "Question",
              name: "Quanto custa?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Plano mensal por R$189/mês ou plano anual por R$179/mês (R$2.148/ano), com economia de R$120 no anual.",
              },
            },
          ],
        }),
      },
    ],
  }),
  component: AssinaturaPage,
});

const benefits = [
  { icon: Coffee, label: "Um pacote do Amber por semana, sempre fresco" },
  { icon: Calendar, label: "Entrega recorrente, sem precisar lembrar de comprar" },
  { icon: Truck, label: "Frete incluso para todo o Brasil" },
  { icon: Sparkles, label: "Acesso antecipado a edições limitadas e lotes especiais" },
];

const plans = [
  { id: "amber_mensal" as const, name: "Mensal", price: "189", period: "/mês", note: "Cancele quando quiser", highlight: false },
  { id: "amber_anual" as const, name: "Anual", price: "179", period: "/mês", note: "Equivalente a R$2.148/ano · Economize R$120", highlight: true },
];

const includes = [
  "1 pacote do Amber por semana (4 pacotes/mês)",
  "Frete grátis recorrente",
  "Pausa ou cancelamento a qualquer momento",
  "Notas de degustação e dicas de preparo",
];

function AssinaturaPage() {
  const { user } = useAuth();

  return (
    <>
      {/* HERO */}
      <section className="bg-gradient-ink text-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:grid-cols-2 md:px-8 md:py-28">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">Assinatura Ordo · Amber</p>
            <h1 className="mt-4 font-display text-5xl font-black leading-[1.05] md:text-6xl">
              Um café especial,
              <span className="block text-ember">toda semana.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-cream/80">
              O Amber é o nosso café-conforto: caramelo, chocolate e castanha em equilíbrio.
              Receba um pacote semanal direto na sua casa, sempre recém-torrado.
            </p>

            <ul className="mt-8 space-y-3 text-sm">
              {benefits.map((b) => (
                <li key={b.label} className="flex items-start gap-3 text-cream/85">
                  <b.icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-ember" strokeWidth={1.8} />
                  {b.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="absolute h-72 w-72 rounded-full bg-ember/30 blur-3xl md:h-96 md:w-96" />
            <img src={amberImg} alt="Pacote Ordo Amber — café especial brasileiro" width={880} height={1100} loading="eager" className="relative max-h-[520px] w-auto drop-shadow-2xl" />
          </div>
        </div>
      </section>

      {/* PLANOS */}
      <section className="bg-background py-24 bg-[#f1eae4]">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="mb-14 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">Escolha seu plano</p>
            <h2 className="mt-4 font-display text-4xl font-black text-foreground md:text-5xl">Assine do seu jeito.</h2>
            <p className="mt-4 text-muted-foreground">Mesmo café, mesma frequência. Você decide o compromisso.</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {plans.map((plan) => {
              const isHighlight = plan.highlight;
              const checkoutHref = user ? "/assinatura/checkout" : "/login";
              const checkoutSearch = user
                ? { plan: plan.id }
                : { redirect: `/assinatura/checkout?plan=${plan.id}` };

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border p-8 transition-all md:p-10 ${
                    isHighlight
                      ? "border-ember bg-ink text-cream shadow-ember"
                      : "border-border bg-card text-foreground shadow-soft"
                  }`}
                >
                  {isHighlight && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-ember px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-ember-foreground">
                      Mais escolhido · economize 5%
                    </span>
                  )}

                  <p className={`text-xs font-semibold uppercase tracking-[0.25em] ${isHighlight ? "text-ember" : "text-muted-foreground"}`}>
                    Plano {plan.name}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-2xl font-semibold">R$</span>
                    <span className="font-display text-7xl font-black leading-none">{plan.price}</span>
                    <span className={`text-base ${isHighlight ? "text-cream/70" : "text-muted-foreground"}`}>{plan.period}</span>
                  </div>
                  <p className={`mt-2 text-sm ${isHighlight ? "text-cream/70" : "text-muted-foreground"}`}>{plan.note}</p>

                  <ul className="mt-8 space-y-3 text-sm">
                    {includes.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${isHighlight ? "text-ember" : "text-foreground"}`} strokeWidth={2.5} />
                        <span className={isHighlight ? "text-cream/85" : "text-muted-foreground"}>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={checkoutHref}
                    search={checkoutSearch as any}
                    className={`mt-10 inline-flex items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition-transform hover:scale-[1.02] ${
                      isHighlight ? "bg-ember text-ember-foreground" : "bg-foreground text-background"
                    }`}
                  >
                    {user ? `Assinar plano ${plan.name.toLowerCase()}` : "Entrar para assinar"}
                  </Link>
                </div>
              );
            })}
          </div>

          {!user && (
            <p className="mt-8 text-center text-xs text-muted-foreground">
              Você precisa criar uma conta antes de assinar — leva menos de 1 minuto.
            </p>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-secondary py-20">
        <div className="mx-auto max-w-3xl px-5 md:px-8">
          <h2 className="font-display text-3xl font-black text-foreground md:text-4xl">Perguntas frequentes</h2>
          <div className="mt-10 space-y-6">
            {[
              { q: "Como funciona a entrega?", a: "Você recebe 1 pacote do Amber por semana (4 por mês), com frete grátis incluso para todo o Brasil." },
              { q: "Posso pausar ou cancelar?", a: "Sim, a qualquer momento pelo seu painel. O acesso continua até o fim do período já pago." },
              { q: "O café é torrado na hora?", a: "Cada lote é torrado com inspeção minuciosa e enviado em até 7 dias após a torra." },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-border bg-card p-6">
                <p className="font-display text-lg font-bold text-foreground">{item.q}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
