import { createFileRoute, useSearch, Link } from "@tanstack/react-router";
import { useEffect, useState, FormEvent } from "react";
import { Loader2, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile, isProfileComplete, ShippingProfile } from "@/lib/profile";
import { getPaymentEnvironment } from "@/lib/payments-env";

type CheckoutSearch = { plan?: "amber_mensal" | "amber_anual" };

export const Route = createFileRoute("/_authenticated/assinatura/checkout")({
  validateSearch: (search: Record<string, unknown>): CheckoutSearch => ({
    plan: search.plan === "amber_anual" ? "amber_anual" : "amber_mensal",
  }),
  head: () => ({
    meta: [
      { title: "Finalizar assinatura — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

const PLAN_LABELS: Record<string, string> = {
  amber_mensal: "Mensal · R$189/mês",
  amber_anual: "Anual · R$179/mês",
};

function CheckoutPage() {
  const search = useSearch({ from: "/_authenticated/assinatura/checkout" });
  const { user } = useAuth();
  const plan = search.plan || "amber_mensal";
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ShippingProfile>({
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchProfile(user.id).then((p) => {
      if (!active) return;
      if (p) {
        setProfile({
          full_name: p.full_name ?? "",
          cpf: p.cpf ?? "",
          phone: p.phone ?? "",
          zip_code: p.zip_code ?? "",
          street: p.street ?? "",
          number: p.number ?? "",
          complement: p.complement ?? "",
          neighborhood: p.neighborhood ?? "",
          city: p.city ?? "",
          state: p.state ?? "",
        });
        // If profile was already complete on load, jump straight to payment
        if (isProfileComplete(p)) setShowPayment(true);
      }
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
    setError(null);
    const { error: err } = await supabase
      .from("profiles")
      .upsert({ user_id: user.id, ...profile }, { onConflict: "user_id" });
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (!isProfileComplete(profile)) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    setShowPayment(true);
  };

  const lookupCep = async (rawCep: string) => {
    const cep = rawCep.replace(/\D/g, "");
    if (cep.length !== 8) return;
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

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <div className="mb-8">
        <Link to="/assinatura" className="text-sm text-muted-foreground hover:text-ember">
          ← Voltar
        </Link>
        <h1 className="mt-4 font-display text-3xl font-black text-foreground md:text-4xl">
          Finalizar assinatura
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Plano selecionado: <strong className="text-foreground">{PLAN_LABELS[plan]}</strong>
        </p>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !showPayment ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft md:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
            Passo 1 de 2 · Dados de entrega
          </p>
          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Antes de pagar, complete seu endereço
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Precisamos desses dados para enviar o Amber toda semana.
          </p>

          <form onSubmit={handleSave} className="mt-8 grid gap-4 md:grid-cols-2">
            <Field label="Nome completo" value={profile.full_name ?? ""} onChange={(v) => setProfile({ ...profile, full_name: v })} required className="md:col-span-2" />
            <Field label="CPF" value={profile.cpf ?? ""} onChange={(v) => setProfile({ ...profile, cpf: v })} placeholder="000.000.000-00" required />
            <Field label="Telefone (WhatsApp)" value={profile.phone ?? ""} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(41) 99999-9999" required />
            <div>
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                CEP <span className="ml-1 text-ember">*</span>
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  required
                  value={profile.zip_code ?? ""}
                  placeholder="80000-000"
                  onChange={(e) => {
                    setCepError(null);
                    const v = e.target.value;
                    setProfile({ ...profile, zip_code: v });
                    if (v.replace(/\D/g, "").length === 8) lookupCep(v);
                  }}
                  onBlur={(e) => lookupCep(e.target.value)}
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
            <Field label="Rua" value={profile.street ?? ""} onChange={(v) => setProfile({ ...profile, street: v })} required className="md:col-span-2" />
            <Field label="Número" value={profile.number ?? ""} onChange={(v) => setProfile({ ...profile, number: v })} required />
            <Field label="Complemento" value={profile.complement ?? ""} onChange={(v) => setProfile({ ...profile, complement: v })} />
            <Field label="Bairro" value={profile.neighborhood ?? ""} onChange={(v) => setProfile({ ...profile, neighborhood: v })} required />
            <Field label="Cidade" value={profile.city ?? ""} onChange={(v) => setProfile({ ...profile, city: v })} required />
            <Field label="UF" value={profile.state ?? ""} onChange={(v) => setProfile({ ...profile, state: v.toUpperCase().slice(0, 2) })} placeholder="PR" required />

            <div className="md:col-span-2 flex items-center gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-ember px-6 py-3 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar e continuar para pagamento
              </button>
              {error && <span className="text-sm text-destructive">{error}</span>}
            </div>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-3 shadow-soft md:p-6">
          <p className="mb-4 px-3 pt-2 text-xs font-semibold uppercase tracking-[0.25em] text-ember md:px-0 md:pt-0">
            Passo 2 de 2 · Pagamento
          </p>
          {user && (
            <div className="space-y-4 p-3 md:p-0">
              <p className="text-sm text-muted-foreground">
                Assinatura recorrente cobrada no cartão de crédito.
                Frete será cobrado separadamente a cada renovação.
              </p>
              <button
                type="button"
                disabled={redirecting}
                onClick={async () => {
                  setRedirecting(true);
                  setPaymentError(null);
                  try {
                    const { data, error: fnError } = await supabase.functions.invoke(
                      "mercadopago-create-preapproval",
                      {
                        body: {
                          plan_id: plan,
                          environment: getPaymentEnvironment(),
                        },
                      },
                    );
                    if (fnError || !data?.init_point) {
                      throw new Error(
                        fnError?.message || "Falha ao iniciar assinatura",
                      );
                    }
                    window.location.href = data.init_point as string;
                  } catch (e) {
                    setPaymentError((e as Error).message);
                    setRedirecting(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-semibold text-ember-foreground hover:scale-[1.02] disabled:opacity-60"
              >
                {redirecting && <Loader2 className="h-4 w-4 animate-spin" />}
                Assinar via Mercado Pago
              </button>
              {paymentError && (
                <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {paymentError}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Você será redirecionado para o Mercado Pago para autorizar a cobrança recorrente.
              </p>
            </div>
          )}
        </div>
      )}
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
        {required && <span className="ml-1 text-ember">*</span>}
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
