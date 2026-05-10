import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, User, Settings, ShoppingBag } from "lucide-react";
import { OrdoLogo } from "./OrdoLogo";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";

const navItems = [
  { to: "/", label: "Início" },
  { to: "/comprar", label: "Comprar" },
  { to: "/assinatura", label: "Assinatura" },
  { to: "/blog", label: "Blog" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const { itemCount, open: openCart } = useCart();

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (!cancelled) {
          setIsAdmin((data ?? []).some((r) => r.role === "admin"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <header className="sticky top-0 z-50 w-full bg-cream text-ink border-b border-ink/10">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 md:h-24 md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Ordo Cafés Especiais — Início">
          <OrdoLogo variant="ink" className="h-10 w-auto md:h-14" />
          <span className="hidden text-[11px] font-medium uppercase tracking-[0.3em] text-ink/60 md:inline">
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

        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={openCart}
            aria-label="Abrir carrinho"
            className="relative inline-flex items-center justify-center rounded-full border border-ink/20 p-2 text-ink hover:bg-ink/5"
          >
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1 text-[10px] font-bold text-ember-foreground">
                {itemCount}
              </span>
            )}
          </button>
          {user ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 text-sm font-medium text-ink hover:bg-ink/5"
                >
                  <Settings className="h-4 w-4" />
                  Admin
                </Link>
              )}
              <Link
                to="/minha-conta"
                className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 text-sm font-medium text-ink hover:bg-ink/5"
              >
                <User className="h-4 w-4" />
                Minha conta
              </Link>
              <Link
                to="/meus-pedidos"
                className="text-sm font-medium text-ink/75 hover:text-ember"
              >
                Meus pedidos
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="text-sm font-medium text-ink/75 hover:text-ember"
            >
              Entrar
            </Link>
          )}
          <Link
            to="/assinatura"
            className="rounded-full bg-ember px-5 py-2 text-sm font-semibold text-ember-foreground transition-transform hover:scale-105"
          >
            Assinar
          </Link>
        </div>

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
            <Link
              to={user ? "/minha-conta" : "/login"}
              onClick={() => setOpen(false)}
              className="py-3 text-base font-medium text-ink/80"
            >
              {user ? "Minha conta" : "Entrar"}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
