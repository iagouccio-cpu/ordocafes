import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Coffee, Calendar, Truck, Sparkles } from "lucide-react";
import amberImg from "@/assets/amber-bag-ds.png";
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
              acceptedAnswer: { "@type": "Answer", text: "Um pacote do café Amber por semana (4 pacotes por mês), com frete grátis recorrente." },
            },
            {
              "@type": "Question",
              name: "Posso pausar ou cancelar?",
              acceptedAnswer: { "@type": "Answer", text: "Sim. Você pode pausar ou cancelar a assinatura a qualquer momento, sem multa." },
            },
            {
              "@type": "Question",
              name: "Quanto custa?",
              acceptedAnswer: { "@type": "Answer", text: "Plano mensal por R$189/mês ou plano anual por R$179/mês (R$2.148/ano), com economia de R$120 no anual." },
            },
          ],
        }),
      },
    ],
  }),
  component: AssinaturaPage,
});

const benefits = [
  { Icon: Coffee,    label: "Um pacote do Amber por semana, sempre fresco" },
  { Icon: Calendar,  label: "Entrega recorrente, sem precisar lembrar de comprar" },
  { Icon: Truck,     label: "Frete incluso para todo o Brasil" },
  { Icon: Sparkles,  label: "Acesso antecipado a edições limitadas e lotes especiais" },
];

const plans = [
  { id: "amber_mensal" as const, name: "Mensal", price: "189", period: "/mês", note: "Cancele quando quiser",                           highlight: false },
  { id: "amber_anual"  as const, name: "Anual",  price: "179", period: "/mês", note: "Equivalente a R$2.148/ano · Economize R$120", highlight: true  },
];

const includes = [
  "1 pacote do Amber por semana (4 pacotes/mês)",
  "Frete grátis recorrente",
  "Pausa ou cancelamento a qualquer momento",
  "Notas de degustação e dicas de preparo",
];

const faqs = [
  { q: "Como funciona a entrega?",   a: "Você recebe 1 pacote do Amber por semana (4 por mês), com frete grátis incluso para todo o Brasil." },
  { q: "Posso pausar ou cancelar?",  a: "Sim, a qualquer momento pelo seu painel. O acesso continua até o fim do período já pago." },
  { q: "O café é torrado na hora?",  a: "Cada lote é torrado com inspeção minuciosa e enviado em até 7 dias após a torra." },
];

