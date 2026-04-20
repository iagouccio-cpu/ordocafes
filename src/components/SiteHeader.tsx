import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { OrdoLogo } from "./OrdoLogo";

const navItems = [
  { to: "/", label: "Início" },
  { to: "/marketplace", label: "Comprar" },
  { to: "/assinatura", label: "Assinatura" },
  { to: "/blog", label: "Blog" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full bg-cream text-ink border-b border-ink/10">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Ordo Cafés Especiais — Início">
          <OrdoLogo variant="ink" className="h-9 w-auto md:h-10" />
          <span className="hidden text-[10px] font-sans font-normal uppercase tracking-[0.3em] text-ink/60 sm:inline">
            Cafés Especiais
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-sm font-medium text-ink/75 transition-colors hover:text-ember"
              activeProps={{ className: "text-ember" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link
          to="/assinatura"
          className="hidden rounded-full bg-ember px-5 py-2 text-sm font-semibold text-ember-foreground transition-transform hover:scale-105 md:inline-flex"
        >
          Assinar
        </Link>

        <button
          type="button"
          aria-label="Abrir menu"
          className="md:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-ink/10 bg-cream md:hidden">
          <nav className="flex flex-col px-5 py-4">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="py-3 text-base font-medium text-ink/80"
                activeProps={{ className: "text-ember" }}
                activeOptions={{ exact: item.to === "/" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
