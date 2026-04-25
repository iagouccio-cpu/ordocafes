import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Truck, ShieldCheck } from "lucide-react";
import { MERCADO_LIVRE, whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Comprar cafés Ordo — Amber, Bloom e Drip" },
      {
        name: "description",
        content:
          "Compre os cafés especiais Ordo: Amber (caramelo, chocolate e castanha), Bloom (frutas vermelhas) e Drip (sachês individuais do Amber).",
      },
      { property: "og:title", content: "Cafés Ordo no Marketplace" },
      {
        property: "og:description",
        content: "Amber, Bloom e a nova caixa Drip — café especial Ordo.",
      },
    ],
  }),
  component: MarketplacePage,
});

const products = [
  {
    name: "Amber",
    notes: "Caramelo, chocolate e castanha",
    description:
      "“O Amber revela notas de caramelo, chocolate e castanha, com equilíbrio e conforto.” Cultivado acima de 1000m na Serra do Caparaó (ES), Alta Mogiana (SP) e Cerrado Mineiro (MG).",
    price: "R$ 55,00",
    oldPrice: "R$ 59,00",
    badge: "7% OFF",
    color: "from-ember to-ember-deep",
    href: MERCADO_LIVRE.amber,
  },
  {
    name: "Bloom",
    notes: "Frutas vermelhas e cítrico",
    description:
      "Um café delicado e vibrante, com acidez brilhante e doçura natural. Notas de frutas vermelhas e final cítrico que refrescam a xícara.",
    price: "R$ 89,00",
    oldPrice: null,
    badge: "Edição limitada",
    color: "from-[oklch(0.7_0.16_45)] to-[oklch(0.6_0.17_42)]",
    href: MERCADO_LIVRE.bloom,
  },
  {
    name: "Drip",
    notes: "Amber em sachês — 6 unidades",
    description:
      "O nosso Amber em formato drip coffee: praticidade sem abrir mão da experiência. Caixa kraft com carimbo Ordo Cafés Especiais e 6 sachês individuais para você levar onde quiser.",
    price: "R$ 45,00",
    oldPrice: null,
    badge: "Novo",
    color: "from-ember-deep to-ink",
    href: whatsappLink(
      "Olá! Quero comprar a caixa Ordo Drip (6 sachês — R$ 45,00).",
    ),
    cta: "Comprar pelo WhatsApp",
  },
];

function MarketplacePage() {
  return (
    <>
      {/* HERO */}
      <section className="bg-ink py-20 text-cream">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
            Marketplace
          </p>
          <h1 className="mt-4 font-display text-5xl font-black md:text-6xl">
            Compra avulsa pelo
            <span className="block text-ember">Mercado Livre.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-cream/80">
            Selecione seu café Ordo e finalize a compra com a segurança e o frete
            grátis do Mercado Livre.
          </p>

          <div className="mt-10 flex flex-wrap gap-6 text-sm text-cream/70">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-ember" /> Frete grátis para todo o Brasil
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-ember" /> Compra protegida pelo Mercado Livre
            </span>
          </div>
        </div>
      </section>

      {/* PRODUTOS */}
      <section className="bg-background py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 md:grid-cols-2 md:px-8">
          {products.map((p) => (
            <article
              key={p.name}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-ember"
            >
              <div className={`relative aspect-[4/5] bg-gradient-to-br ${p.color} p-8`}>
                <span className="absolute left-5 top-5 rounded-full bg-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cream">
                  {p.badge}
                </span>
                <div className="absolute inset-x-8 bottom-8">
                  <p className="font-display text-7xl font-black leading-none text-cream drop-shadow-lg md:text-8xl">
                    {p.name}
                  </p>
                  <p className="mt-2 text-sm font-medium text-cream/85">{p.notes}</p>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-7">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {p.description}
                </p>

                <div className="mt-6 flex items-baseline gap-3">
                  <span className="font-display text-3xl font-bold text-foreground">
                    {p.price}
                  </span>
                  {p.oldPrice && (
                    <span className="text-sm text-muted-foreground line-through">
                      {p.oldPrice}
                    </span>
                  )}
                </div>

                <a
                  href={p.href}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-ember px-6 py-3.5 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.02]"
                >
                  {p.cta ?? "Comprar no Mercado Livre"}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
