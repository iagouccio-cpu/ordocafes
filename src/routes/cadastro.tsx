import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState, FormEvent } from "react";
import { Mail, Lock, User, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

type SignupSearch = { redirect?: string };

export const Route = createFileRoute("/cadastro")({
  validateSearch: (search: Record<string, unknown>): SignupSearch => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Criar conta — Ordo Cafés" },
      { name: "description", content: "Crie sua conta Ordo para assinar o Amber." },
      { property: "og:title", content: "Criar conta — Ordo Cafés" },
      { property: "og:description", content: "Crie sua conta Ordo para assinar o Amber." },
      { property: "og:url", content: "https://ordocafes.com.br/cadastro" },
    ],
    links: [{ rel: "canonical", href: "https://ordocafes.com.br/cadastro" }],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/cadastro" });
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTo = search.redirect || "/minha-conta";

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirectTo}`,
        data: { full_name: fullName },
      },
    });
    setLoading(false);
    if (error) {
      setError(error.message.includes("registered") ? "Esse email já está cadastrado." : error.message);
      return;
    }
    navigate({ to: redirectTo });
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    // Volta para /login (que processa a sessão e redireciona para `redirectTo`).
    const callbackUrl = new URL("/login", window.location.origin);
    callbackUrl.searchParams.set("redirect", redirectTo);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: callbackUrl.toString(),
    });
    if (result.redirected) return;
    setLoading(false);
    if (result.error) {
      setError("Falha ao cadastrar com Google.");
      return;
    }
    navigate({ to: redirectTo });
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
      <div className="w-full">
        <h1 className="font-display text-4xl font-black text-foreground">Criar conta</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Você completa nome, CPF e endereço depois, na sua área logada.
        </p>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-8 inline-flex w-full items-center justify-center gap-3 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:opacity-60"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.22-4.74 3.22-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.28-1.93-6.15-4.52H2.18v2.84A11 11 0 0 0 12 23z"/>
            <path fill="#FBBC05" d="M5.85 14.13a6.6 6.6 0 0 1 0-4.26V7.03H2.18a11 11 0 0 0 0 9.94l3.67-2.84z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.07.56 4.21 1.65l3.16-3.16C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.03l3.67 2.84C6.72 7.31 9.14 5.38 12 5.38z"/>
          </svg>
          Cadastrar com Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label htmlFor="signup-fullname" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Nome completo</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <User className="h-4 w-4 text-muted-foreground" />
              <input
                id="signup-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-transparent text-sm text-foreground outline-none"
                placeholder="Seu nome"
              />
            </div>
          </div>
          <div>
            <label htmlFor="signup-email" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Email</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent text-sm text-foreground outline-none"
                placeholder="voce@email.com"
              />
            </div>
          </div>
          <div>
            <label htmlFor="signup-password" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Senha (mín. 6)</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <input
                id="signup-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-sm text-foreground outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.01] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Criar conta
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link
            to="/login"
            search={{ redirect: redirectTo }}
            className="font-semibold text-ember hover:underline"
          >
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
