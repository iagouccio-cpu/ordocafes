import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import preparoImg from "@/assets/blog-preparo.jpg";

export const Route = createFileRoute("/blog_/preparo")({
  head: () => ({
    meta: [
      { title: "Como preparar um bom café em casa — Blog Ordo" },
      {
        name: "description",
        content:
          "Água, moagem, proporção e tempo: os quatro pilares para extrair o melhor do seu café especial em casa.",
      },
      { property: "og:title", content: "Como preparar um bom café em casa" },
      {
        property: "og:description",
        content:
          "Os quatro pilares da extração: água, moagem, proporção e tempo.",
      },
      { property: "og:image", content: preparoImg },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://ordocafes.com.br/blog/preparo" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/blog/preparo" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "Como preparar um bom café em casa",
          image: [`https://ordocafes.com.br${preparoImg}`],
          datePublished: "2026-04-26",
          author: { "@type": "Organization", name: "Ordo Cafés Especiais" },
          publisher: {
            "@type": "Organization",
            name: "Ordo Cafés Especiais",
            logo: { "@type": "ImageObject", url: "https://ordocafes.com.br/favicon.png" },
          },
        }),
      },
    ],
  }),
  component: PreparoPost,
});

function PreparoPost() {
  return (
    <article className="bg-background pb-24">
      <div className="relative h-[60vh] min-h-[400px] w-full overflow-hidden">
        <img
          src={preparoImg}
          alt="Preparo de café coado em V60"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-5 pb-10 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
            Método · 26 Abr 2026
          </p>
          <h1 className="mt-4 font-display text-4xl font-black leading-tight text-cream md:text-5xl">
            Como preparar um bom café em casa
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-5 pt-12 md:px-8">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-ember"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao blog
        </Link>

        <div className="prose prose-lg mt-10 max-w-none text-foreground">
          <p className="text-lg leading-relaxed text-muted-foreground">
            Preparar um bom café em casa não exige equipamento de barista — exige
            atenção a quatro variáveis simples. Domine essas quatro e a xícara
            muda de patamar.
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-foreground">
            1. Água
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Cerca de 98% da xícara é água. Use água filtrada, sem cloro, e
            aqueça entre 92 °C e 96 °C — fervura plena queima o pó e traz
            amargor. Se não tem termômetro, ferva e espere 30 segundos.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            2. Moagem
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            A moagem certa depende do método: grossa para prensa francesa,
            média para coado (V60, Melitta, Chemex), fina para espresso. Moa
            na hora — café moído perde aroma em minutos.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            3. Proporção
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            A regra de ouro do coado: 60 g de café para cada 1 L de água, ou
            cerca de 1:16. Para uma xícara de 200 ml, use 12 g de café. Pesar
            é melhor que medir em colheres.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            4. Tempo
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Um coado de 250 ml deve levar entre 2:30 e 3:30 do início ao fim.
            Tempo curto demais = ácido e ralo. Tempo longo demais = amargo e
            adstringente. Cronômetro ajuda mais do que parece.
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-foreground">
            Bloom: o segredo dos baristas
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Antes de despejar toda a água, molhe o pó com cerca de 2x o peso
            do café (24 g de água para 12 g) e espere 30 segundos. Esse
            "florescer" libera o CO₂ da torra e prepara o pó para uma
            extração uniforme.
          </p>

          <p className="mt-12 rounded-2xl border border-border bg-secondary p-6 text-sm leading-relaxed text-foreground">
            Quer começar com um café que vale a técnica? Experimente o Amber
            da Ordo — torra clara, doce e equilibrada, ideal para coado.
          </p>

          <div className="mt-10">
            <Link
              to="/assinatura"
              className="inline-flex items-center gap-2 rounded-full bg-ember px-8 py-3.5 text-sm font-semibold text-ember-foreground shadow-ember transition-transform hover:scale-105"
            >
              Conhecer a assinatura Amber
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
