import { Link } from "@tanstack/react-router";
import { Instagram } from "lucide-react";
import { OrdoLogo } from "./OrdoLogo";

export function SiteFooter() {
  return (
    <footer className="bg-cream text-ink/75 border-t border-ink/10">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-3 md:px-8">
        <div>
          <OrdoLogo variant="ink" className="h-10 w-auto md:h-14" />
          <p className="mt-4 text-xs uppercase tracking-[0.3em] text-ink/55">
            Cafés Especiais
          </p>
          <p className="mt-5 max-w-xs text-sm leading-relaxed">
            Cafés especiais selecionados, torrados com inspeção minuciosa para
            extrair o máximo de sabor e consistência.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink/55">
            Navegação
          </p>
          <ul className="mt-5 space-y-3 text-sm">
            <li><Link to="/" className="hover:text-ember">Início</Link></li>
            <li><Link to="/produtos" className="hover:text-ember">Comprar</Link></li>
            <li><Link to="/assinatura" className="hover:text-ember">Assinatura</Link></li>
            <li><Link to="/blog" className="hover:text-ember">Blog</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink/55">
            Contato
          </p>
          <a
            href="https://instagram.com/ordocafes"
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 text-sm hover:text-ember"
          >
            <Instagram className="h-4 w-4" />
            @ordocafes
          </a>
          <a href="mailto:iago.uccio@ordocafes.com.br" className="mt-3 block text-sm hover:text-ember">iago.uccio@ordocafes.com.br</a>
          <a href="https://wa.me/5511991061986" target="_blank" rel="noreferrer" className="mt-2 block text-sm hover:text-ember">(11) 99106-1986</a>
        </div>
      </div>

      <div className="border-t border-ink/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-ink/55 md:px-8">
          © {new Date().getFullYear()} Ordo Cafés Especiais. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
