import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, FormEvent } from "react";
import { Mail, Loader2, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/esqueci-senha")({
  head: () => ({
    meta: [
      { title: "Recuperar senha — Ordo Cafés" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EsqueciSenhaPage,
});

function EsqueciSenhaPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    setLoading(false);
    if (error) {
      setError("Não foi possível enviar o email. Tente novamente.");
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
        <div className="w-full text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-ember" />
          <h1 className="mt-4 font-display text-3xl font-black text-foreground">Email enviado!</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Se esse endereço estiver cadastrado, você receberá um link para redefinir sua senha.
            Verifique também a caixa de spam.
          </p>
          <Link
            to="/login"
            className="mt-8 inline-block text-sm font-semibold text-ember hover:underline"
          >
            Voltar para o login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-5 py-16">
      <div className="w-full">
        <h1 className="font-display text-4xl font-black text-foreground">Recuperar senha</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Digite seu email e enviaremos um link para você criar uma nova senha.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="reset-email" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Email
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <input
                id="reset-email"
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

          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground transition-transform hover:scale-[1.01] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Enviar link de recuperação
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Lembrou a senha?{" "}
          <Link to="/login" className="font-semibold text-ember hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
