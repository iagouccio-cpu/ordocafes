import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import conservacaoImg from "@/assets/blog-conservacao.jpg";

export const Route = createFileRoute("/blog_/conservacao")({
  head: () => ({
    meta: [
      { title: "Como conservar seu café em casa — Blog Ordo" },
      {
        name: "description",
        content:
          "Pote hermético, longe de luz, calor e umidade: o passo a passo para preservar o frescor do seu café especial.",
      },
      { property: "og:title", content: "Como conservar seu café em casa" },
      {
        property: "og:description",
        content:
          "Frescor é tudo. Saiba como armazenar seu café especial e por quanto tempo ele se mantém no auge.",
      },
      { property: "og:image", content: conservacaoImg },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://ordocafes.com.br/blog/conservacao" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/blog/conservacao" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "Como conservar seu café em casa",
          image: [`https://ordocafes.com.br${conservacaoImg}`],
          datePublished: "2026-04-19",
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
  component: ConservacaoPost,
});

function ConservacaoPost() {
  return (
    <article className="bg-background pb-24">
      <div className="relative h-[40vh] min-h-[260px] w-full overflow-hidden">
        <img
          src={conservacaoImg}
          alt="Grãos de café em pote hermético"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-5 pb-10 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ember">
            Cuidados · 19 Abr 2026
          </p>
          <h1 className="mt-4 font-display text-4xl font-black leading-tight text-cream md:text-5xl">
            Como conservar seu café depois de comprado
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
            Café é um produto vivo. Depois de torrado, ele continua liberando
            CO₂ e perdendo aromas voláteis dia após dia. Conservar bem é
            estender o auge do seu café por semanas, não meses.
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-foreground">
            Os quatro inimigos
          </h2>
          <ul className="mt-4 space-y-2 leading-relaxed text-muted-foreground">
            <li>
              <strong className="text-foreground">Oxigênio</strong> — oxida os
              óleos do grão e apaga a complexidade aromática.
            </li>
            <li>
              <strong className="text-foreground">Luz</strong> — degrada
              compostos aromáticos rapidamente.
            </li>
            <li>
              <strong className="text-foreground">Calor</strong> — acelera a
              oxidação e a perda de frescor.
            </li>
            <li>
              <strong className="text-foreground">Umidade</strong> — o café é
              higroscópico: absorve umidade e cheiros do ambiente.
            </li>
          </ul>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            O recipiente ideal
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Pote hermético, opaco (vidro escuro, cerâmica ou inox), guardado
            num armário fresco e seco. Embalagens com válvula desgaseificadora
            também funcionam bem nas primeiras semanas após a torra.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            Geladeira ou freezer? Não.
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            A geladeira condensa umidade no grão a cada vez que você abre o
            pote, e o café absorve cheiros de outros alimentos. O freezer só
            faz sentido para grandes quantidades vedadas a vácuo — e nunca
            congele e descongele a mesma porção mais de uma vez.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            Grão é sempre melhor que pó
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            O pó tem muito mais superfície exposta ao ar — oxida em minutos.
            Compre em grão, more na hora do preparo, e a diferença na xícara
            é imediata.
          </p>

          <h2 className="mt-10 font-display text-2xl font-bold text-foreground">
            Quanto tempo dura?
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Café especial em grão, bem armazenado: o auge é entre 7 e 30 dias
            após a torra. Até 60 dias ainda está ótimo. Depois disso, começa a
            perder camadas. Por isso a Ordo entrega torrado na semana.
          </p>

          <p className="mt-12 rounded-2xl border border-border bg-secondary p-6 text-sm leading-relaxed text-foreground">
            Receba café fresco toda semana, direto do torrador, na quantidade
            certa para o seu consumo.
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
