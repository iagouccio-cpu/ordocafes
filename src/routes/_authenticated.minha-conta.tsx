import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, ExternalLink, LogOut, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getStripeEnvironment } from "@/lib/stripe";

export const Route = createFileRoute("/_authenticated/minha-conta")({
  head: () => ({
    meta: [
      { title: "Minha conta — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MinhaContaPage,
});

interface Profile {
  full_name: string | null;
  cpf: string | null;
  phone: string | null;
  zip_code: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}

interface Subscription {
  id: string;
  status: string;
  price_id: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
}

const PRICE_LABEL: Record<string, string> = {
  amber_mensal: "Amber Mensal · R$189/mês",
  amber_anual: "Amber Anual · R$179/mês",
};

function MinhaContaPage() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile>({
    full_name: "",
    cpf: "",
    phone: "",
    zip_code: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
  });
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("subscriptions")
        .select("id, status, price_id, current_period_end, cancel_at_period_end")
        .eq("user_id", user.id)
        .eq("environment", getStripeEnvironment())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]).then(([profRes, subRes]) => {
      if (!active) return;
      if (profRes.data) {
        setProfile({
          full_name: profRes.data.full_name ?? "",
          cpf: profRes.data.cpf ?? "",
          phone: profRes.data.phone ?? "",
          zip_code: profRes.data.zip_code ?? "",
          street: profRes.data.street ?? "",
          number: profRes.data.number ?? "",
          complement: profRes.data.complement ?? "",
          neighborhood: profRes.data.neighborhood ?? "",
          city: profRes.data.city ?? "",
          state: profRes.data.state ?? "",
        });
      }
      setSubscription(subRes.data ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedMsg(null);
    const { error } = await supabase
      .from("profiles")
      .upsert({ user_id: user.id, ...profile }, { onConflict: "user_id" });
    setSaving(false);
    setSavedMsg(error ? `Erro: ${error.message}` : "Dados salvos!");
    setTimeout(() => setSavedMsg(null), 3000);
  };

  const openPortal = async () => {
    setPortalLoading(true);
    const { data, error } = await supabase.functions.invoke("create-portal-session", {
      body: {
        environment: getStripeEnvironment(),
        returnUrl: `${window.location.origin}/minha-conta`,
      },
    });
    setPortalLoading(false);
    if (error || !data?.url) {
      alert("Não foi possível abrir o portal. Tente novamente.");
      return;
    }
    window.open(data.url, "_blank");
  };

  const lookupCep = async (rawCep: string) => {
    const cep = rawCep.replace(/\D/g, "");
    if (cep.length !== 8) {
      setCepError("CEP deve ter 8 dígitos");
      return;
    }
    setCepError(null);
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepError("CEP não encontrado");
        return;
      }
      setProfile((p) => ({
        ...p,
        zip_code: rawCep,
        street: data.logradouro || p.street,
        neighborhood: data.bairro || p.neighborhood,
        city: data.localidade || p.city,
        state: data.uf || p.state,
      }));
    } catch {
      setCepError("Erro ao buscar CEP");
    } finally {
      setCepLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const subLabel = subscription ? PRICE_LABEL[subscription.price_id] || subscription.price_id : null;
  const isActive = subscription && ["active", "trialing"].includes(subscription.status);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:py-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-black text-foreground md:text-5xl">
            Minha conta
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary"
        >
          <LogOut className="h-3.5 w-3.5" /> Sair
        </button>
      </div>

      {/* SUBSCRIPTION CARD */}
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
          Sua assinatura
        </p>

        {subscription ? (
          <>
            <h2 className="mt-3 font-display text-2xl font-bold text-foreground">{subLabel}</h2>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                  isActive
                    ? "bg-ember/15 text-ember"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-ember" : "bg-muted-foreground"}`} />
                {subscription.status}
              </span>
              {subscription.current_period_end && (
                <span className="text-muted-foreground">
                  {subscription.cancel_at_period_end ? "Acesso até" : "Renova em"}:{" "}
                  {new Date(subscription.current_period_end).toLocaleDateString("pt-BR")}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={openPortal}
              disabled={portalLoading}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-60"
            >
              {portalLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ExternalLink className="h-4 w-4" />
              )}
              Gerenciar pagamento e cancelamento
            </button>
            <p className="mt-3 text-xs text-muted-foreground">
              Você cancela quando quiser. O acesso continua até o fim do período pago.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
              Você ainda não tem assinatura ativa
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Comece a receber o Amber toda semana.
            </p>
            <Link
              to="/assinatura"
              className="mt-6 inline-flex items-center rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.02]"
            >
              Ver planos
            </Link>
          </>
        )}
      </section>

      {/* PROFILE FORM */}
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
          Dados de entrega
        </p>
        <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
          Complete seu cadastro
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Precisamos do seu endereço completo para enviar o café.
        </p>

        <form onSubmit={handleSave} className="mt-8 grid gap-4 md:grid-cols-2">
          <Field label="Nome completo" value={profile.full_name ?? ""} onChange={(v) => setProfile({ ...profile, full_name: v })} required />
          <Field label="CPF" value={profile.cpf ?? ""} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" />
          <Field label="Telefone (WhatsApp)" value={profile.phone ?? ""} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(41) 99999-9999" />
          <div>
            <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              CEP
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={profile.zip_code ?? ""}
                placeholder="80000-000"
                onChange={(e) => {
                  setCepError(null);
                  const v = e.target.value;
                  setProfile({ ...profile, zip_code: v });
                  if (v.replace(/\D/g, "").length === 8) lookupCep(v);
                }}
                onBlur={(e) => {
                  const cep = e.target.value.replace(/\D/g, "");
                  if (cep.length === 8) lookupCep(e.target.value);
                }}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-ember"
              />
              <button
                type="button"
                onClick={() => lookupCep(profile.zip_code ?? "")}
                disabled={cepLoading}
                className="inline-flex items-center justify-center rounded-lg border border-border px-3 text-muted-foreground hover:bg-secondary disabled:opacity-60"
                aria-label="Buscar CEP"
              >
                {cepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </button>
            </div>
            {cepError && <p className="mt-1 text-xs text-destructive">{cepError}</p>}
          </div>
          <Field label="Rua" value={profile.street ?? ""} onChange={(v) => setProfile({ ...profile, street: v })} className="md:col-span-2" />
          <Field label="Número" value={profile.number ?? ""} onChange={(v) => setProfile({ ...profile, number: v })} />
          <Field label="Complemento" value={profile.complement ?? ""} onChange={(v) => setProfile({ ...profile, complement: v })} />
          <Field label="Bairro" value={profile.neighborhood ?? ""} onChange={(v) => setProfile({ ...profile, neighborhood: v })} />
          <Field label="Cidade" value={profile.city ?? ""} onChange={(v) => setProfile({ ...profile, city: v })} />
          <Field label="UF" value={profile.state ?? ""} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="PR" />

          <div className="md:col-span-2 flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar dados
            </button>
            {savedMsg && <span className="text-sm text-muted-foreground">{savedMsg}</span>}
          </div>
        </form>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </label>
      <input
        type="text"
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-ember"
      />
    </div>
  );
}