function AssinaturaPage() {
  const { user } = useAuth();

  return (
    <>
      {/* ── HERO ── */}
      <section style={{ background: "var(--ordo-ink-matte)", color: "var(--ordo-cream)", position: "relative", overflow: "hidden" }}>
        {/* Ember warm spotlight + subtle top bloom */}
        <div aria-hidden style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background:
            "radial-gradient(ellipse 900px 700px at 78% 50%, color-mix(in oklab, var(--ordo-ember) 28%, transparent), transparent 65%), " +
            "radial-gradient(ellipse 1200px 600px at 20% 0%, color-mix(in oklab, var(--ordo-ember) 9%, transparent), transparent 60%)",
        }} />
        {/* Bottom fade-to-ink */}
        <div aria-hidden style={{
          position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.6,
          background: "linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--ordo-ink) 30%, transparent) 100%)",
        }} />
        <div
          className="ow-container grid grid-cols-1 md:grid-cols-2"
          style={{ position: "relative", gap: 48, alignItems: "center", padding: "72px 20px 80px" }}
        >
          {/* Left — copy */}
          <div>
            <p className="eyebrow-em">Assinatura Ordo · Amber</p>
            <h1
              className="h-display-x"
              style={{ marginTop: 16, fontSize: "clamp(52px, 11vw, 80px)", lineHeight: 1.02, color: "var(--ordo-cream)" }}
            >
              Um café especial,
              <span style={{ display: "block", color: "var(--ordo-ember)" }}>toda semana.</span>
            </h1>
            <p style={{ marginTop: 24, maxWidth: 520, fontSize: 17, lineHeight: 1.6, color: "color-mix(in oklab, var(--ordo-cream) 80%, transparent)" }}>
              O Amber é o nosso café-conforto: caramelo, chocolate e castanha em equilíbrio.
              Receba um pacote semanal direto na sua casa, sempre recém-torrado.
            </p>
            <ul style={{ listStyle: "none", padding: 0, marginTop: 32, display: "flex", flexDirection: "column", gap: 12 }}>
              {benefits.map((b) => (
                <li key={b.label} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 14, color: "color-mix(in oklab, var(--ordo-cream) 85%, transparent)" }}>
                  <b.Icon size={20} style={{ color: "var(--ordo-ember)", flexShrink: 0, marginTop: 2 }} strokeWidth={1.8} />
                  {b.label}
                </li>
              ))}
            </ul>
          </div>

          {/* Right — bag (hidden on mobile) */}
          <div className="hidden md:flex" style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
            <div aria-hidden style={{ position: "absolute", width: 360, height: 360, borderRadius: 9999, background: "color-mix(in oklab, var(--ordo-ember) 30%, transparent)", filter: "blur(80px)" }} />
            <img
              src={amberImg}
              alt="Pacote Ordo Amber — café especial brasileiro"
              loading="eager"
              style={{ position: "relative", maxHeight: 520, width: "auto", filter: "drop-shadow(0 24px 48px rgba(0,0,0,0.4))" }}
            />
          </div>
        </div>
      </section>

      {/* ── PLANOS ── */}
      <section style={{ background: "var(--ordo-paper)", padding: "72px 0" }}>
        <div className="ow-container px-5 md:px-8" style={{ maxWidth: 960, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <p className="eyebrow-em">Escolha seu plano</p>
            <h2 className="h-display-x" style={{ marginTop: 16, fontSize: "clamp(36px, 8vw, 56px)", color: "var(--ordo-ink)" }}>Assine do seu jeito.</h2>
            <p style={{ marginTop: 16, color: "var(--fg-2)" }}>Mesmo café, mesma frequência. Você decide o compromisso.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 24 }}>
            {plans.map((plan) => {
              const isHighlight = plan.highlight;
              const checkoutHref = user ? "/assinatura/checkout" : "/login";
              const checkoutSearch = user
                ? { plan: plan.id }
                : { redirect: `/assinatura/checkout?plan=${plan.id}` };

              return (
                <div
                  key={plan.id}
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: 20,
                    padding: "clamp(24px, 5vw, 40px)",
                    border: isHighlight ? "1px solid var(--ordo-ember)" : "1px solid var(--border)",
                    background: isHighlight ? "var(--ordo-ink)" : "white",
                    color: isHighlight ? "var(--ordo-cream)" : "var(--fg-1)",
                    boxShadow: isHighlight ? "var(--shadow-ember)" : "var(--shadow-soft)",
                  }}
                >
                  {isHighlight && (
                    <span style={{
                      position: "absolute", top: -12, left: "50%", transform: "translateX(-50%)",
                      background: "var(--ordo-ember)", color: "var(--ordo-cream)",
                      fontSize: 10, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase",
                      padding: "5px 14px", borderRadius: 9999, whiteSpace: "nowrap",
                    }}>Mais escolhido · economize 5%</span>
                  )}

                  <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.25em", textTransform: "uppercase", color: isHighlight ? "var(--ordo-ember)" : "var(--fg-3)", margin: 0 }}>
                    Plano {plan.name}
                  </p>

                  <div style={{ marginTop: 24, display: "flex", alignItems: "baseline", gap: 4 }}>
                    <span style={{ fontSize: 20, fontWeight: 600 }}>R$</span>
                    <span style={{ fontFamily: "var(--font-display)", fontSize: "clamp(56px, 14vw, 80px)", lineHeight: 1, fontWeight: 400 }}>{plan.price}</span>
                    <span style={{ fontSize: 15, color: isHighlight ? "color-mix(in oklab, var(--ordo-cream) 70%, transparent)" : "var(--fg-2)" }}>{plan.period}</span>
                  </div>
                  <p style={{ marginTop: 8, fontSize: 13, color: isHighlight ? "color-mix(in oklab, var(--ordo-cream) 70%, transparent)" : "var(--fg-2)" }}>{plan.note}</p>

                  <ul style={{ listStyle: "none", padding: 0, marginTop: 32, display: "flex", flexDirection: "column", gap: 12 }}>
                    {includes.map((item) => (
                      <li key={item} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
                        <Check size={16} strokeWidth={2.4} style={{ color: isHighlight ? "var(--ordo-ember)" : "var(--ordo-ink)", flexShrink: 0, marginTop: 2 }} />
                        <span style={{ color: isHighlight ? "color-mix(in oklab, var(--ordo-cream) 85%, transparent)" : "var(--fg-2)" }}>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={checkoutHref}
                    search={checkoutSearch as any}
                    className="btn"
                    style={{
                      marginTop: 40,
                      background: isHighlight ? "var(--ordo-ember)" : "var(--ordo-ink)",
                      color: "var(--ordo-cream)",
                    }}
                  >
                    {user ? `Assinar plano ${plan.name.toLowerCase()}` : "Entrar para assinar"}
                  </Link>
                </div>
              );
            })}
          </div>

          {!user && (
            <p style={{ marginTop: 32, textAlign: "center", fontSize: 12, color: "var(--fg-3)" }}>
              Você precisa criar uma conta antes de assinar — leva menos de 1 minuto.
            </p>
          )}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section style={{ background: "var(--ordo-stone-100)", padding: "72px 0" }}>
        <div className="ow-container px-5 md:px-8" style={{ maxWidth: 768, margin: "0 auto" }}>
          <h2 className="h-display-x" style={{ fontSize: "clamp(28px, 7vw, 40px)", color: "var(--ordo-ink)" }}>Perguntas frequentes</h2>
          <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 16 }}>
            {faqs.map((item) => (
              <div key={item.q} style={{ borderRadius: 12, border: "1px solid var(--border)", background: "white", padding: 24 }}>
                <p style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 18, color: "var(--ordo-ink)", margin: 0 }}>{item.q}</p>
                <p style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, color: "var(--fg-2)", margin: "8px 0 0" }}>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
