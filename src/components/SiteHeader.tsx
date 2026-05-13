import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, User, Settings } from "lucide-react";
import { OrdoLogo } from "./OrdoLogo";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { CartButton } from "@/components/shop/CartDrawer";

const navItems = [
  { to: "/", label: "Início" },
  { to: "/produtos", label: "Comprar" },
  { to: "/assinatura", label: "Assinatura" },
  { to: "/blog", label: "Blog" },
] as const;

const ADMIN_EMAILS = [
  "iago.uccio@gmail.com",
  "iago.uccio+admin@gmail.com",
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    if (user.email && ADMIN_EMAILS.includes(user.email)) {
      setIsAdmin(true);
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
          <span className="hidden text-[11px] font-medium uppercase tracking-[0.3em] text-ink/60 xl:inline">
            Cafés Especiais
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:ml-10 md:flex">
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

        <div className="hidden items-center gap-3 md:flex md:ml-8">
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
            </>
          ) : (
            <Link
              to="/login"
              className="text-sm font-medium text-ink/75 hover:text-ember"
            >
              Entrar
            </Link>
          )}
          <CartButton />
          <Link
            to="/assinatura"
            className="rounded-full bg-ember px-5 py-2 text-sm font-semibold text-ember-foreground transition-transform hover:scale-105"
          >
            Assinar
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <CartButton />
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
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
