import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Lock, Loader2, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({
    meta: [
      { title: "Nova senha — Ordo Cafés" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RedefinirSenhaPage,
});

function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // O Supabase processa o token do link na URL e emite SIGNED_IN / PASSWORD_RECOVERY.
  // Guardamos se o evento de recuperação foi detectado para mostrar formulário ou erro.
  const [ready, setReady] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      } else if (event === "SIGNED_IN" && !ready) {
        // Token do link já foi consumido em outra aba — link inválido ou expirado
        setInvalidLink(true);
      }
    });

    // Timeout: se em 5 s nenhum evento chegar, o link é inválido/expirado
    const timer = setTimeout(() => {
      setInvalidLink((prev) => {
        if (!ready && !prev) return true;
        return prev;
      });
    }, 5000);

    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [ready]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError("Não foi possível atualizar a senha. Tente novamente.");
      return;
    }
    setDone(true);
    setTimeout(() => navigate({ to: "/minha-conta" }), 3000);
  };

  if (done) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
        <div className="w-full text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-ember" />
          <h1 className="mt-4 font-display text-3xl font-black text-foreground">Senha atualizada!</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Redirecionando para sua conta…
          </p>
        </div>
      </div>
    );
  }

  if (invalidLink) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
        <div className="w-full text-center">
          <h1 className="font-display text-3xl font-black text-foreground">Link inválido ou expirado</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Este link de recuperação não é mais válido. Solicite um novo.
          </p>
          <a
            href="/esqueci-senha"
            className="mt-8 inline-block rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground"
          >
            Solicitar novo link
          </a>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md items-center justify-center px-5 py-16">
        <Loader2 className="h-8 w-8 animate-spin text-ember" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
      <div className="w-full">
        <h1 className="font-display text-4xl font-black text-foreground">Nova senha</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Escolha uma senha com pelo menos 6 caracteres.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="new-password" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Nova senha
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <input
                id="new-password"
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
          <div>
            <label htmlFor="confirm-password" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Confirmar senha
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <input
                id="confirm-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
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
            Salvar nova senha
          </button>
        </form>
      </div>
    </div>
  );
}
